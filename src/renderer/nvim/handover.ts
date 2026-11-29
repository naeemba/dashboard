import type { Handover } from '../../shared/app/bridge';

// Where the status bar's two voices meet a hand-over to nvim: the scrollback key, Ctrl+G and a path in a
// pane all say their answer through this. A refusal (the manager has no nvim) is a notice, a failure
// (nvim did not start) an error, which logs as one and raises a desktop banner; a hand-over that
// worked clears whatever the last one said.
export type HandoverVoices = { onNotice(message: string): void; onError(message: string): void };

export function sayHandover(answer: Handover, say: HandoverVoices): void {
  if ('refused' in answer) say.onNotice(answer.refused);
  else say.onError('failed' in answer ? answer.failed : '');
}
