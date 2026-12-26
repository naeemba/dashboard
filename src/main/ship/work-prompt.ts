import type { BaseBranch } from '../app/base-branch';

// What a shipped card's agent is told that a person typing /start-task is not (skills-decision-4):
// each is chosen here, where the app knows it, so the skill carries no branch a hand run never takes.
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
// Off, the prompt says nothing and the skill's own wait on CI holds.
export const REVIEW_LOOP = 'Once the pull request opens, the app starts a review on it, which waits on CI, when your turn'
  + ' ends: first leave nothing to hold it, `git status --short` printing nothing, or it waits for a commit of those'
  + ' changes. Then end your turn with your report and the number: main confirms the review started. Do not wait on its'
  + ' CI yourself: a wait left running here is killed when that review starts, with the report promised after it.';
export const CARD_COMMENTS = 'Whatever stops you before a pull request is open also goes in a comment on the card, naming'
  + ' what and why.';

// What the agent shipping a card is started on: /start-task with the card's id, then what only a
// dispatched worker needs, then the card and what else is in flight (card-brief.ts). The report line
// main reads is added after it all (workerPrompt in workers/dispatch.ts).
// A function rather than the string spelled out at each call site, because a ship writes it twice — once when it starts and once when it is
// finished after stopping part way — and two copies drift.
export function workPrompt(cardId: string, bumpVersion: boolean, base: BaseBranch, reviewLoop: boolean, brief = ''): string {
  const worktree = 'The app made this worktree and its branch for the card and started you in a pane here: none of'
    + ` it is yours to redo. The base branch is ${base.branch}, on the remote ${base.remote}.`;
  return [`/start-task ${cardId}`, worktree, bumpVersion ? BUMP_VERSION : KEEP_VERSION, reviewLoop ? REVIEW_LOOP : '', CARD_COMMENTS, brief]
    .filter((part) => part !== '')
    .join('\n\n');
}

// The same for an agent of the runner's, which has no /start-task and no review coming (workers-decision-26). How
// it works in the sandbox, comments and reports it has from its instructions (agent-instructions.ts).
export function agentWorkPrompt(bumpVersion: boolean, base: BaseBranch, brief: string): string {
  return [
    'Work on the card below, on your own from start to end.',
    `The base branch is ${base.branch}, on the remote ${base.remote}. Read the project's own rules for agents first, and look at`
      + ' what is in flight beside the card: say in your last message when another branch is about the same thing.',
    'Work in small commits, each with a message that says what changed and why. Give a change of behaviour a test. Run the'
      + ' project\'s checks before you finish, and go on until they pass or you can say why they do not.',
    bumpVersion ? BUMP_VERSION : KEEP_VERSION,
    `Then push your branch and open a pull request against ${base.branch}: what changed and why, how you tested it, and what is`
      + ' left out. When you cannot push, leave the work committed and say so.',
    'When the card is wrong, unclear or cannot be done, change nothing and say why.',
    brief,
  ].filter((part) => part !== '').join('\n\n');
}
