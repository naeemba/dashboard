import path from 'node:path';
import { readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import type { HookFiles } from './hook-files';
import type { SubmoduleState } from './planted-in-git';
import type { HeldLink } from './settings-links';

// What a turn check compares with: what the person was last shown, or what was there before any agent
// ran. In the runner's own folder, which no agent sees, and not in the app's database: a turn also ends
// while the app is closed, and only the app writes there (sandbox-decision-4).
//
// ponytail: two runners that write in the same instant (an update, while the old one finishes) can lose an
// entry. The person is then shown something twice, or a link that a killed runner left is not put back; a
// lock file if that is ever seen.

type Repository = {
  // Each state of each hook that was shown in any of its working trees, or was there before: a rebase
  // brings a hook the person has seen in one tree to all the others.
  hooks: Record<string, string[]>;
  // The links in its git folder, with where each leads, and the folders there that cannot be opened.
  links: Record<string, string>;
};
type WorkingTree = { hooks: HookFiles; submodules: Record<string, SubmoduleState> };

export type LastShown = {
  // By git folder, and by top folder.
  repositories: Record<string, Repository>;
  workingTrees: Record<string, WorkingTree>;
  // Only while an agent runs that could swap them.
  heldLinks: HeldLink[];
};

const fileIn = (recordsFolder: string): string => path.join(recordsFolder, 'last-shown.json');

const shownIn = (text: string | null): LastShown =>
  (text === null ? { repositories: {}, workingTrees: {}, heldLinks: [] } : JSON.parse(text) as LastShown);
export const readLastShown = (recordsFolder: string): LastShown => shownIn(readText(fileIn(recordsFolder)));

// Reads, changes and writes with nothing awaited between, so two checks of one runner lose nothing.
// Nothing is written when `change` throws, or changed nothing.
export function changeLastShown<Answer>(recordsFolder: string, change: (shown: LastShown) => Answer): Answer {
  const before = readText(fileIn(recordsFolder));
  const shown = shownIn(before);
  const answer = change(shown);
  const after = JSON.stringify(shown);
  if (after !== before) replaceFile(fileIn(recordsFolder), after, 0o600);
  return answer;
}

// A file's name can be `constructor`, which every object has.
export const entryOf = <Value>(record: Record<string, Value>, name: string): Value | undefined => (Object.hasOwn(record, name) ? record[name] : undefined);
