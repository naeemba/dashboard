import type { BaseBranch } from '../app/base-branch';
import type { Forge } from '../app/forge';
import { LONG_RUNS, LONGEST_BACKGROUND_RUN } from '../skills/background-runs';

// The version: the project's bumpVersion in projects.yaml (projects-decision-1).
export const KEEP_VERSION = 'This project does not bump its version for a card: leave package.json\'s version, and every'
  + ' other place the project keeps one, as it is, even if something else you read says to bump it. A project whose CI'
  + ' refuses a version change fails the pull request on it.';
export const BUMP_VERSION = 'This project bumps its version for a card, in the same branch as the work: a bug fix is a patch,'
  + ' a new capability a minor, something that breaks how the thing is already used a major; none when nothing shipped'
  + ' (a card that only moved documentation). Bump with `npm version <patch|minor|major> --no-git-tag-version`, whatever'
  + ' the package manager: it rewrites package.json and a package-lock.json, and makes no commit and no tag, since a tag'
  + ' is shared by every worktree and the next card to reach the same number would fail on it. A project with no'
  + ' package.json is bumped wherever it keeps its version. Commit the bump on its own.';
// settings.review.autoLoop: whether the app starts a review, which waits on CI, once the pull request opens.
export const REVIEW_LOOP = 'Once the pull request opens, the app starts a review on it, which waits on CI, when your turn'
  + ' ends: first leave nothing to hold it, `git status --short` printing nothing, or it waits for a commit of those'
  + ' changes. Then end your turn with your report and the number: main confirms the review started. Do not wait on its'
  + ' CI yourself: a wait left running here is killed when that review starts, with the report promised after it.';
export const WAIT_ON_CI = 'Once the pull request is open, wait on its CI: `node "$DASHBOARD_COMMAND" pr wait <n>`, or'
  + ` \`glab ci status --wait\` on GitLab, run in the background (${LONGEST_BACKGROUND_RUN}). Fix what fails.`;
// A worker that retried `gh pr create` by hand after a 502 opened a second one (command-decision-11).
export const OPEN_PULL_REQUEST = 'On GitHub, open the pull request with `node "$DASHBOARD_COMMAND" pr create`, which takes'
  + ' the flags of `gh pr create`.';
// Said outright: a host like git.arr.lan does not name GitLab, and a worker that tried gh there opened
// nothing (ship-decision-5). The flags keep glab from prompting.
export const openMergeRequest = (base: BaseBranch): string => 'This project is on GitLab, where a pull request is a merge'
  + ` request: once the branch is pushed, open it with \`glab mr create --target-branch ${base.branch} --title "<title>"`
  + ' --description "<body>" --push=false --yes`, never gh.';
// Beside the project's preview recipe, when it has one (ship-decision-11).
export const LOOK_BY_RECIPE = 'When your change alters what the app shows, run the app by the preview recipe below and look at'
  + ' the change before you open the pull request, and say in its body what you saw. A review may run in this worktree after'
  + ' you: leave what the recipe copied in, and anything it says to keep running, even where you are told to stop your servers.';
export const CARD_COMMENTS = 'Whatever stops you before a pull request is open also goes in a comment on the card, naming'
  + ' what and why.';

// What a Claude shipping a card is started on: the work as any agent has it, then what only a session
// in a pane of the app needs. The report line main reads is added after it all (workerPrompt in
// workers/dispatch.ts).
export function workPrompt(cardId: string, bumpVersion: boolean, base: BaseBranch, forge: Forge, reviewLoop: boolean, brief = ''): string {
  const worktree = `The app made this worktree and its branch for card ${cardId} and started you in a pane here: none of`
    + ' it is yours to redo.';
  const open = forge === 'github' ? OPEN_PULL_REQUEST : '';
  return agentWorkPrompt(bumpVersion, base, forge, worktree, LONG_RUNS, open, reviewLoop ? REVIEW_LOOP : WAIT_ON_CI, CARD_COMMENTS, brief);
}

// The work in plain words, for any agent (skills-decision-7). How one of the runner's works in the sandbox,
// comments and reports it has from its instructions (agent-instructions.ts).
export function agentWorkPrompt(bumpVersion: boolean, base: BaseBranch, forge: Forge, ...details: string[]): string {
  return [
    'Work on the card below, on your own from start to end.',
    `The base branch is ${base.branch}, on the remote ${base.remote}. Read the project's own rules for agents first, and look at`
      + ' what is in flight beside the card: say in your last message when another branch is about the same thing.',
    'Work in small commits, each with a message that says what changed and why. Give a change of behaviour a test. Run the'
      + ' project\'s checks before you finish, and go on until they pass or you can say why they do not.',
    bumpVersion ? BUMP_VERSION : KEEP_VERSION,
    `Then push your branch and open a pull request against ${base.branch}: what changed and why, how you tested it, and what is`
      + ' left out. When you cannot push, leave the work committed and say so.',
    forge === 'gitlab' ? openMergeRequest(base) : '',
    'When the card is wrong, unclear or cannot be done, change nothing and say why.',
    ...details,
  ].filter((part) => part !== '').join('\n\n');
}
