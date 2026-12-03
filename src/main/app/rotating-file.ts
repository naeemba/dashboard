import { closeSync, openSync, readSync, renameSync, rmSync } from 'node:fs';
import { orMissing } from './missing-file';

// What the app's two rotating logs share (log-store.ts, friction-log.ts): a list of files, the live one
// first, that move a place down when the live one is full.

const NEWLINE = 0x0a;

// Whether the live file's last line was left unended, by a writer killed mid-line: one byte read, never
// the file. `size` is the file's, already known to the caller.
export function endsUnterminated(file: string, size: number): boolean {
  if (size === 0) return false;
  const descriptor = openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(1);
    readSync(descriptor, buffer, 0, 1, size - 1);
    return buffer[0] !== NEWLINE;
  } finally {
    closeSync(descriptor);
  }
}

// The oldest goes, then every file moves a place down. A file missing from the middle is skipped:
// there is nothing of it to move. Any other failure stops the rotation and reaches the caller, which
// drops the entry: skipping it would let the live file stay over the limit and shift the history away
// on every later write.
// ponytail: two processes rotating at once can drop the older file early; a lock if that is ever seen.
export function rotate(files: readonly string[]): void {
  rmSync(files[files.length - 1], { force: true });
  for (let index = files.length - 2; index >= 0; index--) orMissing(() => renameSync(files[index], files[index + 1]));
}
