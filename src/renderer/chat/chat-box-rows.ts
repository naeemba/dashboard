import { caretParts, onEdgeRow } from '../../shared/chat/chat-history';

// Whether the caret sits on the box's top row (Up) or bottom row (Down) as the box draws it, wraps
// included. A textarea does not say which row its caret is on, so a hidden copy of its text, laid out
// as the box lays it out, carries three marks, at the start, at the caret and at the end; one layout
// gives their tops, and chat-history.ts decides.
let copy: HTMLDivElement | null = null;

// What decides where the box wraps, copied from its computed style rather than its class, so nothing
// that looks the prompt up by its class finds the copy.
const WRAPPING = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
  'tabSize', 'wordBreak', 'overflowWrap', 'direction', 'textTransform',
] as const;

// An empty mark holds a zero-width space, so every mark has the same font box and marks on one row share
// a top; it takes no width, so it moves no wrap.
function mark(text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.textContent = text || '\u200b';
  return span;
}

export function caretOnEdgeRow(box: HTMLTextAreaElement, direction: -1 | 1): boolean {
  if (copy === null) {
    copy = document.createElement('div');
    copy.setAttribute('aria-hidden', 'true');
    document.body.append(copy);
  }
  const style = getComputedStyle(box);
  for (const property of WRAPPING) copy.style[property] = style[property];
  // The width text wraps at: the box's inside, less its padding and any scrollbar (clientWidth leaves
  // both the border and the scrollbar out). A textarea keeps spaces and breaks long words.
  const width = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  Object.assign(copy.style, {
    position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: '-9999px', top: '0',
    boxSizing: 'content-box', width: `${width}px`, padding: '0', border: '0', whiteSpace: 'pre-wrap',
  });
  const { before, mark: atCaret, after } = caretParts(box.value, box.selectionStart);
  const [first, caret, last] = [mark(''), mark(atCaret), mark('')];
  copy.replaceChildren(first, before, caret, after, last);
  return onEdgeRow(direction, caret.offsetTop, first.offsetTop, last.offsetTop);
}
