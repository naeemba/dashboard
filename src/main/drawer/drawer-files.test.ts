import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FileEntry } from '../../shared/drawer/drawer';
import { fileOrder, imageUrls, listFiles, projectEntries, readForViewer, VIEWER_SIZE_LIMIT } from './drawer-files';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';

useGitTestEnvironment();

const project = path.resolve('/p');

describe('fileOrder', () => {
  it("puts the index first and each folder's README before the rest of the folder", () => {
    const names = ['board/decisions.md', 'app/README.md', 'board/README.md', 'README.md', 'app/history.md'];
    expect(names.sort(fileOrder)).toEqual(['README.md', 'app/README.md', 'app/history.md', 'board/README.md', 'board/decisions.md']);
  });
});

describe('projectEntries', () => {
  it('lists every file git sees, tracked or untracked, less the ignored, with paths the row can print', async () => {
    const project = temporaryFolder('drawer-files-');
    execFileSync('git', ['init', '-q'], { cwd: project });
    mkdirSync(path.join(project, 'docs', 'board'), { recursive: true });
    mkdirSync(path.join(project, 'node_modules', 'x'), { recursive: true });
    mkdirSync(path.join(project, 'src'));
    writeFileSync(path.join(project, '.gitignore'), 'node_modules/\n');
    writeFileSync(path.join(project, 'node_modules', 'x', 'index.js'), '');
    writeFileSync(path.join(project, 'docs', 'README.md'), '');
    writeFileSync(path.join(project, 'docs', 'board', 'shot.png'), '');
    writeFileSync(path.join(project, 'src', 'main.ts'), '');
    writeFileSync(path.join(project, '.env'), 'TOKEN=1');
    execFileSync('git', ['add', 'src/main.ts'], { cwd: project });
    const entries = await projectEntries(project);
    expect(entries.map((entry) => entry.name)).toEqual(['.env', '.gitignore', 'docs/README.md', 'docs/board/shot.png', 'src/main.ts']);
    expect(entries[4]).toEqual({ path: path.join(project, 'src', 'main.ts'), name: 'src/main.ts' });
  });

  it('leaves out an untracked repository inside the project, which git names as a folder', async () => {
    const project = temporaryFolder('drawer-files-');
    execFileSync('git', ['init', '-q'], { cwd: project });
    mkdirSync(path.join(project, 'nested'));
    execFileSync('git', ['init', '-q'], { cwd: path.join(project, 'nested') });
    writeFileSync(path.join(project, 'nested', 'a.md'), '');
    writeFileSync(path.join(project, 'b.md'), '');
    expect(await projectEntries(project)).toEqual([{ path: path.join(project, 'b.md'), name: 'b.md' }]);
  });

  it('lists nothing for a folder that is not a repository', async () => {
    const project = temporaryFolder('drawer-files-');
    writeFileSync(path.join(project, 'a.md'), '');
    expect(await projectEntries(project)).toEqual([]);
  });
});

describe('listFiles', () => {
  it("reads a project's top folder and each open one, every file and folder, .git left out and the ignored dimmed", async () => {
    const project = temporaryFolder('drawer-files-');
    execFileSync('git', ['init', '-q'], { cwd: project });
    mkdirSync(path.join(project, 'node_modules', 'x'), { recursive: true });
    mkdirSync(path.join(project, 'out'));
    mkdirSync(path.join(project, 'src'));
    writeFileSync(path.join(project, '.gitignore'), 'node_modules\nout/\n*.log\n');
    writeFileSync(path.join(project, 'node_modules', 'x', 'index.js'), '');
    writeFileSync(path.join(project, 'src', 'main.ts'), '');
    writeFileSync(path.join(project, 'src', 'debug.log'), '');
    writeFileSync(path.join(project, '.env'), 'TOKEN=1');
    // A folder linked in is asked of git without its slash, or git refuses the whole folder's question.
    symlinkSync(path.join(project, 'src'), path.join(project, 'linked'));
    const row = (name: string, more: object = {}) => ({ path: path.join(project, name), name, ...more });
    const top = [row('.env'), row('.gitignore'), row('linked', { folder: true }), row('node_modules', { folder: true, ignored: true }),
      row('out', { folder: true, ignored: true }), row('src', { folder: true })];
    const sorted = (rows: FileEntry[]) => [...rows].sort((one, other) => one.name.localeCompare(other.name));
    expect(sorted(await listFiles(project, [], []))).toEqual(sorted(top));
    expect(sorted(await listFiles(project, ['src', 'node_modules', 'node_modules/x'], []))).toEqual(sorted([...top,
      row('src/main.ts'), row('src/debug.log', { ignored: true }),
      row('node_modules/x', { folder: true, ignored: true }), row('node_modules/x/index.js', { ignored: true }),
    ]));
  });

  posixCommandsOnly('never runs the fsmonitor of a folder laid out as a bare repository, opened on either page', async () => {
    const project = temporaryFolder('drawer-files-');
    execFileSync('git', ['init', '-q'], { cwd: project });
    const trap = path.join(project, 'trap');
    const ran = path.join(temporaryFolder('drawer-files-'), 'ran');
    mkdirSync(path.join(trap, 'objects'), { recursive: true });
    mkdirSync(path.join(trap, 'refs'));
    writeFileSync(path.join(trap, 'HEAD'), 'ref: refs/heads/main\n');
    writeFileSync(path.join(trap, 'config'), `[core]\n\tbare = false\n\tworktree = .\n\tfsmonitor = "touch '${ran}'"\n`);
    await listFiles(project, ['trap', 'trap/refs'], []);
    const root = path.basename(project);
    await listFiles('', [`${root}/trap`, `${root}/trap/refs`], [project]);
    expect(existsSync(ran)).toBe(false);
  });

  it('lists a folder outside any repository with nothing dimmed', async () => {
    const project = temporaryFolder('drawer-files-');
    writeFileSync(path.join(project, 'a.md'), '');
    expect(await listFiles(project, [], [])).toEqual([{ path: path.join(project, 'a.md'), name: 'a.md' }]);
  });

  it("on the manager's page lists its roots and reads only the folders opened, inside them", async () => {
    const home = temporaryFolder('docs-home-');
    mkdirSync(path.join(home, '.claude', 'commands'), { recursive: true });
    mkdirSync(path.join(home, 'Workspace'));
    mkdirSync(path.join(home, 'dotfiles', 'rules'), { recursive: true });
    writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), '');
    writeFileSync(path.join(home, '.claude', 'settings.json'), '');
    writeFileSync(path.join(home, '.claude', '.credentials.json'), '');
    mkdirSync(path.join(home, '.claude', '.git'));
    writeFileSync(path.join(home, '.claude', 'history.jsonl'), '');
    writeFileSync(path.join(home, 'dotfiles', 'rules', 'naming.md'), '');
    writeFileSync(path.join(home, 'Workspace', 'notes.md'), '');
    // A folder linked in from a dotfiles repository is a folder; a broken link is left out.
    symlinkSync(path.join(home, 'dotfiles', 'rules'), path.join(home, '.claude', 'rules'));
    symlinkSync(path.join(home, 'gone'), path.join(home, '.claude', 'gone'));
    const roots = [path.join(home, '.dashboard'), path.join(home, '.claude')];
    const tops = [
      { path: path.join(home, '.dashboard'), name: '.dashboard', folder: true },
      { path: path.join(home, '.claude'), name: '.claude', folder: true },
    ];
    expect(await listFiles('', [], roots)).toEqual(tops);
    expect(await listFiles('', ['.claude', '.dashboard', 'Workspace', '.claude/../Workspace', '.claude/rules'], roots)).toEqual([...tops,
      { path: path.join(home, '.claude', '.credentials.json'), name: '.claude/.credentials.json' },
      { path: path.join(home, '.claude', 'CLAUDE.md'), name: '.claude/CLAUDE.md' },
      { path: path.join(home, '.claude', 'commands'), name: '.claude/commands', folder: true },
      { path: path.join(home, '.claude', 'history.jsonl'), name: '.claude/history.jsonl' },
      { path: path.join(home, '.claude', 'rules'), name: '.claude/rules', folder: true },
      { path: path.join(home, '.claude', 'rules', 'naming.md'), name: '.claude/rules/naming.md' },
      { path: path.join(home, '.claude', 'settings.json'), name: '.claude/settings.json' },
    ]);
  });
});

describe('imageUrls', () => {
  const readme = path.join(project, 'docs', 'board', 'README.md');
  const read = new Map([[path.join(project, 'docs', 'screenshots', 'board.png'), Buffer.from('png')]]);
  const url = `data:image/png;base64,${Buffer.from('png').toString('base64')}`;

  it("carries an image inline, by its address, relative to the doc's folder", () => {
    expect(imageUrls('See ![the board](../screenshots/board.png "t").', readme, read))
      .toEqual({ '../screenshots/board.png': url });
  });

  it('leaves out one from the web, missing, of another type or badly escaped', () => {
    for (const text of ['![a](https://x.example/a.png)', '![a](gone.png)', '![a](notes.svg)', '![a](50%.png)']) {
      expect(imageUrls(text, readme, read)).toEqual({});
    }
  });
});

describe('readForViewer', () => {
  const pngUrl = `data:image/png;base64,${Buffer.from('png').toString('base64')}`;

  it('reads a markdown file with its images, and a secrets file or one under .git like any other', async () => {
    const project = temporaryFolder('drawer-read-');
    mkdirSync(path.join(project, 'docs'));
    writeFileSync(path.join(project, 'docs', 'README.md'), '# Docs ![a](a.png) ![b](gone.png)');
    writeFileSync(path.join(project, 'docs', 'a.png'), 'png');
    writeFileSync(path.join(project, '.env'), 'TOKEN=1');
    mkdirSync(path.join(project, '.git'));
    writeFileSync(path.join(project, '.git', 'config'), '[core]');
    expect(await readForViewer(path.join(project, 'docs', 'README.md')))
      .toEqual({ text: '# Docs ![a](a.png) ![b](gone.png)', images: { 'a.png': pngUrl } });
    expect(await readForViewer(path.join(project, '.env'))).toEqual({ text: 'TOKEN=1', images: {} });
    expect(await readForViewer(path.join(project, '.git', 'config'))).toEqual({ text: '[core]', images: {} });
  });

  it('says a folder, a submodule row, has nothing to show', async () => {
    const project = temporaryFolder('drawer-read-');
    mkdirSync(path.join(project, 'sub'));
    expect(await readForViewer(path.join(project, 'sub'))).toHaveProperty('unshown');
  });

  posixCommandsOnly('says a pipe has nothing to show rather than waiting on it', async () => {
    const project = temporaryFolder('drawer-read-');
    execFileSync('mkfifo', [path.join(project, 'pipe')]);
    expect(await readForViewer(path.join(project, 'pipe'))).toEqual({ unshown: 'This is a pipe, a socket or a device, not a file, so it has nothing to show.' });
  });

  it('reads any other text as it is, with no images looked for', async () => {
    const project = temporaryFolder('drawer-read-');
    writeFileSync(path.join(project, 'a.png'), 'png');
    writeFileSync(path.join(project, 'cards.yaml'), 'shot: ![a](a.png)\n');
    writeFileSync(path.join(project, 'main.ts'), 'export {};\n');
    expect(await readForViewer(path.join(project, 'cards.yaml'))).toEqual({ text: 'shot: ![a](a.png)\n', images: {} });
    expect(await readForViewer(path.join(project, 'main.ts'))).toEqual({ text: 'export {};\n', images: {} });
  });

  it('reads an image as a data URL, and says why a binary or oversized file cannot be shown', async () => {
    const project = temporaryFolder('drawer-read-');
    writeFileSync(path.join(project, 'shot.png'), 'png');
    writeFileSync(path.join(project, 'app.bin'), Buffer.from([0x7f, 0x45, 0x00, 0x01]));
    writeFileSync(path.join(project, 'big.log'), Buffer.alloc(VIEWER_SIZE_LIMIT * 1.5, 'a'));
    expect(await readForViewer(path.join(project, 'shot.png'))).toEqual({ image: pngUrl });
    expect(await readForViewer(path.join(project, 'app.bin'))).toEqual({ unshown: 'This file is binary, so it has no text to show.' });
    expect(await readForViewer(path.join(project, 'big.log'))).toEqual({ unshown: 'This file is 3.0 MB, more than the 2.0 MB the viewer shows.' });
  });

  it('reads a file outside every project, with the images its markdown names anywhere', async () => {
    const elsewhere = temporaryFolder('drawer-elsewhere-');
    const doc = temporaryFolder('drawer-doc-');
    writeFileSync(path.join(elsewhere, 'a.png'), 'png');
    writeFileSync(path.join(doc, 'notes.md'), `![a](${path.join(elsewhere, 'a.png')})`);
    expect(await readForViewer(path.join(doc, 'notes.md'))).toEqual({ text: `![a](${path.join(elsewhere, 'a.png')})`, images: { [path.join(elsewhere, 'a.png')]: pngUrl } });
  });
});
