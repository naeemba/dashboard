import type { Refused } from '../../shared/app/bridge';
import { isPaneId } from '../../shared/panes/terminals';
import { isRecord } from '../../shared/app/is-record';
import type { Address } from '../messages/message-store';

// The checks the actions' inputs make of what came in, whichever door it came through. Every noun's
// actions, and the workers parsing a door's words or a stored file, read them here: a new check of the
// same kind is added here, not written again beside its action (input.test.ts holds the filled-text one
// to it).

export function isFilledText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

export function isFilledTextOrNull(value: unknown): value is string | null {
  return value === null || isFilledText(value);
}

// Text with its spaces trimmed, or null for none or only spaces: an optional flag's value.
export function trimmedTextOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

// A pane id a door sent, checked by isPaneId (terminals.ts). Every action that reads a pane id refuses
// a missing or misspelt one with NO_PANE, so `pane close` and `browser release` say the same thing for the
// same empty id.
export const NO_PANE: Refused = { refused: 'no pane was given' };

// The input of an action that takes only a pane: pane.close, pane.restart and pane.release.
export function paneIdInput(raw: Record<string, unknown>): { id: string } | Refused {
  return isPaneId(raw.id) ? { id: raw.id } : NO_PANE;
}

// A process id: a CI wait's (pane.ci-wait), from the `pane ci` words or any other door.
export function isProcessId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// A page: a project's slot, or the manager's, which is negative.
export function isSlot(value: unknown): value is number {
  return Number.isInteger(value);
}

// The project folder an action acts in.
export function projectInput(raw: Record<string, unknown>): { projectPath: string } | Refused {
  return isFilledText(raw.projectPath) ? { projectPath: raw.projectPath } : { refused: 'no project folder was given' };
}

// The session a door says is asking (docs/messages), or null for none.
export function addressOrNull(value: unknown): Address | null {
  return isRecord(value) && isFilledText(value.project) && isSlot(value.place) ? { project: value.project, place: value.place } : null;
}
