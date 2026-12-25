import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { temporaryFolder } from '../../testing/temporary-folder';
import type { AgentRecipe } from '../recipes/recipe';
import { agentOffer } from './agent-offer';
import { readChoices } from './profile';
import { startChoice } from './start-choice';

// The stand-in agent as a real process, found and started the way an installed one is.
const STAND_IN = fileURLToPath(new URL('../../testing/stand-in-agent.ts', import.meta.url));
const standIn = (variables: Record<string, string>, version = 2, greeting: string[] = []): AgentRecipe => ({
  id: 'stand-in', name: 'Stand-in', program: path.basename(process.execPath), arguments: [STAND_IN, String(version), ...greeting], package: 'stand-in',
  tested: { version: '1', protocol: 2 }, signIn: { arguments: [] }, folders: [], closed: [], variables, sessionVariables: { marker: 'STAND_IN_SESSION', names: /^STAND_IN_SESSION/ }, asks: true, needsModel: false, options: { mode: 'default' }, innerFenceOff: {},
});
const missing: AgentRecipe = { ...standIn({}), id: 'missing', name: 'Missing', program: 'no-such-agent' };
const place = { searchPath: path.dirname(process.execPath), folder: path.join(temporaryFolder('agent-offer-'), 'empty') };

const MODELS = { STAND_IN_MODELS: 'small,large', STAND_IN_SIGN_IN: 'authenticated' };

describe('what an agent says it has before a start', () => {
  it.each([1, 2])('is its models, and the efforts of the model asked about, in version %i', async (version) => {
    expect(await agentOffer(standIn(MODELS, version), null, place)).toEqual({ models: ['small', 'large'], efforts: null, usedUp: null });
    expect(await agentOffer(standIn(MODELS, version), 'large', place)).toEqual({ models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null });
  });

  it('is no model for one that has no such choice, nor for one it does not have', async () => {
    expect(await agentOffer(standIn({}), 'large', place)).toEqual({ models: null, efforts: null, usedUp: null });
    expect(await agentOffer(standIn(MODELS), 'huge', place)).toMatchObject({ models: ['small', 'large'] });
  });

  it('is the limit of its account that is used up', async () => {
    expect(await agentOffer(standIn({ ...MODELS, STAND_IN_LIMIT: 'exhausted' }), null, place)).toMatchObject({ usedUp: 'Plan' });
  });

  it('is refused by one that is not installed, not signed in, ends at once or says nothing', async () => {
    expect(await agentOffer(missing, null, place)).toEqual({ refused: expect.stringContaining('Missing is not installed: there is no no-such-agent') });
    expect(await agentOffer(standIn({ STAND_IN_SIGN_IN: 'unauthenticated' }), null, place)).toEqual({ refused: 'Stand-in is not signed in' });
    expect(await agentOffer({ ...standIn({}), arguments: ['--no-such-flag'] }, null, place)).toEqual({ refused: expect.stringContaining('Stand-in cannot start: The agent ended') });
    expect(await agentOffer(standIn({}, 2, ['silent']), null, { ...place, patienceMs: 300 })).toEqual({ refused: 'Stand-in did not say what it has in 0.3 s' });
  });

  it('leaves no pipe open to a program the agent left running', async () => {
    const pipes = (): number => process.getActiveResourcesInfo().filter((name) => name === 'PipeWrap').length;
    const before = pipes();
    const leaving = `require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 8000)'], { stdio: 'inherit' }).on('spawn', () => process.exit(3))`;
    expect(await agentOffer({ ...standIn({}), arguments: ['-e', leaving] }, null, place)).toEqual({ refused: expect.stringContaining('Stand-in cannot start') });
    await expect.poll(pipes).toBeLessThanOrEqual(before);
  });

  it('is refused on Windows for a program npm put there, which cannot be started', async () => {
    const searchPath = temporaryFolder('agent-offer-npm-');
    writeFileSync(path.join(searchPath, 'no-such-agent'), '', { mode: 0o755 });
    expect(await agentOffer(missing, null, { ...place, searchPath, platform: 'win32' })).toEqual({ refused: 'Missing cannot start: agents installed with npm are not supported on Windows yet' });
  });

  it('gives the agent none of the variables of a session it was asked from', async () => {
    const show = 'process.stderr.write(Object.keys(process.env).filter((name) => /^(CLAUDE_CODE|DASHBOARD|ELECTRON)_OFFER/.test(name)).join() || "none"); process.exit(3)';
    vi.stubEnv('CLAUDECODE', '1');
    for (const owner of ['CLAUDE_CODE', 'DASHBOARD', 'ELECTRON']) vi.stubEnv(`${owner}_OFFER`, 'x');
    const answer = await agentOffer({ ...standIn({}), arguments: ['-e', show] }, null, place);
    vi.unstubAllEnvs();
    expect(answer).toEqual({ refused: expect.stringMatching(/: none\)$/) });
  });

  // An agent may open a session only for who is signed in, and not say so before.
  it('is refused by one whose session needs a sign-in', async () => {
    expect(await agentOffer(standIn({ STAND_IN_SIGN_IN: 'needed' }), null, place)).toEqual({ refused: 'Stand-in is not signed in' });
  });
});

it('a machine without the first agent uses the next one for every purpose', async () => {
  const agents = [missing, standIn(MODELS)].map((recipe) => ({ ...recipe, offer: (model: string | null) => agentOffer(recipe, model, place) }));
  const ports = { agents, noSandbox: null };
  const none = { project: null, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) };
  for (const purpose of ['main', 'manager', 'worker']) expect(await startChoice({ purpose }, none, ports)).toMatchObject({ profile: { agent: 'stand-in' } });
});
