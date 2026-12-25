import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, renameSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { namedFiles } from '../../shared/ship/named-files';
import { processAlive } from '../app/process-alive';
import { followed, linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { bootId } from '../workers/dead-host';
import { standsAsCommitted, type Tree } from './committed-files';
import { inHeldFolder, notHeldReason } from './held-folder';
import { changedNames } from './hook-files';
import { changeLastShown, readLastShown } from './last-shown';
import type { ClosedPath } from './sandbox-rules';
import { readBehind, withHiddenBehind, type FilesBehind, type LookBehind } from './settings-behind';

// The links on the way to a closed file, `~/.claude/settings.json` into a dotfiles folder for one. No
// mount holds a link in place, so an agent can put a file of its own there: what each was is noted
// before the agent runs, and put back after.

type Link = {
  path: string;
  target: string;
  // For one in a working tree, with whether the commit checked out at the start had it: another branch can
  // then have something else there.
  tree?: Tree & { isCommitted: boolean };
  // The settings an agent reads through one that a commit has.
  reads?: string[];
};
// `process` and `boot`: the runner that watches it. With that gone, nobody does.
export type HeldLink = Link & { id: string; process: number; boot: string };
// `stays`: tells one version of it from another where the words do not, for what a later look can find again.
// `behind`: what a link that was left leads to, to be told when that changes (behindChanged).
export type Found = { title: string; description: string; stays?: string; behind?: Behind };
type Behind = Pick<LookBehind, 'files' | 'order'> & { where: string };

type HoldOptions = { closed: ClosedPath[]; mayWrite: string[]; git: Tree | null };

// Holds every link on the way to these paths that stands in a folder the program may write.
export async function holdLinks(recordsFolder: string, { closed, mayWrite, git }: HoldOptions): Promise<{ links: Link[]; release: () => void }> {
  const id = randomUUID();
  const readsThrough = (link: string, targetOf: (file: string) => string | null): string[] => closed
    .filter((one) => followed(one.path, targetOf).links.includes(link))
    .flatMap(({ path: name, made }) => (made?.kind === 'folder' ? made.reads?.map((read) => path.join(name, read)) : undefined) ?? [name]);
  const linksTo = (targetOf?: (file: string) => string | null): string[] => [...new Set(closed.flatMap((one) => followed(one.path, targetOf).links))]
    .filter((link) => mayWrite.some((folder) => link !== folder && isInside(link, folder)));
  const isInTree = (link: string): boolean => git !== null && isInside(link, git.top);
  const committed = new Set<string>();
  if (git !== null) for (const link of linksTo().filter(isInTree)) {
    if (await standsAsCommitted(git, link) !== null) committed.add(link);
  }
  const held = changeLastShown(recordsFolder, (shown) => {
    // One another agent holds counts as it was before that agent, whatever stands there now: it can have
    // swapped it already.
    const known = new Map(shown.heldLinks.map((one) => [one.path, one]));
    const targetOf = (file: string): string | null => known.get(file)?.target ?? linkTarget(file);
    const own = linksTo(targetOf).flatMap((link): Link[] => {
      const target = targetOf(link);
      if (target === null) return [];
      const tree = known.get(link)?.tree ?? (git !== null && isInTree(link) ? { top: git.top, own: git.own, isCommitted: committed.has(link) } : undefined);
      return [{ path: link, target, ...(tree !== undefined && { tree }), ...(tree?.isCommitted && { reads: readsThrough(link, targetOf) }) }];
    });
    shown.heldLinks.push(...own.map((link) => ({ ...link, id, process: process.pid, boot: bootId() })));
    return own;
  });
  return {
    links: held,
    release() {
      try {
        changeLastShown(recordsFolder, (shown) => { shown.heldLinks = shown.heldLinks.filter((one) => one.id !== id); });
      } catch {
        // A full disk. The links count as held until this runner goes, and nothing else depends on it.
      }
    },
  };
}

// By its folder as well: with a link in that folder's place, one of the same text can lead elsewhere.
const isInRealFolder = (link: string): boolean => realPlace(path.dirname(link)) === path.dirname(link);
const isInPlace = ({ path: link, target }: Link): boolean => linkTarget(link) === target && isInRealFolder(link);

// A sentence for each reason, as an agent can close any number of folders to put what changed out of sight.
function notLookedAt({ files, order }: LookBehind): string[] {
  const closed = Map.groupBy(order.filter((name) => Object.hasOwn(files, name) && files[name].isClosedFolder), (name) => files[name].is);
  return [...closed].map(([is, names]) => (names.length === 1 ? `${names[0]} is ${is}.` : `Each of these is ${is}: ${namedFiles(names)}.`));
}

// A commit has what stands there, and nothing of what an agent writes behind a link: that link itself, or one
// in a folder.
async function lookBehind({ path: link, reads = [link] }: Link, top: string): Promise<Behind | null> {
  const behind = await readBehind(link, reads, top);
  if (behind === null) return null;
  const { files, order, leadsOut } = behind;
  const target = linkTarget(link);
  const subject = target === null ? 'What links in it lead to' : `It leads to ${target} now, and what is there`;
  return { files, order, where: [...(leadsOut ? [`${subject} can change without a commit.`] : []), ...notLookedAt(behind)].join(' ') };
}

const readNow = ({ files, order }: Behind, linkName: string): string => {
  const names = order.filter((name) => name !== linkName && Object.hasOwn(files, name) && !files[name].isClosedFolder);
  return names.length === 0 ? '' : ` An agent reads there: ${namedFiles(names)}.`;
};

// `before`: what the person was last told of. Null when nothing of it changed.
export function behindChanged({ path: link }: Link, { where, files, order }: Behind, before: FilesBehind): Found | null {
  const changed = new Set(changedNames(before, withHiddenBehind(before, files)));
  const inOrder = [...new Set([...order.filter((name) => changed.has(name)), ...changed])];
  return changed.size === 0 ? null : {
    title: `What ${link} leads to changed`,
    description: `${where} Changed since you were last told: ${namedFiles(inOrder)}. Look at it before you start an agent outside the sandbox.`,
  };
}

// Null when the link is as it was, or went with its working tree.
export async function checkLink(link: Link): Promise<Found | null> {
  const { tree } = link;
  if (isInPlace(link) || (tree !== undefined && !existsSync(tree.top))) return null;
  // As `git switch` leaves it. Undone, the branch would look edited.
  if (tree?.isCommitted && isInRealFolder(link.path)) {
    const committed = await standsAsCommitted(tree, link.path);
    if (committed !== null) {
      const behind = await lookBehind(link, tree.top);
      return {
        stays: JSON.stringify(committed),
        ...(behind !== null && { behind }),
        title: `${link.path} is no longer the link it was, as the commit checked out or being applied there has it otherwise`,
        description: `It was a link to ${link.target}. ${behind === null ? '' : `${behind.where}${readNow(behind, path.relative(tree.top, link.path))} `}It was left as it is, so that the branch does not look edited. An agent can have made that commit: look at it before you start an agent outside the sandbox.`,
      };
    }
  }
  return putBack(link);
}

// Puts the link back where something else stands. That is moved aside whole, never read and never written
// in: it can be a link itself, to a file of the person's.
function putBack(link: Link): Found | null {
  // Another look can have done it while git was asked.
  if (isInPlace(link)) return null;
  const { path: place, target } = link;
  const failed = (reason: string): Found => ({
    stays: 'failed',
    title: `${place} was swapped, and could not be put back`,
    description: `It was a link to ${target}, and an agent can have put something else there. ${reason} Look at it before you start an agent outside the sandbox.`,
  });
  const folder = path.dirname(place);
  const aside = `${place}.set-aside-${randomUUID().slice(0, 8)}`;
  try {
    // Moving and linking would otherwise happen wherever a link in the folder's place leads.
    const isThere = inHeldFolder(folder, (held) => {
      const heldPlace = path.join(held, path.basename(place));
      const isTaken = lstatSync(heldPlace, { throwIfNoEntry: false }) !== undefined;
      if (isTaken) renameSync(heldPlace, path.join(held, path.basename(aside)));
      symlinkSync(target, heldPlace);
      return isTaken;
    });
    if (isThere === null) return failed(notHeldReason(folder));
    return {
      title: `${place} was ${isThere ? 'swapped for something else' : 'removed'}, and is a link again`,
      description: `It leads to ${target}, as before. ${isThere ? `What stood there is kept in ${aside}: an agent can have written it, so read it before you use it.` : 'Nothing had taken its place.'}`,
    };
  } catch (error: unknown) {
    // Without the paths, which name the open folder and not the link.
    return failed(`${failureText(error).replace(/, \w+ '.*/s, '')}.`);
  }
}

// What a killed runner left: at the app's launch, and when a runner goes while the app is there.
export async function putBackLinksLeftBehind(recordsFolder: string, tell: (found: Found) => void): Promise<void> {
  const boot = bootId();
  const left = readLastShown(recordsFolder).heldLinks.filter((one) => one.boot !== boot || !processAlive(one.process));
  // Two agents of that runner can have held the same one.
  for (const link of new Map(left.map((one) => [one.path, one])).values()) {
    const found = await checkLink(link);
    if (found !== null) tell(found);
  }
  const done = new Set(left.map(({ id }) => id));
  changeLastShown(recordsFolder, (shown) => { shown.heldLinks = shown.heldLinks.filter(({ id }) => !done.has(id)); });
}
