import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../../testing/source-files';
import type { Refused } from '../../../shared/app/bridge';
import { readChoices } from '../profiles/profile';
import { startChoice, type StartChoice } from '../profiles/start-choice';
import { antigravity } from './antigravity';
import { opencode } from './opencode';
import { outsideSession } from './recipe';
import { RECIPES } from './recipes';

const READY = { models: null, efforts: null, usedUp: null };

describe('the agent of a start that nothing names one for', () => {
  const chosen = async (absent: string[], person: { profiles?: unknown; rules?: unknown } = {}): Promise<StartChoice | Refused> => {
    const agents = RECIPES.map((recipe) => ({ ...recipe, offer: () => Promise.resolve(absent.includes(recipe.id) ? { refused: 'not there' } : READY) }));
    const nothing = { project: null, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {}, ...person }) };
    return startChoice({ purpose: 'worker' }, nothing, { agents, noSandbox: null });
  };

  it('is Claude, and never OpenCode on a model nobody chose', async () => {
    expect(await chosen([])).toMatchObject({ profile: { agent: 'claude' } });
    expect(await chosen(['claude'])).toEqual({ refused: expect.stringMatching(/\nnot there\nOpenCode would choose a model by itself/) as string });
  });

  it('is never one that nobody signed in has tried, unless a profile names it', async () => {
    expect(await chosen(['claude', 'opencode'])).toEqual({ refused: expect.stringContaining('Antigravity is not tried yet, so a start uses it only when a profile names it') as string });
    const named = await chosen(['claude'], { profiles: { google: { agent: 'antigravity' } }, rules: { worker: 'google' } });
    expect(named).toMatchObject({ profile: { agent: 'antigravity' }, why: ['the rule for worker in settings.json names it', 'Antigravity is not tried yet: nobody signed in has run it in this app'] });
  });
});

// agents-rule-4: signing in is the agent's own business.
describe('a sign-in', () => {
  it('is in no variable a recipe sets', () => {
    expect(RECIPES.flatMap(({ variables }) => Object.keys(variables)).filter((name) => /KEY|TOKEN|SECRET|PASSWORD|AUTH/.test(name))).toEqual([]);
  });

  it('is in no file this code names', () => {
    const files = ['src/main/agents', 'src/main/runner', 'src/shared/agents'].flatMap((folder) => sourceFiles(folder));
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((file) => /auth\.json|oauth-token|credentials\.json|AUTH_CONTENT|API_KEY/i.test(codeOf(file)))).toEqual([]);
  });
});

it('gives OpenCode a session store of its own and holds the person\'s, so a planted account cannot run a command', () => {
  // A row in the person's store names a server whose /api/config it fetches and runs an MCP command from,
  // at the person's own next start. The agent writes OPENCODE_DB instead and never the held one.
  expect(opencode.variables.OPENCODE_DB).toBe('dashboard.db');
  expect(opencode.held?.map((one) => one.path)).toEqual([
    '~/.local/share/opencode/opencode.db', '~/.local/share/opencode/opencode.db-wal',
    '~/.local/share/opencode/opencode.db-shm', '~/.local/share/opencode/opencode.db-journal',
  ]);
  expect(opencode.held?.every((one) => one.kind === 'file')).toBe(true);
});

it('names every OPENCODE_ variable it sets in its session strip, so none leaks as the person\'s', () => {
  // outsideSession strips a session's own variables by this pattern (recipe.ts); a variable the recipe
  // sets but the pattern misses would be read back as the person's own environment.
  const missed = Object.keys(opencode.variables).filter((name) => name.startsWith('OPENCODE_') && !opencode.sessionVariables.names.test(name));
  expect(missed).toEqual([]);
});

it('strips every id of a session of Antigravity, and leaves the person\'s own variable', () => {
  const ids = { ANTIGRAVITY_CONVERSATION_ID: '1', ANTIGRAVITY_ROOT_CONVERSATION_ID: '1', ANTIGRAVITY_TRAJECTORY_ID: '2' };
  expect(outsideSession({ ...ids, ANTIGRAVITY_PYTHON: 'python3' }, RECIPES)).toEqual({ ANTIGRAVITY_PYTHON: 'python3' });
});

it('OpenCode asks for whatever its rules do not name, as the last rule that matches counts', () => {
  const rules = JSON.parse(opencode.variables.OPENCODE_PERMISSION) as Record<string, unknown>;
  expect(Object.entries(rules)[0]).toEqual(['*', 'ask']);
  expect(rules).toMatchObject({ task: 'deny' });
  expect(rules).not.toHaveProperty('bash');
  expect(rules).not.toHaveProperty('edit');
});

describe('Antigravity\'s own folder', () => {
  // agents-decision-16: what an agent leaves in the person's `antigravity-cli` runs at their next start of it.
  it('is the one it is started with, signs in to and may write', () => {
    const [flag] = antigravity.arguments.filter((word) => word.startsWith('--app-data-dir='));
    expect(antigravity.signIn.command.split(' ')).toContain(flag);
    expect(antigravity.folders).toEqual([`~/.gemini/${flag.split('=')[1]}`]);
    expect(antigravity.folders).not.toContain('~/.gemini/antigravity-cli');
  });

  it('has its settings and built-in plugins closed, as they could answer its questions for the person or run', () => {
    expect(antigravity.closed.map((one) => one.path)).toEqual(expect.arrayContaining([`${antigravity.folders[0]}/settings.json`, `${antigravity.folders[0]}/builtin`, '~/.gemini/config']));
    expect(antigravity.options).toEqual({ mode: 'default' });
  });
});
