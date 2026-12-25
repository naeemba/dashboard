import { piece } from './chat-foot-view';
import { promptParts, queuedText } from './chat-queue';
import type { QueuedPrompt } from '../../shared/chat/chat-transcript';

// The prompts sent while the agent was busy, under the conversation and grey until the session takes
// them, as Claude Code draws its queue. Hidden with nothing waiting. `sendNow` stops the turn they wait
// for, on a screen whose agent takes no message during one.
export function createQueueStrip(sendNow?: () => void): { element: HTMLElement; render(queued: QueuedPrompt[]): void } {
  const element = document.createElement('div');
  element.className = 'chat-queued';
  element.hidden = true;
  let drawn: QueuedPrompt[] = [];
  const now = document.createElement('button');
  now.type = 'button';
  now.className = 'chat-queued-now';
  now.textContent = 'Stop the turn and send now (Enter)';
  // The box keeps the keyboard.
  now.addEventListener('mousedown', (event) => event.preventDefault());
  now.addEventListener('click', () => sendNow?.());
  return {
    element,
    render(queued) {
      if (queued === drawn) return;
      drawn = queued;
      element.hidden = queued.length === 0;
      // Rebuilt on every change, so the scroll is put back where it was.
      const scrolled = element.scrollTop;
      element.replaceChildren(...queued.map(({ content }) => {
        const { text, images } = promptParts(content);
        const row = piece('chat-queued-prompt', queuedText(text));
        if (images.length > 0) row.append(` + ${images.length} image${images.length === 1 ? '' : 's'}`);
        return row;
      }));
      if (sendNow) element.append(now);
      element.scrollTop = scrolled;
    },
  };
}
