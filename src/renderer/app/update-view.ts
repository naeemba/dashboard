import type { DashboardBridge } from '../../shared/app/bridge';
import { clampIndex } from '../../shared/app/clamp-index';
import { TERMINALS_CONFIRM, UPDATE_ROW_LABELS, enterAsks, onlyProgress, updateFooter, updateNotice, updateNoticeHeld, updateRows, updateTitle, type UpdateRow, type UpdateView } from '../../shared/app/update';
import { failureText } from '../../shared/errors/failure';
import { labelled } from './icons';
import type { NoticeOptions } from '../errors/status-error';
import { answerKeys, openOverlay, searchRowElement } from './overlay';
import { openReleaseNotes } from './whats-new-view';
import { isModified } from '../keys/shortcuts';

// The in-app update on screen (docs/updates): a line on the status bar while a newer release is out,
// downloading or downloaded, and the dialog the updates key opens. Every row is something main's update actions do;
// what the rows are is updateRows'.

let current: UpdateView = { kind: 'none' };
// The open dialog's redraw, so a change main pushes lands on it as well as on the status bar.
let redraw: (() => void) | null = null;

// From launch: the state main already holds, then every change. `key` is the updates key as the help
// dialog spells it, read on each change so a rebinding is said. The line is held while
// a click or Escape must not clear it (updateNoticeHeld), and a download moving on is not logged again.
export function watchUpdates(bridge: DashboardBridge, notice: (message: string, options: NoticeOptions) => void, key: () => string): void {
  const take = (state: UpdateView): void => {
    const progress = onlyProgress(current, state);
    current = state;
    notice(updateNotice(state, key()), { stays: true, held: updateNoticeHeld(state), logged: progress });
    if (!progress) redraw?.();
  };
  bridge.onUpdateChange(take);
  void bridge.readUpdate().then(take, () => undefined);
}

function keysLine(rows: number): string {
  return rows > 0 ? 'The arrows pick a row, Enter does it. Escape closes.' : 'Escape closes.';
}

// Checks for a newer release as it opens, whatever the settings row says. `report` is for a download or
// a swap that failed, which also stays on the dialog until the next try.
export function openUpdates(bridge: DashboardBridge, report: (message: string) => void): Promise<void> {
  let selected = 0;
  let message = 'Checking GitHub for a newer release…';
  // The check answered and nothing was newer, for the title.
  let newest = false;
  return new Promise<void>((resolve) => {
    // `after` is a sheet opened in this one's place, which the caller waits for too.
    function close(after?: Promise<void>): void {
      redraw = null;
      remove();
      resolve(after);
    }

    const { dialog, head, keys, remove } = openOverlay('updates', () => close(), { size: 'medium' });

    function say(text: string): void {
      message = text;
      render();
    }

    function answered(answer: { output: string } | { refused: string }): void {
      say('refused' in answer ? answer.refused : '');
    }

    function choose(row: UpdateRow): void {
      if (enterAsks(row, message)) return say(TERMINALS_CONFIRM);
      if (row === 'whats-new' && current.kind !== 'none') return close(openReleaseNotes(bridge, current.release));
      const request = row === 'update' ? bridge.downloadUpdate() : row === 'terminals' ? bridge.replaceTerminals() : bridge.restartToUpdate();
      say('');
      request.then(answered, (error: unknown) => report(`Update failed: ${failureText(error)}`));
    }

    function render(): void {
      const rows = updateRows(current);
      selected = clampIndex(selected, rows.length - 1);
      const list = document.createElement('ul');
      list.className = 'whats-new-list';
      rows.forEach((row, index) => {
        const item = searchRowElement('refresh', UPDATE_ROW_LABELS[row], '');
        item.classList.toggle('highlighted', index === selected);
        item.addEventListener('click', () => {
          selected = index;
          choose(row);
        });
        list.append(item);
      });
      const lines = [('failure' in current && current.failure) || message, keysLine(rows.length)];
      // An unsigned build: Gatekeeper may still ask about the swapped-in app on its first launch.
      if (current.kind === 'staged' && bridge.platform === 'darwin') {
        lines.unshift('If macOS will not open the new build, the README\'s Install section says what to click.');
      }
      keys.textContent = updateFooter(lines);
      head.replaceChildren(labelled('h2', 'dialog-title', 'refresh', updateTitle(current, __BUILD_VERSION__, newest)));
      dialog.replaceChildren(list);
    }

    redraw = render;
    render();
    dialog.focus();
    bridge.checkUpdate().then((answer) => {
      newest = !('refused' in answer);
      answered(answer);
    }, (error: unknown) => say(`Could not check: ${failureText(error)}`));

    answerKeys(dialog, (key) => {
      const row = updateRows(current)[selected];
      if (key === 'Escape') close();
      else if (row) choose(row);
    });
    dialog.addEventListener('keydown', (event) => {
      if (isModified(event)) return;
      const rows = updateRows(current);
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (step === 0) return;
      event.preventDefault();
      if (message === TERMINALS_CONFIRM) message = '';
      selected = clampIndex(selected + step, rows.length - 1);
      render();
    });
  });
}
