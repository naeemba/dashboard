import { isStale } from '../../shared/app/stale';

// A read run the first time it is asked for and shared by every caller after. A rejected read is shared
// too, for the life of the app: a reader that can fail and should be retried is not one for this.
export function readOnce<T>(read: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined;
  return () => value ??= read();
}

// A read whose answer is kept only once it is ok: a failed one is read again by the next caller, so an
// answer lost while GitHub was away is asked for again when it may be back. Callers that ask while a
// read is under way share it, rather than each starting one.
export function readUntilAnswered<T extends { ok: boolean }>(read: () => Promise<T>): () => Promise<T> {
  let kept: T | undefined;
  let reading: Promise<T> | null = null;
  return () => {
    if (kept !== undefined) return Promise.resolve(kept);
    reading ??= read().then((answer) => {
      if (answer.ok) kept = answer;
      return answer;
    }).finally(() => { reading = null; });
    return reading;
  };
}

// A read whose ok answer is kept, and whose failed one is not waited on twice: only the first caller
// waits (and those asking during its read). After a failure every caller is handed that answer at
// once, and a read is started behind them at most once per `coolDown` milliseconds; an ok one is
// kept from then on. For a read that can take seconds to fail (a login shell's rc that never
// finishes), where waiting on it per caller would be the failure every time.
export function readWithCoolDown<T extends { ok: boolean }>(read: () => Promise<T>, coolDown: number, now: () => number = Date.now): () => Promise<T> {
  let last: T | undefined;
  let reading: Promise<T> | null = null;
  let started = 0;
  const start = (): Promise<T> => {
    started = now();
    reading ??= read().then((answer) => {
      last = answer;
      return answer;
    }).finally(() => { reading = null; });
    return reading;
  };
  return () => {
    if (last === undefined) return reading ?? start();
    if (!last.ok && reading === null && now() - started >= coolDown) void start();
    return Promise.resolve(last);
  };
}

// A read about a key, a project's folder, whose answer is kept for `keepMs` and shared by every caller
// meanwhile. A read that fails or finds nothing (undefined) is not kept, and `forget` drops an answer that turned out wrong.
export function readKept<T>(read: (key: string) => Promise<T>, keepMs: number, now: () => number = Date.now): { of(key: string): Promise<T>; forget(key: string): void } {
  const kept = new Map<string, { answer: Promise<T>; readAt: number }>();
  return {
    of(key) {
      const held = kept.get(key);
      if (held !== undefined && !isStale(held.readAt, now(), keepMs)) return held.answer;
      const entry = { answer: read(key), readAt: now() };
      kept.set(key, entry);
      const drop = (): void => { if (kept.get(key) === entry) kept.delete(key); };
      entry.answer.then((answer) => { if (answer === undefined) drop(); }, drop);
      return entry.answer;
    },
    forget: (key) => { kept.delete(key); },
  };
}
