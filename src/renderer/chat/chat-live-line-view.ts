import type { ChatTask } from '../../shared/chat/chat-tasks';
import { piece } from './chat-foot-view';
import { liveLine, type LiveState, type LiveTarget } from './chat-live-line';

// The summary view's live line (chat-live-line.ts) at the log's end: a turning mark, what is going and
// for how long, and how many more besides. The full view hides it (chat.css), its job card or the strip
// over the box saying the same. A click, or the unfold key on it selected, opens what it names as the
// full view does: a job's log, a task as the strip's Enter does, the turn's work unfolded.
export type LiveLineView = {
  element: HTMLElement;
  // Drawn on every paint. While anything is going, or `busy` (a turn that may register a job the queue
  // has not been read for yet), it asks for a paint each second; the screen's paint gate holds that
  // back while the screen is out of view.
  draw(state: LiveState, busy: boolean): void;
  open(): void;
};

type Openers = { job(id: string, log: string): void; task(task: ChatTask): void; turn(): void };

const TICK_MS = 1000;

export function createLiveLineView(tick: () => void, openers: Openers): LiveLineView {
  const element = document.createElement('div');
  element.className = 'chat-entry chat-live-line';
  element.hidden = true;
  const text = piece('chat-live-line-text', '');
  const more = piece('chat-live-line-more', '');
  element.append(piece('chat-spinner', '✻'), text, more);
  let target: LiveTarget | null = null;
  let ticking = 0;

  function open(): void {
    if (target?.kind === 'job') openers.job(target.id, target.log);
    if (target?.kind === 'task') openers.task(target.task);
    if (target?.kind === 'turn') openers.turn();
  }
  element.addEventListener('click', open);

  return {
    element,
    draw(state, busy) {
      const line = liveLine(state);
      target = line?.target ?? null;
      element.hidden = line === null;
      if (line && text.textContent !== line.text) text.textContent = line.text;
      const extra = line && line.more > 0 ? `+${line.more} more` : '';
      if (more.textContent !== extra) more.textContent = extra;
      const on = line !== null || busy;
      if (on && !ticking) ticking = window.setInterval(tick, TICK_MS);
      if (!on && ticking) {
        window.clearInterval(ticking);
        ticking = 0;
      }
    },
    open,
  };
}
