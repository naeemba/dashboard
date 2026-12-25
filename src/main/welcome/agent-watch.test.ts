import { describe, expect, it } from 'vitest';
import type { OfferAnswer } from '../agents/profiles/agent-offer';
import { claude } from '../agents/recipes/claude';
import { opencode } from '../agents/recipes/opencode';
import { agentWatch } from './agent-watch';

const OFFER = { models: null, efforts: null, usedUp: null };
const settled = (): Promise<void> => new Promise((resolve) => { setImmediate(resolve); });

function machine(answers: Record<string, OfferAnswer | Error | undefined>) {
  const at = { now: 0 };
  const asked: string[] = [];
  const watch = agentWatch({
    recipes: [claude, opencode],
    isInstalled: async ({ id }) => id in answers,
    ask: async ({ id }) => {
      asked.push(id);
      const answer = answers[id];
      if (answer instanceof Error) throw answer;
      return answer ?? new Promise<never>(() => undefined);
    },
    now: () => at.now,
  });
  const read = async () => {
    watch.read();
    await settled();
    const agents = watch.read();
    // Its look is over before a test changes the machine.
    await settled();
    return Object.fromEntries(agents.map((agent) => [agent.id, agent]));
  };
  return { at, asked, answers, watch, read };
}

describe('the agents the welcome screen lists', () => {
  it('are looked for at once and answered for later, each with its own commands', async () => {
    const { watch, read } = machine({ claude: undefined });
    expect(watch.read().map(({ state }) => state)).toEqual(['looking', 'looking']);
    expect(await read()).toMatchObject({
      claude: { state: 'looking', signIn: 'claude-agent-acp --cli auth login --claudeai' },
      opencode: { state: 'missing', install: 'npm install -g opencode-ai' },
    });
  });

  it('say they are signed in only where the agent does, and where a model sends the code', async () => {
    const models = ['anthropic/some', 'mine/other'];
    const { read, watch } = machine({ claude: { ...OFFER, signedIn: true }, opencode: { ...OFFER, models, unprotected: 'No namespaces' } });
    expect(await read()).toMatchObject({
      claude: { state: 'ready', isSignedIn: true },
      opencode: { state: 'ready', isSignedIn: false, needsModel: true, models: [{ id: 'anthropic/some', goesTo: 'Sent to Anthropic' }, { id: 'mine/other', goesTo: 'Through mine' }] },
    });
    expect(watch.unprotected()).toBe('No namespaces');
  });

  it('are asked again until they say the person is signed in, and never while one is still answering', async () => {
    const { at, asked, answers, read, watch } = machine({ claude: { refused: 'Claude is not signed in', signedOut: true }, opencode: undefined });
    expect(await read()).toMatchObject({ claude: { state: 'signed-out' }, opencode: { state: 'looking' } });
    expect(watch.unprotected()).toBeNull();
    at.now = 4000;
    await read();
    expect(asked).toEqual(['claude', 'opencode']);
    answers.claude = { ...OFFER, signedIn: true };
    at.now = 6000;
    expect(await read()).toMatchObject({ claude: { state: 'ready' } });
    at.now = 20_000;
    await read();
    expect(asked).toEqual(['claude', 'opencode', 'claude']);
  });

  it('are asked less often once they work, though they never say who is signed in', async () => {
    const { at, asked, read } = machine({ opencode: OFFER });
    for (const now of [0, 6000, 29_000, 31_000]) {
      at.now = now;
      await read();
    }
    expect(asked).toEqual(['opencode', 'opencode']);
  });

  it('are noticed when they come and when they go', async () => {
    const { answers, read } = machine({ opencode: { refused: 'It is too old' } });
    expect(await read()).toMatchObject({ claude: { state: 'missing' }, opencode: { state: 'cannot-start', reason: 'It is too old' } });
    answers.claude = OFFER;
    delete answers.opencode;
    expect(await read()).toMatchObject({ claude: { state: 'ready' }, opencode: { state: 'missing', reason: null } });
  });

  it('stay on looking when the question itself fails', async () => {
    const { read } = machine({ claude: new Error('no runner') });
    expect(await read()).toMatchObject({ claude: { state: 'looking' } });
  });
});
