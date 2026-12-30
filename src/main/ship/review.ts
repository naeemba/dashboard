import { addComment, cardAt, cardById, hasPullRequestSettings, isPullRequestUnclear, typeProblem, isBefore, isFinishedColumn, moveCardById, reviewColumnIndex, reviewsByName, selectionOf, type Board } from '../../shared/board/board';
import { isWorkOver } from '../../shared/board/pull-request-line';
import { isClosedUnmerged } from '../board/pull-request-column';
import { posixQuoted } from '../../shared/panes/shell';
import { guideLines } from '../../shared/features/features';
import type { Forge } from '../app/forge';
import { FINISHED } from './review-finished';
import type { DraftMark } from './review-mark';
import { heavyRunsRule } from '../jobs/known-checks';
import { previewRecipe } from '../workers/project-brief';
import { LONG_RUNS, LONGEST_BACKGROUND_RUN } from '../skills/background-runs';

// Every decision the review makes that is not git's or Electron's: where a finished card goes, what is
// said on it when it cannot be reviewed, and what the pane that reviews it is asked to do. The steps
// themselves — removing a worktree, making another, taking a pane — are main's, beside the ship they
// are a second half of.

// The project's board with the card in Review, or null when there is nothing to move: a card already
// in Review, or a board somebody has taken the Review column out of.
//
// A card *past* Review is not one of those. This moves to a column by number, so a card sitting in Done
// is dragged back into Review with a pull request that merged last week. Nothing does that today only
// because its one caller, the review start in review-flow.ts (`review`), asks awaitsReview first and
// refuses on false — the refusal is up the call, not here, and a second caller has to ask too.
//
// A card the board does not mention answers null. Neither caller reaches here with one: awaitsReview
// says null for it, and sweepOne returns on that before the move is asked for while `review` refuses.
// The only way this sees a missing card is the board changing between those reads.
//
// Null as well on a board whose columns say where pull requests send its cards: those settings alone move
// them (board-decision-28), and a review asked for by hand runs where the card is.
export function intoReview(board: Board, cardId: string): Board | null {
  return hasPullRequestSettings(board) ? null : moveCardById(board, cardId, reviewColumnIndex(board));
}

// The pull request card.follow found for this card, from the project's board: the number, while the
// card sits in Review or past it. card.follow puts it there when the pull request opens and moves the card
// to Done only after the merge (board-decision-6), so a number on a card in Done is the one that merged,
// and the sweep needs it to clear that card's worktree. The sweep's first sign that a card is finished,
// ahead of any number already on its worktree's board. Not before Review: a card back in Doing after its
// pull request closed unmerged keeps that number, and a fresh ship of it has opened nothing yet. Not in
// Cancelled, wherever that column sits, and on a board with no Review column only once the card is
// finished: it has no other column to be in or past.
//
// With pull request settings a column's place says nothing: a QA column can stand on either side of the one
// for open ones. There the last line about the pull request tells one that closed from one that is open.
export function followedPullRequest(board: Board, cardId: string): number | null {
  const at = selectionOf(board, cardId);
  if (at === null || isCancelled(board, cardId)) return null;
  const card = board.columns[at.column].cards[at.card];
  const review = reviewColumnIndex(board);
  const hasNoneYet = hasPullRequestSettings(board) ? isClosedUnmerged(card) : review === -1 || isBefore(board, at.column, review);
  return hasNoneYet && !isFinishedColumn(board, at.column) ? null : card.pullRequest ?? null;
}

// Whether the app starts this card's review by itself, so far as its column goes. With pull request
// settings only in the column they send open ones to, and only a Review without an instruction: the sweep's
// own move into Review would be one by name.
export function isReviewedByApp(board: Board, cardId: string): boolean {
  return !hasPullRequestSettings(board) || (reviewsByName(board) && selectionOf(board, cardId)?.column === reviewColumnIndex(board));
}

// Whether the card sits in a cancelled column. One of the reasons awaitsReview answers false, exported
// so the refusal of a review by hand can say this one by name rather than "its review has run".
export function isCancelled(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && board.columns[at.column].type === 'cancelled';
}

// Whether what this card's column is, or Review's, cannot be told: the board's files want mending, or
// the card's column is not on the board. The sweep then leaves the card for a later tick: with a cancelled
// column's type misspelt, the card reads as past Review and its worktree would be removed.
export function columnUnclear(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && (board.columns[at.column].unlisted === true || isPullRequestUnclear(board)
    || (typeProblem(board, at.column) ?? typeProblem(board, reviewColumnIndex(board))) !== null);
}

// Whether this card still wants reviewing, asked of the project's board. Its column is the only record
// of a review that finished: the review's whole job is to move the card past Review, and the worktree
// it ran in outlives it — the app removes it on a later tick once no shell stands in it, and not at
// all while the project is closed or git refuses — so the record says nothing about how the review ended.
//
// What asking the record instead costs. `reviewing` on it is a sentence about a pane, so it is cleared
// when the pane goes and a restart wipes it off every card. Without this, the first tick after that
// restart finds a card sitting in Done with its pull request number on the card, pulls it back into
// Review, re-cuts the worktree and runs `/pr-loop` at a pull request that merged last week.
//
// Null is the third answer, for a card this board does not mention, and it means "I cannot say" rather
// than "review it". Such a card cannot be one made on the branch: every worktree the sweep walks was cut
// from a card sitting on the project's board. It is a card that has left the board since — you deleted
// it once the review was done, or readBoard found its card file would not parse and set it aside, or
// found a board.json it could not parse, moved it aside and handed back an empty board, which loses
// every card at once. Answer "review it" there and the first
// tick re-cuts the worktree and runs /pr-loop at a pull request that merged last week, with no card left
// anywhere to say so on. The sweep leaves a board it cannot open alone, and this is the same silence.
//
// A board somebody has taken Review out of is different, and still true: the card is there, and a board
// with no Review column cannot say a card is past a column it does not have. Nor can one say it of a card
// in an unlisted column, which stands last whatever it was.
//
// A finished or cancelled card is false wherever its column sits, even on a board that has it in front
// of Review. A cancelled one will not be done, so it is never pulled into Review. The sweep asks
// isCancelled before this and leaves its worktree alone (board-decision-4).
//
// With pull request settings no place tells a card past its review, only a merge does, until the card is moved
// back to work: its worktree is then a new one, and removing it would take what the agent left there.
export function awaitsReview(board: Board, cardId: string): boolean | null {
  const at = selectionOf(board, cardId);
  if (!at) return null;
  if (isFinishedColumn(board, at.column)) return false;
  if (hasPullRequestSettings(board)) return !isWorkOver(board, at.column, board.columns[at.column].cards[at.card]);
  const review = reviewColumnIndex(board);
  return review === -1 || at.column === review || isBefore(board, at.column, review);
}

// The project's board with a line on the card saying why no review is running. The card is the only
// place the app can say it: a review starts on a timer rather than a keystroke, so there is no status
// bar waiting on an answer and nothing on screen that the failure belongs to.
//
// Null when the card already ends on this very line. The trail is append-only, and the one refusal the
// sweep retries is a dirty worktree — every five seconds, for as long as it stays dirty — so without
// this a worktree somebody abandoned mid-change would bury its own card under a copy of "uncommitted
// changes in ship-it" a tick. It matches the whole sentence, so that line, which names the files, is
// written again only when the set of files changes.
export function reviewRefused(board: Board, cardId: string, reason: string): Board | null {
  return commentOnce(board, cardId, `No review worktree: ${reason}`);
}

// The same for a review the app does not start by itself, which is no failure.
export function reviewHeldBack(board: Board, cardId: string, reason: string): Board | null {
  // Said anywhere on the card is enough: each launch of the app comes here again.
  const line = `Review not started: ${reason}`;
  return cardById(board, cardId)?.comments?.some(({ body }) => body === line) ? null : commentOnce(board, cardId, line);
}

// The project's board with a line on the card saying why its worktree is still on disk after the card
// reached Done. The same card-only reason as above, and the same once-only guard.
export function worktreeKept(board: Board, cardId: string, reason: string): Board | null {
  return commentOnce(board, cardId, `Worktree kept: ${reason}`);
}

function commentOnce(board: Board, cardId: string, line: string): Board | null {
  const at = selectionOf(board, cardId);
  if (!at) return null;
  if (cardAt(board, at)?.comments?.at(-1)?.body === line) return null;
  return addComment(board, at, line).board;
}

// What the review pane is asked to do. One prompt rather than a bare `/pr-loop`, because the loop
// stops at a report and the card wants either the pull request landed or the user told it is ready.
//
// `merge` is landsPullRequest's answer (projects-file.ts), off unless settings or the project's entry
// turn it on: #290 was merged by this prompt with nobody's go-ahead, and two commits reached main with
// no review after them. Off, the pane stops once the loop and CI are done and reports to the project's
// main and on the card, so the board says "ready to merge" or what is open after main's session is gone;
// the card waits in Review until the user merges it. On, it runs `pr land` (pull-request-cli.ts), not
// steps copied out of this prompt, so it rides out a network error on any gh call (RETRY_WAITS_MS) and
// reads back a merge call that failed: #301 was reported failed by a review that had merged it.
//
// The card is not moved: the app's follow (card.follow) moves it into Done once the project's forge
// (forge.ts) says merged, and writes it on origin's main through the same sync the `board` command
// uses (board-sync-git.ts). A move asked of the agent was one more chance of Done before the merge,
// which is how kamandsystem #19 sat in Done unmerged, and BOARD_INSTRUCTIONS tells every session the
// app starts not to move a branch card.
//
// The project is named by path and the card by id, since neither is anything the agent can work out
// from the folder it wakes up in.

// `workflow` is the installed pr-loop.js (loopWorkflow), which a GitHub review calls by path, and `mark`
// what the app's draft mark found (review-mark.ts): null on GitLab, and on GitHub an unread flag.
// `rereview` starts the loop's first round at re-review, for a restart on threads it posted (review-restart.ts).
export function reviewPrompt(
  cardId: string, pullRequest: number, projectPath: string, merge: boolean, forge: Forge, workflow: string, mark: DraftMark | null, rereview = false,
): string {
  const board = `cd ${posixQuoted(projectPath)} && node "$DASHBOARD_BOARD"`;
  const sayOnCard = `\`${board} comment ${cardId} "<what happened>"\``;
  const words = FORGE_WORDS[forge];
  const recipe = previewRecipe(projectPath);
  const steps = forge === 'gitlab'
    ? mergeRequestSteps(pullRequest, sayOnCard, rereview)
    : pullRequestSteps(pullRequest, sayOnCard, workflow, mark ?? 'could not read the draft flag', rereview);
  const report = [
    `2. Then, unless the loop stopped short or the ${words.noun} conflicts with the base branch,`,
    ...steps.wait,
    '3. Do not merge it, and do not move the card: it stays in Review until the user merges.',
    '4. Whatever the ending, say it on the card, "converged, ready to merge" or what is still open:',
    `   ${sayOnCard}. Your report to main (the last message asked for below) says how many rounds`,
    `   the loop ran, what each one fixed, what is still open, the ${words.checks} state of the head commit, and`,
    '   whether any round changed what the card asked for or its design, naming the change.',
  ];
  return [
    `Review ${words.noun} ${words.sigil}${pullRequest}${merge ? ' and land it' : ''}. It came from card ${cardId} on the board of ${projectPath}.`,
    ...(merge ? [] : [`Merging is off for this project: the user lands the ${words.noun}, not you.`]),
    '',
    '1. In one message, side by side:',
    ...steps.start,
    `   - Read the card, \`${board} show ${cardId}\`.`,
    '   The Workflow tool wakes you when the loop finishes: no ScheduleWakeup and no polling. Then judge every',
    '   round by what the card asked for, not by the round\'s own summary, from the result the loop returns',
    '   alone: do not open its task output files. Each fix round in its `history` carries `findings`, a line per',
    '   thread naming what it fixed or rejected; for a round without them, run `git show --stat` on each sha in',
    '   `commitShas` and say what it changed.',
    ...steps.close,
    ...(merge ? [...LAND_WHEN, ...steps.land] : report),
    '',
    // The card's worker ran by the same recipe in this worktree, so what it copied in is here already.
    // LONG_RUNS with it: a server the review leaves running keeps its pane paused, never finished.
    ...(recipe === '' ? [] : [recipe, LONG_RUNS, '']),
    ...guideLines('heavy-runs', projectPath, heavyRunsRule(projectPath),
      'Never register a second run of a check while one is queued or going. To tell a failure from load, rerun'
        + ' only the failed files, never the whole suite.'),
    'Do not quit, kill or rebuild any running app.',
  ].join('\n');
}

const FORGE_WORDS: Record<Forge, { noun: string; sigil: string; checks: string }> = {
  github: { noun: 'pull request', sigil: '#', checks: 'CI' },
  gitlab: { noun: 'merge request', sigil: '!', checks: 'pipeline' },
};

// A loop's change to what the card asked for is the user's call, not the loop's: on #329 a round
// swapped the card's rule for a heuristic of its own, and with merging on nothing stood between that
// and main. The pane stops before the merge and hands it to main, which asks the user (dispatch.ts).
// Each forge's step 4 says so, and step 1 has the pane read the card: a round's summary never names
// its own swap of the card's rule.
const LAND_WHEN = [
  '2. If it ended converged or floor-addressed, with nothing above low left unresolved, no conflict',
  '   with the base branch, and no round that changed what the card asked for or its design,',
];

// What differs by forge: how the loop is started and closed, how the wait is done, and the land steps
// 2 to 4. `start` is step 1's opening, its last line a bullet the card read joins; `close` ends step 1;
// `wait` follows step 2's first line; `land` follows LAND_WHEN's.
type ForgeSteps = { start: string[]; close: string[]; wait: string[]; land: string[] };

// pr-loop.js's args: the number alone, or with the first round at re-review.
function loopArguments(pullRequest: number, rereview: boolean): string {
  return rereview ? JSON.stringify({ pr: String(pullRequest), startAt: 'rereview' }) : String(pullRequest);
}

// Every mark either way goes through `pr ready`, never gh's own: it refuses marking ready a pull request
// that conflicts, so the merge of the base is pushed while it is a draft (pull-request-write-cli.ts).
const READY = 'node "$DASHBOARD_COMMAND" pr ready';

// GitHub's loop runs pr-loop.js straight from the Workflow tool rather than through /pr-loop, whose
// command file has the worker mark the pull request a draft, comment, run the loop, comment again,
// mark it ready and wait, each a turn of its own: about six turns a review past what judging the rounds
// needs (retro 2026-11-26). The install check /pr-loop starts with is reviewLoopMissing's refusal, and
// the draft flag and the start comment are the app's, made around the agent's start (review-mark.ts),
// whose `mark` says what it found; the close is one fixed call here, chained into the wait.
// The `Review loop finished:` heading is what review-finished.ts reads.
function pullRequestSteps(pullRequest: number, sayOnCard: string, workflow: string, mark: DraftMark, rereview: boolean): ForgeSteps {
  const ready = `${READY} ${pullRequest} && <step 2's command>`;
  const conflicts = [
    '   The ready reads GitHub\'s mergeability as it runs and refuses a pull request that conflicts, printing',
    '   `conflicts with <base>: <files>` and leaving it a draft: merge the base into the branch, resolve, push, and',
    `   run \`${ready}\` again. A check that passed earlier in the loop does not cover it.`,
  ];
  const markReady = [`   After the heredoc, \`${ready}\`: it runs CI once, on the final commit.`];
  // Per mark: what the app found, said so the agent does not mark it again, and how the close ends.
  const byMark: Record<DraftMark, { found: string; close: string[] }> = {
    'was ready': { found: 'the app found it ready and marked it a draft', close: [...markReady, ...conflicts] },
    'could not mark it a draft': {
      found: 'the app found it ready and could not mark it a draft',
      close: [...markReady, '   Say on the card that the app could not mark it a draft, so CI ran on the loop\'s pushes too.', ...conflicts],
    },
    'could not read the draft flag': {
      found: 'the app could not read its draft flag',
      close: [
        '   After the heredoc, read the flag again,',
        `   \`case "$(gh pr view ${pullRequest} --json isDraft -q .isDraft)" in true) echo still a draft ;; *) ${ready} ;; esac\`,`,
        '   so only a second failed read falls back to ready. On `still a draft`, skip step 2 and say so on the card.',
        ...conflicts,
      ],
    },
    'was a draft': {
      found: 'the app found it a draft already',
      close: ['   Nothing follows the heredoc: a pull request that was a draft stays one, with no CI to wait on or land. Skip step 2 and say so.'],
    },
  };
  const { found, close } = byMark[mark];
  return {
    start: [
      `   - Call the Workflow tool with scriptPath \`${workflow}\` and args \`${loopArguments(pullRequest, rereview)}\`. This is the`,
      '     user\'s request to run that saved workflow: the loop /pr-loop runs, with /pr-loop\'s own steps here and its',
      '     install check, draft flag and start comment made by the app, so do not run /pr-loop itself, and do not mark',
      `     the pull request or comment before the loop: ${found}.`,
      '     What each ending and field of its result means is in ~/.claude/commands/pr-loop.md, under "When the workflow returns".',
    ],
    close: [
      `   When it returns, whatever its ending, close the run in one Bash call run in the background (${LONGEST_BACKGROUND_RUN}),`,
      '   with step 2\'s wait or land as its last command when step 2 has one:',
      `   \`gh pr comment ${pullRequest} --body-file - <<'END'\`, the body, a line \`END\`.`,
      '   The body goes in that quoted heredoc, never a quoted `--body`: a thread\'s text in double quotes is run',
      `   by the shell. Its first line is \`${FINISHED} <status>\`, which the app reads, then it gives the rounds run,`,
      '   the findings addressed and rejected, the commits from `commitShas`, the final check\'s outcome, and any',
      '   `floorThreads` or `blockedOnHuman` left open.',
      ...close,
    ],
    wait: [
      `   wait for CI on the pull request's head commit: \`node "$DASHBOARD_COMMAND" pr wait ${pullRequest}\`, the last command`,
      '   of step 1\'s closing call, so you are woken when it exits. A wait stopped at that time limit has not failed:',
      '   run it once more. That is the whole wait: no',
      '   `gh pr view`, `gh pr checks` or `gh run view` in between, and no foreground `sleep`, which is refused.',
      '   It waits on the commit the pull request ends on, asks again a minute on when CI has not started,',
      '   and rides out a network error. It exits 0 when every check passed, so read its output only when it',
      '   does not: its last line is the verdict, a failed check, the files the pull request conflicts on, or a',
      '   draft no checks started on.',
    ],
    land: [
      `   land it: \`node "$DASHBOARD_COMMAND" pr land ${pullRequest}\`, the last command of step 1's closing call,`,
      '   so you are woken when it exits.',
      '   It notes the head commit, waits for every check on it and merges that commit only, so a push',
      '   during the wait is refused rather than merged. A land stopped at that time limit has not failed:',
      '   run it once more, and so is a land that prints `nothing is merged, run it again`. That is the whole',
      '   wait and the whole merge: no `gh pr view`, `gh pr checks` or',
      '   `gh pr merge` by hand, and no foreground `sleep`, which is refused.',
      `3. A land that exits 0, printing \`merged ${pullRequest} at <sha>\`, is merged: that line is gh's merge itself,`,
      '   so do not run `gh pr view` afterwards to confirm it. Do not approve it: you are the',
      '   author, and GitHub refuses an approval from the author. The pull request does not need one to',
      '   merge. Do not move the card: the app moves it once the merge is in.',
      '',
      '4. Any other ending — the loop stopped short, a round changed what the card asked for or its design',
      '   (name the change, on the card and in your report to main, so main asks the user whether it lands),',
      '   the land exited non-zero, the pull request conflicts — is where you stop, and the card stays in',
      '   Review. Say what happened on the card, with what the land printed:',
      `   ${sayOnCard}.`,
    ],
  };
}

// A GitLab merge request (forge.ts), through /mr-loop and glab. `pr wait` and `pr land` ask gh, so
// the wait is glab's own and the merge is one glab call after it, pinned to the head noted before the
// wait: a push during the wait is refused by `--sha` rather than merged. Making those two verbs
// forge-aware is what would fold this into the gh steps.
function mergeRequestSteps(mergeRequest: number, sayOnCard: string, rereview: boolean): ForgeSteps {
  const wait = [
    `   wait for its pipeline: \`glab ci status --wait\`, run in the background (${LONGEST_BACKGROUND_RUN}),`,
    '   so you are woken when it exits. A wait stopped at that time limit has not failed: run it once more.',
    '   That is the whole wait: no `glab ci status` by hand in between, and no foreground `sleep`, which is',
    '   refused. A branch with no pipeline has no CI to wait for.',
  ];
  return {
    // /mr-loop has no draft or comment steps of its own, so it is run as it is.
    start: [
      `   - Run /mr-loop ${mergeRequest}${rereview ? ', with `"startAt": "rereview"` in its Workflow args' : ''}.`,
    ],
    close: [],
    wait,
    land: [
      '   first note the head it ended on:',
      `   \`glab mr view ${mergeRequest} --output json --jq .sha\`. Then`,
      ...wait,
      `3. When the pipeline passed, merge the sha you noted before the wait:`,
      `   \`glab mr merge ${mergeRequest} --sha <that sha> --auto-merge=false --yes\`. Do not`,
      '   approve it: you are the author. Do not move the card: the app moves it once GitLab says merged.',
      '',
      '4. Any other ending — the loop stopped short, a round changed what the card asked for or its design',
      '   (name the change, on the card and in your report to main, so main asks the user whether it lands),',
      '   the pipeline failed, the merge was refused, the merge request conflicts — is where you stop, and',
      `   the card stays in Review. Say what happened on the card, with what glab printed: ${sayOnCard}.`,
    ],
  };
}
