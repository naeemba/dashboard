import type { BaseBranch } from '../app/base-branch';
import type { Forge } from '../app/forge';
import { isRecord } from '../../shared/app/is-record';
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

// git and the forge's CLI in the project, each answer read rather than thrown (gh-answer.ts).
export type DocsPorts = {
  git(words: string[]): Promise<ProgramAnswer>;
  forge: Forge;
  forgeCli(words: string[]): Promise<ProgramAnswer>;
};
export type NextIdAnswer = { ok: true; id: string; unread: string[] } | { ok: false; message: string };

// Diffs asked at once: enough to be quick, few enough to stay under GitHub's limit on concurrent calls.
const DIFFS_AT_ONCE = 8;
const firstLine = (output: string) => output.split('\n')[0] ?? '';

// The open pull requests' numbers, or GitLab's merge requests' iids. One page of each: 200 on GitHub,
// 100 on GitLab. ponytail: a project with more open than that misses the rest; page them if one does.
async function openNumbers(ports: DocsPorts): Promise<string[] | { message: string }> {
  const github = ports.forge === 'github';
  const listed = await ports.forgeCli(github
    ? ['pr', 'list', '--limit', '200', '--json', 'number', '-q', '.[].number']
    : ['mr', 'list', '-P', '100', '-F', 'json']);
  if (!listed.ok) return { message: `cannot list the open ${github ? 'pull' : 'merge'} requests: ${listed.output}` };
  if (github) return listed.output.split('\n').filter((line) => line !== '');
  try {
    const parsed: unknown = JSON.parse(listed.output === '' ? '[]' : listed.output);
    return (Array.isArray(parsed) ? parsed : []).flatMap((each: unknown) => (isRecord(each) && typeof each.iid === 'number' ? [String(each.iid)] : []));
  } catch {
    return { message: `glab mr list printed no JSON: ${firstLine(listed.output)}` };
  }
}

export async function findNextDocsId(ports: DocsPorts, base: BaseBranch, command: { feature: string; kind: IdKind }): Promise<NextIdAnswer> {
  // No FETCH_HEAD: two workers fetching in one repository at once had one exit 128 writing it.
  const fetched = await ports.git(['fetch', '--no-write-fetch-head', base.remote, base.branch]);
  if (!fetched.ok) return { ok: false, message: `cannot fetch ${base.branch} from ${base.remote}: ${fetched.output}` };
  // git grep exits 1, saying nothing, when no line matches.
  const grepped = await ports.git(['grep', '-h', '-e', '^## ', `${base.remote}/${base.branch}`, '--', 'docs']);
  if (!grepped.ok && grepped.output !== '') return { ok: false, message: `cannot read docs on ${base.remote}/${base.branch}: ${grepped.output}` };
  const numbers = await openNumbers(ports);
  if (!Array.isArray(numbers)) return { ok: false, message: numbers.message };
  const github = ports.forge === 'github';
  const diffLines: string[] = [];
  const unread: string[] = [];
  for (let start = 0; start < numbers.length; start += DIFFS_AT_ONCE) {
    const batch = numbers.slice(start, start + DIFFS_AT_ONCE);
    const diffs = await Promise.all(batch.map((number) => ports.forgeCli(github ? ['pr', 'diff', number] : ['mr', 'diff', number, '--raw'])));
    diffs.forEach((diff, index) => {
      if (diff.ok) diffLines.push(...diff.output.split('\n'));
      else unread.push(`${github ? '#' : '!'}${batch[index]}: ${firstLine(diff.output)}`);
    });
  }
  return { ok: true, id: nextDocsId(command.feature, command.kind, grepped.output.split('\n'), diffLines), unread };
}
