import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';
import { wholePath } from './whole-path';

describe('wholePath', () => {
  it('names the place for ~/ and an absolute path, and nothing for a relative one', () => {
    expect(wholePath('~', '/home/me')).toBe('/home/me');
    expect(wholePath('~/.zshrc', '/home/me')).toBe(path.join('/home/me', '.zshrc'));
    expect(wholePath('/etc/hosts', '/home/me')).toBe('/etc/hosts');
    expect(wholePath('src/a.ts', '/home/me')).toBeUndefined();
    expect(wholePath('../b.ts', '/home/me')).toBeUndefined();
  });

  // Each platform answers for itself, so each half runs only on its own platform.
  it.runIf(process.platform !== 'win32')('asks this platform: a drive letter is not whole on posix', () => {
    expect(wholePath('C:/code', '/home/me')).toBeUndefined();
  });

  it.runIf(process.platform === 'win32')('asks this platform: a drive letter is whole on windows', () => {
    expect(wholePath('C:/code', '/home/me')).toBe('C:/code');
  });
});

// A door that reads `~/` itself drifts from the others: a pane's path and a projects.yaml path stop
// meaning the same folder. hook-answer.ts reads a shell word, `~` beside `$PWD` and Git Bash's `/c/`,
// which is the shell's rule and not a path a person gave a door.
const ownReadings = new Set(['src/main/app/whole-path.ts', 'src/main/workflow/hook-answer.ts']);

it('is the only reading of ~/ in src/main', () => {
  const tilde = /startsWith\(['"`]~\/['"`]\)|=== ['"`]~['"`]|\/\^~/;
  const copies = sourceFiles('src/main').filter((file) => !ownReadings.has(file) && tilde.test(codeOf(file)));
  expect(copies).toEqual([]);
});
