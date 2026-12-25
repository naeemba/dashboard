import { describe, expect, it, vi } from 'vitest';
import { off, PROJECT_WITH_ALL } from '../../shared/testing/features-off';
import { FEATURES, type Feature } from '../../shared/features/feature-list';
import { askedProject, ownersOf, whileOn } from '../../shared/features/features';
import { MANAGER_BROWSER_PATH, MANAGER_PROJECT } from '../../shared/manager/manager';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { hidingSkills } from '../skills/hidden-skills';
import { mainPrompt, workerInstructions } from '../workers/dispatch';
import { NOUNS, routeDashboardCommand } from './dashboard-cli';
import { answerLine } from './mcp-server';
import { DASHBOARD_TOOLS, serverInstructions } from './mcp-tools';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

describe('the feature list and the command', () => {
  it('gives every noun to one feature, by the name the command gives it', () => {
    for (const noun of NOUNS.values()) expect(ownersOf('commands', noun), noun).toHaveLength(1);
  });

  it('gives every tool to one feature, by its first word', () => {
    for (const tool of DASHBOARD_TOOLS) expect(ownersOf('commands', tool.words[0]), tool.name).toHaveLength(1);
  });

  it('names only words the command or a tool has', () => {
    const words = new Set<string>([...NOUNS.values(), ...DASHBOARD_TOOLS.map((tool) => tool.words[0])]);
    for (const feature of Object.values(FEATURES) as Feature[]) for (const word of feature.commands ?? []) expect(words, word).toContain(word);
  });
});

describe('the project a door asks about', () => {
  it('is one for the manager, by whichever of its names, and the folder as given for a project', () => {
    for (const name of [MANAGER_PROJECT.path, MANAGER_BROWSER_PATH, MANAGER_FOLDER]) expect(askedProject(name), name).toBe(MANAGER_PROJECT.path);
    for (const name of ['/work/api', '/work/manager', null]) expect(askedProject(name)).toBe(name);
  });
});

// Each door asked with a feature off: it reads the list.
describe('a feature turned off', () => {
  it('has its noun refused in one line, for that project alone', () => {
    off.add('browser');
    const refused = { kind: 'refused', message: 'the browser is turned off for this project' };
    expect(routeDashboardCommand(['browser', 'tabs'], '/work/api')).toEqual(refused);
    expect(routeDashboardCommand(['browser', '--help'], '/work/api')).toEqual(refused);
    expect(routeDashboardCommand(['browser', 'tabs'], PROJECT_WITH_ALL)).toMatchObject({ kind: 'program', noun: 'browser' });
    expect(routeDashboardCommand(['board', 'list'], '/work/api')).toMatchObject({ kind: 'program', noun: 'board' });
  });

  it('is refused in words that fit its name, and names no project outside one', () => {
    off.add('jobs').add('browser');
    expect(routeDashboardCommand(['job', 'list'], '/work/api')).toEqual({ kind: 'refused', message: 'the jobs are turned off for this project' });
    expect(routeDashboardCommand(['browser', 'tabs'], null)).toEqual({ kind: 'refused', message: 'the browser is turned off' });
  });

  it('has no line in the usage', () => {
    off.add('browser');
    const usage = routeDashboardCommand([], '/work/api') as { text: string };
    expect(usage.text).not.toContain('dashboard browser <command>');
    expect(usage.text).toContain('dashboard board <command>');
    expect(usage.text).toContain('dashboard --version');
  });

  it('has its tools left out of the list a session reads', async () => {
    off.add('browser');
    const answer = await answerLine(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), 'v', () => Promise.reject(new Error('not called')), '/work/api') as { result: { tools: { name: string }[] } };
    const names = answer.result.tools.map((tool) => tool.name);
    expect(names).toEqual(DASHBOARD_TOOLS.map((tool) => tool.name).filter((name) => !name.startsWith('browser_')));
  });

  it('has its skill hidden from a session of that project, beside what a worker has off already', () => {
    const settings = { skillOverrides: { extra: 'off' as const } };
    expect(hidingSkills(settings, '/work/api')).toBe(settings);
    off.add('browser');
    expect(hidingSkills(settings, '/work/api')).toEqual({ skillOverrides: { extra: 'off', 'dashboard-browser': 'off' } });
    expect(hidingSkills(settings, PROJECT_WITH_ALL)).toBe(settings);
  });

  it('has what its timers call skipped, until it is on again', () => {
    const run = vi.fn();
    const tick = whileOn('stalls', run);
    off.add('workers');
    tick();
    expect(run).not.toHaveBeenCalled();
    off.clear();
    tick();
    expect(run).toHaveBeenCalledOnce();
  });

  it('has its part left out of what agents are told', () => {
    const told = () => [serverInstructions('/work/api'), workerInstructions('/work/api', '/work/api'), mainPrompt('/work/api')];
    for (const text of told()) expect(text).toContain('ToolSearch call: select:mcp__dashboard__browser_open');
    const whole = mainPrompt('/work/api');
    off.add('browser');
    for (const text of told()) expect(text).not.toMatch(/browser|ToolSearch/i);
    for (const words of [[], ['mcp', '--help']]) expect((routeDashboardCommand(words, '/work/api') as { text: string }).text, words.join(' ')).not.toMatch(/browser/i);
    off.add('board').add('workers').add('jobs').add('usage');
    const bare = mainPrompt('/work/api');
    for (const part of ['kanban board is changed only', 'Dispatch rule', 'job run', 'budget --cap <n>']) {
      expect(whole, part).toContain(part);
      expect(bare, part).not.toContain(part);
    }
    expect(bare).toContain('Other projects:');
    for (const part of ['you dispatch', 'worker\'s report', 'pane queue', 'Never poll for a start']) {
      expect(whole, part).toContain(part);
      expect(bare, part).not.toContain(part);
    }
    // Each of these paragraphs is another feature's, with a sentence about workers in it.
    off.clear();
    off.add('workers');
    expect(mainPrompt('/work/api')).toContain('kanban board is changed only');
    for (const part of ['you dispatch', 'Every worker', 'A worker waiting', 'pane queue']) expect(mainPrompt('/work/api'), part).not.toContain(part);
  });
});
