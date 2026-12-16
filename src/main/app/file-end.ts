import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

// The file's last `bytes`, empty when it cannot be read. A read that began mid-file drops the line it
// began in, which is cut, maybe mid-character; when that line is all it read, its tail is kept, the
// cut character's U+FFFD stripped. A job's log (job-runner.ts), a task's output file
// (task-output-tail.ts) and a session's transcript (the StopFailure hook's, session-program.ts) are
// read this way, by this process or the hook's: it imports nothing of the app's.
export function fileEnd(file: string, bytes: number): string {
  let descriptor: number | null = null;
  try {
    descriptor = openSync(file, 'r');
    const { size } = fstatSync(descriptor);
    const length = Math.min(size, bytes);
    const buffer = Buffer.alloc(length);
    readSync(descriptor, buffer, 0, length, size - length);
    const text = buffer.toString('utf8');
    const cut = text.indexOf('\n');
    return length === size ? text : cut === -1 ? text.replace(/^�+/, '') : text.slice(cut + 1);
  } catch {
    return '';
  } finally {
    if (descriptor !== null) closeSync(descriptor);
  }
}
