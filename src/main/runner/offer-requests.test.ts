import { afterEach, expect, it, vi } from 'vitest';
import { claude } from '../agents/recipes/claude';
import type { SessionReply } from '../workers/session-cli';
import { askNeverStarting } from '../workers/session-socket';
import { askAppFor, offerRequests } from './offer-requests';

vi.mock('../workers/session-socket', () => ({ askNeverStarting: vi.fn() }));
afterEach(() => { vi.mocked(askNeverStarting).mockReset(); });

const OFFER = { models: ['large'], efforts: null, usedUp: null };

it('the command\'s question reaches the app\'s own asking, and its answer comes back', async () => {
  const asked: unknown[] = [];
  const answer = offerRequests((recipe, ...question) => { asked.push([recipe.id, ...question]); return Promise.resolve(OFFER); }, () => Promise.resolve({ ok: true, output: 'not mine' }));
  vi.mocked(askNeverStarting).mockImplementation((args, directory) => answer({ args, directory }));
  expect(await askAppFor(claude, 'large', { internet: ['example.com'] })).toEqual(OFFER);
  expect(asked).toEqual([['claude', 'large', { internet: ['example.com'] }]]);
  expect(await answer({ directory: '/', args: ['other'] })).toEqual({ ok: true, output: 'not mine' });
  for (const args of [['nobody', '{"model":null,"sandbox":{}}'], ['claude', '{"model":1,"sandbox":{}}'], ['claude', '{"model":null}'], ['claude']]) {
    expect(await answer({ directory: '/', args: ['agent-offer', ...args] }), args.join(' ')).toMatchObject({ ok: false });
  }
});

it.each<[string, SessionReply]>([
  ['no app is there', { ok: false, output: 'Dashboard is not running' }], ['the answer does not read', { ok: true, output: '{' }],
])('an agent is refused with the reason when %s', async (_, reply) => {
  vi.mocked(askNeverStarting).mockResolvedValue(reply);
  expect(await askAppFor(claude, null, {})).toEqual({ refused: expect.stringMatching(/^Claude was .*what it has/) as string });
});
