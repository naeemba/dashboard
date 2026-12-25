import { existsSync } from 'node:fs';
import path from 'node:path';
import { followed, linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import type { ClosedPath } from './sandbox-rules';
import { readBehind, type Reach } from './settings-behind';
import { readsIn, tellBehind, toBehind, type Behind, type Found } from './settings-links';

// The links in a closed settings folder. No agent can swap one, but it can write what one leads to where that
// is open: what is there before the agent runs is known, and each later change is told (sandbox-decision-8).

type WatchOptions = {
  settingsFolders: ClosedPath[];
  closed: ClosedPath[];
  mayWrite: string[];
  // The held ones (settings-links.ts), as another agent can have swapped one already.
  links: { path: string; target: string }[];
  // The working tree's, from which files are named.
  top: string | undefined;
};
// `links`: those on the way to the folder. With one of them replaced, the folder is another one.
type WatchedFolder = { links: string[]; look: (tell: (found: Found) => boolean) => Promise<void> };

function reachOf(closed: ClosedPath[], mayWrite: string[]): Reach {
  // One that is not made is no mount: a link to git's folder, which stays open.
  const held = [...new Set(closed.filter((one) => one.made !== undefined).flatMap((one) => [one.path, realPlace(one.path)]))];
  const open = mayWrite.map(realPlace);
  // Asked for each file, with nothing awaited between: `isInside` took a tenth of a second for a thousand.
  const isHeld = (place: string): boolean => held.some((folder) => place === folder || place.startsWith(`${folder}${path.sep}`));
  return { isHeld, isOut: (place) => !isHeld(place) && open.some((folder) => isInside(place, folder)) };
}

export async function watchSettingsFolders({ settingsFolders, closed, mayWrite, links, top }: WatchOptions): Promise<{ notes: string[]; watched: WatchedFolder[] }> {
  const reach = reachOf([...closed, ...settingsFolders], mayWrite);
  const targets = new Map(links.map((link) => [link.path, link.target]));
  const notes: string[] = [];
  const watched: WatchedFolder[] = [];
  for (const settings of settingsFolders) {
    const folder = settings.path;
    const readNow = async (): Promise<Behind> => {
      const behind = await readBehind(folder, readsIn(settings), top ?? folder, reach);
      // Compared all the same, or a link made to lead nowhere would hide what changed.
      if (behind === null) return { files: {}, order: [], where: `Links in ${folder} led to what the agent can write.` };
      return toBehind(behind, `The agent can write what links in ${folder} lead to.`);
    };
    const first = await readNow();
    if (Object.values(first.files).some((file) => file.isClosedFolder)) notes.push(first.where);
    let before = first.files;
    watched.push({
      links: followed(folder, (file) => targets.get(file) ?? linkTarget(file)).links,
      async look(tell) {
        // It went with its working tree.
        if (top !== undefined && isInside(folder, top) && !existsSync(top)) return;
        before = tellBehind(`What links in ${folder} lead to changed`, await readNow(), before, tell);
      },
    });
  }
  return { notes, watched };
}
