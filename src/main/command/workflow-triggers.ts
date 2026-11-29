import { parse } from 'yaml';

// Whether a GitHub Actions workflow file would start on a pull request: its `pull_request` or
// `pull_request_target` trigger against the base branch, or its `push` trigger against the head
// branch, each through its branches and paths filters (GitHub's "Workflow syntax", on.<event>).
// What `pr land` asks when no check started on a head commit in a repository with CI: a workflow that
// should have run and did not is refused, one whose filters skip the change is not CI that failed to
// start (command-decision-14).

export type PullRequestChange = { base: string; branch: string; files: readonly string[] };

// The branch each event's `branches` filter is read against: a push's is the head branch it pushes.
const BRANCH_OF: Record<string, 'base' | 'branch'> = { pull_request: 'base', pull_request_target: 'base', push: 'branch' };

// GitHub reads only the first 300 changed files against a paths filter; past that it cannot be said here.
export const MOST_FILES = 300;

// A file that does not parse, or a trigger shaped some way not read here, is taken to run: it is
// only ever the reason to refuse a merge, never to make one.
export function workflowRuns(text: string, change: PullRequestChange): boolean {
  try {
    const workflow: unknown = parse(text);
    const on = typeof workflow === 'object' && workflow !== null ? (workflow as Record<string, unknown>).on : undefined;
    const events = triggers(on);
    if (events === undefined) return true;
    return Object.entries(events).some(([event, filter]) => {
      const branch = Object.hasOwn(BRANCH_OF, event) ? BRANCH_OF[event] : undefined;
      return branch !== undefined && filterRuns(filter, change[branch], change.files, branch === 'branch');
    });
  } catch {
    // Bad YAML, or a glob no regular expression reads.
    return true;
  }
}

// `on: push`, `on: [push, pull_request]` or a map of each event to its filters (null for none).
function triggers(on: unknown): Record<string, unknown> | undefined {
  if (typeof on === 'string') return { [on]: null };
  if (Array.isArray(on)) return Object.fromEntries(on.map((event) => [String(event), null]));
  if (typeof on === 'object' && on !== null) return on as Record<string, unknown>;
  return undefined;
}

function filterRuns(filter: unknown, ref: string, files: readonly string[], push: boolean): boolean {
  if (filter === null || filter === undefined) return true;
  if (typeof filter !== 'object' || Array.isArray(filter)) return true;
  const { branches, 'branches-ignore': branchesIgnore, tags, 'tags-ignore': tagsIgnore, paths, 'paths-ignore': pathsIgnore } = filter as Record<string, unknown>;
  // A push filter naming only tags runs on no branch push.
  if (push && branches === undefined && branchesIgnore === undefined && (tags !== undefined || tagsIgnore !== undefined)) return false;
  if (branches !== undefined && !included(patterns(branches), ref)) return false;
  if (branchesIgnore !== undefined && included(patterns(branchesIgnore), ref)) return false;
  if (paths === undefined && pathsIgnore === undefined) return true;
  if (files.length > MOST_FILES) return true;
  if (paths !== undefined && !files.some((file) => included(patterns(paths), file))) return false;
  if (pathsIgnore !== undefined && files.every((file) => included(patterns(pathsIgnore), file))) return false;
  return true;
}

const patterns = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).map(String);

// The last pattern that matches decides, and a `!` one excludes what an earlier one took in.
function included(list: readonly string[], value: string): boolean {
  let result = false;
  for (const pattern of list) {
    if (pattern.startsWith('!')) {
      if (globMatches(pattern.slice(1), value)) result = false;
    } else if (globMatches(pattern, value)) result = true;
  }
  return result;
}

// GitHub's filter globs: `*` is anything but `/`, `**` anything, `**/` any folders or none, and `?`,
// `+` and `[...]` mean what they mean in a regular expression. One that is no regular expression throws.
export function globMatches(pattern: string, value: string): boolean {
  let source = '';
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (pattern.startsWith('**/', index)) {
      source += '(?:.*/)?';
      index += 2;
    } else if (pattern.startsWith('**', index)) {
      source += '.*';
      index += 1;
    } else if (character === '*') source += '[^/]*';
    else if ('?+[]'.includes(character)) source += character;
    else source += character.replace(/[.^$(){}|\\]/, '\\$&');
  }
  return new RegExp(`^${source}$`).test(value);
}
