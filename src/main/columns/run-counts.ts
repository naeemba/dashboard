import { isRecord } from '../../shared/app/is-record';
import { isColumnNamed } from '../../shared/board/board';
import type { RunVerdict } from '../../shared/board/column-run';
import { isFilledText } from '../actions/input';
import type { KeptValue } from '../records/state';

// How often each card ran in each column since the person last moved it or ran it again, and why it
// failed there last since it passed there (board-decision-25). Kept over a restart, or a restart would start a
// card in a loop over.
// ponytail: a card deleted or finished with a count left keeps it, a line each; drop them by the board if that shows.

export const MOST_RUNS = 6;

type RunCount = { cardId: string; column: string; runs: number; failed?: string };
type CountedRun = Pick<RunCount, 'cardId' | 'column'>;

const isCount = (value: unknown): value is RunCount => isRecord(value) && isFilledText(value.cardId) && isFilledText(value.column)
  && typeof value.runs === 'number' && (value.failed === undefined || typeof value.failed === 'string');

export function runCounts(kept: KeptValue) {
  const read = kept.read();
  const keyOf = ({ cardId, column }: CountedRun): string => `${cardId}\0${column}`;
  const counts = new Map<string, RunCount>((Array.isArray(read) ? read.filter(isCount) : []).map((count) => [keyOf(count), count]));
  const save = () => kept.write([...counts.values()]);

  return {
    isSpent: (run: CountedRun): boolean => (counts.get(keyOf(run))?.runs ?? 0) >= MOST_RUNS,
    began(run: CountedRun): void {
      const key = keyOf(run);
      const before = counts.get(key);
      counts.set(key, { ...before, cardId: run.cardId, column: run.column, runs: (before?.runs ?? 0) + 1 });
      save();
    },
    // Answers why the run before it failed there, when this is a second fail. A run the person moved the card
    // away from is counted no more, and neither is its fail.
    ended(run: CountedRun, verdict: RunVerdict, reason: string): string | undefined {
      const key = keyOf(run);
      const count = counts.get(key);
      if (count === undefined) return undefined;
      // A pass is still a run, or two columns that pass a card back and forth would never stop.
      counts.set(key, { ...count, failed: verdict === 'fail' ? reason : undefined });
      save();
      return verdict === 'fail' ? count.failed : undefined;
    },
    renamed(cardIds: ReadonlySet<string>, from: string, to: string): void {
      const theirs = [...counts].filter(([, count]) => isColumnNamed(count.column, from) && cardIds.has(count.cardId));
      for (const [key, count] of theirs) {
        counts.delete(key);
        counts.set(keyOf({ ...count, column: to }), { ...count, column: to });
      }
      if (theirs.length > 0) save();
    },
    // Every column's: the person has the card in hand.
    startOver(cardId: string): void {
      const before = counts.size;
      for (const [key, count] of counts) if (count.cardId === cardId) counts.delete(key);
      if (counts.size < before) save();
    },
  };
}
