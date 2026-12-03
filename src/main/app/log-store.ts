import { appendFileSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  LOG_FILE, LOG_FILE_COUNT, LOG_FILE_LIMIT, logFileNames, needsRotation, parseLogLine,
  type LogDraft, type LogEntry,
} from '../../shared/app/log-entry';
import { endsUnterminated, rotate } from './rotating-file';

// The log on disk: LOG_FILE_COUNT files of LOG_FILE_LIMIT, the live one first. Main-process only,
// and no electron in it, so rotation is tested on a real folder. Synchronous on purpose: main is one
// thread, so two entries can never interleave in the file or start the same rotation twice, and an
// append is microseconds.
export type LogStore = { file: string; log(draft: LogDraft): void; tail(count: number): LogEntry[] };

function sizeOf(file: string): number {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
}

// `build` goes on every entry, and `source` on every one that does not say: main's own writers are
// main's, and the renderer's are marked so where they come in (log-ipc.ts).
export function logStore(
  directory: string, onAppended: (entry: LogEntry) => void, build: string, limit = LOG_FILE_LIMIT,
): LogStore {
  const files = logFileNames(path.join(directory, LOG_FILE), LOG_FILE_COUNT);

  // A crash mid-write leaves the live file without its last newline. The first append after start looks
  // at that one byte, so the next entry starts its own line instead of gluing onto the broken one.
  let liveFileChecked = false;
  function needsLeadingNewline(): boolean {
    if (liveFileChecked) return false;
    return endsUnterminated(files[0], sizeOf(files[0]));
  }

  // A write that fails costs that entry and nothing else. Logging is never a reason for the thing being
  // logged to fail, and the terminal the app started from still hears about it.
  function log(draft: LogDraft): void {
    const entry: LogEntry = { source: 'main', ...draft, time: new Date().toISOString(), build };
    let line = `${JSON.stringify(entry)}\n`;
    try {
      if (needsRotation(sizeOf(files[0]), Buffer.byteLength(line), limit)) rotate(files);
      else if (needsLeadingNewline()) line = `\n${line}`;
      appendFileSync(files[0], line);
      // Only once the append has landed: a failed one leaves the broken line still unterminated.
      liveFileChecked = true;
    } catch (error: unknown) {
      console.error('log entry not written:', error);
      return;
    }
    try {
      onAppended(entry);
    } catch (error: unknown) {
      console.error('log entry not announced:', error);
    }
  }

  // The newest `count`, oldest first. Files are read newest first and stop as soon as there are enough,
  // so the usual read is the live file alone. Each file is walked from its end and parsed only as far
  // back as is needed: this runs on every arrival, and parsing a whole log file each time is most of
  // what an arrival would cost.
  function tail(count: number): LogEntry[] {
    if (count <= 0) return [];
    const newestFirst: LogEntry[] = [];
    for (const file of files) {
      let text: string;
      try {
        text = readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      let end = text.length;
      while (end > 0 && newestFirst.length < count) {
        const start = text.lastIndexOf('\n', end - 1) + 1;
        const entry = parseLogLine(text.slice(start, end));
        if (entry) newestFirst.push(entry);
        end = start - 1;
      }
      if (newestFirst.length >= count) break;
    }
    return newestFirst.reverse();
  }

  return { file: files[0], log, tail };
}
