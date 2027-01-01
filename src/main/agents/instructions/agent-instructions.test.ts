import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { off } from '../../../shared/testing/features-off';
import { NOUNS, routeDashboardCommand } from '../../command/dashboard-cli';
import { DIAGRAM_RULE } from '../../chat/diagram-rule';
import type { SandboxRole } from '../../sandbox/sandbox-request';
import { messageUsage } from '../../messages/message-cli';
import { temporaryFolder } from '../../testing/temporary-folder';
import { agentInstructions, type InstructedSession } from './agent-instructions';
import { readerOf, readerWords, type GuideReader } from './guide-reader';
import { COMMAND, GUIDES, guideText, isGuideTopic, type GuideTopic } from './guides';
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
  ({ role: ROLES[role], project: role === 'manager' ? '/home/ann/.dashboard' : '/work/api', level: 'go-ahead', pushing: true, browses: true, reachesApp: true, ...changes });
const textFor = (role: Role, changes: Partial<InstructedSession> = {}, has: Partial<Record<SessionAbility, boolean>> = {}): string =>
  instructionText(agentInstructions(sessionOf(role, changes)).parts, { ...EVERY_ABILITY, ...has });

const READERS: GuideReader[] = NAMES.flatMap((role) => [{ role, readOnly: false }, { role, readOnly: true }]);
const TOPICS = Object.keys(GUIDES).filter(isGuideTopic);

// Everything an agent can be told, by where it stands.
const everyText: [string, string][] = [
  ...NAMES.flatMap((role): [string, string][] => [
    [role, textFor(role)], [`${role}, without the app`, textFor(role, { reachesApp: false })],
    [`${role}, reading`, textFor(role, { level: 'read-only' })], [`${role}, not pushing`, textFor(role, { pushing: false })], [`${role}, off the internet`, textFor(role, { browses: false })],
  ]),
  ...TOPICS.flatMap((topic) => READERS.map((reader): [string, string] => [`the guide ${topic} for ${readerWords(reader)}`, guideText(topic, reader)])),
];

const flagsIn = (text: string): string[] => text.match(/(?<![\w-])--[a-z][a-z-]*/g) ?? [];

// What a noun's help says of one verb, or of all of them, with the flags it says every command takes.
function usageOf(noun: string, verb: string | null): string {
  const route = routeDashboardCommand([noun, '--help'], null);
  const help = noun === 'message' ? { text: messageUsage(10) } : route;
  if (!('text' in help)) return '';
  const usages = help.text.split(/\n(?= {2}\S)/).map((usage) => usage.split('\n\n')[0].trim())
    .filter((usage) => usage.startsWith(`${noun} `) && (verb === null || usage.split(/\s+/)[1].split('|').includes(verb)));
  return usages.length === 0 ? '' : [...usages, ...(help.text.match(/Every command takes --[a-z-]+/g) ?? [])].join('\n');
}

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
    const written = [...text.matchAll(/node "\$DASHBOARD_COMMAND" ([^`\n]+)/g)].map((match) => match[1]);
    expect(written.length > 0).toBe(text.includes('$DASHBOARD_COMMAND'));
    const short = [...text.matchAll(/`([a-z]+) [^`]+`/g)].filter(([, noun]) => NOUNS.has(noun)).map(([quoted]) => quoted.slice(1, -1));
    const commands = [...written, ...short];
    const usages = commands.map((line) => {
      const [noun, verb = ''] = line.trim().split(/\s+/);
      if (noun === 'guide' && isGuideTopic(verb)) return '';
      // `browser` by itself names no verb.
      const usage = usageOf(noun, /^[a-z]+$/.test(verb) ? verb : null);
      expect(usage, line).not.toBe('');
      for (const flag of flagsIn(line)) expect(flagsIn(usage), line).toContain(flag);
      return usage;
    });
    // A flag by itself is one of a command the text names.
    for (const [quoted, flag] of text.matchAll(/`(--[a-z][a-z-]*)[^`]*`/g)) expect(usages.flatMap(flagsIn), quoted).toContain(flag);
  });

  it('is a text of its own for each role, with the folders it is about', () => {
    expect(textFor('main')).toMatch(/^You are the main agent of the project api .*\/work\/api,/);
    expect(textFor('manager')).toMatch(/^You are the manager .*\/home\/ann\/\.dashboard,/);
    expect(textFor('worker')).toMatch(/^You are a worker .*\/work\/api\.worktrees\/fix,/);
    for (const closed of [{ pushing: false }, { reachesApp: false }, { level: 'read-only' as const }]) expect(textFor('worker', closed)).toContain('Do not change the board');
    expect(textFor('worker')).toContain('board comment <id>');
    expect(textFor('worker')).toContain('The app gives it to the agent that gave you the task');
    expect(textFor('worker', { reachesApp: false })).not.toContain('The app gives it');
    expect(textFor('main', { level: 'read-only' })).toMatch(/^You are an agent .*may be all that is read/);
    expect(textFor('main')).toContain(`changed only with \`${COMMAND} board\``);
    expect(textFor('main', { level: 'read-only' })).toContain('Do not change the board');
  });

  it('says how to change the board only to main, and of the sandbox what holds for the reader', () => {
    for (const reader of READERS) {
      const writes = reader.role === 'main' && !reader.readOnly;
      expect(guideText('board', reader).includes('board add'), readerWords(reader)).toBe(writes);
      expect(guideText('board', reader).includes('Do not change'), readerWords(reader)).toBe(!writes);
      expect(guideText('board', reader).includes('board comment'), readerWords(reader)).toBe(reader.role !== 'manager' && !reader.readOnly);
      const sandbox = guideText('sandbox', reader);
      expect(/`git push`, `fetch` and `pull` go through/.test(sandbox), readerWords(reader)).toBe(reader.role !== 'manager' && !reader.readOnly);
      expect(sandbox.includes('push only to the branch you were started on'), readerWords(reader)).toBe(reader.role === 'worker' && !reader.readOnly);
      expect(textFor(reader.role, { level: reader.readOnly ? 'read-only' : 'ask' }).includes('push only to the branch'), readerWords(reader)).toBe(reader.role === 'worker' && !reader.readOnly);
      expect(sandbox.includes('You are in no repository'), readerWords(reader)).toBe(reader.role === 'manager');
      expect(sandbox.includes('write: your own folder'), readerWords(reader)).toBe(!reader.readOnly);
      expect(textFor(reader.role, { level: reader.readOnly ? 'read-only' : 'ask' }).includes('Your own folder is open'), readerWords(reader)).toBe(!reader.readOnly);
      expect(readerOf(readerWords(reader))).toEqual(reader);
    }
    expect(textFor('manager')).toContain('Do not change a board');
    expect(agentInstructions(sessionOf('manager', { level: 'read-only', reachesApp: false })).guides).toEqual(['board', 'sandbox']);
    expect(readerOf(undefined)).toEqual({ role: 'main', readOnly: false });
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
    const topicsWith = (role: Role, changes: Partial<InstructedSession>): GuideTopic[] => agentInstructions(sessionOf(role, changes)).guides;
    const topics = (role: Role, reachesApp: boolean): GuideTopic[] => topicsWith(role, { reachesApp });
    expect(NAMES.map((role) => topics(role, false))).toEqual([['board', 'sandbox'], ['board', 'sandbox', 'pages'], ['board', 'sandbox']]);
    expect(topics('main', true)).toEqual(['board', 'sandbox', 'workers', 'browser', 'jobs', 'messages']);
    expect(topics('worker', true)).toEqual(['board', 'sandbox', 'browser', 'jobs', 'messages']);
    expect(topicsWith('main', { level: 'read-only' })).toEqual(['board', 'sandbox', 'browser', 'jobs', 'messages']);
    expect(topicsWith('worker', { browses: false })).toEqual(['board', 'sandbox', 'jobs', 'messages']);
    for (const role of NAMES) expect(textFor(role, { reachesApp: false })).not.toMatch(/COMMAND" (pane|browser|job|message)|tasks to workers/);
  });

  it('says how to draw a diagram to every role in a pane, and to no agent outside one', () => {
    for (const role of NAMES) {
      expect(textFor(role)).toContain(DIAGRAM_RULE);
      expect(textFor(role, { reachesApp: false })).not.toContain(DIAGRAM_RULE);
    }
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
