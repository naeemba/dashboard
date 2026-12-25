// What the project's main is told of a review the app starts or holds (review-flow.ts), so main never
// polls for a start: every start says so, and a hold nobody is waiting on says why, once per reason.
// A start, and a hold that passes by itself, are information only: main hears them with the next notice
// that wakes it (mailbox.ts), not in a turn of their own.
import { informationOnly, type InformationOnly, type MainNotice } from '../messages/notice';

export function reviewStartedNotice(title: string, pullRequest: number, pane: string): InformationOnly {
  return informationOnly(`The review of "${title}" started on pull request #${pullRequest} in pane ${pane}.`);
}

// A review whose agent died, restarted once, stopped at a second death, or refused (review-restart.ts).
export function reviewRestartedNotice(title: string, pullRequest: number, pane: string, after: string, rereview: boolean): string {
  const at = rereview ? ', at re-review of the threads its loop already posted' : '';
  return `The review of "${title}" restarted on pull request #${pullRequest} in pane ${pane}${at}, after ${after}.`;
}

export function reviewStoppedNotice(title: string, pullRequest: number, after: string): string {
  return `The review of "${title}" on pull request #${pullRequest} ended again, after ${after}, and its loop had not said it finished. `
    + 'It was restarted once already, so the app does not restart it again.';
}

export function restartRefusedNotice(title: string, after: string, refused: string): string {
  return `The review of "${title}" ended after ${after}, and its restart was refused: ${refused}.`;
}

// Why a card's own agent holds its review. A pause is named with what it waits on (worker-roster.ts's
// waitingText), so a dev server left running reads as that and not as work: PR #91's review waited
// on one while `board review` said only "still working". `starts` is whether a start comes by itself
// once the pause ends (review-flow.ts), which with review.autoLoop off none does.
export function workingRefusal(title: string, pane: string, pause: string | null, starts: boolean): string {
  if (pause === null) return `the agent on "${title}" is still working`;
  const then = starts ? 'the review starts once that ends, so have it' : 'start the review again once it ends; have it';
  return `the agent on "${title}" ended its turn but is paused in ${pane}, ${pause}; ${then} `
    + 'stop anything it left running, such as a dev server, if its work is done';
}

// Why the app starts no review by itself on a branch that an agent in the sandbox worked on, and how the
// person does (workers-decision-26).
export function sandboxedHold({ branch, cardId }: { branch: string; cardId: string }): string {
  return `an agent in the sandbox worked on ${branch}, and a review runs that code outside the sandbox with the person's rights, so it waits for the person: `
    + `move the card out of Review and back into it on the board, or run \`dashboard board review ${cardId}\``;
}

// Why the app starts no review by itself of a pull request that is not on the card's own branch.
export function otherBranchHold(pullRequest: number, branch: string, entry: { branch: string; sandboxed?: true; cardId: string }): string {
  const how = entry.sandboxed ? 'set the card\'s number right first' : `run \`dashboard board review ${entry.cardId}\` if that is the one to review`;
  return `pull request #${pullRequest} is on ${branch}, not on this card's branch ${entry.branch}: ${how}`;
}

// `passes` is whether the hold ends by itself, an agent at work or paused; one that does not, a missing
// /pr-loop or a failed swap, asks main to act and wakes it. One that waits for the
// person asks nothing of main, and passes as the first kind.
export function reviewHeldNotice(title: string, pullRequest: number | null, reason: string, passes: boolean): MainNotice {
  const text = `The review of "${title}"${pullRequest === null ? '' : ` (pull request #${pullRequest})`} is held: ${reason}.`;
  return passes ? informationOnly(text) : text;
}

// Which holds main has been told, so the sweep's tick every five seconds says each reason once. A new
// reason is told again; a start clears the card.
export function heldNotices() {
  const told = new Map<string, string>();
  return {
    // Whether this reason was the last told for the card, asked before the work of telling it.
    said: (cardId: string, reason: string): boolean => told.get(cardId) === reason,
    due(cardId: string, reason: string): boolean {
      if (told.get(cardId) === reason) return false;
      told.set(cardId, reason);
      return true;
    },
    clear(cardId: string): void {
      told.delete(cardId);
    },
  };
}
