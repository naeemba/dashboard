import { failureText } from '../../shared/errors/failure';

// The end of a failed job's log, as the manager's preview draws it: its lines, `gone` once the queue
// keeps the job no more, or why it was not read.
export type JobTail = { kind: 'lines'; lines: readonly string[] } | { kind: 'gone' } | { kind: 'failed'; reason: string };

// Each job's tail, read once in the background the first time the preview asks: undefined until the
// answer lands, which redraws. Read once because a job's need is a job that ended, so its log is done
// being written; a read that failed is kept too, so a redraw every second does not ask again.
export function jobTails(
  read: (id: string) => Promise<{ lines: string[] } | null>,
  onRead: () => void,
): (id: string) => JobTail | undefined {
  const tails = new Map<string, JobTail | undefined>();
  return (id) => {
    if (tails.has(id)) return tails.get(id);
    tails.set(id, undefined);
    read(id)
      .then((tail): JobTail => (tail === null ? { kind: 'gone' } : { kind: 'lines', lines: tail.lines }))
      .catch((error: unknown): JobTail => ({ kind: 'failed', reason: failureText(error) }))
      .then((tail) => {
        tails.set(id, tail);
        onRead();
      });
    return undefined;
  };
}
