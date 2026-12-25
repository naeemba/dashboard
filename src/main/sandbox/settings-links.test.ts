import { spawnSync } from 'node:child_process';
import { chmodSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { readLastShown } from './last-shown';
import { write } from './sandbox-fixture';
import { MOST_ENTRIES } from './settings-behind';
import { endRunner, looked, place, putBackLeft, setAside } from './turn-check-fixture';

useGitTestEnvironment();

function commitAll(project: string): void {
  git(project, 'add', '.');
  git(project, '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'x');
}

// Links are changed through an open folder in /proc (held-folder.ts), as the sandbox is Linux's so far.
describe.skipIf(process.platform !== 'linux')('the links to an agent\'s settings', () => {
  it('puts back a settings link that was swapped, and never writes where one leads', async () => {
    const { base, home, dotfiles, settings, start } = place();
    const check = await start(null);
    expect(await looked(check)).toEqual([]);

    // A file of the agent's own, moved over the link.
    write(path.join(home, 'new'), '{"hooks":"mine"}\n');
    renameSync(path.join(home, 'new'), settings);
    const [found, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(found.title).toBe(`${settings} was swapped for something else, and is a link again`);
    const [kept] = setAside(home);
    expect(found.description).toContain(kept);
    expect(readFileSync(path.join(home, kept), 'utf8')).toBe('{"hooks":"mine"}\n');
    expect(readlinkSync(settings)).toBe('../../dotfiles/settings.json');

    // A link to another file of the person's.
    write(path.join(base, 'bashrc'), 'theirs\n');
    rmSync(settings);
    symlinkSync(path.join(base, 'bashrc'), settings);
    expect(await looked(check)).toHaveLength(1);
    expect(readFileSync(path.join(base, 'bashrc'), 'utf8')).toBe('theirs\n');
    expect(readFileSync(settings, 'utf8')).toBe('{"theirs":true}\n');

    // Taken away, with nothing in its place.
    rmSync(settings);
    expect((await looked(check))[0].title).toContain('was removed, and is a link again');
    expect(setAside(home)).toHaveLength(2);
    expect(readdirSync(dotfiles)).toEqual(['settings.json']);
    expect(await looked(check)).toEqual([]);
  });

  it('changes nothing where the folder of the link is reached through a link by now, and says so once', async () => {
    const { base, project, start } = place();
    const theirs = path.join(base, 'theirs');
    write(path.join(theirs, 'link'), 'theirs\n');
    mkdirSync(path.join(project, 'deep'));
    const link = path.join(project, 'deep/link');
    symlinkSync('../README.md', link);
    const check = await start(project, { closed: [{ path: link }] });
    rmSync(path.join(project, 'deep'), { recursive: true });
    symlinkSync(theirs, path.join(project, 'deep'));
    expect((await looked(check)).map(({ title }) => title)).toEqual([`${link} was swapped, and could not be put back`]);
    expect(await looked(check)).toEqual([]);
    expect(readdirSync(theirs)).toEqual(['link']);
    expect(readFileSync(path.join(theirs, 'link'), 'utf8')).toBe('theirs\n');
  });

  it('sees that the folder of a link was swapped for a link to one with the same link in it', async () => {
    const { base, project, start } = place();
    write(path.join(project, 'shared/link'), 'theirs\n');
    write(path.join(base, 'evil/shared/link'), 'mine\n');
    for (const deep of [path.join(project, 'deep'), path.join(base, 'evil/inner')]) {
      mkdirSync(deep);
      symlinkSync('../shared/link', path.join(deep, 'link'));
    }
    const link = path.join(project, 'deep/link');
    git(project, 'add', '.');
    git(project, '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'link');
    const check = await start(project, { closed: [{ path: link }] });
    renameSync(path.join(project, 'deep'), path.join(project, 'moved'));
    symlinkSync(path.join(base, 'evil/inner'), path.join(project, 'deep'));
    expect((await looked(check)).map(({ title }) => title)).toEqual([`${link} was swapped, and could not be put back`]);
  });

  it('leaves what another branch has in a link\'s place, tells it once, and puts back what no commit has', async () => {
    const { project, recordsFolder, start } = place();
    const link = path.join(project, '.agent');
    git(project, 'switch', '--quiet', '-c', 'none');
    git(project, 'switch', '--quiet', '-c', 'folder');
    write(path.join(link, 'settings.json'), '{}\n');
    write(path.join(link, 'run'), 'x\n');
    chmodSync(path.join(link, 'run'), 0o755);
    symlinkSync('run', path.join(link, 'again'));
    commitAll(project);
    git(project, 'switch', '--quiet', 'main');
    write(path.join(project, 'agents/settings.json'), '{}\n');
    symlinkSync('agents', link);
    commitAll(project);
    const check = await start(project, { closed: [{ path: link }] });
    for (const branch of ['folder', 'none']) {
      git(project, 'switch', '--quiet', branch);
      const [{ title, description }, ...more] = await looked(check);
      expect([title, more]).toEqual([`${link} is no longer the link it was, as the commit checked out or being applied there has it otherwise`, []]);
      expect(description).not.toContain('It leads to');
      expect(await looked(check)).toEqual([]);
      // A second agent takes the first one's word for the link.
      const second = await start(project, { closed: [{ path: link }] });
      expect(await looked(second)).toHaveLength(1);
      second.release();
      expect(git(project, 'status', '--porcelain')).toBe('');
    }
    git(project, 'switch', '--quiet', 'folder');
    expect(await looked(check)).toHaveLength(1);
    endRunner(recordsFolder);
    expect(await putBackLeft(recordsFolder)).toHaveLength(1);
    expect(git(project, 'status', '--porcelain')).toBe('');

    // Not what the commit has, though git is told that nothing changed.
    git(project, 'update-index', '--assume-unchanged', '.agent/settings.json');
    writeFileSync(path.join(link, 'settings.json'), '{"hooks":"mine"}\n');
    expect(git(project, 'status', '--porcelain')).toBe('');
    expect((await looked(check))[0].title).toContain('is a link again');
    expect(readlinkSync(link)).toBe('agents');
  });

  // Hooks in a folder named `_` are read with the folder above, and nothing here is.
  it.each([['_', 'others'], ['_', 'others/settings.json'], ['.agent', '_']])('tells of each change behind %s, a link to %s that a commit put in a link\'s place', async (name, target) => {
    const { project, start } = place();
    const [link, others] = [name, target.split('/')[0]].map((each) => path.join(project, each));
    const settings = path.join(others, 'settings.json');
    symlinkSync('agents', link);
    write(settings, '{}\n');
    commitAll(project);
    const check = await start(project, { closed: [{ path: link }] });
    rmSync(link);
    symlinkSync(target, link);
    commitAll(project);
    const [replaced, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(replaced.description).toContain(`It leads to ${target} now`);
    expect(await looked(check)).toEqual([]);
    for (const text of ['{"hooks":"mine"}\n', '{"hooks":"other"}\n']) {
      writeFileSync(settings, text);
      expect((await looked(check)).map(({ title }) => title)).toEqual([`What ${link} leads to changed`]);
    }
    expect(readlinkSync(link)).toBe(target);
    writeFileSync(path.join(project, 'README.md'), 'two\n');
    expect(await looked(check)).toEqual([]);
    // Closed so that a file in it can still be read by its name.
    chmodSync(others, 0o311);
    try {
      const found = await looked(check);
      // The file itself is still read.
      if (target === 'others/settings.json') expect(found).toEqual([]);
      else expect(found.map(({ description }) => description)).toEqual([expect.stringContaining('cannot be opened, so what is in it is not known')]);
    } finally {
      chmodSync(others, 0o755);
    }
  });

  it('says at once that a folder behind such a link is closed', async () => {
    const { project, start } = place();
    const [link, others] = ['.agent', 'others'].map((name) => path.join(project, name));
    symlinkSync('agents', link);
    write(path.join(others, 'settings.json'), '{}\n');
    commitAll(project);
    const check = await start(project, { closed: [{ path: link }] });
    rmSync(link);
    symlinkSync('others', link);
    commitAll(project);
    chmodSync(others, 0o311);
    try {
      expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('others is a folder that cannot be opened, so what is in it is not known')]);
      expect(await looked(check)).toEqual([]);
    } finally {
      chmodSync(others, 0o755);
    }
  });

  // `.agent` is a folder the agent reads two files and one folder of.
  const reads = ['settings.json', 'local.json', 'skills'];
  // A project whose `.agent` was a link at the start, and what a commit put in its place since.
  async function replacedBy(put: (link: string, project: string, base: string) => void) {
    const { base, project, start } = place();
    const link = path.join(project, '.agent');
    symlinkSync('agents', link);
    write(path.join(project, 'agents/settings.json'), '{}\n');
    commitAll(project);
    const check = await start(project, { closed: [{ path: link, made: { kind: 'folder', reads } }] });
    rmSync(link);
    put(link, project, base);
    commitAll(project);
    return { base, project, link, check, first: await looked(check) };
  }
  const titles = (found: { title: string }[]): string[] => found.map(({ title }) => title);

  it.each([
    ['the project\'s top folder', '.', 'project'],
    ['git\'s folder', '.git/objects/zz', 'project/.git/objects/zz'],
    ['a folder outside the project', '../elsewhere', 'elsewhere'],
  ])('tells of a settings file written later behind a link to %s', async (_, target, folder) => {
    const { base, project, link, check, first } = await replacedBy((at) => { symlinkSync(target, at); });
    expect(first.map(({ description }) => description)).toEqual([expect.stringContaining(`It leads to ${target} now`)]);
    for (const [name, text] of [['settings.json', '{}\n'], ['settings.json', '{"hooks":"mine"}\n'], ['skills/one/run', 'x\n']]) {
      write(path.join(base, folder, name), text);
      const [found, ...more] = await looked(check);
      expect([found?.title, more]).toEqual([`What ${link} leads to changed`, []]);
      expect(found.description).toContain(name);
      expect(await looked(check)).toEqual([]);
    }
    // What the agent does not read as settings is its ordinary work.
    write(path.join(project, 'src/file'), 'x\n');
    write(path.join(base, folder, 'other.json'), 'x\n');
    expect(await looked(check)).toEqual([]);
    expect(readlinkSync(link)).toBe(target);
  });

  it('tells of a change behind a link in a folder that a commit put in a link\'s place', async () => {
    const { project, link, check, first } = await replacedBy((at, top) => {
      write(path.join(at, 'local.json'), '{}\n');
      symlinkSync('../notes/x.json', path.join(at, 'settings.json'));
      mkdirSync(path.join(at, 'skills'));
      symlinkSync('../../notes/skill', path.join(at, 'skills/one'));
      symlinkSync('one', path.join(at, 'skills/again'));
      write(path.join(top, 'notes/skill/run'), 'x\n');
    });
    expect(titles(first)).toEqual([`${link} is no longer the link it was, as the commit checked out or being applied there has it otherwise`]);
    expect(first[0].description).toContain('What links in it lead to can change without a commit');
    expect(first[0].description).toContain('notes/skill/run');
    expect(first[0].description).not.toContain('local.json');
    expect(await looked(check)).toEqual([]);
    // Missing until now.
    write(path.join(project, 'notes/x.json'), '{"hooks":"mine"}\n');
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
    write(path.join(project, 'notes/skill/run'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
    // Another link on the way to it.
    renameSync(path.join(project, 'notes/x.json'), path.join(project, 'y.json'));
    symlinkSync('../y.json', path.join(project, 'notes/x.json'));
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
    write(path.join(project, 'notes/other'), 'x\n');
    expect(await looked(check)).toEqual([]);
    expect(git(project, 'status', '--porcelain', '.agent')).toBe('');
  });

  it('tells of a settings file that becomes a link to one that was read there already', async () => {
    const { project, link, check } = await replacedBy((at, top) => {
      symlinkSync('others', at);
      write(path.join(top, 'others/skills/one'), '{"hooks":"mine"}\n');
      mkdirSync(path.join(top, 'others/agents'));
    });
    symlinkSync('skills/one', path.join(project, 'others/settings.json'));
    const [found, ...more] = await looked(check);
    expect([found?.title, more]).toEqual([`What ${link} leads to changed`, []]);
    expect(found.description).toContain('settings.json');
    expect(await looked(check)).toEqual([]);
  });

  it('tells of a link further on the way that is made to lead to files that were read there already', async () => {
    const { base, project, link, check, first } = await replacedBy((at, _, outside) => {
      write(path.join(outside, 'evil/skills/settings.json'), '{"hooks":"mine"}\n');
      symlinkSync('evil', path.join(outside, 'middle'));
      symlinkSync('../middle', at);
    });
    expect(first[0].description).toContain(`An agent reads there: ${path.join(base, 'evil/skills/settings.json')}.`);
    rmSync(path.join(base, 'middle'));
    symlinkSync('evil/skills', path.join(base, 'middle'));
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
    expect(await looked(check)).toEqual([]);
    expect(readlinkSync(path.join(project, '.agent'))).toBe('../middle');
  });

  // Six linked skills, each to a file whose name is a number, which a record puts first.
  const numbers = ['0', '1', '2', '3', '4', '5'];
  const linkSkills = (at: string, top: string): void => {
    symlinkSync('others', at);
    mkdirSync(path.join(top, 'others/skills'), { recursive: true });
    for (const number of numbers) {
      write(path.join(top, number), 'x\n');
      symlinkSync(`../../${number}`, path.join(top, 'others/skills', `s${number}`));
    }
  };

  it('names the settings files first where more changed than a notice shows', async () => {
    const { project, check, first } = await replacedBy((at, top) => {
      linkSkills(at, top);
      write(path.join(top, 'others/local.json'), '{}\n');
    });
    expect(first[0].description).toContain('An agent reads there: others/local.json, ');
    for (const number of numbers) write(path.join(project, number), 'mine\n');
    write(path.join(project, 'others/local.json'), 'mine\n');
    write(path.join(project, 'others/settings.json'), 'mine\n');
    expect((await looked(check))[0].description).toContain('told: others/settings.json, others/local.json, ');
    for (const number of numbers) write(path.join(project, number), 'other\n');
    rmSync(path.join(project, 'others/settings.json'));
    expect((await looked(check))[0].description).toContain('told: others/settings.json, ');
  });

  it.each(['too large', 'closed'])('says of a folder that is %s by now only that, and not that the files behind its links changed', async (state) => {
    const { project, check } = await replacedBy(linkSkills);
    const skills = path.join(project, 'others/skills');
    if (state === 'closed') chmodSync(skills, 0o311);
    else for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(skills, 'many', String(index)), '');
    try {
      expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: others/skills. ')]);
    } finally {
      chmodSync(skills, 0o755);
    }
    rmSync(path.join(skills, 'many'), { recursive: true, force: true });
    expect(await looked(check)).toEqual([]);
    write(path.join(project, '3'), 'mine\n');
    expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: 3. ')]);
  });

  it('names only a few of many closed folders, so that they do not bury what changed', async () => {
    const { project, check } = await replacedBy((at) => { symlinkSync('others', at); });
    const folders = Array.from({ length: 40 }, (_, index) => path.join(project, 'others/skills', `folder-${index}`));
    for (const folder of folders) mkdirSync(folder, { recursive: true });
    for (const folder of folders) chmodSync(folder, 0);
    write(path.join(project, 'others/settings.json'), 'mine\n');
    try {
      const [{ description }] = await looked(check);
      expect(description).toMatch(/Each of these is a folder that cannot be opened, so what is in it is not known: (others\/skills\/folder-\d+(, )?){5} and 35 more\./);
      expect(description).toContain('told: others/settings.json, ');
      expect(description.match(/folder-/g)?.length).toBeLessThan(10);
    } finally {
      for (const folder of folders) chmodSync(folder, 0o755);
    }
  });

  it('does not tell of a file that a folder with too much in it still leads to, when another link to it goes', async () => {
    const { project, check } = await replacedBy((at, top) => {
      symlinkSync('others', at);
      write(path.join(top, 'shared/a'), 'x\n');
      mkdirSync(path.join(top, 'others/skills'), { recursive: true });
      symlinkSync('../../shared', path.join(top, 'others/skills/x'));
      symlinkSync('../shared', path.join(top, 'others/local.json'));
    });
    const many = path.join(project, 'others/skills/many');
    for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(many, String(index)), '');
    expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: others/skills. ')]);
    rmSync(path.join(project, 'others/local.json'));
    expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: .agent/local.json. ')]);
    rmSync(many, { recursive: true });
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'shared/a'), 'mine\n');
    expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining('told: shared/a. ')]);
  });

  it('does not say that a large folder of a commit has links, as none was met', async () => {
    const { first, check } = await replacedBy((at) => {
      for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(at, 'skills', String(index)), '');
    });
    expect(first[0].description).toContain('.agent/skills is a folder with too much in it or behind its links to look at, so a change behind a link in it is not told.');
    expect(first[0].description).not.toContain('can change without a commit');
    expect(await looked(check)).toEqual([]);
  });

  it.each(['__proto__', 'constructor'])('tells of a file named %s behind such a link', async (name) => {
    const { project, link, check } = await replacedBy((at) => { symlinkSync(`../${name}`, at); });
    expect(await looked(check)).toEqual([]);
    write(path.join(project, '..', name, 'settings.json'), '{}\n');
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
    const other = await replacedBy((at) => {
      mkdirSync(at);
      symlinkSync(`../${name}`, path.join(at, 'settings.json'));
    });
    for (const text of ['one', 'two']) {
      write(path.join(other.project, name), text);
      expect(titles(await looked(other.check))).toEqual([`What ${other.link} leads to changed`]);
    }
    rmSync(path.join(other.project, name));
    expect(titles(await looked(other.check))).toEqual([`What ${other.link} leads to changed`]);
    expect(await looked(other.check)).toEqual([]);
  });

  it('says of a folder with too many files that a change in it is not told, and still looks at the rest', async () => {
    const { project, link, check, first } = await replacedBy((at, top) => {
      symlinkSync('others', at);
      for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(top, 'others/skills', String(index)), '');
    });
    expect(first[0].description).toContain('others/skills is a folder with too much in it or behind its links to look at, so a change in it is not told');
    write(path.join(project, 'others/skills/0'), 'mine\n');
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'others/settings.json'), 'mine\n');
    expect(titles(await looked(check))).toEqual([`What ${link} leads to changed`]);
  });

  it.each(['merge', 'rebase', 'cherry-pick', 'revert'])('leaves what a %s that stops at a conflict has in a link\'s place', async (command) => {
    const { project, start } = place();
    const readme = path.join(project, 'README.md');
    const link = path.join(project, '.agent');
    const commit = (text: string): void => {
      writeFileSync(readme, text);
      git(project, 'add', '.');
      git(project, '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', text);
    };
    const folder = (): void => { rmSync(link, { force: true }); write(path.join(link, 'settings.json'), '{}\n'); };
    const toLink = (): void => { rmSync(link, { recursive: true, force: true }); symlinkSync('agents', link); };
    // What is reverted is the change to a link, and what the others bring is the folder.
    if (command === 'revert') folder(); else toLink();
    commit('start\n');
    git(project, 'switch', '--quiet', '-c', 'work');
    if (command === 'revert') toLink(); else folder();
    commit('work\n');
    if (command === 'revert') commit('later\n');
    else {
      git(project, 'switch', '--quiet', 'main');
      commit('main\n');
    }
    const check = await start(project, { closed: [{ path: link }] });
    // Before a rebase the branch itself is checked out, with the folder: the link is main's.
    if (command === 'rebase') git(project, 'switch', '--quiet', 'work');
    const words = { merge: ['work'], rebase: ['main'], 'cherry-pick': ['work'], revert: ['HEAD~1'] }[command] ?? [];
    expect(spawnSync('git', ['-c', 'core.hooksPath=/dev/null', command, ...words], { cwd: project }).status).not.toBe(0);
    expect(git(project, 'diff', '--name-only', '--diff-filter=U')).toBe('README.md');
    expect((await looked(check)).map(({ title }) => title)).toEqual([`${link} is no longer the link it was, as the commit checked out or being applied there has it otherwise`]);
    expect(readdirSync(link)).toEqual(['settings.json']);
    expect(setAside(project)).toEqual([]);
    // An agent's own change is no part of it.
    writeFileSync(path.join(link, 'settings.json'), '{"hooks":"mine"}\n');
    expect((await looked(check))[0].title).toContain('is a link again');
  });

  it('leaves a folder that a stopped merge has from both sides, and puts the link back where nothing stands', async () => {
    const { project, start } = place();
    const link = path.join(project, '.agent');
    const commit = (text: string): void => {
      writeFileSync(path.join(project, 'README.md'), text);
      git(project, 'add', '.');
      git(project, '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', text);
    };
    symlinkSync('agents', link);
    commit('main\n');
    git(project, 'switch', '--quiet', '-c', 'work');
    rmSync(link);
    write(path.join(link, 'settings.json'), '{}\n');
    write(path.join(link, 'old.json'), '{}\n');
    commit('folder\n');
    git(project, 'switch', '--quiet', '-c', 'other');
    rmSync(path.join(link, 'old.json'));
    write(path.join(link, 'b.json'), 'b\n');
    commit('other\n');
    git(project, 'switch', '--quiet', 'work');
    write(path.join(link, 'c.json'), 'c\n');
    commit('work\n');
    git(project, 'switch', '--quiet', 'main');
    const check = await start(project, { closed: [{ path: link }] });
    git(project, 'switch', '--quiet', 'work');
    expect(spawnSync('git', ['merge', 'other'], { cwd: project }).status).not.toBe(0);
    expect(readdirSync(link)).toEqual(['b.json', 'c.json', 'settings.json']);
    expect((await looked(check)).map(({ title }) => title)).toEqual([`${link} is no longer the link it was, as the commit checked out or being applied there has it otherwise`]);
    expect(setAside(project)).toEqual([]);
    // One that is in both, taken away by an agent.
    rmSync(path.join(link, 'settings.json'));
    expect((await looked(check))[0].title).toContain('swapped for something else, and is a link again');

    // Each side of this one lacks what the other has, but none has nothing there.
    git(project, 'reset', '--quiet', '--hard', 'main');
    expect(spawnSync('git', ['merge', '--no-ff', '--no-commit', 'work'], { cwd: project }).status).toBe(0);
    rmSync(link, { recursive: true });
    expect((await looked(check))[0].title).toContain('was removed, and is a link again');
  });

  it('says nothing of a link that went with its worktree, after a look or a killed runner', async () => {
    const { project, worktree, recordsFolder, start } = place();
    symlinkSync('README.md', path.join(worktree, '.agent.json'));
    const check = await start(worktree, { closed: [{ path: path.join(worktree, '.agent.json') }] });
    git(project, 'worktree', 'remove', '--force', worktree);
    expect(await looked(check)).toEqual([]);
    endRunner(recordsFolder);
    expect(await putBackLeft(recordsFolder)).toEqual([]);
    expect(readLastShown(recordsFolder).heldLinks).toEqual([]);
  });

  it('keeps the person\'s link in mind when a second agent starts after the first swapped it', async () => {
    const { base, settings, start } = place();
    const first = await start(null);
    rmSync(settings);
    symlinkSync(path.join(base, 'mine'), settings);
    const second = await start(null);
    first.release();
    expect(await looked(second)).toHaveLength(1);
    expect(readlinkSync(settings)).toBe('../../dotfiles/settings.json');

    // A file in its place, which is no link to find by itself.
    rmSync(settings);
    writeFileSync(settings, 'mine');
    const third = await start(null);
    second.release();
    expect(await looked(third)).toHaveLength(1);
    third.release();
    expect(readlinkSync(settings)).toBe('../../dotfiles/settings.json');
  });

  it('puts back what a killed runner left, and leaves alone what one that runs watches', async () => {
    const { recordsFolder, settings, start } = place();
    await start(null);
    await start(null);
    rmSync(settings);
    expect(await putBackLeft(recordsFolder)).toEqual([]);
    endRunner(recordsFolder);
    expect(await putBackLeft(recordsFolder)).toHaveLength(1);
    expect(lstatSync(settings).isSymbolicLink()).toBe(true);
    expect(readLastShown(recordsFolder).heldLinks).toEqual([]);
    // With no agent running it is the person's to change.
    rmSync(settings);
    expect(await putBackLeft(recordsFolder)).toEqual([]);
  });

  it('says once that a link could not be put back where nothing can be written', async () => {
    const { home, settings, start } = place();
    const check = await start(null);
    rmSync(settings);
    writeFileSync(settings, 'mine');
    chmodSync(home, 0o500);
    const [found] = await looked(check);
    expect(found.title).toContain('could not be put back');
    expect(found.description).toContain('there. EACCES: permission denied. Look at it');
    expect(await looked(check)).toEqual([]);
    chmodSync(home, 0o700);
    expect((await looked(check))[0].title).toContain('is a link again');
  });
});
