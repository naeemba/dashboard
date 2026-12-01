import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { EMPTY_LOG } from '../../shared/jobs/job-result';
import { viewerOverlay } from '../app/overlay';

// The job queue as the window last read it, which a job's card on a Claude screen and the manager's
// queues screen draw from, and the
// viewer of a job's log, the queues screen's and a card's alike.

let listed: readonly ListedJob[] = [];

export const listedJobs = (): readonly ListedJob[] => listed;

// What draws from the list, told after each read: the cards, and the manager's queues screen.
const readers: Array<() => void> = [];

export const whenJobsRead = (redraw: () => void): void => void readers.push(redraw);

// Reads the queue now and again on every jobs:change, then tells every reader, `redraw` the first: once
// for the window. A read that works clears what a failed one said.
export function followJobs(bridge: DashboardBridge, onError: (message: string) => void, redraw: () => void): void {
  whenJobsRead(redraw);
  const read = () => bridge.readJobs().then((jobs) => {
    listed = jobs;
    onError('');
    for (const redraw of readers) redraw();
  }, (error: unknown) => onError(`Jobs not read: ${failureText(error)}`));
  bridge.onJobsChange(() => void read());
  void read();
}

// The last lines of a job's log over the app, scrolled to its end, or why not.
export function showJobLog(bridge: DashboardBridge, id: string, log: string, say: { onNotice(message: string): void; onError(message: string): void }): void {
  bridge.jobLog(id).then((tail) => {
    if (tail === null) return say.onNotice(`${id} is no longer kept; its log was ${log}`);
    const shown = document.createElement('pre');
    shown.className = 'queues-log';
    shown.textContent = [tail.log, '', ...(tail.lines.length === 0 ? [EMPTY_LOG] : tail.lines)].join('\n');
    viewerOverlay('queues-log-viewer', shown);
    const dialog = shown.parentElement;
    if (dialog !== null) dialog.scrollTop = dialog.scrollHeight;
  }, (error: unknown) => say.onError(`Log of ${id} not read: ${failureText(error)}`));
}
