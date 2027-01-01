import { afterSheet, agentRows, taskOpening, type FinishedTask } from '../../shared/chat/chat-agents';
import { openTaskOutput } from './chat-task-output-view';
import { taskName, type ChatTask, type ChatTasks } from '../../shared/chat/chat-tasks';
import type { ChatEntry, Transcript } from '../../shared/chat/chat-transcript';
import { clampIndex } from '../../shared/app/clamp-index';
import { foldOf, redrawEntries, type DrawnEntry } from './chat-entries';
import { createSheetWalk, type SheetCommand } from './chat-selection';
import { screenClick } from './chat-screen-click';
import { watchFileLinks } from './chat-file-links';
import { openLinkMenu } from './chat-link-menu';
import { nearBottom } from './chat-scroll';
import type { ChatViewOptions } from './chat-view';
import { searchOverlay, viewerOverlay, type ClosedBy } from '../app/overlay';
import { matchesBinding } from '../../shared/keys/binding';
import { isModified } from '../keys/shortcuts';
import { showJobLog } from './chat-job-view';

// The agents key's list of what ran this conversation, running first, then finished, and one agent's
// whole conversation over the screen, drawn like the main one and kept up while it runs. Up and Down
// walk its entries, Enter unfolds the one picked, the image and copy keys step through the picked one's
// pictures or blocks, or the whole sheet's with none picked, and Escape goes back to the list, whose own Escape
// gives the keyboard back to the box; a click beside any of these sheets closes it outright
// (afterSheet). A click on a strip row opens its agent the same way; a workflow's
// opens its phases, and a shell command's or a Monitor's its output (chat-task-output-view.ts).
export type AgentsView = {
  show(): void;
  open(task: ChatTask): void;
  // The transcript changed: the open list or conversation follows it.
  update(): void;
};

type Say = Pick<ChatViewOptions, 'bridge' | 'slot' | 'onNotice' | 'onError' | 'goToPane' | 'openFile' | 'projectPath' | 'editFile' | 'openInBrowser' | 'hasEditor' | 'isAway' | 'binding'> & { openPdf(tile: HTMLElement): void; openWorkflow(task: ChatTask, closed: (by: ClosedBy) => void): void };

// The app's own key lookup passes over a dialog, so the sheet matches these itself.
const SHEET_KEYS: [string, SheetCommand][] = [['claude-image', 'image'], ['claude-copy', 'copy']];

export function createAgentsView(transcript: () => Transcript, say: Say, back: () => void): AgentsView {
  let listChanged: (() => void) | null = null;
  let drawConversation: (() => void) | null = null;
  let listedTasks: ChatTasks | null = null;
  let listedFinished: FinishedTask[] | null = null;

  function show(): void {
    const { tasks, finished } = transcript();
    if (tasks.length === 0 && finished.length === 0) {
      say.onNotice('No agent, workflow or background command has run in this conversation since the screen opened.');
      return back();
    }
    void searchOverlay({
      name: 'chat-agents', placeholder: 'Search agents', rows: (query) => {
        const now = transcript();
        return agentRows(now.tasks, now.finished, query);
      },
      empty: 'No agent matches.', glyph: () => 'claude',
      watch: (changed) => {
        listChanged = changed;
        return () => { listChanged = null; };
      },
    }).then((task) => (task ? open(task) : back()));
  }

  const sheetClosed = (by: ClosedBy): void => (afterSheet(by) === 'list' ? show() : back());

  function open(task: ChatTask | FinishedTask): void {
    // A workflow's phases open instead (chat-workflow-view.ts), and a shell command's or a Monitor's
    // output; the Escape of either comes back to the list as a conversation's does.
    const target = taskOpening(task, transcript().agents);
    if (target.kind === 'workflow') return say.openWorkflow(task, sheetClosed);
    if (target.kind === 'refused') {
      say.onNotice(target.reason);
      return back();
    }
    if (target.kind === 'output') {
      return void openTaskOutput(task, {
        read: () => say.bridge.chatTaskOutput(say.slot, target.taskId),
        running: () => transcript().tasks.some((each) => each.id === target.taskId),
        refused: (reason) => { say.onNotice(reason); back(); },
        failed: (message) => { say.onError(message); back(); },
        closed: sheetClosed,
      });
    }
    const { id } = target;
    const log = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'chat-agent-title';
    title.textContent = `${taskName(task)} · ${task.kind}`;
    const note = document.createElement('p');
    note.className = 'chat-agent-note';
    note.setAttribute('role', 'status');
    const head = document.createElement('div');
    head.append(title, note);
    const walk = createSheetWalk((message) => { note.textContent = message; });
    let drawn: DrawnEntry[] = [];
    watchFileLinks(log, (paths, folder) => say.bridge.findChatFiles(say.slot, paths, folder), () => drawn);
    let drawnList: ChatEntry[] = [];
    let selected: number | null = null;

    function select(index: number): void {
      const before = selected;
      drawn[selected ?? -1]?.element.classList.remove('selected');
      selected = clampIndex(index, drawn.length - 1);
      if (selected !== before) walk.restart();
      note.textContent = '';
      drawn[selected]?.element.classList.add('selected');
      drawn[selected]?.element.scrollIntoView({ block: 'nearest' });
    }

    // Drawn as the main log is, filled at once: an agent's conversation is short beside the main one.
    function draw(): void {
      const list = transcript().agents[id] ?? [];
      if (list === drawnList) return;
      const box = log.parentElement;
      const stick = !box || nearBottom(box);
      drawnList = list;
      redrawEntries(drawn, list, selected, (element) => log.append(element), (fresh) => fresh.fill());
      if (stick && box) box.scrollTop = box.scrollHeight;
    }

    // A click selects its entry and does what it does in the main log. A pane link, a file link, and the
    // editor and the browser from a link's menu, put the conversation away without going back to the
    // list: none of them can be reached under a dialog. The box has the keyboard first, for a pane that
    // is gone, a file the browser refuses, or VS Code's own window.
    let leaving = false;
    const leave = (): void => {
      leaving = true;
      close();
      back();
    };
    log.addEventListener('click', (event) => {
      const clicked = event.target instanceof Element ? event.target : null;
      const index = drawn.findIndex((entry) => entry.element.contains(clicked));
      // A key's own press is a click too, and one that selected would keep the next press in that entry.
      if (index !== -1 && event.isTrusted) select(index);
      screenClick(event, {
        openPdf: say.openPdf,
        openFile: (file, line) => { leave(); say.openFile(file, line); },
        openExternal: (url) => say.bridge.openExternal(url),
        openJobLog: (id, log) => showJobLog(say.bridge, id, log, say),
        goToPane: (pane) => {
          leave();
          say.goToPane(pane);
        },
        openMenu: (button) => void openLinkMenu(button, {
          ...say,
          editFile: (file, line) => { leave(); say.editFile(file, line); },
          openInBrowser: (address) => { leave(); say.openInBrowser(address); },
        }, () => { if (!button.isConnected) log.parentElement?.focus(); }),
      });
    });

    drawConversation = draw;
    const close = viewerOverlay('chat-agent', log, {
      size: 'large',
      head,
      closed: (by) => {
        drawConversation = null;
        drawn = [];
        if (!leaving) sheetClosed(by);
      },
      enter: () => {
        note.textContent = '';
        const current = drawn[selected ?? -1];
        const fold = current ? foldOf(current.element) : null;
        if (fold) fold.open = !fold.open;
      },
      keys: (event) => {
        const command = SHEET_KEYS.find(([name]) => matchesBinding(event, say.binding(name)))?.[1];
        if (command) {
          event.preventDefault();
          note.textContent = '';
          return walk.press(command, log, drawn[selected ?? -1]?.element ?? null);
        }
        if (isModified(event) || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
        event.preventDefault();
        if (event.key === 'ArrowUp') select(selected === null ? drawn.length - 1 : selected - 1);
        else select(selected === null ? 0 : selected + 1);
      },
    });
    draw();
    if (log.parentElement) log.parentElement.scrollTop = log.parentElement.scrollHeight;
  }

  return {
    show,
    open,
    update() {
      drawConversation?.();
      const { tasks, finished } = transcript();
      if (listedTasks === tasks && listedFinished === finished) return;
      listedTasks = tasks;
      listedFinished = finished;
      listChanged?.();
    },
  };
}
