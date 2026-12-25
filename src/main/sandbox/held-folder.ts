import { closeSync, constants, existsSync, openSync, readlinkSync } from 'node:fs';

// Runs `work` on a folder that nothing can swap meanwhile, by the name `work` is given for it. An agent
// that still runs can put a link in the folder's place between a check of its path and the use of it, and
// a removal would then happen in the person's own folder. An open folder stays the one it was.
//
// Null when the path is not that folder itself: a link stands on the way, or it is gone. Also where there
// is no `/proc` (a Mac), whose sandbox is untried: nothing is changed there.
export function inHeldFolder<Answer>(folder: string, work: (held: string) => Answer): Answer | null {
  let open: number;
  try {
    open = openSync(folder, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  } catch {
    return null;
  }
  try {
    const held = `/proc/self/fd/${open}`;
    let place: string;
    try {
      place = readlinkSync(held);
    } catch {
      return null;
    }
    return place === folder ? work(held) : null;
  } finally {
    closeSync(open);
  }
}

// Why a link in that folder was not put back, for the person.
export const notHeldReason = (folder: string, canHold = existsSync('/proc/self/fd')): string => (canHold
  ? `${folder} is gone, cannot be opened, or is now reached through a link, so nothing was changed.`
  : 'Dashboard does not put links back on a Mac yet, so make it a link again yourself.');
