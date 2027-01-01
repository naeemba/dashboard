import { failureText } from '../../shared/errors/failure';
import { pictureOverlay } from '../app/overlay';
import type { Drawing } from './chat-diagram';
import { MERMAID_CODE } from './chat-markdown';
import { nearBottom } from './chat-scroll';
import './chat-diagram.css';

// A finished message's mermaid block shown as its diagram (chat-decision-26). The code stays in the page,
// hidden, as what the copy button copies, and is what you see when it cannot be drawn.

export const DIAGRAM = 'chat-diagram';

// A copy, or the message would lose its own.
export function openDiagram(diagram: HTMLElement): void {
  pictureOverlay('diagram-viewer', diagram.cloneNode(true) as HTMLElement);
}

// Only a library that did not load is caught here: `drawDiagram` answers its own refusals.
export function drawing(source: string, font: string, load: () => Promise<typeof import('./chat-diagram')>): Promise<Drawing> {
  return load().then((library) => library.drawDiagram(source, font), (error: unknown) => (
    { refused: `The diagram library did not load: ${failureText(error)}\nRestarting the app may help.` }));
}

// A code block that is not a diagram's, or that a paste box holds, whose text is meant for somewhere else,
// is left as it is.
export function showDiagram(pre: HTMLElement): void {
  const code = pre.querySelector(`.${MERMAID_CODE}`);
  if (!code || pre.closest('.chat-paste')) return;
  void drawing(code.textContent ?? '', getComputedStyle(document.body).fontFamily, () => import('./chat-diagram')).then((result) => {
    // Added after the fill's own scroll to the end has run, so the end is kept again here.
    const scroller = pre.closest('.chat-log, .chat-agent-dialog > .dialog-body');
    const atEnd = scroller instanceof HTMLElement && nearBottom(scroller);
    const shown = document.createElement('div');
    if ('svg' in result) {
      shown.className = DIAGRAM;
      shown.innerHTML = result.svg;
      pre.hidden = true;
    } else {
      shown.className = 'chat-diagram-refused';
      shown.textContent = result.refused;
    }
    pre.after(shown);
    if (atEnd) scroller.scrollTop = scroller.scrollHeight;
  });
}
