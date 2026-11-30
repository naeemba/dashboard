// What the project's main is told of a review the app starts or holds (review-flow.ts), so main never
// polls for a start: every start says so, and a hold nobody is waiting on says why, once per reason.

export function reviewStartedNotice(title: string, pullRequest: number, pane: string): string {
  return `The review of "${title}" started on pull request #${pullRequest} in pane ${pane}.`;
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

export function reviewHeldNotice(title: string, pullRequest: number | null, reason: string): string {
  return `The review of "${title}"${pullRequest === null ? '' : ` (pull request #${pullRequest})`} is held: ${reason}.`;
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
