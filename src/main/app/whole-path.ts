import path from 'node:path';

// `~`, `~/` and an absolute path name one place whatever folder they are read from; a relative path
// names none yet. Absolute is this machine's own rule (path.isAbsolute): a drive letter is not whole on a
// mac, where it would be read against main's own folder. Every main-process door that takes a path asks
// this one rule: a path printed in a pane (nvim/file-open.ts), projects.yaml's paths (project-named.ts,
// projects-file.ts, project-cli.ts), a folder typed into the picker (projects.ts) and a browser upload
// (browser-cli.ts). The screen's guess at the same rule is renderer/app/whole-path.ts.
export function wholePath(filePath: string, home: string): string | undefined {
  if (filePath === '~') return home;
  if (filePath.startsWith('~/')) return path.join(home, filePath.slice(2));
  return path.isAbsolute(filePath) ? filePath : undefined;
}
