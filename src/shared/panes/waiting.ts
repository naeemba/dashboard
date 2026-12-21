import type { WorkerState } from '../app/bridge';

// What a bell means. Three questions with three answers, kept here rather than inline in the handler
// so they can be tested: does this bell mark the pane, does it raise a banner, and which panes on a
// page are currently asking for you. `renderer.ts` reads the browser for the two flags and wires the
// answers to the screen.

// A bell from the pane you are looking at is not news — you are already there, and a shell rings it
// for ordinary things like an ambiguous tab-completion. Every other pane is marked, including every
// pane on the board, where nothing holds the keyboard at all.
export function marksWaiting(windowFocused: boolean, isFocusedPane: boolean): boolean {
  return !windowFocused || !isFocusedPane;
}

// A bell is not proof the pane wants you. An agent rings on its way past something — a teammate
// finishes, a message lands, an update installs — and goes straight back to work, so the mark would
// go up on a pane that is mid-run and the banner would name a question nobody is asking.
// The screen says which it is. Two things only an agent still working prints: the key that stops it,
// and its spinner, which is a word left hanging on an ellipsis with the seconds so far after it.
// Both are gone the moment it is really asking you something.
// The seconds are only read as a spinner when that ellipsis is in front of them. Every pane's bell
// comes through here, including the shells, and a bare `(12s)` is what an ordinary build prints on
// its way to failing — take that for a spinner and the pane never goes yellow, so you never find out
// the build broke and nothing on screen says why.
const BUSY = /esc to interrupt|(?:…|\.\.\.)\s*\(\d+s\b/i;

// The whole screen rather than the last few lines: the spinner is not the bottom line. An agent draws
// its input box under it, and the box alone is three lines before anything else the screen holds.
export function looksBusy(screen: readonly string[]): boolean {
  return screen.some((line) => BUSY.test(line));
}

// A pane is in one of three states, not two independent flags: it is quiet, or it is asking, or it is
// asking and has already had its banner. One field, because 'notified but not asking' is not a state a
// pane can be in — and arriving at the pane puts it back to 'quiet' in a single write, so there is no
// pair of flags anyone has to remember to clear together.
export type Bell = 'quiet' | 'waiting' | 'notified';

// The banner is only worth raising when the window is behind something else, and only once per mark.
// Without the second half, a watcher that rings on every failing run leaves a stack of the same
// sentence in Notification Center. A pane marked while you were in the app is still only 'waiting', so
// it does get its banner when it rings again after you have walked away.
export function raisesNotification(windowFocused: boolean, bell: Bell): boolean {
  return !windowFocused && bell !== 'notified';
}

// Whether a pane is asking for you at all, which both states other than 'quiet' mean: 'notified' is
// 'waiting' that has already had its banner. One place says so, so the tab strip going yellow and the
// manager listing the pane can never disagree about which panes are asking.
export function isRinging(bell: Bell): boolean {
  return bell !== 'quiet';
}

// Whether a bell is worth a redraw. A pane already marked has nothing new to say about itself: the
// tab is yellow already, and a redraw rebuilds every tab and writes the session file, for a pane that
// can ring once a second. The manager is the exception, because its row prints the pane's last lines —
// a second bell there means the question on screen has been replaced by another one, and a row still
// showing the old one takes your answer to a question the agent has stopped asking.
export function redrawsForBell(bell: Bell, onManager: boolean): boolean {
  return !isRinging(bell) || onManager;
}

// The tab strip only has room for the project name, so the panes are named in the right-hand span
// instead — otherwise arriving at a yellow project tells you nothing about which of its six panes rang.
export function waitingNames(panes: readonly { bell: Bell; name: string }[]): string[] {
  return panes.filter((pane) => isRinging(pane.bell)).map((pane) => pane.name);
}

// Whether any of them is asking, for the callers that only want the mark rather than the names — the
// tab strip's dot. Beside waitingNames because it is the same question with the answer thrown away,
// and asking it this way costs no pane a name nobody reads.
export function anyWaiting(panes: readonly { bell: Bell }[]): boolean {
  return panes.some((pane) => isRinging(pane.bell));
}

// Main's bell. It is the Claude screen, not a terminal, so it never rings: a question it is waiting on
// is the same news a pane's bell is, and its answer, on any screen, is the bell going quiet.
export function questionBell(asking: boolean): Bell {
  return asking ? 'waiting' : 'quiet';
}

// A worker screen's bell once a digit on its manager row has answered the first of its questions. It
// rings once per ask, as each arrives, so one already queued behind the answered ask rings no more:
// the bell stays up for it, and comes off only when nothing is left to answer.
export function bellAfterAnswer(bell: Bell, stillAsking: boolean): Bell {
  return stillAsking ? bell : 'quiet';
}

// What a pane needs of you, the one answer the tab strip's dot, the top-right notice and its sound all
// read: asking is a bell up (a question, a permission, main's ask), done is a worker's turn over with
// its report unread. Asking wins, since a pane that asks again after its turn wants an answer first.
export type NeedOfYou = 'asking' | 'done';

export function needOf(pane: { bell: Bell; mark?: WorkerState }): NeedOfYou | null {
  if (isRinging(pane.bell)) return 'asking';
  return pane.mark === 'done' ? 'done' : null;
}

// A project's tab says the most pressing need of any of its panes.
export function mostPressing(panes: readonly { bell: Bell; mark?: WorkerState }[]): NeedOfYou | null {
  const needs = panes.map(needOf);
  if (needs.includes('asking')) return 'asking';
  return needs.includes('done') ? 'done' : null;
}

// What a worker's hooks report, read as a bell. Blocked is a permission prompt, which only you can
// answer, so it rings; done is for the main session, which hears about it on its own, and a banner per
// finished worker would bury the ones that are asking.
export function markRings(state: WorkerState): boolean {
  return state === 'blocked';
}
