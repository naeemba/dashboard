import { replaceFile } from '../app/replace-file';
import { readText } from '../app/missing-file';
import { dashboardPath } from '../app/dashboard-folder';

// The handwriting page of the same notes, beside notes.md. An SVG by extension and in fact: it draws
// itself in a browser or on a forge. Main keeps it as an opaque string — what is in it is the
// renderer's ink-svg.ts's to make and to read — so nothing here parses it.
export const INK_FILE = 'notes-ink.svg';

export function inkPath(projectPath: string): string {
  return dashboardPath(projectPath, INK_FILE);
}

// No file is an empty page, and every other failure is thrown, for the reason readNotes gives: a page
// read as blank on an EIO is a page the next stroke writes over.
export function readInk(projectPath: string): string {
  return readText(inkPath(projectPath)) ?? '';
}

// A failed write is reported, never swallowed, for the reason writeNotes gives.
export function writeInk(projectPath: string, text: string): void {
  replaceFile(inkPath(projectPath), text);
}
