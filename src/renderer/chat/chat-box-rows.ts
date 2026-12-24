import { caretRowText, onEdgeRow } from '../../shared/chat/chat-history';

// Whether the caret sits on the box's top row (Up) or bottom row (Down) as the box draws it, wraps
// included. A textarea does not say which row its caret is on, so a hidden copy of it, the same width
// and font, is filled with the text up to the caret's row and measured; chat-history.ts decides.
let copy: HTMLTextAreaElement | null = null;

// What decides where the box wraps. Copied from the computed style rather than the class, so nothing
// that looks the prompt up by its class finds the copy.
const WRAPPING = [
  'boxSizing', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
  'tabSize', 'whiteSpace', 'wordBreak', 'overflowWrap', 'direction', 'textTransform',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle',
] as const;

function heightOf(box: HTMLTextAreaElement, text: string): number {
  if (copy === null) {
    const made = document.createElement('textarea');
    made.dir = 'auto';
    made.setAttribute('aria-hidden', 'true');
    made.tabIndex = -1;
    document.body.append(made);
    copy = made;
  }
  const style = getComputedStyle(box);
  for (const property of WRAPPING) copy.style[property] = style[property];
  Object.assign(copy.style, {
    position: 'absolute', visibility: 'hidden', pointerEvents: 'none', left: '-9999px', top: '0',
    width: `${box.offsetWidth}px`, height: '0', minHeight: '0', maxHeight: 'none', overflow: 'hidden',
  });
  copy.value = text;
  return copy.scrollHeight;
}

export function caretOnEdgeRow(box: HTMLTextAreaElement, direction: -1 | 1): boolean {
  const caret = box.selectionStart;
  return onEdgeRow(direction, heightOf(box, caretRowText(box.value, caret)), heightOf(box, ''), heightOf(box, box.value));
}
