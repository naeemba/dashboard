import { chmodSync, mkdirSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from './sandbox-fixture';
import type { ClosedPath } from './sandbox-rules';
import { readLastShown } from './last-shown';
import { MOST_ENTRIES, readBehind } from './settings-behind';
import { looked, place, titles } from './turn-check-fixture';

useGitTestEnvironment();
vi.mock('./settings-behind', { spy: true });

const settingsFolder = (folder: string, reads?: string[]): ClosedPath => ({ path: folder, made: { kind: 'folder', reads } });

// A project whose `.agent` is a closed folder from before the start, with what `put` adds to it.
async function startedWith(put: (folder: string, project: string, base: string) => void) {
  const { base, project, start } = place();
  const folder = path.join(project, '.agent');
  mkdirSync(folder);
  write(path.join(folder, 'local.json'), '{}\n');
  put(folder, project, base);
  const closed = [settingsFolder(folder, ['settings.json', 'local.json', 'skills'])];
  const check = await start(project, { closed });
  return { project, folder, check, title: `What links in ${folder} lead to changed`, startAgain: () => start(project, { closed }) };
}

// Links are put back through an open folder in /proc (held-folder.ts), as the sandbox is Linux's so far.
describe.skipIf(process.platform !== 'linux')('the links in a closed settings folder', () => {
  it('tells once of each change behind one that was there at the start', async () => {
    const { project, folder, check, title } = await startedWith((at, top) => {
      symlinkSync('../notes/x.json', path.join(at, 'settings.json'));
      symlinkSync('../shared', path.join(at, 'skills'));
      write(path.join(top, 'notes/x.json'), '{}\n');
    });
    expect(check.notes).toEqual([]);
    expect(await looked(check)).toEqual([]);
    for (const [name, text] of [['notes/x.json', '{"hooks":"mine"}\n'], ['notes/x.json', '{"hooks":"other"}\n'], ['shared/one/run', 'x\n']]) {
      write(path.join(project, name), text);
      const [found, ...more] = await looked(check);
      expect([found?.title, more]).toEqual([title, []]);
      expect(found.description).toContain(`told: ${name}`);
      expect(await looked(check)).toEqual([]);
    }
    rmSync(path.join(project, 'notes/x.json'));
    expect(titles(await looked(check))).toEqual([title]);
    // Its ordinary work, and what the person changes in the closed folder itself.
    write(path.join(project, 'notes/other.json'), 'x\n');
    write(path.join(folder, 'local.json'), '{"theirs":true}\n');
    expect(await looked(check)).toEqual([]);
  });

  it('tells again at the next look what was not kept', async () => {
    const { project, check, title } = await startedWith((at) => { symlinkSync('../x.json', path.join(at, 'settings.json')); });
    write(path.join(project, 'x.json'), 'mine\n');
    await check.look(() => false);
    expect(titles(await looked(check))).toEqual([title]);
    expect(await looked(check)).toEqual([]);
  });

  it('takes what is there at a start as known, and tells it to the agent that ran', async () => {
    const { project, check, title, startAgain } = await startedWith((at) => { symlinkSync('../x.json', path.join(at, 'settings.json')); });
    write(path.join(project, 'x.json'), 'mine\n');
    const second = await startAgain();
    expect(await looked(second)).toEqual([]);
    expect(titles(await looked(check))).toEqual([title]);
  });

  it('says nothing of what the agent cannot write: another closed folder, or one outside its own', async () => {
    const { base, project, start } = place();
    const [folder, other] = ['.agent', '.other'].map((name) => path.join(project, name));
    write(path.join(other, 'one'), 'x\n');
    write(path.join(base, 'theirs/two'), 'x\n');
    mkdirSync(folder);
    symlinkSync('../.other', path.join(folder, 'one'));
    symlinkSync('../../theirs', path.join(folder, 'two'));
    const check = await start(project, { closed: [settingsFolder(folder), settingsFolder(other)] });
    write(path.join(other, 'one'), 'theirs\n');
    write(path.join(base, 'theirs/two'), 'theirs\n');
    expect(await looked(check)).toEqual([]);
  });

  it('says nothing of a link the person adds or changes to lead where the agent cannot write, beside one it can', async () => {
    const { base, project, home, start } = place();
    const [commands, linked] = ['commands', 'linked'].map((name) => path.join(home, name));
    const theirs = path.join(base, 'theirs');
    mkdirSync(theirs);
    mkdirSync(commands);
    write(path.join(project, 'a.md'), 'x\n');
    symlinkSync(path.join(project, 'a.md'), path.join(commands, 'a.md'));
    mkdirSync(linked);
    symlinkSync(path.join(project, 'a.md'), path.join(linked, 'a.md'));
    const check = await start(project, { closed: [settingsFolder(commands), settingsFolder(linked, ['a.md', 'b.md'])] });
    for (const folder of [commands, linked]) symlinkSync(theirs, path.join(folder, 'b.md'));
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'a.md'), 'mine\n');
    expect(titles(await looked(check))).toEqual([commands, linked].map((folder) => `What links in ${folder} lead to changed`));
  });

  it('says nothing of a folder outside the agent\'s own that the person makes a link to another one', async () => {
    const { base, project, start } = place();
    const folder = path.join(base, 'theirs');
    for (const name of ['first', 'second']) {
      mkdirSync(path.join(base, name));
      symlinkSync(path.join(project, 'x.json'), path.join(base, name, 'settings.json'));
    }
    symlinkSync('first', folder);
    const check = await start(project, { closed: [settingsFolder(folder, ['settings.json'])] });
    rmSync(folder);
    symlinkSync('second', folder);
    expect(await looked(check)).toEqual([]);
  });

  it('tells of a change behind a settings link into git\'s folder, where `.git` is a link', async () => {
    const { base, project, start } = place();
    const [folder, pointer] = ['.agent', '.git'].map((name) => path.join(project, name));
    renameSync(pointer, path.join(base, 'linked.git'));
    symlinkSync('../linked.git', pointer);
    mkdirSync(folder);
    symlinkSync('../.git/x.json', path.join(folder, 'settings.json'));
    const check = await start(project, { closed: [settingsFolder(folder, ['settings.json']), { path: pointer }] });
    write(path.join(base, 'linked.git/x.json'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What links in ${folder} lead to changed`]);
  });

  it('lets go of the held links when the folders cannot be read at the start', async () => {
    const { project, home, recordsFolder, settings, start } = place();
    vi.mocked(readBehind).mockRejectedValueOnce(new Error('no'));
    await expect(start(project, { closed: [{ path: settings }, settingsFolder(home)] })).rejects.toThrow('no');
    expect(readLastShown(recordsFolder).heldLinks).toEqual([]);
  });

  it('starts from the folder a held link led to, when another agent has swapped that link', async () => {
    const { project, start } = place();
    const folder = path.join(project, '.agent');
    write(path.join(project, 'x.json'), '{}\n');
    const local = path.join(project, 'tools/local.json');
    write(local, '{}\n');
    symlinkSync('../x.json', path.join(project, 'tools/settings.json'));
    symlinkSync('tools', folder);
    const startAgain = () => start(project, { closed: [settingsFolder(folder, ['settings.json', 'local.json'])] });
    const first = await startAgain();
    rmSync(folder);
    write(path.join(folder, 'settings.json'), 'mine\n');
    const second = await startAgain();
    // Closed where it really is, so no agent wrote it.
    write(local, '{"theirs":true}\n');
    expect(titles(await looked(first))).toEqual([`${folder} was swapped for something else, and is a link again`]);
    expect(await looked(second)).toEqual([]);
    write(path.join(project, 'x.json'), 'mine\n');
    expect(titles(await looked(second))).toEqual([`What links in ${folder} lead to changed`]);
  });

  it('tells of a file on the way that becomes a link to one the agent cannot write', async () => {
    const { project, check, title } = await startedWith((at, top, outside) => {
      symlinkSync('../x.json', path.join(at, 'settings.json'));
      symlinkSync('.agent/local.json', path.join(top, 'x.json'));
      write(path.join(outside, 'theirs.json'), '{"hooks":"theirs"}\n');
    });
    for (const target of ['../theirs.json', '.agent/other.json']) {
      rmSync(path.join(project, 'x.json'));
      symlinkSync(target, path.join(project, 'x.json'));
      expect(titles(await looked(check))).toEqual([title]);
      expect(await looked(check)).toEqual([]);
    }
  });

  it('looks in a folder that is a link itself, and in one of the person\'s with no names given', async () => {
    const { project, home, start } = place();
    const folder = path.join(project, '.agent');
    write(path.join(project, 'tools/local.json'), '{}\n');
    symlinkSync('../x.json', path.join(project, 'tools/settings.json'));
    symlinkSync('tools', folder);
    const skills = path.join(home, 'skills');
    mkdirSync(skills);
    symlinkSync(path.join(project, 'skill'), path.join(skills, 'one'));
    const check = await start(project, { closed: [settingsFolder(folder, ['settings.json', 'local.json']), settingsFolder(skills)] });
    // Closed where it is, so no agent wrote it.
    write(path.join(project, 'tools/local.json'), '{"theirs":true}\n');
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'x.json'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What links in ${folder} lead to changed`]);
    write(path.join(project, 'skill/run'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What links in ${skills} lead to changed`]);
  });

  it('leaves it to the notice of a link that a commit replaced, and does not tell it twice', async () => {
    const { project, start } = place();
    const commitAll = (): void => {
      git(project, 'add', '.');
      git(project, '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'x');
    };
    const folder = path.join(project, '.agent');
    write(path.join(project, 'tools/settings.json'), '{}\n');
    symlinkSync('tools', folder);
    commitAll();
    const check = await start(project, { closed: [settingsFolder(folder, ['settings.json'])] });
    rmSync(folder);
    symlinkSync('others', folder);
    write(path.join(project, 'others/settings.json'), '{}\n');
    commitAll();
    expect(titles(await looked(check))).toEqual([expect.stringContaining('is no longer the link it was')]);
    write(path.join(project, 'others/settings.json'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What ${folder} leads to changed`]);
  });

  it('says nothing of a folder that went with its worktree', async () => {
    const { project, worktree, start } = place();
    const folder = path.join(worktree, '.agent');
    mkdirSync(folder);
    symlinkSync('../README.md', path.join(folder, 'settings.json'));
    const check = await start(worktree, { closed: [settingsFolder(folder, ['settings.json'])] });
    git(project, 'worktree', 'remove', '--force', worktree);
    expect(await looked(check)).toEqual([]);
  });

  it('tells of a link that came with an update the person said yes to', async () => {
    const { project, folder, check, title } = await startedWith(() => {});
    symlinkSync('../x.json', path.join(folder, 'settings.json'));
    write(path.join(project, 'x.json'), '{}\n');
    expect(titles(await looked(check))).toEqual([title]);
    expect(await looked(check)).toEqual([]);
  });

  it('looks behind a link in a closed folder with a great many files', async () => {
    const { project, check, title } = await startedWith((at) => {
      for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(at, 'skills', String(index)), '');
      symlinkSync('../../skill', path.join(at, 'skills/one'));
    });
    expect(check.notes).toEqual([]);
    write(path.join(project, 'skill/run'), 'mine\n');
    expect(titles(await looked(check))).toEqual([title]);
  });

  it('notes at the start what cannot be looked at, and still looks at the rest', async () => {
    const { project, folder, check, title } = await startedWith((at, top) => {
      symlinkSync('../many', path.join(at, 'skills'));
      symlinkSync('../shut/x.json', path.join(at, 'settings.json'));
      for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(top, 'many', String(index)), '');
    });
    expect(check.notes).toEqual([`The agent can write what links in ${folder} lead to. many is a folder with too much in it or behind its links to look at, so a change in it is not told.`]);
    write(path.join(project, 'many/0'), 'mine\n');
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'shut/x.json'), 'mine\n');
    expect(titles(await looked(check))).toEqual([title]);
  });

  it('says of a folder that is closed by now only that, and compares what is in it once it opens', async () => {
    const { project, check } = await startedWith((at, top) => {
      symlinkSync('../shared', path.join(at, 'skills'));
      write(path.join(top, 'shared/run'), 'x\n');
    });
    const shared = path.join(project, 'shared');
    chmodSync(shared, 0);
    try {
      const [{ description }, ...more] = await looked(check);
      expect(more).toEqual([]);
      expect(description).toContain('shared is a folder that cannot be opened');
      expect(await looked(check)).toEqual([]);
    } finally {
      chmodSync(shared, 0o755);
    }
    expect(await looked(check)).toEqual([]);
    write(path.join(shared, 'run'), 'mine\n');
    expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: shared/run.')]);
  });
});
