import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Every file with this extension (`.ts` unless named) under a folder, tests left out unless asked for, as a forward-slash path from the
// repository root, for the tests that hold the source to a rule by reading it.
export function sourceFiles(folder: string, extension = '.ts', { tests = false } = {}): string[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith(extension) && (tests || !file.endsWith(`.test${extension}`)))
    .map((file) => path.join(folder, file).split(path.sep).join('/'));
}

// How many times each source file under src/main says `call`, for the tests that pin where a call is made.
export function callsOf(call: string): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of sourceFiles('src/main')) {
    const count = readFileSync(file, 'utf8').split(call).length - 1;
    if (count > 0) found[file] = count;
  }
  return found;
}
