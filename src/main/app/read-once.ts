// A read run the first time it is asked for and shared by every caller after. A rejected read is shared
// too, for the life of the app: a reader that can fail and should be retried is not one for this.
export function readOnce<T>(read: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined;
  return () => value ??= read();
}
