import { basename, dirname, join } from 'node:path';
import { namedFiles } from '../../shared/ship/named-files';
import { WORKTREES_SUFFIX } from '../../shared/ship/git-worktrees';
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { BOARD_FOLDER_PATH } from '../board/board-store';
import { slug } from '../../shared/app/slug';
import { BUMP_VERSION, KEEP_VERSION, NO_REVIEW_LOOP, REVIEW_LOOP } from '../skills/work-card-skill';
import type { BaseBranch } from '../app/base-branch';

// Every decision the ship makes that is not git's or Electron's. The handlers in main.ts run the
// commands; what to call things and what counts as being in the way is here, where a test can pin it.
//
// Which pane to take is next door, in pane-reading.ts, with the rest of what a pane can be asked. The
// command screen and the close ask the same questions of a pane now, and they run in the renderer,
// which imports only src/shared/.

// How long a branch name may get. Past this the card id on the end pushes it out of what a shell
// prompt shows, and a branch you cannot read is a branch you check out by mistake.
const BRANCH_LIMIT = 48;
// How many characters of the card id disambiguate two cards with the same title.
const ID_LENGTH = 4;
// branchSlug() cannot wait to find out whether a collision is coming before it cuts the title down —
// by then the id suffix is already decided. So it reserves the hyphen and the id up front and cuts to
// that shorter length always, not only on the collision path.
const BASE_LIMIT = BRANCH_LIMIT - (ID_LENGTH + 1);

function branchSlug(title: string): string {
  return slug(title)
    .slice(0, BASE_LIMIT)
    // Again after the cut: slicing mid-word can land the last character on a hyphen, and git accepts
    // a branch ending in one while nothing else about it reads as a name.
    .replace(/-+$/, '');
}

// The branch a card's work goes on. The title, or the card id when the title has no Latin letters in
// it — a card written in Persian slugifies to nothing, and a branch has to be called something.
//
// `taken` is every branch the repository already has. A second card with the same title gets four
// characters of its id; two cards whose titles slugify the same and whose ids also share those four
// characters get a number, which is as far as this bothers to go.
export function branchNameFor(title: string, cardId: string, taken: readonly string[]): string {
  const short = cardId.replace(/-/g, '').slice(0, ID_LENGTH);
  const base = branchSlug(title) || `card-${short}`;
  if (!taken.includes(base)) return base;
  const withId = `${base}-${short}`;
  if (!taken.includes(withId)) return withId;
  // Getting here means the title's slug and that slug plus four id characters are both already
  // taken — two different cards colliding on both. Rare enough that the number on the end is let
  // run past BRANCH_LIMIT rather than reserving room a title will almost never need.
  for (let attempt = 2; attempt < 100; attempt += 1) {
    const candidate = `${withId}-${attempt}`;
    if (!taken.includes(candidate)) return candidate;
  }
  throw new Error(`a hundred branches are already called ${base}`);
}

// Beside the project, never inside it. Nothing to add to a .gitignore, nvim and ripgrep in the real
// checkout never walk into it, and a delete under dashboard.worktrees/ cannot reach dashboard/.
//
// Its own function because two questions need it and only one of them is making a worktree: the token
// figures have to count a session that ran in a worktree towards the project it came from, and a
// second spelling of where the folder goes is one that stops agreeing the day the layout changes.
export function worktreesRoot(projectPath: string): string {
  // Through basename and dirname rather than string work, so a trailing slash does not turn
  // /Users/sharp/work/api/ into a folder called ".worktrees".
  return join(dirname(projectPath), `${basename(projectPath)}${WORKTREES_SUFFIX}`);
}

export function worktreePathFor(projectPath: string, branch: string): string {
  return join(worktreesRoot(projectPath), branch);
}

// Why a ship or a review is refused for a card on a project with no page in the app: an agent's pane
// belongs to an open project. card.ship and the review start both say it.
export function notOpenRefusal(title: string): string {
  return `"${title}" is on a project the app does not have open; open it first`;
}

// What the agent shipping a card is asked to do: the one command, the card it is aimed at, whether
// the project bumps its version (its projects.yaml entry), the base branch it bumps from and its
// remote, and whether the app starts a review once the pull request opens (settings.review.autoLoop),
// then the card and what else is in flight (card-brief.ts) on lines of their own.
// A function rather than the string spelled out at each call site, because a ship writes it twice — once when it starts and once when it is
// finished after stopping part way — and two copies drift.
export function workPrompt(cardId: string, bumpVersion: boolean, base: BaseBranch, reviewLoop: boolean, brief = ''): string {
  const command = `/work-card ${cardId} ${bumpVersion ? BUMP_VERSION : KEEP_VERSION} ${base.branch} ${base.remote} ${reviewLoop ? REVIEW_LOOP : NO_REVIEW_LOOP}`;
  return brief === '' ? command : `${command}\n\n${brief}`;
}

// Every file `git status --porcelain` named, whatever it is. This is git's own answer: `git worktree
// remove` counts the whole working tree, so removalChanges forces git past the board's files rather
// than asking a narrower question and letting git refuse.
//
// What asking the narrower question without forcing costs, and it is the bug this split was written for: a
// worktree whose only change is the board move the agent has just written passes the app's check,
// so nothing is refused and nothing is listed — and then git refuses anyway, and the only thing left
// to put on the card is a raw `fatal: ... contains modified or untracked files`.
export function changedFiles(porcelain: string): string[] {
  return porcelain
    .split('\n')
    // `XY path`, so the path starts at column 3. A rename is `XY old -> new`, but only a rename —
    // splitting on ' -> ' unconditionally would misread a plain add of a file literally named
    // "a -> b.ts" as one.
    .filter((line) => line.length > 3)
    .map((line) => (line.slice(0, 2).includes('R') ? line.slice(3).split(' -> ').pop() ?? '' : line.slice(3)))
    // git quotes a path with a space or a non-ASCII character in it.
    .map((path) => path.replace(/^"|"$/g, ''))
    .filter((path) => path !== '');
}

// The changed files that stop a ship, a board sync's fast-forward or `pr land`'s, in a checkout. The
// refusal and the message that explains it both call this, so the files on screen are exactly the list
// that caused it.
//
// An untracked file stops none of them (ship-decision-10). The ship cuts its worktree from the remote
// and only fast-forwards the checkout, and a fast-forward leaves an untracked file alone and refuses
// when it would write over one. Counting it held five ships ten minutes on 2026-11-28 over two
// research workers' report and screenshots in the checkout.
//
// .dashboard/ is the one exemption among tracked files, the whole folder. The app rewrites the board's
// files on every keystroke — the Ship move that started this very ship is in it — so counting it would
// mean the ship always refuses itself. The rest of the folder is the app's own
// explanation files. The checkout is touched only by a fast-forward, which refuses rather than write
// over a .dashboard/ edit (and a board sync puts the board's files back to HEAD first), so the
// exemption costs at most a fast-forward that stays behind, never lost work.
export function blockingChanges(porcelain: string): string[] {
  return changedFiles(porcelain.replace(/^\?\?.*$/gm, '')).filter((path) => !path.startsWith(`${DASHBOARD_FOLDER_NAME}/`));
}

// Why a fast-forward of a checkout failed, in words a person can act on. Letting untracked files past
// blockingChanges leaves one case to git: a commit coming in that adds a path the checkout holds
// untracked, a research report committed on a branch and still lying in the checkout, say. git then
// lists them under its own header; they are named the way every dirty line names files. Any other
// failure, git in another language, or that block beside another `error:` (a local change to a tracked
// file the commit also changes, which a .dashboard/ edit can be) is git's own words, so no refusal is
// dropped from the line.
export function fastForwardFailure(gitOutput: string): string {
  const lines = gitOutput.split('\n');
  const header = lines.findIndex((line) => line.includes('untracked working tree files would be overwritten'));
  if (header === -1 || lines.filter((line) => line.startsWith('error:')).length > 1) return gitOutput.trim();
  const files: string[] = [];
  for (const line of lines.slice(header + 1)) {
    if (!line.startsWith('\t')) break;
    files.push(line.trim());
  }
  return `untracked files it would write over (${namedFiles(files)}): move or remove them first`;
}

// What removing a worktree would lose: its changed files less the board's. Every board write, from a
// worktree too, lands on origin's default branch (board-decision-5), so a worktree's own
// .dashboard/board/ is a stale copy, and an edit of it, or a commit of nothing else, is not work. Five
// worktrees sat a week in dashboard.worktrees/ on no more than that (2026-11-24). Every removal and
// both sweeps ask this, so what a sweep lets go of, git is not left to refuse. The board's files and
// no more of .dashboard/, unlike blockingChanges: the rest is written in the project, not a worktree.
// BEYOND_THE_BOARD (finished-work.ts) says the same for git, from the same board-store spelling.
export const isBoardPath = (path: string) => path.startsWith(BOARD_FOLDER_PATH);

// The status every workChanges caller asks: untracked files named outright, whatever
// status.showUntrackedFiles says, or a worktree holding only an untracked file reads as clean.
export const WORK_STATUS: readonly string[] = ['status', '--porcelain', '--untracked-files=normal'];

// The commits HEAD reaches that neither a remote-tracking branch nor `mergedAt` does, as a revision range.
export const pastRemotes = (mergedAt?: string): string[] => ['HEAD', '--not', ...(mergedAt === undefined ? [] : [mergedAt]), '--remotes'];

export function workChanges(porcelain: string): string[] {
  return changedFiles(porcelain).filter((path) => !isBoardPath(path));
}

// What a removal is refused on, and whether git is forced: the board's files alone are forced past
// git's own refusal, which would otherwise land on the card in its raw `fatal:` words. Forced from the
// dialog, after you said yes to losing what is in it, nothing is refused. workChanges, not
// blockingChanges: the rest of .dashboard/ is still asked about.
export function removalChanges(porcelain: string, force: boolean): { dirty: string[]; forced: boolean } {
  const changed = changedFiles(porcelain);
  return { dirty: force ? [] : workChanges(porcelain), forced: force || changed.length > 0 };
}

// Runs what is handed to it one at a time per key, in the order the calls arrived.
//
// The key a ship uses is the project. git locks the repository's index for the whole of `worktree add`,
// so two ships of different cards in one project end with the second dying
// on .git/index.lock in git's own words — with its card already sitting in Ship on the board. Both are
// wanted, so the second waits instead of being refused: refusing it is the same lost ship with a retry
// bolted on. Two ships of the *same* card are a different thing and are still refused outright, by the
// caller, before they reach here.
//
// Waiting also settles the branch names. Both ships read the repository's branches to pick a name that
// is not taken, and run together they read the same list and can pick the same one.
export function oneAtATime(): <T>(key: string, run: () => Promise<T>) => Promise<T> {
  const tails = new Map<string, Promise<unknown>>();
  return <T>(key: string, run: () => Promise<T>): Promise<T> => {
    // Both arms are `run`: what the one before it answered is nothing to do with whether this one goes,
    // and a failed ship must not wedge the project's queue for the rest of the run.
    const next = (tails.get(key) ?? Promise.resolve()).then(run, run);
    // The stored copy has its rejection already claimed, or a ship that throws would be an unhandled
    // rejection the moment nobody is waiting behind it. The caller still gets `next` itself.
    tails.set(key, next.then(() => undefined, () => undefined));
    return next;
  };
}
