import { readFileSync } from 'node:fs';
import { isRecord } from '../../shared/app/is-record';

// A file that is missing, unreadable or not what this app wrote reads as empty.
// A JSON object file, read whole: Claude Code's plugin lists (language-servers.ts).
export function readRecord(file: string): Record<string, unknown> {
  try {
    const read: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return isRecord(read) ? read : {};
  } catch {
    return {};
  }
}

// A JSON file of string values, keyed by project path: the main conversations chat-sessions.ts resumes,
// the session names project-names.ts gives.
export function readStringRecord(file: string): Record<string, string> {
  return Object.fromEntries(Object.entries(readRecord(file)).filter(([, value]) => typeof value === 'string')) as Record<string, string>;
}
