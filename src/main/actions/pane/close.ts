import type { Refused } from '../../../shared/app/bridge';
import type { LogDraft } from '../../../shared/app/log-entry';
import { failureText } from '../../../shared/errors/failure';
import { paneFromId } from '../../../shared/panes/terminals';
import { action } from '../action';
import { isFilledText } from './pane-input';

// A worker pane closed for good: by its close key or button, or by `pane release`. Only a worker that is
// open: main is the Claude screen and the editor is not in the list.

export type PaneClosePorts = {
  openPanes(slot: number): readonly number[];
  project(slot: number): { path: string } | undefined;
  // The systemd scope the pane's shell runs in, or nothing: started unscoped, or not on Linux.
  scopeOf(id: string): string | undefined;
  // Everything the pane was let go of: its shell, its screen, main's claim and the command's answers.
  drop(id: string): void;
  // A card's record naming the pane gives it up, so the card is not counted as sitting in a pane that is gone.
  endClaim(projectPath: string, index: number): void;
  // Every screen redraws its pages.
  changed(): void;
  // Every process left in the scope ended, a dev server the shell detached included. A scope already
  // gone is not a failure (launch-scopes.ts).
  stopScope(unit: string): Promise<void>;
  // The close key throws the answer away, so a scope left running is a warning here too.
  log(draft: LogDraft): void;
};

// What a scope left running is called, wherever a stop of one fails: a pane closed, a project closed,
// a shell started over.
export function notStoppedText(unit: string, error: unknown): string {
  return `${unit} was not stopped: ${failureText(error)}`;
}

// Every scope stop goes through here, where the answer may not be read (pane.close behind the close
// key, pane.restart, pane.reap, project.close, the pane host's older shells): one left running is a
// warning in the log, and its text is answered too, or null when it stopped. It never throws. `where`
// is the pane's place in the log (paneWhere), the project of a kept shell no page holds, or a closed
// project's kind and slot; its kind is 'pane' unless it says otherwise.
export async function stopOrWarn(
  ports: Pick<PaneClosePorts, 'stopScope' | 'log'>, unit: string, action: string, where: Partial<Pick<LogDraft, 'kind' | 'project' | 'context'>>,
): Promise<string | null> {
  try {
    await ports.stopScope(unit);
    return null;
  } catch (error: unknown) {
    const message = notStoppedText(unit, error);
    ports.log({ level: 'warn', kind: 'pane', action, message, ...where });
    return message;
  }
}

export function paneWhere(id: string): Pick<LogDraft, 'context'> {
  const { slot, index } = paneFromId(id);
  return { context: { slot, pane: index } };
}

export const paneClose = action<PaneClosePorts, { id: string }, { output: string }>('pane.close', {
  words: [],
  input: ({ id }) => (isFilledText(id) ? { id } : { refused: 'no pane was given' }),
  async run(ports, { id }): Promise<{ output: string } | Refused> {
    const { slot, index } = paneFromId(id);
    if (!ports.openPanes(slot).includes(index)) return { refused: `${id} is not open` };
    // Read before the drop, which forgets it. The shell is killed first and the scope stopped after, so
    // the shell ends the way a closed terminal ends it and the stop takes whatever it left behind.
    const unit = ports.scopeOf(id);
    ports.drop(id);
    ports.endClaim(ports.project(slot)?.path ?? '', index);
    ports.changed();
    // The pane is gone either way; what it left running is said, not hidden.
    const notStopped = unit === undefined ? null : await stopOrWarn(ports, unit, 'pane.close', paneWhere(id));
    return { output: notStopped === null ? `closed ${id}` : `closed ${id}; ${notStopped}` };
  },
});
