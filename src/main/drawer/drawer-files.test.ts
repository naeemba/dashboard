import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileOrder, readScope, imageUrls, listFiles, readForViewer } from './drawer-files';
import { temporaryFolder } from '../testing/temporary-folder';

const project = path.resolve('/p');

describe('fileOrder', () => {
  it("puts the index first and each folder's README before the rest of the folder", () => {
    const names = ['board/decisions.md', 'app/README.md', 'board/README.md', 'README.md', 'app/history.md'];
    expect(names.sort(fileOrder)).toEqual(['README.md', 'app/README.md', 'app/history.md', 'board/README.md', 'board/decisions.md']);
  });
});

describe('listFiles', () => {
  it('lists the markdown under docs/, with paths the row can print', async () => {
    const project = temporaryFolder('drawer-files-');
    mkdirSync(path.join(project, 'docs', 'board'), { recursive: true });
    writeFileSync(path.join(project, 'docs', 'README.md'), '');
    writeFileSync(path.join(project, 'docs', 'board', 'README.md'), '');
    writeFileSync(path.join(project, 'docs', 'board', 'shot.png'), '');
    writeFileSync(path.join(project, 'docs', 'board', 'cards.yaml'), '');
    writeFileSync(path.join(project, 'docs', 'board', 'schema.json'), '');
    expect(await listFiles(project, [], [])).toEqual([
      { path: path.join(project, 'docs', 'README.md'), name: 'README.md' },
      { path: path.join(project, 'docs', 'board', 'README.md'), name: 'board/README.md' },
      { path: path.join(project, 'docs', 'board', 'cards.yaml'), name: 'board/cards.yaml' },
      { path: path.join(project, 'docs', 'board', 'schema.json'), name: 'board/schema.json' },
    ]);
  });

  it('lists nothing for a project with no docs folder', async () => {
    expect(await listFiles(temporaryFolder('drawer-files-'), [], [])).toEqual([]);
  });

  it("on the manager's page lists its roots and reads only the folders opened, inside them", async () => {
    const home = temporaryFolder('docs-home-');
    mkdirSync(path.join(home, '.claude', 'commands'), { recursive: true });
    mkdirSync(path.join(home, 'Workspace'));
    mkdirSync(path.join(home, 'dotfiles', 'rules'), { recursive: true });
    writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), '');
    writeFileSync(path.join(home, '.claude', 'settings.json'), '');
    writeFileSync(path.join(home, '.claude', '.credentials.json'), '');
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
      { path: path.join(home, '.claude', 'rules'), name: '.claude/rules', folder: true },
      { path: path.join(home, '.claude', 'rules', 'naming.md'), name: '.claude/rules/naming.md' },
      { path: path.join(home, '.claude', 'settings.json'), name: '.claude/settings.json' },
    ]);
  });
});

describe('readScope', () => {
  const ROOTS = ['/h/.dashboard', '/h/.claude'];

  it('takes only markdown, YAML and JSON under the docs folder', () => {
    const docs = { root: path.join(project, 'docs'), images: project };
    expect(readScope(project, path.join(project, 'docs', 'board', 'README.md'), [])).toEqual(docs);
    expect(readScope(project, path.join(project, 'docs', 'board', 'cards.yml'), [])).toEqual(docs);
    expect(readScope(project, path.join(project, 'docs', 'shot.png'), [])).toBeNull();
    expect(readScope(project, '/h/.claude/CLAUDE.md', ROOTS)).toBeNull();
  });

  it('refuses a file outside the docs folder', () => {
    expect(readScope('/p', '/p/docs/../secret.md', [])).toBeNull();
    expect(readScope('/p', '/home/me/.ssh/id_rsa', [])).toBeNull();
  });

  it("on the manager's page takes only markdown, YAML and JSON under ~/.dashboard and ~/.claude", () => {
    expect(readScope('', '/h/.claude/rules/naming.md', ROOTS)).toEqual({ root: '/h/.claude', images: '/h/.claude' });
    expect(readScope('', '/h/.dashboard/notes.md', ROOTS)).toEqual({ root: '/h/.dashboard', images: '/h/.dashboard' });
    expect(readScope('', '/h/.claude/settings.json', ROOTS)).toEqual({ root: '/h/.claude', images: '/h/.claude' });
    for (const file of ['/h/.claude/.credentials.json', '/h/.claude/.credentials', '/h/.claude/../.ssh/x.json', '/h/Workspace/a.md', '/p/docs/README.md']) {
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
  it('reads a doc with its images and refuses a file outside the docs folder', async () => {
    const project = temporaryFolder('docs-read-');
    mkdirSync(path.join(project, 'docs'));
    writeFileSync(path.join(project, 'docs', 'README.md'), '# Docs ![a](a.png) ![b](gone.png)');
    writeFileSync(path.join(project, 'docs', 'a.png'), 'png');
    writeFileSync(path.join(project, 'secret.md'), 'no');
    expect(await readForViewer(project, path.join(project, 'docs', 'README.md'), []))
      .toEqual({ text: '# Docs ![a](a.png) ![b](gone.png)', images: { 'a.png': `data:image/png;base64,${Buffer.from('png').toString('base64')}` } });
    expect(await readForViewer(project, path.join(project, 'secret.md'), [])).toHaveProperty('refused');
  });

  it('reads a YAML or JSON doc as text, with no images looked for', async () => {
    const project = temporaryFolder('docs-read-');
    mkdirSync(path.join(project, 'docs'));
    writeFileSync(path.join(project, 'docs', 'a.png'), 'png');
    writeFileSync(path.join(project, 'docs', 'cards.yaml'), 'shot: ![a](a.png)\n');
    expect(await readForViewer(project, path.join(project, 'docs', 'cards.yaml'), [])).toEqual({ text: 'shot: ![a](a.png)\n', images: {} });
  });

  it('reads a memory file the measure named, and only that one, with no images', async () => {
    const home = temporaryFolder('docs-memory-');
    writeFileSync(path.join(home, 'CLAUDE.md'), '# Rules ![a](a.png)');
    writeFileSync(path.join(home, 'a.png'), 'png');
    writeFileSync(path.join(home, 'other.md'), 'no');
    const memory = new Set([path.join(home, 'CLAUDE.md')]);
    expect(await readForViewer('/p', path.join(home, 'CLAUDE.md'), [], memory)).toEqual({ text: '# Rules ![a](a.png)', images: {} });
    expect(await readForViewer('/p', path.join(home, 'other.md'), [], memory)).toHaveProperty('refused');
  });

  it('keeps the images of a memory file that is also one of the docs', async () => {
    const project = temporaryFolder('docs-memory-');
    mkdirSync(path.join(project, 'docs'));
    const file = path.join(project, 'docs', 'CLAUDE.md');
    writeFileSync(file, '![a](a.png)');
    writeFileSync(path.join(project, 'docs', 'a.png'), 'png');
    expect(await readForViewer(project, file, [], new Set([file])))
      .toEqual({ text: '![a](a.png)', images: { 'a.png': `data:image/png;base64,${Buffer.from('png').toString('base64')}` } });
  });

  it('names in a refusal the kinds and the folders it checks, a third root and the home folder as ~ included', async () => {
    const roots = [path.join(homedir(), '.dashboard'), path.join(homedir(), '.claude'), path.join(homedir(), 'Workspace', 'notes'), path.resolve('/srv/notes')];
    expect(await readForViewer('', path.resolve('/elsewhere/a.md'), roots)).toEqual({
      refused: `Only a markdown, YAML or JSON file under ~/.dashboard, ~/.claude, ~/Workspace/notes or ${path.resolve('/srv/notes')}, or a memory file the context measure named, opens here`,
    });
    expect(await readForViewer(project, path.join(project, 'a.md'), roots)).toEqual({
      refused: `Only a markdown, YAML or JSON file under ${path.join(project, 'docs')}, or a memory file the context measure named, opens here`,
    });
  });
});
