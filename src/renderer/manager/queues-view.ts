import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { clockTime } from '../../shared/chat/chat-status';
import { failureText } from '../../shared/errors/failure';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { queuesScreen, withdrawOf, type QueuesRow } from '../../shared/manager/queues';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { viewerOverlay } from '../app/overlay';
import { followQueue } from '../chat/chat-workers-view';
import { isActionOf } from '../keys/action-of';

export type QueuesOptions = {
  bridge: DashboardBridge;
  // The status bar's error span, under this section's own owner.
  onError(message: string): void;
  // The same span for what is not a failure: what a withdrawal answered.
  onNotice(message: string): void;
};

export type QueuesView = {
  element: HTMLElement;
  // Takes the keyboard; arriving (`entering`) reads the jobs again too.
  focus(entering: boolean): void;
  runAction(action: Action): void;
};

const clock = (time: string): string => clockTime(time) ?? '';

function paragraph(className: string, text = ''): HTMLParagraphElement {
  const element = document.createElement('p');
  element.className = className;
  element.textContent = text;
  return element;
}

// The manager's queues section (docs/manager): every project's queued pane starts, then the machine's
// jobs, one list the arrows walk. What the rows say and what a key takes on one is queues.ts's. The
// queue is followed through the workers popup's own reads; the jobs through main's jobs:change.
export function createQueuesView(options: QueuesOptions): QueuesView {
  const { bridge } = options;
  const element = document.createElement('div');
  element.className = 'view view-queues';
  element.tabIndex = -1;
  const startList = document.createElement('ul');
  startList.className = 'command-list queues-list';
  const held = paragraph('queues-note');
  const noStarts = paragraph('queues-note', 'No pane start is queued.');
  const jobList = document.createElement('ul');
  jobList.className = 'command-list queues-list';
  const noJobs = paragraph('queues-note', 'No job is queued, running or kept.');
  element.append(paragraph('queues-heading', 'Pane starts'), held, startList, noStarts, paragraph('queues-heading', 'Jobs'), jobList, noJobs);

  let jobs: ListedJob[] = [];
  let rows: QueuesRow[] = [];
  let selected = 0;
  // The roster's reads tell this too, far more often than the queue changes: only a new queue redraws.
  let drawnStanding: QueueStanding | null = null;
  const standing = followQueue(bridge, () => { if (standing() !== drawnStanding) draw(false); });

  function rowElement(row: QueuesRow): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'queues-row';
    item.classList.toggle('highlighted', row === rows[selected]);
    item.dataset.key = row.key;
    const text = paragraph('queues-text', `${row.name}  ${row.detail}`);
    // The whole line on hover: it is cut to the width.
    text.title = text.textContent ?? '';
    item.append(text);
    return item;
  }

  // Drawn only while showing, as the log is: arriving draws it anyway. The selection follows the row
  // it was on as the lists move under it.
  function draw(scroll: boolean): void {
    if (element.closest('[hidden]')) return;
    drawnStanding = standing();
    const screen = queuesScreen(drawnStanding, jobs, clock);
    const previous = rows[selected]?.key;
    rows = [...screen.starts, ...screen.jobs];
    selected = heldIndex(rows.map((row) => row.key), previous, selected);
    startList.replaceChildren(...screen.starts.map(rowElement));
    jobList.replaceChildren(...screen.jobs.map(rowElement));
    held.hidden = screen.held === null;
    held.textContent = `held: ${screen.held ?? ''}`;
    noStarts.hidden = screen.starts.length > 0;
    noJobs.hidden = screen.jobs.length > 0;
    if (scroll) element.querySelectorAll('.queues-row')[selected]?.scrollIntoView({ block: 'nearest' });
  }

  function readJobs(scroll: boolean): void {
    bridge.readJobs().then((listed) => {
      jobs = listed;
      options.onError('');
      draw(scroll);
    }, (error: unknown) => options.onError(`Jobs not read: ${failureText(error)}`));
  }

  function openLog(): void {
    const target = rows[selected]?.target;
    if (target?.kind !== 'job') return;
    const { id, log } = target.job;
    bridge.jobLog(id).then((tail) => {
      if (tail === null) return options.onNotice(`${id} is no longer kept; its log was ${log}`);
      const shown = document.createElement('pre');
      shown.className = 'queues-log';
      shown.textContent = [tail.log, '', ...(tail.lines.length === 0 ? ['The log is empty.'] : tail.lines)].join('\n');
      viewerOverlay('queues-log-viewer', shown);
      const dialog = shown.parentElement;
      if (dialog !== null) dialog.scrollTop = dialog.scrollHeight;
    }, (error: unknown) => options.onError(`Log of ${id} not read: ${failureText(error)}`));
  }

  function withdraw(): void {
    const target = withdrawOf(rows[selected]);
    if ('refused' in target) return options.onNotice(target.refused);
    const id = target.kind === 'start' ? target.id : target.job.id;
    const answer: Promise<{ output: string } | Refused> = target.kind === 'start'
      ? bridge.withdrawStart(id)
      : bridge.cancelJob(id);
    answer.then(
      (said) => options.onNotice('refused' in said ? said.refused : said.output),
      (error: unknown) => options.onError(`${id} not withdrawn: ${failureText(error)}`),
    );
  }

  // A click selects the row, then does what Enter does there.
  element.addEventListener('click', (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>('.queues-row') : null;
    const at = rows.findIndex((row) => row.key === item?.dataset.key);
    if (at === -1) return;
    selected = at;
    draw(false);
    openLog();
  });

  bridge.onJobsChange(() => { if (!element.closest('[hidden]')) readJobs(false); });

  return {
    element,
    focus(entering) {
      element.focus();
      if (entering) readJobs(true);
    },
    runAction(action) {
      if (!isActionOf(action, 'queues')) return;
      switch (action.kind) {
        case 'queues-select':
          selected = clampIndex(selected + (action.direction === 'up' ? -1 : 1), rows.length - 1);
          return draw(true);
        case 'queues-open': return openLog();
        case 'queues-withdraw': return withdraw();
        default: return action satisfies never;
      }
    },
  };
}
