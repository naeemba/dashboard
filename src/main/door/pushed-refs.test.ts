import { describe, expect, it, vi } from 'vitest';
import { PUSHING_OFF } from './door-protocol';
import type { Frame } from './frames';
import { onlyTo, pushesToFor, pushRefusal } from './pushed-refs';

const [OLD, NEW] = ['0'.repeat(40), 'a'.repeat(40)];
const packet = (line: string): string => (Buffer.byteLength(line) + 4).toString(16).padStart(4, '0') + line;
const update = (reference: string, more = ''): string => packet(`${OLD} ${NEW} ${reference}${more}`);
const CAN = '\0 report-status atomic agent=git/2.52';

async function sent(text: string, size = text.length): Promise<{ passed: string; refused: string[] }> {
  const bytes = Buffer.from(text);
  const refuse = vi.fn();
  const read = vi.fn();
  async function* pieces(): AsyncGenerator<Frame> {
    for (let at = 0; at < bytes.length; at += size) yield { kind: 'input', data: bytes.subarray(at, at + size) };
    yield { kind: 'end', data: Buffer.alloc(0) };
    read();
  }
  const passed = await Array.fromAsync(onlyTo({ ownBranch: 'café' }, pieces(), refuse));
  // To the end, refused or not: the connection has to stay open for the reply.
  expect(read).toHaveBeenCalledOnce();
  return { passed: Buffer.concat(passed.map(({ data }) => data)).toString(), refused: refuse.mock.calls.map(([why]) => String(why)) };
}

describe('a push over ssh', () => {
  it('passes as it is to the worker\'s own branch, however it was cut', async () => {
    const push = `${packet(`shallow ${NEW}`)}${update('refs/heads/café', CAN)}0000PACK 0009 ${update('refs/heads/main')}`;
    for (const size of [1, 3, 1000]) expect(await sent(push, size)).toEqual({ passed: push, refused: [] });
    expect(await sent('0000')).toEqual({ passed: '0000', refused: [] });
  });

  it('passes and is refused the same in a repository with SHA-256 hashes', async () => {
    const [old, next] = ['0'.repeat(64), 'a'.repeat(64)];
    const own = `${packet(`shallow ${next}`)}${packet(`${old} ${next} refs/heads/café${CAN}`)}`;
    expect(await sent(`${own}0000PACK`)).toEqual({ passed: `${own}0000PACK`, refused: [] });
    expect(await sent(`${own}${packet(`${old} ${next} refs/heads/main`)}0000PACK`)).toEqual({ passed: own, refused: [expect.stringContaining('and not to refs/heads/main.')] });
  });

  it('is never whole for the server once one of its references is refused', async () => {
    const own = update('refs/heads/café', CAN);
    for (const reference of ['refs/heads/main', 'refs/heads/cafe', 'refs/heads/café ', 'refs/heads/café/x', 'heads/café', 'refs/tags/café', 'refs/for/café']) {
      const { passed, refused } = await sent(`${own}${update(reference)}0000PACK`, 7);
      expect(passed).toBe(own);
      expect(refused).toEqual([expect.stringContaining(`and not to ${reference}.`)]);
    }
  });

  it.each([
    ['a signed one', `${packet('push-cert\0 atomic\n')}${packet('certificate version 0.1\n')}0000`, '--no-signed'],
    ['a line of another form', `${packet('hello')}0000`, 'no push as git sends one'],
    ['two lines in one packet', `${update(`refs/heads/café\n${OLD} ${NEW} refs/heads/main`)}0000`, 'no push as git sends one'],
    ['a second line behind what git can do', `${update('refs/heads/café', `${CAN}\n${OLD} ${NEW} refs/heads/main`)}0000`, 'no push as git sends one'],
    ['another end than git\'s', `0001${update('refs/heads/main')}0000`, 'no push as git sends one'],
    ['a length that is none', `zzzz${update('refs/heads/main')}0000`, 'no push as git sends one'],
    ['an empty packet', '00040000', 'no push as git sends one'],
  ])('is refused as %s', async (_what, push, why) => {
    expect(await sent(push)).toEqual({ passed: '', refused: [expect.stringContaining(why)] });
  });

  it('brings the server nothing of a packet that never came whole', async () => {
    expect(await sent(update('refs/heads/café').slice(0, -1))).toEqual({ passed: '', refused: [] });
  });
});

it('goes to any branch for main and the manager, to one for a worker, and nowhere with pushing off', () => {
  for (const role of ['main', 'manager'] as const) expect(pushRefusal(pushesToFor(role, true, 'main'), 'refs/tags/v1')).toBeNull();
  expect(pushRefusal(pushesToFor('worker', true, 'one'), 'refs/heads/one')).toBeNull();
  expect(pushRefusal(pushesToFor('worker', true, null), 'refs/heads/null')).toContain('started on none');
  for (const role of ['main', 'worker'] as const) expect(pushRefusal(pushesToFor(role, false, 'one'), 'refs/heads/one')).toBe(PUSHING_OFF);
});
