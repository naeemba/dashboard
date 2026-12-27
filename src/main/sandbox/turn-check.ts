import { existsSync } from 'node:fs';
import path from 'node:path';
import { gitMessage } from '../app/git';
import { isInside } from '../panes/shell-directory';
import { namedHooksFolder, submoduleFolders } from './git-facts';
import { changedNames, hookDifference, lineLimit, readHookFiles, stateOf, withHidden, type HookFile, type HookFiles } from './hook-files';
import { changeLastShown, entryOf, readLastShown, type LastShown } from './last-shown';
import { CANNOT_OPEN, isGone, isNewRepository, isSurelyPlanted, linksInGit, removeLink, submoduleState, type ListedFolders, type SubmoduleState } from './planted-in-git';
import type { ClosedPath, GitFacts, SettingsBelow } from './sandbox-rules';
import { watchSettingsFolders } from './settings-folders';
import type { FilesBehind } from './settings-behind';
import { checkLink, holdLinks, tellBehind, type Found } from './settings-links';

// Finds what an agent changed that would run, or write, outside its sandbox, and undoes what is surely not
// the person's (docs/sandbox/README.md#after-each-turn). It asks nothing: what it finds is told once.

type Git = Pick<GitFacts, 'top' | 'shared' | 'own'>;
type CheckOptions = {
  recordsFolder: string;
  // Null for an agent that works in no repository.
  git: Git | null;
  closed: ClosedPath[];
  settingsFolders: ClosedPath[];
  settingsBelow: SettingsBelow | null;
  mayWrite: string[];
  hookNotice: boolean;
};

// Whether what was found is kept for the person. What is not kept is found again, but for what was undone:
// a link put back or removed leaves nothing to find.
type Tell = (found: Found) => boolean;
export type TurnCheck = {
  // What no look can see, from the start on.
  notes: string[];
  // Never rejects: a look that fails is told as well.
  look(tell: Tell): Promise<void>;
  // After the last look: until then another agent's start could take a swapped link for the person's.
  release(): void;
};

const readHooks = async ({ top, shared }: Git): Promise<HookFiles> => readHookFiles(await namedHooksFolder(top), top, shared);

const statesNow = (git: Git, submodules: string[]): Record<string, SubmoduleState> =>
  Object.fromEntries(submodules.map((folder) => [path.relative(git.top, folder), submoduleState(folder, git)]));

// A folder that cannot be opened is never the one that was seen before, as what is in it is not known.
const isSeen = (seen: Record<string, string[]>, name: string, file: HookFile | undefined): boolean =>
  file?.isClosedFolder !== true && entryOf(seen, name)?.includes(stateOf(file)) === true;

// What is there before the first agent of a repository is the person's. In a working tree that comes later
// it is that only when it was seen before: an agent can commit a hook without having it in its own tree,
// and the next worktree is made with it. What is left out here is told at the first look.
function noteFirst(shown: LastShown, git: Git, hooks: HookFiles, submodules: string[]): void {
  for (const places of [shown.repositories, shown.workingTrees]) {
    for (const place of Object.keys(places)) if (!existsSync(place)) delete places[place];
  }
  const isFirst = shown.repositories[git.shared] === undefined;
  const repository = shown.repositories[git.shared] ??= { hooks: {}, links: linksInGit([git.shared]) };
  if (shown.workingTrees[git.top] !== undefined) return;
  if (isFirst) for (const [name, file] of Object.entries(hooks)) noteSeen(repository.hooks, name, stateOf(file));
  shown.workingTrees[git.top] = {
    hooks: isFirst ? hooks : Object.fromEntries(Object.entries(hooks).filter(([name, file]) => isSeen(repository.hooks, name, file))),
    submodules: Object.fromEntries(Object.entries(statesNow(git, submodules)).filter(([, state]) => isFirst || state !== 'own')),
  };
}

function noteSeen(seen: Record<string, string[]>, name: string, state: string): void {
  const states = entryOf(seen, name) ?? [];
  if (!states.includes(state)) seen[name] = [...states, state];
}

function lookAtHooks(shown: LastShown, git: Git, hooks: HookFiles, tell: Tell): void {
  const [repository, tree] = [shown.repositories[git.shared], shown.workingTrees[git.top]];
  const now = withHidden(tree.hooks, hooks);
  const changed = changedNames(tree.hooks, now);
  const unseen = changed.filter((name) => !isSeen(repository.hooks, name, now[name]));
  const isKnown = (name: string): boolean => (entryOf(repository.hooks, name) ?? []).some((state) => state !== stateOf(undefined));
  const limit = lineLimit();
  if (unseen.length > 0 && !tell({
    // Two versions whose content is not shown have the same description.
    stays: JSON.stringify(unseen.map((name) => [name, stateOf(now[name])])),
    title: `The project's own git hooks changed: ${unseen.join(', ')}`,
    description: [`Git runs these with your full rights at your next commit or push in ${git.top}. They changed since you were last shown them.`, ...unseen.map((name) => hookDifference(name, tree.hooks[name], now[name], isKnown(name), limit))].join('\n\n'),
  })) return;
  for (const name of changed) noteSeen(repository.hooks, name, stateOf(now[name]));
  tree.hooks = now;
}

function lookAtSubmodules(shown: LastShown, git: Git, submodules: string[], tell: Tell): void {
  const known = shown.workingTrees[git.top].submodules;
  const now = statesNow(git, submodules);
  const added = Object.keys(now).filter((name) => isNewRepository(entryOf(known, name), now[name]));
  if (added.length > 0 && !tell({
    title: `A git repository was put in the project as a submodule: ${added.join(', ')}`,
    description: `Its own settings can name a command, and git status, git diff or git add in ${git.top} would run it with your full rights. Read them before you use git there:\n${added.map((name) => path.join(name, '.git')).join('\n')}\nWith that .git deleted, nothing of it runs.`,
  })) return;
  for (const name of Object.keys(known)) {
    // One of its own that went is told again when it comes back. A real one goes and comes with a branch.
    if (known[name] === 'own' && !Object.hasOwn(now, name)) delete known[name];
  }
  // One with nothing in it yet is no news, and stays unknown until there is something to tell.
  for (const [name, state] of Object.entries(now)) if (state !== 'absent' || Object.hasOwn(known, name)) known[name] = state;
}

// `tellDone` is for what was undone: that is not found again, so the same once more is another one.
function lookAtLinks(shown: LastShown, git: Git, places: { open: string[]; closed: string[] }, tell: Tell, tellDone: Tell): void {
  const known = shown.repositories[git.shared].links;
  const listed: ListedFolders = new Map();
  for (const [link, target] of Object.entries(known)) if (isGone(link, target, listed)) delete known[link];
  const planted = Object.entries(linksInGit(places.open, places.closed)).filter(([link, target]) => entryOf(known, link) !== target);
  const sure = planted.filter(([link, target]) => target !== CANNOT_OPEN && isSurelyPlanted(link, git));
  const removed = sure.filter(([link, target]) => removeLink(link, target));
  const stuck = sure.filter((each) => !removed.includes(each));
  const unopened = planted.filter(([, target]) => target === CANNOT_OPEN);
  const left = planted.filter((each) => !sure.includes(each) && !unopened.includes(each));
  const lines = (links: [string, string][]): string => links.map(([link, target]) => `${link} led to ${target}`).join('\n');
  if (removed.length > 0) tellDone({
    title: `${removed.length === 1 ? 'A link was' : `${removed.length} links were`} planted in the project's git folder, and removed`,
    description: `Git writes in these files, so your next commit would have written where they led. Git makes them again by itself.\n${lines(removed)}`,
  });
  if (stuck.length > 0 && tell({
    title: `${stuck.length === 1 ? 'A link was' : `${stuck.length} links were`} planted in the project's git folder, and could not be removed`,
    description: `Git writes in these files, so your next commit would write where they lead. Neither you nor git makes such a link: delete it before your next commit. If that fails, make the folder it is in writable first: ${[...new Set(stuck.map(([link]) => path.dirname(link)))].join(', ')}\n${lines(stuck)}`,
  })) for (const [link, target] of stuck) known[link] = target;
  if (left.length > 0 && tell({
    title: `${left.length === 1 ? 'A new link is' : `${left.length} new links are`} in the project's git folder`,
    description: `Git can write where they lead. They were left, since you or a tool of yours may have made them. If not, delete them before your next commit.\n${lines(left)}`,
  })) for (const [link, target] of left) known[link] = target;
  if (unopened.length > 0 && tell({
    title: `${unopened.length === 1 ? 'A folder' : `${unopened.length} folders`} in the project's git folder cannot be opened`,
    description: `Git may still write in it, and through a link that could not be seen. Open it again, and look at what is in it, before your next commit.\n${unopened.map(([folder]) => folder).join('\n')}`,
  })) for (const [folder, target] of unopened) known[folder] = target;
}

export async function turnCheck({ recordsFolder, git, closed, settingsFolders, settingsBelow, mayWrite, hookNotice }: CheckOptions): Promise<TurnCheck> {
  if (git !== null) {
    // Hooks can be large, and nothing of a working tree seen before is noted again.
    const isNew = readLastShown(recordsFolder).workingTrees[git.top] === undefined;
    const [hooks, submodules] = isNew ? await Promise.all([readHooks(git), submoduleFolders(git.top)]) : [{}, []];
    changeLastShown(recordsFolder, (shown) => noteFirst(shown, git, hooks, submodules));
  }
  // What this agent may write of the git folder, as the sandbox has it.
  const places = { open: git === null ? [] : mayWrite.filter((folder) => isInside(folder, git.shared)), closed: closed.map((one) => one.path) };
  const held = await holdLinks(recordsFolder, { closed, mayWrite, git });
  const settings = await watchSettingsFolders({ settingsFolders, below: settingsBelow, closed, mayWrite, links: held.links, top: git?.top }).catch((error: unknown) => {
    held.release();
    throw error;
  });
  // What stays as it is for many turns, by what it is about: told when it is new.
  const told = new Map<string, string>();
  // What was told of behind each link that was left.
  const toldBehind = new Map<string, FilesBehind>();
  const tellNew = (about: string, state: string, found: Found, tell: Tell): void => {
    if (told.get(about) !== state && tell(found)) told.set(about, state);
  };
  // What was told and could not be noted as shown, or it would be told at every look.
  const unsaved = new Set<string>();
  const change = (tell: Tell, work: (shown: LastShown, tell: Tell) => void): void => {
    const said: string[] = [];
    try {
      changeLastShown(recordsFolder, (shown) => work(shown, (found) => {
        const state = found.stays ?? found.description;
        const isKept = unsaved.has(state) || tell(found);
        if (isKept) said.push(state);
        return isKept;
      }));
      for (const each of said) unsaved.delete(each);
    } catch (error: unknown) {
      for (const each of said) unsaved.add(each);
      throw error;
    }
  };
  return {
    notes: settings.notes,
    async look(tell) {
      // By what each says without the random name of a file that could not be written (`replaceFile`).
      const failures = new Map<string, string>();
      // An agent can make any one part fail, which must not keep the others from being looked at.
      const attempt = async (part: () => void | Promise<void>): Promise<void> => {
        try {
          await part();
        } catch (error: unknown) {
          const reason = gitMessage(error);
          failures.set(reason.replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, ''), reason);
        }
      };
      // First, as an agent started outside the sandbox could read it at any moment.
      for (const link of held.links) await attempt(async () => {
        const found = await checkLink(link);
        if (found?.stays !== undefined) {
          const isNews = told.get(link.path) !== found.stays;
          tellNew(link.path, found.stays, found, tell);
          const { behind } = found;
          if (behind === undefined) toldBehind.delete(link.path);
          // The notice of the link itself covers what it leads to at that time.
          else if (isNews) toldBehind.set(link.path, behind.files);
          else toldBehind.set(link.path, tellBehind(`What ${link.path} leads to changed`, behind, toldBehind.get(link.path) ?? {}, tell));
          return;
        }
        told.delete(link.path);
        toldBehind.delete(link.path);
        if (found !== null) tell(found);
      });
      // The notice of a link that was left covers what is behind it.
      for (const folder of settings.watched) if (!folder.links.some((link) => told.has(link))) await attempt(() => folder.look(tell));
      // A worktree can go before the last look.
      if (git !== null && existsSync(git.top)) {
        await attempt(() => change(tell, (shown, tellOnce) => lookAtLinks(shown, git, places, tellOnce, tell)));
        await attempt(async () => {
          const folders = await submoduleFolders(git.top);
          change(tell, (shown, tellOnce) => lookAtSubmodules(shown, git, folders, tellOnce));
        });
        if (hookNotice) await attempt(async () => {
          const files = await readHooks(git);
          change(tell, (shown, tellOnce) => lookAtHooks(shown, git, files, tellOnce));
        });
      }
      if (failures.size === 0) told.delete('the look');
      else tellNew('the look', [...failures.keys()].join('\n'), { title: 'What the agent changed could not be looked at', description: `It may have left something that runs outside the sandbox. ${[...failures.values()].join('\n')}` }, tell);
    },
    release: held.release,
  };
}
