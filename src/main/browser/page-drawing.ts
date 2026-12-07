import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';

// Whether a tab is being drawn, told after each `browser eval` (browser-decision-9). A tab an agent
// holds runs as a foreground one while the app's window is drawn; a window minimized, or a screen
// locked or off, draws no frame for any of them, so scroll events, animation frames and paint wait
// until it is. No layout of the app's turns that back on, so the answer says so instead.

const FRAME_MS = 500;

// True once the page draws its next frame, false when none came in FRAME_MS.
export const DREW_FRAME_SCRIPT = `new Promise((done) => { requestAnimationFrame(() => done(true)); setTimeout(() => done(false), ${FRAME_MS}); })`;

export function withDrawingNote(answer: string | Refused, id: number, drew: boolean): string | Refused {
  if (drew) return answer;
  const note = `tab ${id} drew no frame in ${FRAME_MS} ms: the app's window is not being drawn (minimized, or the screen locked or off),`
    + ' so scroll events, animation frames and paint wait until it is; after scrollTo, dispatchEvent(new Event(\'scroll\')) runs the page\'s scroll listeners meanwhile';
  return isRefused(answer) ? { refused: `${answer.refused}\n${note}` } : `${answer}\n${note}`;
}
