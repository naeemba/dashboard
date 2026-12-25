import { randomUUID } from 'node:crypto';
import { lstatSync, renameSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { processAlive } from '../app/process-alive';
import { followed, linkTarget } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { bootId } from '../workers/dead-host';
import { inHeldFolder } from './held-folder';
import { changeLastShown } from './last-shown';
import type { ClosedPath } from './sandbox-rules';

// The links on the way to a closed file, `~/.claude/settings.json` into a dotfiles folder for one. No
// mount holds a link in place, so an agent can put a file of its own there: what each was is noted
// before the agent runs, and put back after.

// `process` and `boot`: the runner that watches it. With that gone, nobody does.
export type HeldLink = { path: string; target: string; id: string; process: number; boot: string };
type Link = Pick<HeldLink, 'path' | 'target'>;
// `isFailed`: it is as bad as before, and will be found at each look.
export type Found = { title: string; description: string; isFailed?: true };

// Holds every link on the way to these paths that stands in a folder the program may write.
export function holdLinks(recordsFolder: string, closed: ClosedPath[], mayWrite: string[]): { links: Link[]; release: () => void } {
  const id = randomUUID();
  const held = changeLastShown(recordsFolder, (shown) => {
    // One another agent holds counts as it was before that agent, whatever stands there now: it can have
    // swapped it already.
    const targets = new Map(shown.heldLinks.map((one) => [one.path, one.target]));
    const targetOf = (file: string): string | null => targets.get(file) ?? linkTarget(file);
    const links = new Set(closed.flatMap((one) => followed(one.path, targetOf).links));
    const own = [...links].filter((link) => mayWrite.some((folder) => link !== folder && isInside(link, folder)))
      .flatMap((link): Link[] => { const target = targetOf(link); return target === null ? [] : [{ path: link, target }]; });
    shown.heldLinks.push(...own.map((link) => ({ ...link, id, process: process.pid, boot: bootId() })));
    return own;
  });
  return {
    links: held,
    release: () => changeLastShown(recordsFolder, (shown) => { shown.heldLinks = shown.heldLinks.filter((one) => one.id !== id); }),
  };
}

// Puts the link back where something else stands. That is moved aside whole, never read and never written
// in: it can be a link itself, to a file of the person's. Null when the link is as it was.
export function putBackLink({ path: link, target }: Link): Found | null {
  if (linkTarget(link) === target) return null;
  const failed = (reason: string): Found => ({
    isFailed: true,
    title: `${link} was swapped, and could not be put back`,
    description: `It was a link to ${target}, and an agent can have put something else there. ${reason} Look at it before you start an agent outside the sandbox.`,
  });
  const folder = path.dirname(link);
  const aside = `${link}.set-aside-${randomUUID().slice(0, 8)}`;
  try {
    // Moving and linking would otherwise happen wherever a link in the folder's place leads.
    const isThere = inHeldFolder(folder, (held) => {
      const place = path.join(held, path.basename(link));
      const isTaken = lstatSync(place, { throwIfNoEntry: false }) !== undefined;
      if (isTaken) renameSync(place, path.join(held, path.basename(aside)));
      symlinkSync(target, place);
      return isTaken;
    });
    if (isThere === null) return failed(`${folder} is gone, or is now reached through a link, so nothing was changed.`);
    return {
      title: `${link} was ${isThere ? 'swapped for something else' : 'removed'}, and is a link again`,
      description: `It leads to ${target}, as before. ${isThere ? `What stood there is kept in ${aside}: an agent can have written it, so read it before you use it.` : 'Nothing had taken its place.'}`,
    };
  } catch (error: unknown) {
    return failed(`${failureText(error)}.`);
  }
}

// What a killed runner left: at the app's launch, and when a runner goes while the app is there.
export function putBackLinksLeftBehind(recordsFolder: string): Found[] {
  const boot = bootId();
  return changeLastShown(recordsFolder, (shown) => {
    const isWatched = (one: HeldLink): boolean => one.boot === boot && processAlive(one.process);
    const left = shown.heldLinks.filter((one) => !isWatched(one));
    shown.heldLinks = shown.heldLinks.filter(isWatched);
    // Two agents of that runner can have held the same one.
    return [...new Map(left.map((one) => [one.path, one])).values()].flatMap((one) => putBackLink(one) ?? []);
  });
}
