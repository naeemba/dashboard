import { readFileSync } from 'node:fs';
import { isRecord } from '../../shared/app/is-record';

// A JSON object file, read whole. One that is missing, unreadable or no object reads as empty: callers
// count on that, both for Claude Code's files and for the app's own.
export function readRecord(file: string): Record<string, unknown> {
  try {
    const read: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return isRecord(read) ? read : {};
  } catch {
    return {};
  }
}
