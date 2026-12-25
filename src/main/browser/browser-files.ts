import path from 'node:path';

// Kept out of browser-page.ts, so the command bundles, which dispatch.ts is in, do not carry the whole
// page driver for one path. While that file reached electron, importing it there made every
// `dashboard` command fail with "Cannot find module 'electron'" (2.69.0).

// Where `browser screenshot` saves its pictures and `browser eval` its scripts' answers: the app's own
// folder, which only this user reads, rather than a shared /tmp, and out of every checkout.
export const browserFileFolder = (userData: string): string => path.join(userData, 'browser-files');

// The rule that lets a session the app starts open them without asking (dispatch.ts), in Claude
// Code's form for an absolute path: `//` before it, and a Windows drive as `/c`.
export function browserFileReadRule(userData: string): string {
  const posix = browserFileFolder(userData).replaceAll('\\', '/').replace(/^([A-Za-z]):/, (_drive, letter: string) => `/${letter.toLowerCase()}`);
  return `Read(/${posix}/**)`;
}
