import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { temporaryFolder } from '../../testing/temporary-folder';
import { agentOffer, type OfferAnswer, type OfferQuestion } from './agent-offer';

// The stand-in agent as a real process. How the runner starts and stops one is in runner.test.ts.
const STAND_IN = fileURLToPath(new URL('../../testing/stand-in-agent.ts', import.meta.url));
const folder = temporaryFolder('agent-offer-');
const children: ChildProcessWithoutNullStreams[] = [];
afterAll(() => { for (const child of children) child.kill('SIGKILL'); });

function offerOf(variables: Record<string, string>, { model = null, words = ['2'], program = [STAND_IN, ...words], patienceMs, signIn = { command: 'stand-in login' } }: { signIn?: OfferQuestion['signIn']; model?: string | null; words?: string[]; program?: string[]; patienceMs?: number } = {}): Promise<OfferAnswer> {
  const child = spawn(process.execPath, program, { env: { ...process.env, ...variables } });
  children.push(child);
  return agentOffer(child, { name: 'Stand-in', signIn, model, options: { mode: 'default' }, meta: {} }, folder, patienceMs);
}

const MODELS = { STAND_IN_MODELS: 'small,large', STAND_IN_SIGN_IN: 'authenticated' };

describe('what an agent says it has before a start', { concurrent: true }, () => {
  it.each(['1', '2'])('is its models, and the efforts of the model asked about, in version %s', async (version) => {
    expect(await offerOf(MODELS, { words: [version] })).toEqual({ models: ['small', 'large'], efforts: null, usedUp: null, signedIn: true });
    expect(await offerOf(MODELS, { words: [version], model: 'large' })).toEqual({ models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null, signedIn: true });
  });

  it('is no model for one that has no such choice, nor for one it does not have', async () => {
    expect(await offerOf({}, { model: 'large' })).toEqual({ models: null, efforts: null, usedUp: null });
    expect(await offerOf(MODELS, { model: 'huge' })).toMatchObject({ models: ['small', 'large'] });
  });

  it('is the limit of its account that is used up', async () => {
    expect(await offerOf({ ...MODELS, STAND_IN_LIMIT: 'exhausted' })).toMatchObject({ usedUp: 'Plan' });
  });

  it('is refused by one that is not signed in, ends at once or says nothing', async () => {
    expect(await offerOf({ STAND_IN_SIGN_IN: 'unauthenticated' })).toEqual({ refused: 'Stand-in is not signed in. Run this in a terminal: stand-in login', signedOut: true });
    expect(await offerOf({}, { program: ['--no-such-flag'] })).toEqual({ refused: expect.stringContaining('Stand-in cannot start: The agent ended') as string });
    expect(await offerOf({}, { words: ['2', 'silent'], patienceMs: 300 })).toEqual({ refused: 'Stand-in did not say what it has in 0.3 s' });
  });

  // An agent may open a session only for who is signed in, and not say so before.
  it('is refused by one whose session needs a sign-in', async () => {
    expect(await offerOf({ STAND_IN_SIGN_IN: 'needed' })).toEqual({ refused: 'Stand-in is not signed in. Run this in a terminal: stand-in login', signedOut: true });
  });

  it('is refused with the reason the agent adds to the protocol\'s words', async () => {
    expect(await offerOf({ STAND_IN_SIGN_IN: 'needed', STAND_IN_REFUSAL: 'Authentication required: provider authentication required' }))
      .toEqual({ refused: 'Stand-in is not signed in (provider authentication required). Run this in a terminal: stand-in login', signedOut: true });
  });

  it('says why, where being signed in elsewhere does not count', async () => {
    const signIn = { command: 'stand-in login --here', note: 'It needs one of its own.' };
    expect(await offerOf({ STAND_IN_SIGN_IN: 'needed' }, { words: ['1'], signIn })).toEqual({ refused: 'Stand-in is not signed in. It needs one of its own. Run this in a terminal: stand-in login --here', signedOut: true });
  });

  // The agent's makers can refuse a person who is signed in, with the same code.
  it.each(['1', '2'])('is refused in the agent\'s own words when no sign-in would mend it, in version %s', async (version) => {
    const words = 'Your account is not eligible: this is not available in your location.';
    expect(await offerOf({ STAND_IN_SIGN_IN: 'needed', STAND_IN_REFUSAL: words }, { words: [version] })).toEqual({ refused: `Stand-in cannot start: ${words}` });
  });
});
