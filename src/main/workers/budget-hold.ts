import { baseName } from '../../shared/app/base-name';
import { entryAbout, type QueueEntry, type QueueWaits } from './pane-pool';

// What is said when the usage cap (`dashboard budget`) starts or stops holding the pane pool's queue:
// one line into the main of each project with a start held, and the same on the status bar, then a line
// again when it lets go. Five reviews waited 39 to 53 minutes behind the cap with nothing said until
// the person asked what the panes were waiting on.

// The mains told the cap holds the queue, by their project's path; null while it holds nothing.
export type BudgetHeld = ReadonlySet<string> | null;

// A line to one main, and the status bar's line: one that stays while the cap holds, one that passes
// when it lets go, and an empty one that clears it.
export type BudgetNotices = { held: BudgetHeld; tell: { path: string; text: string }[]; status: { text: string; stays: boolean } | null };

export const BUDGET_LET_GO = 'The usage cap no longer holds the queue: what it held starts as worker slots free.';

// The line naming the reason, every start it holds and the command that raises the cap.
export function budgetHoldText(reason: string, held: readonly QueueEntry[]): string {
  const named = held.map((entry) => `${entry.id} ${entryAbout(entry)} in ${baseName(entry.projectPath)}`).join(', ');
  return `The usage cap holds the queue: ${reason}. Held: ${named}. Raise it with \`budget --cap <n>\`.`;
}

// `read` is the budget's last answer in this drain: why it holds, null for under the limit, undefined
// when the drain never asked, as it does not for an empty queue, nor while each entry waits on its own
// reason or the total cap holds them all. Unasked, nothing changes but an empty queue, which holds
// nothing, so the status bar's line goes. A main already told is not told again while the cap holds,
// however the figures move; one whose start is queued while it holds is told then.
export function budgetNotices(held: BudgetHeld, read: string | null | undefined, entries: readonly QueueEntry[], waits: QueueWaits): BudgetNotices {
  const none = { held, tell: [], status: null };
  if (read === undefined) return entries.length > 0 || held === null ? none : { held: null, tell: [], status: { text: '', stays: false } };
  if (read === null) {
    if (held === null) return none;
    return { held: null, tell: [...held].map((path) => ({ path, text: BUDGET_LET_GO })), status: { text: BUDGET_LET_GO, stays: false } };
  }
  const holding = entries.filter((entry) => !waits.each.has(entry.id));
  const text = budgetHoldText(read, holding);
  const told = held ?? new Set<string>();
  const fresh = [...new Set(holding.map((entry) => entry.dispatcherPath))].filter((path) => !told.has(path));
  return {
    held: new Set([...told, ...fresh]),
    tell: fresh.map((path) => ({ path, text })),
    status: held === null ? { text, stays: true } : null,
  };
}
