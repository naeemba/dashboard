import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { off } from '../../../shared/testing/features-off';
import { routeDashboardCommand } from '../../command/dashboard-cli';
import type { SandboxRole } from '../../sandbox/sandbox-request';
import { temporaryFolder } from '../../testing/temporary-folder';
import { agentInstructions, type InstructedSession } from './agent-instructions';
import { COMMAND, GUIDES, isGuideTopic, type GuideTopic } from './guides';
import { instructionText, type SessionAbility } from './instruction-parts';

vi.mock('../../../shared/features/is-feature-on', () => import('../../../shared/testing/features-off'));

const ROLES: Record<SandboxRole['role'], SandboxRole> = {
  main: { role: 'main', project: '/work/api' },
  manager: { role: 'manager', folder: '/home/ann/.dashboard' },
  worker: { role: 'worker', worktree: '/work/api.worktrees/fix' },
};
type Role = keyof typeof ROLES;
const NAMES = Object.keys(ROLES) as Role[];

const EVERY_ABILITY: Record<SessionAbility, boolean> = {
  resume: true, replay: true, messageDuringTurn: true, close: true, images: true, instructions: true, fork: true, quota: true, signInState: true, sandbox: true,
};
const sessionOf = (role: Role, changes: Partial<InstructedSession> = {}): InstructedSession =>
  ({ role: ROLES[role], project: role === 'manager' ? '/home/ann/.dashboard' : '/work/api', level: 'go-ahead', pushing: true, reachesApp: true, ...changes });
const textFor = (role: Role, changes: Partial<InstructedSession> = {}, has: Partial<Record<SessionAbility, boolean>> = {}): string =>
  instructionText(agentInstructions(sessionOf(role, changes)).parts, { ...EVERY_ABILITY, ...has });

// Everything an agent can be told, by where it stands.
const everyText: [string, string][] = [
  ...NAMES.flatMap((role): [string, string][] => [
    [role, textFor(role)], [`${role}, without the app`, textFor(role, { reachesApp: false })],
    [`${role}, reading`, textFor(role, { level: 'read-only' })], [`${role}, not pushing`, textFor(role, { pushing: false })],
  ]),
  ...Object.entries(GUIDES).map(([topic, { text }]): [string, string] => [`the guide ${topic}`, text]),
];

describe('what an agent is told', () => {
  it.each(everyText)('names nothing that only one agent has, and no workflow: %s', (_, text) => {
    for (const name of [
      /claude|anthropic|codex|gemini/i, /skill/i, /slash command/i, /mcp/i, /(Pre|Post)ToolUse/, /ToolSearch|SendMessage|AskUserQuestion|TodoWrite|WebFetch/,
      /\bBash\b|run_in_background|subagent|auto mode/i, /pr-loop|start-task|review loop/, /board (ship|review)/,
      // The tools of today's screens, and a command that starts with a slash.
      /\b(board|pane|browser|job|page|message)_[a-z]/, /(^|[\s`(])\/[a-z]+(-[a-z]+)+(?![\w/.])/m,
    ]) expect(text).not.toMatch(name);
  });

  // A renamed verb or flag fails here, and not in an agent.
  it.each(everyText)('names only commands there are: %s', (_, text) => {
    const lines = [...text.matchAll(/node "\$DASHBOARD_COMMAND" ([^`\n]+)/g)].map((match) => match[1].trim().split(/\s{2,}/)[0]);
    expect(lines.length > 0).toBe(text.includes('$DASHBOARD_COMMAND'));
    for (const line of lines) {
      const [noun, verb = ''] = line.split(' ');
      const help = routeDashboardCommand([noun, '--help'], null);
      if (help.kind !== 'help') throw new Error(`${line}: no such noun`);
      if (noun === 'guide' && isGuideTopic(verb)) continue;
      if (/^[a-z]+$/.test(verb)) expect(help.text, line).toContain(`${noun} ${verb}`);
      for (const [flag] of line.matchAll(/--[a-z]+/g)) expect(help.text, line).toContain(flag);
    }
  });

  it('is a text of its own for each role, with the folders it is about', () => {
    expect(textFor('main')).toMatch(/^You are the main agent of the project api .*\/work\/api,/);
    expect(textFor('manager')).toMatch(/^You are the manager .*\/home\/ann\/\.dashboard,/);
    expect(textFor('worker')).toMatch(/^You are a worker .*\/work\/api\.worktrees\/fix,/);
    expect(textFor('worker')).toContain('Do not change the board');
    expect(textFor('main')).toContain(`changed only with \`${COMMAND} board\``);
    expect(textFor('main', { level: 'read-only' })).toContain('Do not change the board');
  });

  it('leaves out what a missing ability is about', () => {
    for (const role of NAMES) {
      expect(textFor(role)).toContain('in the middle of a turn');
      expect(textFor(role, {}, { messageDuringTurn: false })).not.toContain('in the middle of a turn');
      expect(textFor(role)).toContain('You run in a sandbox');
      expect(textFor(role, {}, { sandbox: false })).not.toMatch(/sandbox|git push/);
    }
  });

  it('leaves out every command that asks the app for a session that does not reach it', () => {
    const topics = (role: Role, reachesApp: boolean): GuideTopic[] => agentInstructions(sessionOf(role, { reachesApp })).guides;
    expect(NAMES.map((role) => topics(role, false))).toEqual([['board', 'sandbox'], ['board', 'sandbox', 'pages'], ['board', 'sandbox']]);
    expect(topics('main', true)).toEqual(['board', 'sandbox', 'workers', 'browser', 'jobs', 'messages']);
    expect(topics('worker', true)).toEqual(['board', 'sandbox', 'browser', 'jobs', 'messages']);
    for (const role of NAMES) expect(textFor(role, { reachesApp: false })).not.toMatch(/COMMAND" (pane|browser|job|message)|tasks to workers/);
  });

  it('leaves out a feature that is turned off, with its guide', () => {
    off.add('browser').add('board');
    expect(textFor('main')).not.toMatch(/browser|\bboard\b/);
    expect(textFor('main')).toContain('COMMAND" job run');
  });

  it('gives a worker the project\'s standing brief, and nobody else', () => {
    const project = temporaryFolder('brief-');
    mkdirSync(path.join(project, '.dashboard'));
    mkdirSync(path.join(project, '.codegraph'));
    writeFileSync(path.join(project, '.dashboard/worker-brief.md'), 'Use pnpm.\n');
    expect(textFor('worker', { project })).toMatch(/Use pnpm\.$/);
    expect(textFor('worker', { project })).not.toContain('codegraph');
    expect(textFor('main', { project })).not.toContain('Use pnpm.');
  });
});
