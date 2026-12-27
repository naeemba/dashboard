import './chat-tasks.css';
import { piece } from './chat-foot-view';
import type { FinishedTask } from '../../shared/chat/chat-agents';
import { keptRow, movedRow, nextRow, picksBelowFold, taskPanel, type Panel, type PanelRow } from './chat-task-panel';
import { pickedTask, type ChatTask, type ChatTasks } from '../../shared/chat/chat-tasks';
import { caselessKey, isModified } from '../keys/shortcuts';

// The panel over the box listing what Claude has running, and what ended in the last minute, as
// taskPanel in chat-task-panel.ts decides it: one row per agent, workflow or background command, each
// under the one that started it. Hidden with nothing to list. The task key takes the keyboard into it
// and picks the next row, which the stop and background keys act on; there the arrows walk the rows,
// Enter opens the picked one, and Escape gives the keyboard back to the box. A click picks the row it
// lands on and opens it, an agent's as Enter on the agents key's list does (chat-agents-view.ts), a
// workflow's as the workflow key does (chat-workflow-view.ts); a click on `+N more` unfolds the rest.
// A running row ends in a stop mark (✕): a click there picks the row and does what the stop key does.
export type TaskStrip = {
  element: HTMLElement;
  render(tasks: ChatTasks, finished: readonly FinishedTask[]): void;
  step(): void;
  // The picked task, as pickedTask in chat-tasks.ts decides it: an ended row's task is 'ended'. Null
  // in a pane too short to draw the strip.
  picked(): ChatTask | 'ended' | null;
  // The running tasks last drawn.
  tasks(): ChatTasks;
  holdsKeyboard(): boolean;
};

const STATE_GLYPHS: Record<PanelRow['state'], string> = { running: '●', done: '✓', failed: '✗', stopped: '■', ended: '?' };
const TICK_MS = 1000;

type StripActions = {
  open(task: ChatTask): void;
  stop(task: ChatTask | 'ended' | null): void;
  // What the stop key is bound to, for the stop mark's tooltip.
  stopKey(): string | null;
  onNotice(message: string): void;
};

export function createTaskStrip(actions: StripActions, back: () => void): TaskStrip {
  const element = document.createElement('div');
  element.className = 'chat-tasks';
  element.tabIndex = -1;
  element.hidden = true;
  const head = piece('chat-tasks-head', '');
  const list = document.createElement('div');
  list.className = 'chat-tasks-rows';
  element.append(head, list);
  let running: ChatTasks = [];
  let finished: readonly FinishedTask[] = [];
  let selected: string | null = null;
  let unfolded = false;
  let panel: Panel = taskPanel([], [], 0, false);
  // The row set last built: a tick that only moves the clocks writes their text, so a row's tooltip
  // stays up under the pointer.
  let built = '';
  let ticking = 0;

  // Outlives the focus the browser drops, with or without a focusout, off an element it stops drawing.
  let hadKeyboard = false;

  const holdsKeyboard = () => element.contains(document.activeElement);
  // A short pane does not draw the strip (chat-v3.css), and a row nobody sees is not one to act on.
  const isSquashed = () => !element.hidden && !element.checkVisibility();

  function taskOf(id: string | null): ChatTask | undefined {
    return running.find((task) => task.id === id) ?? finished.find((task) => task.id === id);
  }

  function rowElements(row: PanelRow): HTMLElement[] {
    const line = document.createElement('div');
    line.className = `chat-task ${row.state}`;
    line.dataset.task = row.id;
    line.title = row.command;
    line.style.paddingLeft = `${8 + row.depth * 16}px`;
    line.append(
      piece('chat-task-state', STATE_GLYPHS[row.state]),
      piece('chat-task-name', row.name),
      piece('chat-task-detail', row.detail),
      piece('chat-task-ending', row.stateText),
      piece('chat-task-time', row.elapsed),
    );
    // On every row, hidden but for a running one's, so the clocks above and below line up.
    const stop = piece('chat-task-stop', '✕');
    const key = actions.stopKey();
    if (row.state === 'running') stop.title = key === null ? 'Stop it' : `Stop it (${key} on the picked row)`;
    line.append(stop);
    if (!row.summary) return [line];
    const summary = piece('chat-task-summary', row.summary);
    summary.dataset.task = row.id;
    return [line, summary];
  }

  function draw(): void {
    panel = taskPanel(running, finished, Date.now(), unfolded);
    selected = keptRow(panel.ids, selected);
    // Asked first: the browser lets go of the focus as the strip is hidden.
    const held = holdsKeyboard();
    element.hidden = panel.rows.length === 0;
    if (element.hidden && held) back();
    tick(!element.hidden);
    head.textContent = panel.header;
    const shape = JSON.stringify([panel.hidden, panel.rows.map((each) => ({ ...each, elapsed: '' }))]);
    if (shape === built) {
      list.querySelectorAll('.chat-task-time').forEach((time, index) => { time.textContent = panel.rows[index].elapsed; });
    } else {
      built = shape;
      const more = panel.hidden > 0 ? [piece('chat-task-more', `+${panel.hidden} more`)] : [];
      list.replaceChildren(...panel.rows.flatMap(rowElements), ...more);
      mark();
    }
  }

  function tick(on: boolean): void {
    if (on && !ticking) ticking = window.setInterval(draw, TICK_MS);
    if (!on && ticking) {
      window.clearInterval(ticking);
      ticking = 0;
    }
  }

  function mark(): void {
    for (const row of list.querySelectorAll<HTMLElement>('.chat-task')) row.classList.toggle('selected', row.dataset.task === selected);
    list.querySelector('.chat-task.selected')?.scrollIntoView({ block: 'nearest' });
  }

  function pick(id: string | null): void {
    if (picksBelowFold(panel, id)) unfolded = true;
    selected = id;
    draw();
    mark();
  }

  function openPicked(): void {
    const task = taskOf(selected);
    if (task) actions.open(task);
  }

  element.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target.closest('.chat-task-more')) {
      unfolded = true;
      return draw();
    }
    const row = target.closest<HTMLElement>('[data-task]');
    if (!row) return;
    pick(row.dataset.task ?? null);
    if (!target.closest('.chat-task.running .chat-task-stop')) return openPicked();
    // A click is not the keyboard coming into the panel: it goes back to the box, the question first.
    back();
    actions.stop(pickedTask(running, selected));
  });

  element.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const key = caselessKey(event.key);
    const by = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
    if (by !== 0) pick(movedRow(panel.ids, selected, by));
    else if (key === 'Enter') openPicked();
    else return;
    event.preventDefault();
  });

  // The rest folds away again once the keyboard leaves the panel.
  element.addEventListener('focusout', (event) => {
    if (element.checkVisibility()) hadKeyboard = false;
    if (!unfolded || element.contains(event.relatedTarget as Node | null)) return;
    unfolded = false;
    draw();
  });

  element.addEventListener('focusin', () => { hadKeyboard = true; });

  // A pane that got too short for the strip gives the keyboard back; a screen that is itself out of sight
  // does not take it. The browser may not have dropped the focus yet when this runs.
  new ResizeObserver(() => {
    if (element.checkVisibility()) return;
    const lost = holdsKeyboard() || (hadKeyboard && document.activeElement === document.body);
    hadKeyboard = false;
    unfolded = false;
    if (lost && element.parentElement?.checkVisibility()) back();
  }).observe(element);

  return {
    element,
    render(tasks, ended) {
      // Every paint asks, a streamed token included; the panel is only redrawn when a task changed.
      if (tasks === running && ended === finished) return;
      running = tasks;
      finished = ended;
      draw();
    },
    step() {
      if (isSquashed()) return actions.onNotice('This pane is too short to show its tasks. Make it taller to pick one.');
      pick(nextRow(panel.ids, selected));
      if (selected === null) back();
      else element.focus();
    },
    picked: () => isSquashed() ? null : pickedTask(running, selected),
    tasks: () => running,
    holdsKeyboard,
  };
}
