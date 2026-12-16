import { baseName } from '../../shared/app/base-name';
import { informationOnly, noticeText, type MainNotice } from '../chat/notice-hold';
import { entryAbout, type QueueEntry, type QueueWaits } from './pane-pool';
import { isLimitHold } from './usage-limit';

// What is said when the usage cap (`dashboard budget`) starts or stops holding the pane pool's queue:
// one line into the main of each project with a start held, and the same on the status bar, then a line
// again when it lets go. Five reviews waited 39 to 53 minutes behind the cap with nothing said until
// the person asked what the panes were waiting on.
//
// Claude's usage limit holds the queue through the same gate (usage-limit.ts), and is said in its own
// words, information only: a line that woke main would start a turn of main's on the same limit, and
// one blaming the cap would send main to change a budget that was never the cause (workers-decision-25).

// The mains told the cap or the limit holds the queue, by their project's path, and which one they
// were told of; null while it holds nothing.
export type BudgetHeld = { paths: ReadonlySet<string>; limit: boolean } | null;

// A line to one main, and the status bar's line: one that stays while the cap holds, one that passes
// when it lets go, and an empty one that clears it. `holds` is the entries it holds, by id, empty while
// it holds nothing: one waiting on a reason of its own is not among them.
export type BudgetNotices = {
  held: BudgetHeld; holds: ReadonlySet<string>; tell: { path: string; text: MainNotice }[]; status: { text: string; stays: boolean } | null;
};

export const BUDGET_LET_GO = 'The usage cap no longer holds the queue: what it held starts as worker slots free.';
export const LIMIT_LET_GO = informationOnly('Claude\'s usage limit no longer holds the queue: what it held starts as worker slots free.');

// The line naming the reason and every start it holds. The cap's reason is the budget's verdict line,
// which already says what lets it go for the limit in force (budget-cli.ts), so no remedy is added
// here; the limit's says until when.
export function budgetHoldText(reason: string, held: readonly QueueEntry[]): MainNotice {
  const named = held.map((entry) => `${entry.id} ${entryAbout(entry)} in ${baseName(entry.projectPath)}`).join(', ');
  if (isLimitHold(reason)) return informationOnly(`${reason}, so the queue starts nothing until then. Held: ${named}.`);
  return `The usage cap holds the queue: ${reason}. Held: ${named}.`;
}

// The entries the cap holds: every queued one but those waiting on a reason of their own.
const heldBy = (entries: readonly QueueEntry[], waits: QueueWaits) => entries.filter((entry) => !waits.each.has(entry.id));

// What to say and whom the cap now holds, `notices` below deciding the lines.
export function budgetNotices(held: BudgetHeld, read: string | null | undefined, entries: readonly QueueEntry[], waits: QueueWaits): BudgetNotices {
  const said = notices(held, read, entries, waits);
  return { ...said, holds: new Set(said.held === null ? [] : heldBy(entries, waits).map(({ id }) => id)) };
}

// `read` is the budget's last answer in this drain: why it holds, null for under the limit, undefined
// when the drain never asked, as it does not for an empty queue, nor while each entry waits on its own
// reason or the total cap holds them all. Unasked, nothing changes but an empty queue, which holds
// nothing, so the status bar's line goes. A main already told is not told again while the cap holds,
// however the figures move; one whose start is queued while it holds is told then. A hold passing from
// the cap to the limit, or back, is told afresh, since what lets it go is another thing.
function notices(held: BudgetHeld, read: string | null | undefined, entries: readonly QueueEntry[], waits: QueueWaits): Omit<BudgetNotices, 'holds'> {
  const none = { held, tell: [], status: null };
  if (read === undefined) return entries.length > 0 || held === null ? none : { held: null, tell: [], status: { text: '', stays: false } };
  if (read === null) {
    if (held === null) return none;
    const text = held.limit ? LIMIT_LET_GO : BUDGET_LET_GO;
    return { held: null, tell: [...held.paths].map((path) => ({ path, text })), status: { text: noticeText(text), stays: false } };
  }
  const limit = isLimitHold(read);
  const holding = heldBy(entries, waits);
  const text = budgetHoldText(read, holding);
  const same = held !== null && held.limit === limit;
  const told = same ? held.paths : new Set<string>();
  const fresh = [...new Set(holding.map((entry) => entry.dispatcherPath))].filter((path) => !told.has(path));
  return {
    held: { paths: new Set([...told, ...fresh]), limit },
    tell: fresh.map((path) => ({ path, text })),
    status: same ? null : { text: noticeText(text), stays: true },
  };
}
