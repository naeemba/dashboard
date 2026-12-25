import net from 'node:net';
import tls from 'node:tls';
import { afterEach, expect, it, vi } from 'vitest';
import type { KeptValue } from '../records/state';
import { answered, type SessionRequest } from '../workers/session-cli';
import { agentLine, type AgentLine } from './agent-line';
import { APP_IS_CLOSED, askOnLine } from './ask-on-line';
import { lineEnd, type LineEnd } from './line-words';

vi.stubGlobal('__BUILD_VERSION__', '3.0.0');

const open: AgentLine[] = [];
afterEach(() => { for (const line of open.splice(0)) line.close(); });

function keptInMemory(): KeptValue {
  let value: unknown;
  return { read: () => value, write: (next) => { value = next; } };
}
function lineOf(kept = keptInMemory(), failed = (error: Error): void => { throw error; }): AgentLine {
  const line = agentLine({
    kept, version: '3.0.0', holds: (session) => ['one', 'two'].includes(session), failed,
    answer: async (session, { args }) => answered(`${session} asked ${args.join(' ')}`),
  });
  open.push(line);
  return line;
}
async function endOf(line: AgentLine, session: string): Promise<LineEnd> {
  const end = lineEnd((await line.for(session))?.words);
  if (end === null) throw new Error('the words do not read');
  return end;
}
const request: SessionRequest = { directory: '/work', args: ['list'], version: '3.0.0' };

it('answers as the session whose secret it is', async () => {
  const line = lineOf();
  expect(await askOnLine(await endOf(line, 'one'), request, undefined)).toEqual(answered('one asked list'));
  expect(await askOnLine(await endOf(line, 'two'), request, undefined)).toEqual(answered('two asked list'));
});

it('answers nobody with the secret of another session, or of one no agent has', async () => {
  const line = lineOf();
  const [one, two, ended] = await Promise.all(['one', 'two', 'ended'].map((session) => endOf(line, session)));
  for (const end of [{ ...one, session: 'two' }, { ...two, secret: Buffer.alloc(32) }, ended]) {
    expect(await askOnLine(end, request, undefined)).toMatchObject({ ok: false });
  }
});

it('keeps its port and its secrets for the next launch', async () => {
  const kept = keptInMemory();
  const first = lineOf(kept);
  const end = await endOf(first, 'one');
  first.close();
  expect(await askOnLine(end, request, undefined)).toEqual({ ok: false, output: APP_IS_CLOSED });
  lineOf(kept);
  await vi.waitFor(async () => expect(await askOnLine(end, request, undefined)).toEqual(answered('one asked list')));
});

it('listens elsewhere when another program took its port, and that one learns nothing', async () => {
  const kept = keptInMemory();
  const first = lineOf(kept);
  const end = await endOf(first, 'one');
  first.close();
  const heard: Buffer[] = [];
  const taker = net.createServer((socket) => socket.on('data', (chunk) => {
    heard.push(chunk);
    socket.destroy();
  }).on('error', () => undefined));
  await new Promise<void>((resolve) => { taker.listen(end.port, '127.0.0.1', resolve); });
  expect((await endOf(lineOf(kept), 'one')).port).not.toBe(end.port);
  expect(await askOnLine(end, request, undefined)).toMatchObject({ ok: false });
  expect(heard.length).toBeGreaterThan(0);
  expect(Buffer.concat(heard).includes(end.secret)).toBe(false);
  expect(Buffer.concat(heard).toString()).not.toContain('list');
  taker.close();
});

it('says so when it fails on the port it kept, and goes on', async () => {
  const kept = keptInMemory();
  const first = lineOf(kept);
  await first.for('one');
  first.close();
  const made = vi.spyOn(tls, 'createServer');
  const failures: Error[] = [];
  const line = lineOf(kept, (error) => { failures.push(error); });
  const end = await endOf(line, 'one');
  const error = new Error('too many open files');
  (made.mock.results[0].value as tls.Server).emit('error', error);
  made.mockRestore();
  expect(failures).toEqual([error]);
  expect(await askOnLine(end, request, undefined)).toEqual(answered('one asked list'));
});

it('takes no request without the handshake', async () => {
  const { port } = await endOf(lineOf(), 'one');
  const said = await new Promise<string>((resolve) => {
    const socket = net.connect(port, '127.0.0.1', () => socket.write(`${JSON.stringify(request)}\n`));
    let text = '';
    socket.on('data', (chunk) => { text += chunk.toString('latin1'); }).on('error', () => undefined).on('close', () => resolve(text));
  });
  expect(said).not.toContain('asked');
  await expect(new Promise((resolve, reject) => { tls.connect({ port, host: '127.0.0.1' }, () => resolve('open')).on('error', reject); })).rejects.toThrow(/handshake failure/);
});
