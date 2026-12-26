import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { statsOf } from './ordinary-file';
import type { SettingsPath } from './sandbox-request';
import type { SettingsBelow } from './sandbox-rules';
import { readBehind, type FilesBehind, type Reach } from './settings-behind';
import { readsIn, toBehind, type Behind } from './settings-links';

// The settings of agents in the folders below the project's own: an agent the person starts in `packages/api`
// reads `packages/api/opencode.json`, and a command in it runs. No mount closes a file that is not there yet, in
// any folder there may be, so what changed is told (sandbox-decision-13).

export const MOST_FOLDERS = 20_000;
// Nobody starts an agent in them, and packages come with settings of their own.
const PASSED_OVER = new Set(['.git', 'node_modules']);

// The nearest folders first, as those are where an agent is started. `places` has what may be read there, and
// each folder that cannot be listed.
async function placesBelow({ folder: top, settings }: SettingsBelow, isHeld: Reach['isHeld']): Promise<{ places: string[]; isTooMuch: boolean }> {
  // A Mac takes `.MCP.json` for `.mcp.json`.
  const byName = new Map(settings.map((one) => [one.path.toLowerCase(), one]));
  const readsAt = (place: string, made: SettingsPath): string[] => readsIn({ path: place, made });
  const places: string[] = [];
  const folders = [top];
  // Also those added on the way.
  for (const folder of folders) {
    if (folders.length + places.length > MOST_FOLDERS) return { places, isTooMuch: true };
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
      if (found === undefined && !isFolder) continue;
      const place = path.join(folder, entry.name);
      if (isHeld(place)) continue;
      // Each is followed from the root down, and most are not there. Behind a link that alone is news.
      if (found !== undefined) places.push(...readsAt(place, found).filter((one) => !isFolder || statsOf(one) !== undefined));
      if (isFolder) folders.push(place);
    }
  }
  return { places, isTooMuch: false };
}

// `known`: what was told before. That is looked at wherever it is now, or what is past the limit would count as gone.
export async function readBelow(below: SettingsBelow, top: string, reach: Reach, known: FilesBehind): Promise<Behind> {
  const { folder } = below;
  const { places, isTooMuch } = await placesBelow(below, reach.isHeld);
  const before = Object.values(known).filter((file) => !file.isClosedFolder).flatMap((file) => file.foundBy);
  const found = await readBehind(folder, [...new Set([...before, ...places])], top, reach) ?? { files: {}, order: [], leadsOut: false };
  if (isTooMuch) {
    found.files[folder] = { is: `a folder with more than ${MOST_FOLDERS} folders and settings in it, so a change in those furthest down is not told`, isClosedFolder: true, foundBy: [folder] };
    found.order.unshift(folder);
  }
  return toBehind(found, `An agent started in a folder below ${folder} reads the settings there, and they can name commands.`);
}
