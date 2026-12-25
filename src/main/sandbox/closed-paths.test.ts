import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { bootId } from '../workers/dead-host';
import { linkBeneath, makeClosedPaths, removeClosedPathsLeftBehind, withinReach } from './closed-paths';
import type { ClosedPath } from './sandbox-rules';

function place() {
  const base = temporaryFolder('closed-paths-');
  const [top, shared, recordsFolder] = ['one', 'project/.git', 'records'].map((name) => path.join(base, name));
  mkdirSync(top);
  mkdirSync(path.join(shared, 'info'), { recursive: true });
  const exclude = path.join(shared, 'info/exclude');
  writeFileSync(exclude, '# mine\n/build');
  const settings: ClosedPath = { path: path.join(top, '.agent.json'), made: { kind: 'file', text: '{}\n' } };
  const options = { project: shared, repository: { top, shared }, recordsFolder, mayWrite: [top, shared] };
  return { top, shared, exclude, settings, options, recordsFolder };
}

describe('closed paths', () => {
  it('makes what is missing, keeps it out of git, and takes both away', () => {
    const { top, exclude, settings, options } = place();
    const nested: ClosedPath = { path: path.join(top, 'deep/er/hooks'), made: { kind: 'folder' } };
    const { giveBack } = makeClosedPaths([settings, nested], options);
    expect(readFileSync(settings.path, 'utf8')).toBe('{}\n');
    expect(existsSync(nested.path)).toBe(true);
    expect(readFileSync(exclude, 'utf8')).toBe('# mine\n/build\n/.agent.json\n');
    giveBack();
    giveBack();
    expect(existsSync(settings.path) || existsSync(path.join(top, 'deep'))).toBe(false);
    expect(readFileSync(exclude, 'utf8')).toBe('# mine\n/build\n');
  });

  it('leaves what was there, and what the person has written in since', () => {
    const { top, settings, options } = place();
    const there: ClosedPath = { path: path.join(top, 'there'), made: { kind: 'file', text: '' } };
    writeFileSync(there.path, '');
    const folder: ClosedPath = { path: path.join(top, '.agent'), made: { kind: 'folder' } };
    const { giveBack } = makeClosedPaths([there, settings, folder], options);
    writeFileSync(settings.path, '{"mine":1}');
    writeFileSync(path.join(folder.path, 'mine'), '');
    giveBack();
    expect(existsSync(there.path)).toBe(true);
    expect(readFileSync(settings.path, 'utf8')).toBe('{"mine":1}');
    expect(existsSync(path.join(folder.path, 'mine'))).toBe(true);
  });

  it('leaves a .gitignore that hides installed packages by then, and takes one that does not', () => {
    const { top, exclude, options } = place();
    const file = path.join(top, '.agent/.gitignore');
    const ignore: ClosedPath = { path: file, made: { kind: 'file', text: 'node_modules\npackage.json\n.gitignore' } };
    const { giveBack: first } = makeClosedPaths([ignore], options);
    writeFileSync(path.join(top, '.agent/package.json'), '{}');
    first();
    expect(existsSync(file)).toBe(false);
    const { giveBack: second } = makeClosedPaths([ignore], options);
    mkdirSync(path.join(top, '.agent/node_modules'));
    second();
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(exclude, 'utf8')).toBe('# mine\n/build\n');
  });

  it('waits for the last program of the project', () => {
    const { settings, options, recordsFolder } = place();
    const { giveBack: first } = makeClosedPaths([settings], options);
    const { giveBack: second } = makeClosedPaths([settings], options);
    first();
    removeClosedPathsLeftBehind(recordsFolder);
    expect(existsSync(settings.path)).toBe(true);
    second();
    expect(existsSync(settings.path)).toBe(false);
  });

  it('waits for a program of another project that relies on the same file', () => {
    const { top, settings, options } = place();
    const { giveBack: first } = makeClosedPaths([settings], options);
    const { giveBack: second } = makeClosedPaths([settings], { ...options, project: path.join(top, 'other') });
    first();
    expect(existsSync(settings.path)).toBe(true);
    second();
    expect(existsSync(settings.path)).toBe(false);
  });

  it('waits for a program another running process started, and not for one of a process that died', () => {
    const { settings, options, recordsFolder } = place();
    const holds = (pid: number): string => path.join(recordsFolder, `holds-${pid}.json`);
    const { giveBack } = makeClosedPaths([settings], options);
    const theirs = { boot: bootId(), holds: [{ recordsFolder, project: 'another', paths: [settings.path] }] };
    writeFileSync(holds(process.ppid), JSON.stringify(theirs));
    giveBack();
    expect(existsSync(settings.path)).toBe(true);
    // The number is another program's since the machine started again.
    writeFileSync(holds(process.ppid), JSON.stringify({ ...theirs, boot: 'an earlier one' }));
    // Above the highest number Linux gives out, so no process has it.
    writeFileSync(holds(2 ** 30), JSON.stringify(theirs));
    removeClosedPathsLeftBehind(recordsFolder);
    expect(existsSync(settings.path)).toBe(false);
    expect(readdirSync(recordsFolder)).toEqual(['closed-paths.json']);
  });

  it('takes away at the next launch what a crash left', () => {
    const { shared, exclude, settings, recordsFolder } = place();
    writeFileSync(settings.path, '{}\n');
    writeFileSync(exclude, '/.agent.json\n');
    mkdirSync(recordsFolder);
    writeFileSync(path.join(recordsFolder, 'closed-paths.json'), JSON.stringify([{ project: shared, path: settings.path, text: '{}\n', exclude: { file: exclude, line: '/.agent.json' } }]));
    removeClosedPathsLeftBehind(recordsFolder);
    expect(existsSync(settings.path)).toBe(false);
    expect(readFileSync(exclude, 'utf8')).toBe('');
    removeClosedPathsLeftBehind(path.join(recordsFolder, 'none'));
  });

  it('gives back what it made when a later one cannot be', () => {
    const { top, settings, options } = place();
    // A file and a folder in it: the second cannot be made.
    const file: ClosedPath = { path: path.join(top, 'file'), made: { kind: 'file', text: '' } };
    expect(() => makeClosedPaths([settings, { path: path.join(top, 'file/under'), made: { kind: 'folder' } }, file], options)).toThrow();
    expect(existsSync(file.path)).toBe(false);
    expect(existsSync(settings.path)).toBe(false);
  });

  it('are only those the program could write, by where they really are', () => {
    const { top, settings, options } = place();
    symlinkSync(top, path.join(top, '../link'), 'junction');
    const through: ClosedPath = { path: path.join(top, '../link/not/there') };
    expect(withinReach([settings, through, { path: '/dev/null' }], options.mayWrite)).toEqual([settings, through]);
    expect(withinReach([settings], [path.join(top, '../link')])).toEqual([settings]);
  });

  it('finds a link on the way to a file, and makes nothing under it', () => {
    const { top, options } = place();
    mkdirSync(path.join(top, 'real'));
    symlinkSync(path.join(top, 'real'), path.join(top, 'link'), 'junction');
    expect(linkBeneath(top, path.join(top, 'link/file'))).toBe(path.join(top, 'link'));
    expect(linkBeneath(top, path.join(top, 'real/file'))).toBeNull();
    expect(linkBeneath(top, path.dirname(top))).toBeNull();
    const under: ClosedPath = { path: path.join(top, 'link/hooks'), made: { kind: 'folder' } };
    expect(makeClosedPaths([under], options).links).toEqual([path.join(top, 'link')]);
    expect(existsSync(path.join(top, 'real/hooks'))).toBe(false);
  });
});
