import { JOB_MARKS } from '../chat/chat-job';
import { piece } from '../chat/chat-foot-view';
import { isQueueEmpty, type QueueFold } from './queue-fold';

// The status line's expandable row (queue-fold.ts decides what it holds): a summary line, and under it
// while unfolded a line per start or job, its mark, what it is, and its project and why it waits. It
// holds no selection; the fold key, or a click on the summary, opens and shuts it.

export type QueueFoldView = {
  element: HTMLElement;
  draw(fold: QueueFold, unfolded: boolean, key: string): void;
};

export function createQueueFoldView(onToggle: () => void): QueueFoldView {
  const element = document.createElement('section');
  element.className = 'manager-queue-fold';
  const summary = document.createElement('p');
  summary.className = 'manager-queue-summary';
  summary.addEventListener('click', onToggle);
  const list = document.createElement('ul');
  list.className = 'manager-queue-rows';
  element.append(summary, list);

  return {
    element,
    draw(fold, unfolded, key) {
      element.hidden = isQueueEmpty(fold);
      summary.textContent = `${unfolded ? '▾' : '▸'} ${fold.summary} · ${key} ${unfolded ? 'folds' : 'unfolds'}`;
      list.hidden = !unfolded;
      list.replaceChildren(...(unfolded ? fold.rows : []).map((row) => {
        const item = document.createElement('li');
        item.append(
          piece(`queues-mark ${row.mark}${row.mark === 'running' ? ' chat-spinner' : ''}`, JOB_MARKS[row.mark]),
          piece(row.isCommand ? 'manager-queue-title queues-command' : 'manager-queue-title', row.title),
          piece('manager-queue-meta', row.meta),
        );
        return item;
      }));
    },
  };
}
