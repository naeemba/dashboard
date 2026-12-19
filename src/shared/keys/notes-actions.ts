import type { ActionEntry } from './actions';

// The notes screen's keys, in a file of their own because actions.ts is at its 600-line ceiling;
// ACTIONS spreads them in after the manager's rows.
export const NOTES_ACTIONS: ActionEntry[] = [
  // The notes screen's two pages. The toggle is heard on the text page and the handwriting page alike,
  // which is why it is `notes` scope and not `ink`: a box you are typing into has to be able to leave
  // for the other page. Shift for the reason mode-notes gives, and H for handwriting because D is the
  // drawer's. Their own group, so the help dialog and the settings screen list them under Notes.
  {
    name: 'notes-ink-toggle', description: 'Switch the notes between the text page and the handwriting page',
    group: 'notes', scope: 'notes', action: { kind: 'notes-ink-toggle' },
    mac: 'Ctrl+Shift+H', other: 'Ctrl+Shift+H',
  },
  // Drawing is pointer input by nature, the way typing is keys (notes-decision-3), and everything around
  // it is a key: the tool, the colour, the width, undo and clear. Bare keys, because the handwriting page
  // has no box that takes characters — and `ink` scope, heard only while that page is showing, so none
  // of them reach the text page, where P and E are letters in a sentence.
  {
    name: 'ink-pen', description: 'Draw with the pen',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'pen' }, mac: 'P', other: 'P',
  },
  {
    name: 'ink-eraser', description: 'Erase whole strokes',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'eraser' }, mac: 'E', other: 'E',
  },
  {
    name: 'ink-color', description: 'Next ink colour',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'color' }, mac: 'C', other: 'C',
  },
  {
    name: 'ink-width', description: 'Next pen width',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'width' }, mac: 'W', other: 'W',
  },
  {
    name: 'ink-undo', description: 'Undo the last stroke, erase or clear',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'undo' }, mac: 'Z', other: 'Z',
  },
  // Shift so that it is not one slip of the finger from a page of writing — and a plain key at all
  // only because clear is a step undo takes back (ink-history.ts).
  {
    name: 'ink-clear', description: 'Clear the page (undo brings it back)',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'clear' }, mac: 'Shift+X', other: 'Shift+X',
  },
];
