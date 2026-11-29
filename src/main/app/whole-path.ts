import path from 'node:path';

// `~`, `~/` and an absolute path name one place whatever folder they are read from; a relative path
// names none yet. Absolute is this machine's own rule (path.isAbsolute): a drive letter is not whole on a
// mac, where it would be read against main's own folder. Every main-process door that takes a path asks
// this one rule; the screen's guess at it is renderer/app/whole-path.ts.
export function wholePath(filePath: string, home: string): string | undefined {
  if (filePath === '~') return home;
  if (filePath.startsWith('~/')) return path.join(home, filePath.slice(2));
  return path.isAbsolute(filePath) ? filePath : undefined;
}
