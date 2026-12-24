import { mkdirSync, watch } from 'node:fs';

// How long a burst of events waits: an editor's save is a few, an agent's write one or two.
const SETTLE_MS = 50;

// Tells `changed` once a burst of writes in the folder settles, counting only the names `counts` says
// yes to. The folder is made first: fs.watch refuses one that is not there. A watch that fails later
// (the folder deleted) stops rather than throwing.
export function watchFolder(folder: string, counts: (name: string | null) => boolean, changed: () => void): void {
  mkdirSync(folder, { recursive: true });
  let timer: NodeJS.Timeout | undefined;
  watch(folder, (_event, name) => {
    if (!counts(name)) return;
    clearTimeout(timer);
    timer = setTimeout(changed, SETTLE_MS);
  }).on('error', () => undefined);
}
