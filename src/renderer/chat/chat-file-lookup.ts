import type { ChatFile } from '../../shared/app/bridge';

export type FindFiles = (paths: string[], folder: string | null) => Promise<(ChatFile | null)[]>;
export type Known = (path: string) => ChatFile | null;

// How long main's "no such file" stands: long enough that an entry streaming in does not ask again on
// each delta, short enough that a file written after its path was named links on a later mention.
export const MISSING_FOR = 5000;

// Main's answers for the paths of a Claude screen, asked per path. A found file is kept; a path asked
// about is not asked again while main answers; a path naming no file is asked again after MISSING_FOR,
// or at once when `recheck`: a call drawn with its result may have just written the file it names.
// `answered` gets the answers at once when every path is known, else when main has answered.
export function fileLookup(find: FindFiles, now: () => number = Date.now) {
  const found = new Map<string, ChatFile>();
  const missing = new Map<string, number>();
  const asking = new Map<string, Promise<unknown>>();
  const key = (folder: string | null, path: string): string => `${folder ?? ''}\n${path}`;

  return (paths: readonly string[], folder: string | null, answered: (known: Known) => void, recheck = false): void => {
    const time = now();
    missing.forEach((at, each) => { if (time - at >= MISSING_FOR) missing.delete(each); });
    const unique = [...new Set(paths)];
    if (recheck) unique.forEach((each) => missing.delete(key(folder, each)));
    const asked = unique.filter((each) => [found, missing, asking].every((map) => !map.has(key(folder, each))));
    if (asked.length > 0) {
      const answer = find(asked, folder).then((files) => asked.forEach((each, place) => {
        const file = files[place];
        if (file) found.set(key(folder, each), file);
        else missing.set(key(folder, each), now());
      })).finally(() => asked.forEach((each) => asking.delete(key(folder, each))));
      asked.forEach((each) => asking.set(key(folder, each), answer));
    }
    const known: Known = (path) => found.get(key(folder, path)) ?? null;
    const waits = unique.flatMap((each) => asking.get(key(folder, each)) ?? []);
    if (waits.length === 0) return answered(known);
    Promise.all(waits).then(() => answered(known), () => undefined);
  };
}
