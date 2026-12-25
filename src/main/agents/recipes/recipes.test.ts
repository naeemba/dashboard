import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../../testing/source-files';
import type { Refused } from '../../../shared/app/bridge';
import { readChoices } from '../profiles/profile';
import { startChoice, type StartChoice } from '../profiles/start-choice';
import { opencode } from './opencode';
import { RECIPES } from './recipes';

const READY = { models: null, efforts: null, usedUp: null };

describe('the agent of a start that nothing names one for', () => {
  const chosen = async (absent: string[]): Promise<StartChoice | Refused> => {
    const agents = RECIPES.map((recipe) => ({ ...recipe, offer: () => Promise.resolve(absent.includes(recipe.id) ? { refused: 'not there' } : READY) }));
    const nothing = { project: null, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) };
    return startChoice({ purpose: 'worker' }, nothing, { agents, noSandbox: null });
  };

  it('is Claude, and never OpenCode on a model nobody chose', async () => {
    expect(await chosen([])).toMatchObject({ profile: { agent: 'claude' } });
    expect(await chosen(['claude'])).toEqual({ refused: expect.stringMatching(/\nnot there\nOpenCode would choose a model by itself/) as string });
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
    expect(files.filter((file) => /auth\.json|credentials\.json|AUTH_CONTENT|API_KEY/i.test(codeOf(file)))).toEqual([]);
  });
});

it('OpenCode asks for whatever its rules do not name, as the last rule that matches counts', () => {
  const rules = JSON.parse(opencode.variables.OPENCODE_PERMISSION) as Record<string, unknown>;
  expect(Object.entries(rules)[0]).toEqual(['*', 'ask']);
  expect(rules).toMatchObject({ task: 'deny' });
  expect(rules).not.toHaveProperty('bash');
  expect(rules).not.toHaveProperty('edit');
});
