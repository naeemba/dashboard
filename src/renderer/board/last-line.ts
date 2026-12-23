// Whose message is on the board's line, the status bar's and an open card window's alike, so that
// good news about the board clears only the bad news it answers.
export type LineHolds = 'failed read' | 'failed save' | 'something else';

// Whether a read that landed takes the line over, with its own message or none. Otherwise it leaves
// the line alone: a refused ship is written back to its column just as the reason is said, and a
// save that failed is undone on screen by the next read, which must not take the reason with it.
export function readTakesLine(line: LineHolds, read: { fresh: boolean; message: string }): boolean {
  return read.fresh || read.message !== '' || line === 'failed read';
}

// Whether a save that landed clears the line: it answers a failure, never a refusal said while the
// save was out.
export function saveClearsLine(line: LineHolds): boolean {
  return line !== 'something else';
}
