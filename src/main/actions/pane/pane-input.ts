import type { Refused } from '../../../shared/app/bridge';

// The checks the actions' inputs make of what came in, whichever door it came through: the pane,
// card and browser actions read them here.

export function isFilledText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

export function isFilledTextOrNull(value: unknown): value is string | null {
  return value === null || isFilledText(value);
}

// A pane id a door sent: blank names no pane. Every action that reads a pane id checks it here, and
// each that has no sentence of its own for it (pane.send and pane.ci-wait name what else is missing)
// refuses with NO_PANE, so `pane close` and `browser release` say the same thing for the same empty id.
export const NO_PANE: Refused = { refused: 'no pane was given' };

export function isPaneId(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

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
