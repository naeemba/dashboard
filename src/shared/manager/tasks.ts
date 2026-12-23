import { ESCAPE_SEQUENCE } from '../app/escape-sequence';

// Escape sequences are stripped rather than drawn, because a row is one line of plain text and a raw
// `\u001B[2K` in the middle of it reads as a bug in this app.

// Raw output as lines a person could read: escape codes gone, and every line resolved to what it
// finally said. A progress bar redraws one line forever with carriage returns, so what survives is
// whatever followed the last one — right for a bar that finished, stale for one that was killed
// mid-sweep. Blank lines are kept here and dropped by whoever is counting, because dropping them this
// early would make "the last five lines" mean different things in different callers.
export function printableLines(output: string): string[] {
  return output
    .replaceAll(ESCAPE_SEQUENCE, '')
    .split('\n')
    // trimEnd, not trim: `npm audit` and a failing test runner say what they mean with indentation, and
    // the tail is shown as a block. A whitespace-only line still collapses to '', which is what
    // lastPrintableLine and tailLines both key off.
    .map((line) => (line.split('\r').at(-1) ?? '').trimEnd());
}

// What the command last said. A tool whose final act is a blank separator has its real message one
// line further up, so blanks are skipped rather than counted.
export function lastPrintableLine(output: string): string {
  return printableLines(output).filter((line) => line !== '').at(-1) ?? '';
}
