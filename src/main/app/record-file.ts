import { readFileSync } from 'node:fs';
import { isRecord } from '../../shared/app/is-record';

// A JSON object file, read whole: Claude Code's plugin lists (language-servers.ts). One that is missing,
// unreadable or no object reads as empty.
export function readRecord(file: string): Record<string, unknown> {
  try {
    const read: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return isRecord(read) ? read : {};
  } catch {
    return {};
  }
}
