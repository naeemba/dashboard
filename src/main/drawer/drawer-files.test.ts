import { execFileSync } from 'node:child_process';
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileOrder, holdsSecrets, imageUrls, listFiles, readForViewer, readScope, VIEWER_SIZE_LIMIT } from './drawer-files';
import { temporaryFolder } from '../testing/temporary-folder';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';

useGitTestEnvironment();

const project = path.resolve('/p');

describe('fileOrder', () => {
  it("puts the index first and each folder's README before the rest of the folder", () => {
    const names = ['board/decisions.md', 'app/README.md', 'board/README.md', 'README.md', 'app/history.md'];
    expect(names.sort(fileOrder)).toEqual(['README.md', 'app/README.md', 'app/history.md', 'board/README.md', 'board/decisions.md']);
  });
});

describe('listFiles', () => {
  it('lists every file git sees, tracked or untracked, less the ignored and the secrets, with paths the row can print', async () => {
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
    writeFileSync(path.join(project, '.env.local'), 'TOKEN=1');
    execFileSync('git', ['add', 'src/main.ts'], { cwd: project });
    expect(await listFiles(project, [], [])).toEqual([
      { path: path.join(project, '.gitignore'), name: '.gitignore' },
      { path: path.join(project, 'docs', 'README.md'), name: 'docs/README.md' },
      { path: path.join(project, 'docs', 'board', 'shot.png'), name: 'docs/board/shot.png' },
      { path: path.join(project, 'src', 'main.ts'), name: 'src/main.ts' },
    ]);
  });

  it('leaves out an untracked repository inside the project, which git names as a folder', async () => {
    const project = temporaryFolder('drawer-files-');
    execFileSync('git', ['init', '-q'], { cwd: project });
    mkdirSync(path.join(project, 'nested'));
    execFileSync('git', ['init', '-q'], { cwd: path.join(project, 'nested') });
    writeFileSync(path.join(project, 'nested', 'a.md'), '');
    writeFileSync(path.join(project, 'b.md'), '');
    expect(await listFiles(project, [], [])).toEqual([{ path: path.join(project, 'b.md'), name: 'b.md' }]);
  });

  it('lists nothing for a folder that is not a repository', async () => {
    const project = temporaryFolder('drawer-files-');
    writeFileSync(path.join(project, 'a.md'), '');
    expect(await listFiles(project, [], [])).toEqual([]);
  });

  it("on the manager's page lists its roots and reads only the folders opened, inside them", async () => {
    const home = temporaryFolder('docs-home-');
    mkdirSync(path.join(home, '.claude', 'commands'), { recursive: true });
    mkdirSync(path.join(home, 'Workspace'));
    mkdirSync(path.join(home, 'dotfiles', 'rules'), { recursive: true });
    writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), '');
    writeFileSync(path.join(home, '.claude', 'settings.json'), '');
    writeFileSync(path.join(home, '.claude', '.credentials.json'), '');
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
      { path: path.join(home, '.claude', 'CLAUDE.md'), name: '.claude/CLAUDE.md' },
      { path: path.join(home, '.claude', 'commands'), name: '.claude/commands', folder: true },
      { path: path.join(home, '.claude', 'history.jsonl'), name: '.claude/history.jsonl' },
      { path: path.join(home, '.claude', 'rules'), name: '.claude/rules', folder: true },
      { path: path.join(home, '.claude', 'rules', 'naming.md'), name: '.claude/rules/naming.md' },
      { path: path.join(home, '.claude', 'settings.json'), name: '.claude/settings.json' },
    ]);
  });
});

describe('holdsSecrets', () => {
  it('names .env and its variants, credentials files, password dotfiles and anything under .git', () => {
    for (const name of ['.env', '.env.local', 'app/.ENV.production', '.credentials.json', '.git-credentials', '.envrc', '.npmrc', '.netrc', '.git/config', 'a/.env/b.txt']) {
      expect(holdsSecrets(name)).toBe(true);
    }
    for (const name of ['.gitignore', '.github/workflows/ci.yml', 'env.ts', 'docs/.environment-notes.md', '.claude/settings.json', 'src/credentials.ts']) {
      expect(holdsSecrets(name)).toBe(false);
    }
  });
});

describe('readScope', () => {
  const ROOTS = ['/h/.dashboard', '/h/.claude'];

  it("takes any file inside the project that holds no secrets, and gives the project's folder", () => {
    for (const file of ['docs/board/README.md', 'src/main.ts', 'shot.png', '.github/workflows/ci.yml']) {
      expect(readScope(project, path.join(project, file), [])).toBe(project);
    }
    for (const file of ['.env', '.git/config', 'app/.env.local']) {
      expect(readScope(project, path.join(project, file), [])).toBeNull();
    }
    expect(readScope(project, '/h/.claude/CLAUDE.md', ROOTS)).toBeNull();
  });

  it('refuses the project itself and a file outside it', () => {
    expect(readScope('/p', '/p', [])).toBeNull();
    expect(readScope('/p', '/p/../secret.md', [])).toBeNull();
    expect(readScope('/p', '/home/me/.ssh/id_rsa', [])).toBeNull();
  });

  it("on the manager's page takes a file under ~/.dashboard or ~/.claude that holds no secrets", () => {
    expect(readScope('', '/h/.claude/rules/naming.md', ROOTS)).toBe('/h/.claude');
    expect(readScope('', '/h/.dashboard/notes.md', ROOTS)).toBe('/h/.dashboard');
    expect(readScope('', '/h/.claude/history.jsonl', ROOTS)).toBe('/h/.claude');
    for (const file of ['/h/.claude/.credentials.json', '/h/.claude/../.ssh/x.json', '/h/Workspace/a.md', '/p/docs/README.md']) {
      expect(readScope('', file, ROOTS)).toBeNull();
    }
  });
});

describe('imageUrls', () => {
  const readme = path.join(project, 'docs', 'board', 'README.md');
  const read = new Map([[path.join(project, 'docs', 'screenshots', 'board.png'), Buffer.from('png')]]);
  const url = `data:image/png;base64,${Buffer.from('png').toString('base64')}`;

  it("carries an image inside the project inline, by its address, relative to the doc's folder", () => {
    expect(imageUrls('See ![the board](../screenshots/board.png "t").', readme, project, read))
      .toEqual({ '../screenshots/board.png': url });
  });

  it('leaves out one outside the project, from the web, missing, of another type or badly escaped', () => {
    for (const text of ['![a](../../../etc/x.png)', '![a](https://x.example/a.png)', '![a](gone.png)', '![a](notes.svg)', '![a](50%.png)']) {
      expect(imageUrls(text, readme, project, read)).toEqual({});
    }
  });
});

describe('readForViewer', () => {
  const pngUrl = `data:image/png;base64,${Buffer.from('png').toString('base64')}`;

  it('reads a markdown file with its images and refuses a secrets file', async () => {
    const project = temporaryFolder('drawer-read-');
    mkdirSync(path.join(project, 'docs'));
    writeFileSync(path.join(project, 'docs', 'README.md'), '# Docs ![a](a.png) ![b](gone.png)');
    writeFileSync(path.join(project, 'docs', 'a.png'), 'png');
    writeFileSync(path.join(project, '.env'), 'TOKEN=1');
    expect(await readForViewer(project, path.join(project, 'docs', 'README.md'), []))
      .toEqual({ text: '# Docs ![a](a.png) ![b](gone.png)', images: { 'a.png': pngUrl } });
    expect(await readForViewer(project, path.join(project, '.env'), [])).toHaveProperty('refused');
  });

  it('says a folder, a submodule row, has nothing to show', async () => {
    const project = temporaryFolder('drawer-read-');
    mkdirSync(path.join(project, 'sub'));
    expect(await readForViewer(project, path.join(project, 'sub'), [])).toHaveProperty('unshown');
  });

  it('reads any other text as it is, with no images looked for', async () => {
    const project = temporaryFolder('drawer-read-');
    writeFileSync(path.join(project, 'a.png'), 'png');
    writeFileSync(path.join(project, 'cards.yaml'), 'shot: ![a](a.png)\n');
    writeFileSync(path.join(project, 'main.ts'), 'export {};\n');
    expect(await readForViewer(project, path.join(project, 'cards.yaml'), [])).toEqual({ text: 'shot: ![a](a.png)\n', images: {} });
    expect(await readForViewer(project, path.join(project, 'main.ts'), [])).toEqual({ text: 'export {};\n', images: {} });
  });

  it('reads an image as a data URL, and says why a binary or oversized file cannot be shown', async () => {
    const project = temporaryFolder('drawer-read-');
    writeFileSync(path.join(project, 'shot.png'), 'png');
    writeFileSync(path.join(project, 'app.bin'), Buffer.from([0x7f, 0x45, 0x00, 0x01]));
    writeFileSync(path.join(project, 'big.log'), Buffer.alloc(VIEWER_SIZE_LIMIT * 1.5, 'a'));
    expect(await readForViewer(project, path.join(project, 'shot.png'), [])).toEqual({ image: pngUrl });
    expect(await readForViewer(project, path.join(project, 'app.bin'), [])).toEqual({ unshown: 'This file is binary, so it has no text to show.' });
    expect(await readForViewer(project, path.join(project, 'big.log'), [])).toEqual({ unshown: 'This file is 3.0 MB, more than the 2.0 MB the viewer shows.' });
  });

  it('reads a memory file the measure named, and only that one, with no images', async () => {
    const home = temporaryFolder('drawer-memory-');
    writeFileSync(path.join(home, 'CLAUDE.md'), '# Rules ![a](a.png)');
    writeFileSync(path.join(home, 'a.png'), 'png');
    writeFileSync(path.join(home, 'other.md'), 'no');
    const memory = new Set([path.join(home, 'CLAUDE.md')]);
    expect(await readForViewer('/p', path.join(home, 'CLAUDE.md'), [], memory)).toEqual({ text: '# Rules ![a](a.png)', images: {} });
    expect(await readForViewer('/p', path.join(home, 'other.md'), [], memory)).toHaveProperty('refused');
  });

  it('keeps the images of a memory file that is also one of the project files', async () => {
    const project = temporaryFolder('drawer-memory-');
    const file = path.join(project, 'CLAUDE.md');
    writeFileSync(file, '![a](a.png)');
    writeFileSync(path.join(project, 'a.png'), 'png');
    expect(await readForViewer(project, file, [], new Set([file]))).toEqual({ text: '![a](a.png)', images: { 'a.png': pngUrl } });
  });

  it('names in a refusal the folders it checks, a third root and the home folder as ~ included', async () => {
    const roots = [path.join(homedir(), '.dashboard'), path.join(homedir(), '.claude'), path.join(homedir(), 'Workspace', 'notes'), path.resolve('/srv/notes')];
    expect(await readForViewer('', path.resolve('/elsewhere/a.md'), roots)).toEqual({
      refused: `Only a file under ~/.dashboard, ~/.claude, ~/Workspace/notes or ${path.resolve('/srv/notes')} that holds no secrets, or a memory file the context measure named, opens here`,
    });
    expect(await readForViewer(project, path.resolve('/elsewhere/a.md'), roots)).toEqual({
      refused: `Only a file under ${project} that holds no secrets, or a memory file the context measure named, opens here`,
    });
  });
});
