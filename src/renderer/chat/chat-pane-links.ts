import { MERMAID_CODE } from './chat-markdown';
import { PANE_LINK_PREFIX, splitAtPaneLinks } from '../../shared/workers/pane-link';

// Every pane address in an element's text, `pane run`'s output and main's replies alike, made a link
// that names the pane. Only text nodes are read, so an address inside an attribute stays as it is.
// The click is chat-view.ts's: it lands on the pane, or says it is closed.
export const PANE_LINK = 'chat-pane-link';

export function linkPanes(element: HTMLElement): void {
  // Nearly every entry has none, and this runs on each streamed redraw.
  if (!element.textContent?.includes(PANE_LINK_PREFIX)) return;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const found: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // A link's words would stand in for the address in a diagram's text, which is drawn and copied as written.
    if (node.parentElement?.closest(`.${MERMAID_CODE}`)) continue;
    if (node.textContent?.includes(PANE_LINK_PREFIX)) found.push(node as Text);
  }
  for (const node of found) {
    node.replaceWith(...splitAtPaneLinks(node.textContent ?? '').map((part, place) => {
      if (place % 2 === 0) return part;
      const link = document.createElement('a');
      link.className = PANE_LINK;
      link.href = '#';
      link.dataset.pane = part;
      link.textContent = `pane ${part}`;
      return link;
    }));
  }
}
