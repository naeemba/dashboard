import { icon } from '../app/icons';
import type { Action } from '../../shared/keys/actions';
import { isActionOf } from '../../shared/keys/action-of';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { isBareCharacter } from '../keys/shortcuts';
import { sendSummary, type SendPlan } from '../panes/free-pane';
import {
  anyRunning, commandKeys, COMMAND_KEY, hasTail, idleTask, taskSummary, type TaskResult,
} from '../../shared/manager/tasks';

export type CommandProject = { name: string; path: string };

export type CommandOptions = {
  // Every open project, asked for again on every arrival rather than handed over once, so a project
  // opened since you were last here has a row.
  projects(): readonly CommandProject[];
  runTask(command: string, projectPaths: string[]): void;
  // The other way to run it: typed into a live shell rather than a process of its own. Which pane in
  // each project takes it is free-pane.ts's answer, and the plan it hands back is what this screen
  // reports — a project that had no free pane is named, never silently left out.
  //
  // A promise because what is running in each pane is main's to say, and asking is a round trip. The
  // line is typed once the answer is back, so the gap is one tick and nothing is on screen for it.
  runInPanes(command: string, projectPaths: string[]): Promise<SendPlan>;
  cancelTasks(): void;
  // What an action is bound to right now, read fresh on every redraw rather than handed over once, so
  // rebinding a key in the settings screen rewrites the hint under the list and the status bar with it
  // — status.ts's managerLabel takes the picker's binding the same way and for the same reason.
  binding(actionName: string): string;
  // Redraws the status bar, which names what the selection is on.
  onChanged(): void;
};

export type CommandView = {
  element: HTMLElement;
  render(): void;
  statusLabel(): string;
  runAction(action: Action): void;
  // One result in, from main. The view redraws itself and tells the renderer, so the status bar moves
  // with it.
  update(result: TaskResult): void;
  focus(): void;
};

// The command box is the first thing the selection walks over, and the project rows follow it.
const COMMAND_ROW = 0;

export function createCommandView(options: CommandOptions): CommandView {
  const element = document.createElement('div');
  element.className = 'view view-command';
  // Focusable, so the selection can leave the command box and Space stops being a space. That is the
  // whole mechanism: while the box has the keyboard a space is typed into it, and while this element
  // has it a space is a mark. Nothing has to decide which — whichever has focus answers.
  element.tabIndex = -1;

  const label = document.createElement('label');
  label.className = 'command-label';
  label.append(icon('command'), 'Command');
  const input = document.createElement('input');
  input.className = 'command-input';
  input.type = 'text';
  input.placeholder = 'npm audit';
  // Every box you type into carries this. Without it a Persian command runs away from the caret and
  // Home and End go to the opposite ends of what you see.
  input.dir = 'auto';
  label.append(input);

  const list = document.createElement('ul');
  list.className = 'command-list';
  const empty = document.createElement('p');
  empty.textContent = 'No project is open, so there is nothing to run a command in.';
  const keys = document.createElement('p');
  keys.className = 'command-keys';
  element.append(label, list, empty, keys);

  // Which projects a run covers. Everything starts marked, so a command typed and Enter pressed runs
  // everywhere — the common case costs no marking at all. Held by path rather than by position: a
  // project opened in front of another must not hand its mark to somebody else.
  const unmarked = new Set<string>();
  // Which rows are showing their output. Same reasoning, same shape.
  const opened = new Set<string>();
  const results = new Map<string, TaskResult>();
  // The rows render() last drew, so the functions below read the same list the screen is showing
  // rather than asking options.projects() again and risking an answer that has already moved on.
  let currentProjects: readonly CommandProject[] = [];
  let selected = COMMAND_ROW;
  // What the selection is on, rather than where it is. render() also runs passively, off a task result
  // arriving from main, and a project list that has changed underneath a bare index would slide the
  // highlight onto a different project than the one you were looking at — manager.ts's selectedKey is
  // the same fix for the same reason.
  let selectedKey = COMMAND_KEY;
  let running = false;
  // Whether a fan-out to the panes is still waiting on main for the panes it may use.
  let sending = false;
  // What the last run into the panes did. Held rather than printed and forgotten, because that run
  // leaves nothing on this screen: the output is in a shell on another page, so without this line a
  // command sent to five panes and a command sent to none look identical here.
  let lastSend = '';

  function keyAt(index: number): string {
    return commandKeys(currentProjects)[index] ?? COMMAND_KEY;
  }

  // What the one key that is not Space does here, named by whatever it is bound to. Nothing hears the
  // cancel key while nothing is running, so the idle line does not offer it: a line saying "Escape
  // cancels" on a screen where Escape does nothing is a way out that is not there.
  function keyHint(): string {
    if (running) return `${options.binding('command-cancel')} stops it`;
    return `${options.binding('command-open')} runs it · `
      + `${options.binding('command-run-in-panes')} runs it in a pane`;
  }

  // Where the selection is and what it is on, always written together: set one without the other and
  // the next redraw hunts for a row the highlight is no longer on and drags it back.
  function setSelection(index: number): void {
    selected = index;
    selectedKey = keyAt(index);
  }

  // The project the selection is on, or null when it is on the command box.
  function selectedProject(): CommandProject | null {
    return selected === COMMAND_ROW ? null : currentProjects[selected - 1] ?? null;
  }

  function resultFor(path: string): TaskResult {
    return results.get(path) ?? idleTask(path);
  }

  // Moves the keyboard to wherever the selection is, unconditionally. Safe from a key or a click,
  // because both mean this screen already has the keyboard's attention. render() must not call this
  // directly — see the guarded call inside it — because render() also runs off a task result arriving
  // from main, which has nothing to do with which screen you are looking at.
  function focusSelection(): void {
    if (selected === COMMAND_ROW) input.focus();
    else element.focus();
  }

  function move(direction: 'up' | 'down'): void {
    setSelection(clampIndex(selected + (direction === 'down' ? 1 : -1), currentProjects.length));
    render();
    focusSelection();
    options.onChanged();
  }

  function toggleMark(project: CommandProject): void {
    if (unmarked.has(project.path)) unmarked.delete(project.path);
    else unmarked.add(project.path);
  }

  // The command and the projects it covers, or null when there is nothing to run — an empty box, or
  // every project unmarked. Both ways of running ask the same question, so neither can end up running
  // in a project the other would have left out.
  function pending(): { command: string; paths: string[] } | null {
    const command = input.value.trim();
    if (command === '') return null;
    const paths = currentProjects.map((project) => project.path).filter((path) => !unmarked.has(path));
    return paths.length === 0 ? null : { command, paths };
  }

  function run(): void {
    const job = pending();
    if (job === null) return;
    const { command, paths } = job;
    running = true;
    // The pane run's line goes: it described a different run, and leaving it up beside rows that are
    // filling in now reads as this run's answer.
    lastSend = '';
    // Last run's answers go as this one starts. A row showing yesterday's exit code beside four that
    // say `running` is a row you will read as this run's.
    for (const path of paths) results.delete(path);
    options.runTask(command, paths);
    render();
    options.onChanged();
  }

  // Into the shells instead. Nothing is marked as running here: once the line is typed the pane owns
  // it, and this screen has no way to know when it finishes — that is the trade for being able to take
  // over mid-run, which is the whole reason for this key.
  async function runInPanes(): Promise<void> {
    // One run at a time. Which pane takes the line is a question to main now, and nothing on screen
    // changes while the answer is out — so holding the key sends the command into every pane twice,
    // the second time on top of the first, with the status bar only ever reporting the last of them.
    if (sending) return;
    const job = pending();
    if (job === null) return;
    sending = true;
    try {
      lastSend = sendSummary(await options.runInPanes(job.command, job.paths));
    } finally {
      sending = false;
    }
    // Back to the box, because the box is the only row whose label carries that sentence. The key
    // fires from any row — press it with the selection on a project and the one line saying the run
    // missed two projects would be written down and never shown.
    setSelection(COMMAND_ROW);
    render();
    focusSelection();
    options.onChanged();
  }

  // Enter: run it from the box, or open what a project printed from a row. One key, and what it does
  // is whatever the row it is on does — the same arrangement the manager's list has.
  function open(): void {
    const project = selectedProject();
    if (project === null) return run();
    // A row with nothing under it has nothing to toggle open, so Enter falls through to the same run
    // the command box does — hasTail in tasks.ts says why.
    if (!hasTail(resultFor(project.path))) return run();
    if (opened.has(project.path)) opened.delete(project.path);
    else opened.add(project.path);
    render();
    options.onChanged();
  }

  function cancel(): void {
    if (!running) return;
    options.cancelTasks();
  }

  function projectRow(project: CommandProject, index: number): HTMLElement {
    const item = document.createElement('li');
    item.className = 'command-project';
    const mark = document.createElement('span');
    mark.className = 'command-mark';
    // A span of its own, so the name beside it holds a folder's name and nothing else — a marker
    // sharing that span crosses to the far side of a Persian name and stops lining up.
    mark.append(icon(unmarked.has(project.path) ? 'unchecked' : 'checked'));
    const name = document.createElement('span');
    name.className = 'command-name';
    name.textContent = project.name;
    const result = resultFor(project.path);
    const summary = document.createElement('span');
    summary.className = 'command-summary';
    summary.textContent = taskSummary(result);

    const lines = result.tail;
    const tail = document.createElement('pre');
    tail.className = 'command-tail';
    tail.textContent = lines.join('\n');
    tail.hidden = !opened.has(project.path) || lines.length === 0;
    item.append(mark, name, summary, tail);

    // A click moves the selection to the row first and then does what Enter does there.
    item.addEventListener('click', () => {
      setSelection(index + 1);
      render();
      focusSelection();
      open();
      options.onChanged();
    });
    if (selected === index + 1) item.classList.add('highlighted');
    return item;
  }

  function render(): void {
    currentProjects = options.projects();
    setSelection(heldIndex(commandKeys(currentProjects), selectedKey, selected));
    empty.hidden = currentProjects.length > 0;
    label.classList.toggle('highlighted', selected === COMMAND_ROW);
    keys.textContent = running ? keyHint() : `${keyHint()} · Space marks a project`;
    list.replaceChildren(...currentProjects.map((project, index) => projectRow(project, index)));
    // Only when this screen already holds the keyboard. render() also runs off a task result arriving
    // from main, which arrives no matter which section is showing — a command finishing while you read
    // the board must not snatch the keyboard out of it and drop it here.
    if (element.contains(document.activeElement)) focusSelection();
  }

  // A click is not the only way the box gets focus — Tab does too, and so does the exported `focus()`
  // landing here on arrival. Whichever way it happens, the selection is pulled onto the command row
  // immediately, so a selection left on a project row from before can never intercept the Space that
  // was meant for the box: selectedProject() would still find that project and steal the keystroke.
  input.addEventListener('focus', () => {
    if (selected === COMMAND_ROW) return;
    setSelection(COMMAND_ROW);
    render();
    options.onChanged();
  });

  // Editing the box is the same situation run() clears the line for: it described a different command,
  // and leaving it up beside a command that has not been sent anywhere reads as that command's answer.
  input.addEventListener('input', () => {
    if (lastSend === '') return;
    lastSend = '';
    options.onChanged();
  });

  // Everything the window did not claim. Only Space, and only once the selection has left the command
  // box — while the box has the keyboard this listener never sees it, because the space is typed.
  // isBareCharacter is what keeps a modified key out; shortcuts.ts says why.
  element.addEventListener('keydown', (event) => {
    if (!isBareCharacter(event) || event.key !== ' ') return;
    const project = selectedProject();
    if (project === null) return;
    event.preventDefault();
    toggleMark(project);
    render();
    options.onChanged();
  });

  return {
    element,
    render,
    statusLabel(): string {
      const project = selectedProject();
      if (project === null) {
        const sent = lastSend === '' ? '' : ` · ${lastSend}`;
        return `command · ${running ? 'running · ' : ''}${keyHint()}${sent}`;
      }
      const marked = unmarked.has(project.path) ? 'not marked' : 'marked';
      return `${project.name} · ${marked} · ${taskSummary(resultFor(project.path))}`;
    },
    runAction(action: Action): void {
      if (!isActionOf(action, 'command')) return;
      switch (action.kind) {
        case 'command-select': return move(action.direction);
        case 'command-open': return open();
        case 'command-run-in-panes': return void runInPanes();
        case 'command-cancel': return cancel();
        default: return action satisfies never;
      }
    },
    update(result: TaskResult): void {
      results.set(result.projectPath, result);
      running = anyRunning(results.values());
      // A row whose output has just gone shuts itself, rather than staying open over nothing and
      // leaving a gap under the name.
      if (!hasTail(result)) opened.delete(result.projectPath);
      render();
      options.onChanged();
    },
    // The one deliberate exception to render()'s guarded focus-sync: called by the renderer when this
    // screen is entered, precisely when it does not yet hold the keyboard, so it must move focus
    // unconditionally rather than finding nothing to guard against and doing nothing.
    focus(): void {
      focusSelection();
    },
  };
}
