// A read run the first time it is asked for and shared by every caller after. A rejected read is shared
// too, for the life of the app: a reader that can fail and should be retried is not one for this.
export function readOnce<T>(read: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined;
  return () => value ??= read();
}

// A read whose answer is kept only once it is ok: a failed one is read again by the next caller, so an
// answer lost while GitHub was away is asked for again when it may be back.
export function readUntilAnswered<T extends { ok: boolean }>(read: () => Promise<T>): () => Promise<T> {
  let kept: T | undefined;
  return async () => {
    if (kept !== undefined) return kept;
    const answer = await read();
    if (answer.ok) kept = answer;
    return answer;
  };
}
