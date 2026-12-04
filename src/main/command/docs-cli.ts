import type { BaseBranch } from '../app/base-branch';
import { failureLine } from './failure-line';
import { readFlagWords } from './flags';
import type { ProgramAnswer } from './gh-answer';

// The `docs` noun: the next docs id free for a feature, so a worker numbers a new decision or rule
// without a shell loop over every open pull request's diff (command README, `docs next-id`). This file
// holds the decisions; docs-program.ts asks git and gh or glab.

export const ID_KINDS = ['decision', 'rule'] as const;
export type IdKind = (typeof ID_KINDS)[number];

export const DOCS_USAGE = `docs — the docs ids of the project you are in

  docs next-id <feature> <decision|rule> [--project <name|aka>]

next-id fetches the base branch and prints the next id free for the feature, such as
\`board-decision-12\`: one past the highest \`## <feature>-<kind>-<n>\` heading under docs/ on the
base branch or added by an open pull request's diff (gh on GitHub, glab on GitLab). A pull request
whose diff cannot be read is named on stderr and left out. Run it to number an id before the commit
that adds it, and again right before pushing: an id of yours it no longer prints was taken since.
Needs no app.`;

export type DocsCommand = { ok: true; feature: string; kind: IdKind } | { ok: false; message: string };

const isKind = (word: string): word is IdKind => (ID_KINDS as readonly string[]).includes(word);

export function parseDocsCommand(commandArguments: readonly string[]): DocsCommand {
  const read = readFlagWords(commandArguments, []);
  if ('message' in read) return { ok: false, message: read.message };
  const [verb, feature, kind, ...rest] = read.positional;
  if (verb !== 'next-id' || feature === undefined || kind === undefined || !isKind(kind) || rest.length > 0) {
    return { ok: false, message: DOCS_USAGE };
  }
  return { ok: true, feature, kind };
}

// The headings an id is: `## <feature>-<kind>-<n>` on the base branch, `+## ...` in a diff. Read by
// prefix, not a regexp, so a feature's name is never a pattern; `## board-decision-3` is no
// `## board-host-decision-3`.
const numbersIn = (lines: readonly string[], prefix: string): number[] => lines
  .filter((line) => line.startsWith(prefix))
  .map((line) => /^\d+/.exec(line.slice(prefix.length)))
  .flatMap((match) => (match === null ? [] : [Number(match[0])]));

export function nextDocsId(feature: string, kind: IdKind, baseLines: readonly string[], diffLines: readonly string[]): string {
  const heading = `## ${feature}-${kind}-`;
  const taken = [...numbersIn(baseLines, heading), ...numbersIn(diffLines, `+${heading}`)];
  return `${feature}-${kind}-${Math.max(0, ...taken) + 1}`;
}

// git in the project, read rather than thrown (gh-answer.ts); the open pull requests' numbers, or
// GitLab's merge requests' iids, less the asking branch's own (othersNumbers), throwing when the forge cannot answer (openPullRequests); and one's
// diff, through gh or glab.
export type DocsPorts = {
  git(words: string[]): Promise<ProgramAnswer>;
  openNumbers(): Promise<number[]>;
  diff(number: number): Promise<ProgramAnswer>;
};
export type NextIdAnswer = { ok: true; id: string; unread: string[] } | { ok: false; message: string };

// The open pull requests' numbers but the asking branch's own: its ids are the ones it checks, and
// counting them would print one past each again every time it ran before a second push.
export const othersNumbers = (open: readonly { branch: string; pull: { number: number } }[], head: string): number[] =>
  open.filter(({ branch }) => branch !== head).map(({ pull }) => pull.number);

// Diffs asked at once: enough to be quick, few enough to stay under GitHub's limit on concurrent calls.
const DIFFS_AT_ONCE = 8;

async function baseLines(ports: DocsPorts, { remote, branch }: BaseBranch): Promise<string[] | { message: string }> {
  // No FETCH_HEAD: two workers fetching in one repository at once had one exit 128 writing it.
  const fetched = await ports.git(['fetch', '--no-write-fetch-head', remote, branch]);
  if (!fetched.ok) return { message: `cannot fetch ${branch} from ${remote}: ${fetched.output}` };
  // git grep exits 1, saying nothing, when no line matches.
  const grepped = await ports.git(['grep', '-h', '-e', '^## ', `${remote}/${branch}`, '--', 'docs']);
  if (!grepped.ok && grepped.output !== '') return { message: `cannot read docs on ${remote}/${branch}: ${grepped.output}` };
  return grepped.output.split('\n');
}

export async function findNextDocsId(ports: DocsPorts, base: BaseBranch, { feature, kind }: { feature: string; kind: IdKind }): Promise<NextIdAnswer> {
  // The list needs nothing from the fetch, so it is asked meanwhile.
  const [lines, numbers] = await Promise.all([
    baseLines(ports, base),
    ports.openNumbers().catch((error: unknown) => ({ message: `cannot list the open pull requests: ${failureLine(error)}` })),
  ]);
  if (!Array.isArray(lines)) return { ok: false, message: lines.message };
  if (!Array.isArray(numbers)) return { ok: false, message: numbers.message };
  const added = `+## ${feature}-${kind}-`;
  // Only each diff's id lines are kept: a pull request with a lockfile in it is megabytes.
  const addedLines: string[] = [];
  const unread: string[] = [];
  for (let start = 0; start < numbers.length; start += DIFFS_AT_ONCE) {
    const batch = numbers.slice(start, start + DIFFS_AT_ONCE);
    const diffs = await Promise.all(batch.map((number) => ports.diff(number)));
    diffs.forEach((diff, index) => {
      if (diff.ok) addedLines.push(...diff.output.split('\n').filter((line) => line.startsWith(added)));
      else unread.push(`${batch[index]}: ${diff.output.split('\n')[0]}`);
    });
  }
  return { ok: true, id: nextDocsId(feature, kind, lines, addedLines), unread };
}
