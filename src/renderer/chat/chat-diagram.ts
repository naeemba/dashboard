import { PeleError, render } from 'pele';
import { failureText } from '../../shared/errors/failure';

// Mermaid text as an SVG. The only file that knows Pele, so another library that reads Mermaid can take
// its place (chat-decision-26). Loaded once a message has a diagram (chat-diagram-view.ts).

export type Drawing = { svg: string } | { refused: string };

let drawn = 0;

// `font` is a font family as CSS resolved it: the boxes are sized to the text as measured in it.
export function drawDiagram(source: string, font: string): Drawing {
  try {
    // An id is the whole page's, so two diagrams need their own. Links and images stay off whatever the
    // text asks for: an agent wrote it, and it may be quoting a stranger.
    return { svg: render(source, { links: false, images: false, fontFamily: font, idPrefix: `chat-diagram-${++drawn}` }).svg };
  } catch (error) {
    return { refused: withLine(failureText(error), error instanceof PeleError ? error.line : 0) };
  }
}

// Pele names the line in most of its messages, but not in all that know it. 0 is no line.
export function withLine(reason: string, line: number): string {
  return line === 0 || new RegExp(`\\bline ${line}\\b`, 'i').test(reason) ? reason : `Line ${line}: ${reason}`;
}
