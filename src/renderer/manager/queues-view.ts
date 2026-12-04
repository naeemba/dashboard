import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { queuesScreen, screenRows, withdrawOf, type QueuesGroup, type QueuesRow } from './queues';
import { JOB_MARKS } from '../chat/chat-job';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { followQueue } from '../chat/chat-workers-view';
import { listedJobs, showJobLog, whenJobsRead } from '../chat/chat-job-view';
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
  // Takes the keyboard; arriving (`entering`) draws the jobs as last read too.
  focus(entering: boolean): void;
  runAction(action: Action): void;
};

function paragraph(className: string, text = ''): HTMLParagraphElement {
  const element = document.createElement('p');
  element.className = className;
  element.textContent = text;
  return element;
}

function cell(className: string, text: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

// How often the figures are worked out again while the screen shows: a running job's time goes on with
// nothing to say so. Only their text changes, so a running mark's spinner keeps turning.
const TICK_MS = 1_000;

// The manager's queues section (docs/manager): every project's queued pane starts, then the machine's
// jobs, in groups, one list the arrows walk. What the rows say and what a key takes on one is
// queues.ts's. The queue is followed through the workers popup's own reads; the jobs through the
// window's one read of them (chat-job-view.ts).
export function createQueuesView(options: QueuesOptions): QueuesView {
  const { bridge } = options;
  const element = document.createElement('div');
  element.className = 'view view-queues';
  element.tabIndex = -1;
  const held = paragraph('queues-held');
  const startList = document.createElement('ul');
  startList.className = 'queues-list';
  const noStarts = paragraph('queues-note', 'No pane start is waiting.');
  const jobList = document.createElement('ul');
  jobList.className = 'queues-list';
  const noJobs = paragraph('queues-note', 'No job is running, waiting or kept.');
  element.append(paragraph('queues-heading', 'Pane starts'), held, startList, noStarts, paragraph('queues-heading', 'Jobs'), jobList, noJobs);

  let rows: QueuesRow[] = [];
  let selected = 0;
  // The roster's reads tell this too, far more often than the queue changes: only a new queue redraws.
  let drawnStanding: QueueStanding | null = null;
  const standing = followQueue(bridge, () => { if (standing() !== drawnStanding) draw(false); });
  const screenNow = () => queuesScreen(standing(), listedJobs(), Date.now());

  function rowElement(row: QueuesRow): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'queues-row';
    item.classList.toggle('highlighted', row === rows[selected]);
    item.dataset.key = row.key;
    const mark = cell(`queues-mark ${row.mark}${row.mark === 'running' ? ' chat-spinner' : ''}`, JOB_MARKS[row.mark]);
    const place = cell('queues-place', row.place);
    const command = cell('queues-command', row.command);
    item.append(mark, place, command, cell('queues-failure', row.failure ?? ''), cell('queues-elapsed', row.elapsed), cell('queues-ago', row.ago), cell('queues-pane', row.pane));
    if (row === rows[selected]) item.append(...row.detail.map((line) => paragraph('queues-detail', line)));
    return item;
  }

  function groupElements(groups: QueuesGroup[]): HTMLLIElement[] {
    return groups.flatMap((group) => {
      const heading = document.createElement('li');
      heading.className = 'queues-group';
      heading.append(cell('', group.heading), cell('queues-count', String(group.rows.length)));
      return [heading, ...group.rows.map(rowElement)];
    });
  }

  // Drawn only while showing, as the log is: arriving draws it anyway. The selection follows the row
  // it was on as the lists move under it.
  function draw(scroll: boolean): void {
    if (element.closest('[hidden]')) return;
    drawnStanding = standing();
    const screen = screenNow();
    const previous = rows[selected]?.key;
    rows = screenRows(screen);
    selected = heldIndex(rows.map((row) => row.key), previous, selected);
    startList.replaceChildren(...groupElements(screen.starts));
    jobList.replaceChildren(...groupElements(screen.jobs));
    held.hidden = screen.held === null;
    held.textContent = `Held: ${screen.held ?? ''}`;
    noStarts.hidden = screen.starts.length > 0;
    noJobs.hidden = screen.jobs.length > 0;
    if (scroll) element.querySelector('.queues-row.highlighted')?.scrollIntoView({ block: 'nearest' });
  }

  function tick(): void {
    if (element.closest('[hidden]') || !element.isConnected) return;
    for (const row of screenRows(screenNow())) {
      const item = element.querySelector(`.queues-row[data-key="${CSS.escape(row.key)}"]`);
      const [elapsed, ago] = [item?.querySelector('.queues-elapsed'), item?.querySelector('.queues-ago')];
      if (elapsed) elapsed.textContent = row.elapsed;
      if (ago) ago.textContent = row.ago;
    }
  }
  setInterval(tick, TICK_MS);

  function openLog(): void {
    const target = rows[selected]?.target;
    if (target?.kind !== 'job') return;
    const { id, log } = target.job;
    showJobLog(bridge, id, log, options);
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

  whenJobsRead(() => draw(false));

  return {
    element,
    focus(entering) {
      element.focus();
      if (entering) draw(true);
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
