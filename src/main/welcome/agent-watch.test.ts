import { describe, expect, it } from 'vitest';
import type { OfferAnswer } from '../agents/profiles/agent-offer';
import { antigravity } from '../agents/recipes/antigravity';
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
    await watch.read();
    await settled();
    const agents = await watch.read();
    // Its look is over before a test changes the machine.
    await settled();
    return Object.fromEntries(agents.map((agent) => [agent.id, agent]));
  };
  return { at, asked, answers, watch, read };
}

describe('the agents the welcome screen lists', () => {
  it('are there from the first read and answered for later, each with its own commands', async () => {
    const { watch, read } = machine({ claude: undefined });
    expect((await watch.read()).map(({ state }) => state)).toEqual(['looking', 'missing']);
    expect(await read()).toMatchObject({
      claude: { state: 'looking', signIn: 'claude-agent-acp --cli auth login --claudeai' },
      opencode: { state: 'missing', install: 'npm install -g opencode-ai' },
    });
  });

  it('say of one nobody has tried that it is so, and why its sign-in has to be run', async () => {
    const watch = agentWatch({ recipes: [claude, antigravity], isInstalled: async () => false, ask: () => new Promise<never>(() => undefined), now: () => 0 });
    const { install, signIn: { command, note } } = antigravity;
    expect(await watch.read()).toMatchObject([
      { id: 'claude', isUntried: false, signInNote: null, installNote: claude.installNote },
      { id: 'antigravity', isUntried: true, signIn: command, signInNote: note, install, installNote: null },
    ]);
  });

  it('say they are signed in only where the agent does, and where a model sends the code', async () => {
    const models = ['anthropic/some', 'mine/other', 'plain'];
    const { read } = machine({ claude: { ...OFFER, signedIn: true }, opencode: { ...OFFER, models } });
    expect(await read()).toMatchObject({
      claude: { state: 'ready', isSignedIn: true },
      opencode: { state: 'ready', isSignedIn: false, needsModel: true, models: [{ id: 'anthropic/some', goesTo: 'Sent to Anthropic' }, { id: 'mine/other', goesTo: 'Through mine' }, { id: 'plain', goesTo: '' }] },
    });
  });

  it('are asked again until they say the person is signed in, and never while one is still answering', async () => {
    const { at, asked, answers, read } = machine({ claude: { refused: 'Claude is not signed in', signedOut: true }, opencode: undefined });
    expect(await read()).toMatchObject({ claude: { state: 'signed-out' }, opencode: { state: 'looking' } });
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
