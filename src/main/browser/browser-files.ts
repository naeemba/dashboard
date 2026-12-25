import { readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

// Kept out of browser-page.ts, so the command bundles, which dispatch.ts is in, do not carry the whole
// page driver for one path.

// Where `browser screenshot` saves its pictures and `browser eval` its scripts' answers: the app's own
// folder, which only this user reads, rather than a shared /tmp, and out of every checkout.
export const browserFileFolder = (userData: string): string => path.join(userData, 'browser-files');

// The rule that lets a session the app starts open them without asking (dispatch.ts), in Claude
// Code's form for an absolute path: `//` before it, and a Windows drive as `/c`.
export function browserFileReadRule(userData: string): string {
  const posix = browserFileFolder(userData).replaceAll('\\', '/').replace(/^([A-Za-z]):/, (_drive, letter: string) => `/${letter.toLowerCase()}`);
  return `Read(/${posix}/**)`;
}

// How long a file is kept: each one saved clears the folder of those older.
const FILE_KEPT_MS = 24 * 60 * 60 * 1000;
// Everything in the folder saved longer ago than FILE_KEPT_MS, removed.
export async function dropOldFiles(folder: string, now: number): Promise<void> {
  for (const name of await readdir(folder).catch(() => [])) {
    const file = path.join(folder, name);
    const taken = await stat(file).then((found) => found.mtimeMs, () => now);
    if (now - taken > FILE_KEPT_MS) await rm(file, { recursive: true, force: true });
  }
}
