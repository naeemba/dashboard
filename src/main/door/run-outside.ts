import { execFile, spawn, type ChildProcess, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import type { Readable, Transform, Writable } from 'node:stream';
import { promisify } from 'node:util';
import { framed, writeTo, type Frame } from './frames';

// A program run outside the sandbox for an agent, with what it says sent to the helper that asked. Each is a
// push, a fetch or a call of `gh` or `glab`: it ends with the helper that asked for it.

export type OutsideRun = { program: string; words: string[]; cwd: string; environment: Record<string, string> };

type Asked = { cwd: string; environment: Record<string, string>; encoding?: BufferEncoding; timeout?: number };
const run = promisify(execFile);
// Every answer is a short one, and an agent can leave a pipe where git reads: that would wait for ever.
const LONGEST_ANSWER_MS = 60_000;
export async function answerOf(program: string, words: string[], { cwd, environment, encoding = 'utf8', timeout = LONGEST_ANSWER_MS }: Asked): Promise<string> {
  const running = run(program, words, { cwd, env: environment, encoding, maxBuffer: 64 * 1024 * 1024, timeout, killSignal: 'SIGKILL' });
  running.child.stdin?.end();
  return (await running).stdout;
}

// The helper at the other end.
export type Caller = {
  incoming: AsyncGenerator<Frame, undefined>;
  outgoing: Writable;
  // Settled when the helper went.
  gone: Promise<void>;
};

// Away from any terminal, so ssh and git ask nothing there and fail instead.
export const startOutside = ({ program, words, cwd, environment }: OutsideRun): ChildProcessWithoutNullStreams =>
  spawn(program, words, { cwd, env: environment, detached: true, stdio: 'pipe' });

// The program and what it started.
export function endOutside({ pid }: Pick<ChildProcess, 'pid'>): void {
  if (pid === undefined) return;
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    // It is gone.
  }
}

// What a program left running can hold its error output open after it ended.
const AFTER_EXIT_MS = 300;

// Sends what the program says and answers its exit code, once the helper has been sent all of it. The output
// is the caller's to send when it wants to look at it first, or goes `through` something on its way.
export async function followed(child: ChildProcess, { outgoing, gone }: Caller, { withOutput = true, through }: { withOutput?: boolean; through?: Transform } = {}): Promise<number> {
  void gone.then(() => endOutside(child));
  // One that ends early closes the pipe: its exit code is the answer.
  child.stdin?.on('error', () => undefined);
  const failed = new Promise<never>((_, reject) => { child.once('error', reject); });
  const send = (from: Readable | null, kind: 'output' | 'error'): Promise<unknown> => {
    if (from === null) return Promise.resolve();
    const pieces = from.pipe(framed(kind));
    pieces.pipe(outgoing, { end: false });
    return Promise.race([once(pieces, 'end'), gone]);
  };
  const said = withOutput ? send(through === undefined || child.stdout === null ? child.stdout : child.stdout.pipe(through), 'output') : undefined;
  const complained = send(child.stderr, 'error');
  const [code] = await Promise.race([once(child, 'exit'), failed]) as [number | null];
  await said;
  await Promise.race([complained, new Promise((resolve) => { setTimeout(resolve, AFTER_EXIT_MS); })]);
  child.stderr?.unpipe();
  return code ?? 1;
}

// Hands the program what comes from the helper, to its end.
export async function feed(child: ChildProcessWithoutNullStreams, incoming: AsyncIterable<Frame>): Promise<void> {
  for await (const { kind, data } of incoming) {
    if (kind === 'input') await writeTo(child.stdin, data);
    if (kind === 'end') child.stdin.end();
  }
}

// Read though nothing more is to come: a helper that went is noticed only by reading.
export function listen({ incoming }: Caller): void {
  const next = (): Promise<void> => incoming.next().then(({ done }) => (done ? undefined : next()));
  next().catch(() => undefined);
}
