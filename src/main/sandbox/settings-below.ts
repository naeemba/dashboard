import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { followed } from '../app/real-path';
import { entryOf } from './last-shown';
import { statsOf } from './ordinary-file';
import type { SettingsPath } from './sandbox-request';
import type { SettingsBelow } from './sandbox-rules';
import { readBehind, type FilesBehind, type Reach } from './settings-behind';
import { readsIn, toBehind, type Behind } from './settings-links';

// The settings of agents in the folders below the project's own: an agent the person starts in `packages/api`
// reads `packages/api/opencode.json`, and a command in it runs. No mount closes a file that is not there yet, in
// any folder there may be, so what changed is told (sandbox-decision-13).

// Of folders, of links and of settings, each by itself: many of one must not hide the others near the top.
export const MOST_OF_EACH = 20_000;
// Nobody starts an agent in them, and packages come with settings of their own.
const PASSED_OVER = new Set(['.git', 'node_modules']);

// The nearest folders first, as those are where an agent is started. `places` has what may be read there, and
// each folder that cannot be listed.
async function placesBelow({ folder: top, settings }: SettingsBelow, { isHeld, isOut, targetOf }: Reach): Promise<{ places: string[]; isTooMuch: boolean }> {
  // A Mac takes `.MCP.json` for `.mcp.json`.
  const byName = new Map(settings.map((one) => [one.path.toLowerCase(), one]));
  const readsAt = (place: string, made: SettingsPath): string[] => readsIn({ path: place, made });
  const places: string[] = [];
  // A set, as a link can lead to one that is here already.
  const folders = new Set([top]);
  let [links, isTooMuch] = [0, false];
  const add = (folder: string): void => {
    if (folders.size < MOST_OF_EACH) folders.add(folder);
    else isTooMuch ||= !folders.has(folder);
  };
  // Also those added on the way.
  for (const folder of folders) {
    if (places.length > MOST_OF_EACH) return { places, isTooMuch: true };
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => null);
    if (entries === null) {
      const stats = statsOf(folder);
      // Gone just now, or a container's data, which the agent cannot open or close either.
      if (stats === undefined || (stats !== null && stats.uid !== process.getuid?.())) continue;
      // Closed to a listing alone, a file in it is still read by its name.
      places.push(folder, ...settings.flatMap((one) => readsAt(path.join(folder, one.path), one)).filter(statsOf));
      continue;
    }
    for (const entry of entries) {
      const found = byName.get(entry.name.toLowerCase());
      const isFolder = entry.isDirectory() && !PASSED_OVER.has(entry.name);
      const place = path.join(folder, entry.name);
      if (found === undefined && entry.isSymbolicLink() && !PASSED_OVER.has(entry.name)) {
        if (links === MOST_OF_EACH) {
          isTooMuch = true;
          continue;
        }
        links += 1;
        // Following one awaits nothing, and a folder can have thousands.
        await setImmediate();
        // An agent started in it stands where it leads, which can be a package's folder or outside the project.
        const end = followed(place, targetOf).place;
        if (isOut(end) && statsOf(end)?.isDirectory()) add(end);
        continue;
      }
      if (found === undefined && !isFolder) continue;
      if (isHeld(place)) continue;
      // Each is followed from the root down, and most are not there. Behind a link that alone is news.
      if (found !== undefined) places.push(...readsAt(place, found).filter((one) => !isFolder || statsOf(one) !== undefined));
      if (isFolder) add(place);
    }
  }
  return { places, isTooMuch };
}

// `known`: what was told before. That is looked at wherever it is now, or what is past the limit would count as gone.
export async function readBelow(below: SettingsBelow, top: string, reach: Reach, known: FilesBehind): Promise<Behind> {
  const { folder } = below;
  const { places, isTooMuch } = await placesBelow(below, reach);
  const before = Object.values(known).filter((file) => !file.isClosedFolder).flatMap((file) => file.foundBy);
  const found = await readBehind(folder, [...new Set([...before, ...places])], top, reach) ?? { files: {}, order: [], leadsOut: false };
  if (isTooMuch) {
    found.files[folder] = { is: `a folder with more than ${MOST_OF_EACH} folders, links or settings in it, so a change past the nearest ${MOST_OF_EACH} of each is not told`, isClosedFolder: true, foundBy: [folder] };
    found.order = [folder, ...found.order.filter((name) => name !== folder)];
  }
  return {
    ...toBehind(found, `An agent started in a folder below ${folder} reads the settings there, and they can name commands.`),
    wasCutShort: entryOf(known, folder) !== undefined,
  };
}
