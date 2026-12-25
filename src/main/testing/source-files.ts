import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Every source file under a folder, of these extensions, tests left out unless asked for, as a
// forward-slash path from the repository root, for the tests that hold the source to a rule by reading it.
export function sourceFiles(folder: string, { extensions = ['.ts', '.mts'], tests = false } = {}): string[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => extensions.some((extension) => file.endsWith(extension) && (tests || !file.endsWith(`.test${extension}`))))
    .map((file) => path.join(folder, file).split(path.sep).join('/'));
}

// A file's text without its whole-line `//` comments, so a comment naming a call neither counts as one
// nor hides a missing one. A trailing comment on a line of code is kept, and still counts.
export function withoutComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '');
}

// The code of one source file: what every test that holds the source to a rule by its text reads.
export function codeOf(file: string): string {
  return withoutComments(readFileSync(file, 'utf8'));
}

// How many times each source file under src/main says `call` in its code, for the tests that pin where a call is made.
export function callsOf(call: string): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of sourceFiles('src/main')) {
    const count = codeOf(file).split(call).length - 1;
    if (count > 0) found[file] = count;
  }
  return found;
}
