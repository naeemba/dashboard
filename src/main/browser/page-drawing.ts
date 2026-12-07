import { setTimeout as delay } from 'node:timers/promises';
import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';

// Whether a tab is being drawn, told after each `browser eval` (browser-decision-9). A tab an agent
// holds runs as a foreground one while the app's window is drawn; a window minimized, or a screen
// locked or off, draws no frame for any of them, so scroll events, animation frames and paint wait
// until it is. No layout of the app's turns that back on, so the answer says so instead.

const FRAME_MS = 500;

// True once the page draws its next frame, false when none came in FRAME_MS.
export const DREW_FRAME_SCRIPT = `new Promise((done) => { requestAnimationFrame(() => done(true)); setTimeout(() => done(false), ${FRAME_MS}); })`;

// How long the app waits for that answer. The script runs on the page's own timers, so a page whose
// thread is blocked (an alert left open) or whose timers are replaced (a fake clock) never settles
// it, and without a deadline here every eval on one waited the protocol's 15 seconds. It is above
// one second: a hidden page's timers fire on the second, so a minimized tab answers `false` in up
// to a second, and a shorter deadline would count each as drawing.
const FRAME_DEADLINE_MS = 2000;

// Whether the tab drew a frame, from the page's answer to DREW_FRAME_SCRIPT: only a `false` says it
// did not. A page that threw, left, or did not say by the deadline counts as drawing.
export async function drewFrame(asked: Promise<{ value: unknown } | { thrown: string }>, deadline: Promise<unknown> = delay(FRAME_DEADLINE_MS, undefined, { ref: false })): Promise<boolean> {
  return Promise.race([
    asked.then((drew) => !('value' in drew && drew.value === false), () => true),
    deadline.then(() => true),
  ]);
}

export function withDrawingNote(answer: string | Refused, id: number, drew: boolean): string | Refused {
  if (drew) return answer;
  const note = `tab ${id} drew no frame in ${FRAME_MS} ms: the app's window is not being drawn (minimized, or the screen locked or off),`
    + ' so scroll events, animation frames and paint wait until it is; after scrollTo, dispatchEvent(new Event(\'scroll\')) runs the page\'s scroll listeners meanwhile';
  return isRefused(answer) ? { refused: `${answer.refused}\n${note}` } : `${answer}\n${note}`;
}
