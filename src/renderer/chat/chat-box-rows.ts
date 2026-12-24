import { caretNeighbours, onEdgeRow } from '../../shared/chat/chat-history';

// Whether the caret sits on the box's top row (Up) or bottom row (Down) as the box draws it, wraps
// included. A textarea does not say which row its caret is on, so a hidden copy of its text is
// laid out as the box lays it out, the tops of the characters around the caret and at both ends are read
// off it, and chat-history.ts decides. The copy holds one run of text and no element in it: a mark
// around a character would let a line break beside it, or unjoin a Persian letter from its word, and the
// copy would wrap elsewhere than the box.
let copy: HTMLDivElement | null = null;

// What decides where the box wraps, copied from its computed style rather than its class, so nothing
// that looks the prompt up by its class finds the copy.
const WRAPPING = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
  'tabSize', 'wordBreak', 'overflowWrap', 'direction', 'textTransform',
] as const;

// At a soft wrap, whether the caret is drawn at the end of the upper row (after End, or a click past
// the row's end) rather than at the start of the lower one. The box does not say, but moving to the
// row's end leaves only the first where it is. The second is put back, which loses nothing: a caret
// set by offset is drawn at the start of the lower row.
function atRowEnd(box: HTMLTextAreaElement): boolean {
  const caret = box.selectionStart;
  getSelection()?.modify('move', 'forward', 'lineboundary');
  if (box.selectionStart === caret) return true;
  box.setSelectionRange(caret, caret);
  return false;
}

export function caretOnEdgeRow(box: HTMLTextAreaElement, direction: -1 | 1): boolean {
  if (copy === null) {
    copy = document.createElement('div');
    copy.setAttribute('aria-hidden', 'true');
    document.body.append(copy);
  }
  const style = getComputedStyle(box);
  for (const property of WRAPPING) copy.style[property] = style[property];
  // The width text wraps at: the box's inside, less its border, scrollbar and padding. Measured with
  // its fraction, which clientWidth rounds away: half a pixel can wrap a word differently.
  // A textarea keeps spaces and breaks long words.
  const width = box.getBoundingClientRect().width - (box.offsetWidth - box.clientWidth) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  Object.assign(copy.style, {
    position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: '-9999px', top: '0',
    boxSizing: 'content-box', width: `${width}px`, padding: '0', border: '0', whiteSpace: 'pre-wrap',
  });
  const { drawn, previous, next, last } = caretNeighbours(box.value, box.selectionStart);
  copy.textContent = drawn;
  const previousTop = characterTop(copy, previous);
  const nextTop = characterTop(copy, next);
  const caretTop = previousTop !== nextTop && atRowEnd(box) ? previousTop : nextTop;
  return onEdgeRow(direction, caretTop, characterTop(copy, 0), characterTop(copy, last));
}

function characterTop(element: HTMLElement, offset: number): number {
  const range = document.createRange();
  range.setStart(element.firstChild!, offset);
  range.setEnd(element.firstChild!, offset + 1);
  return range.getBoundingClientRect().top;
}
