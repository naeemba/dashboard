import { chmodSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../agents/recipes/recipes';
import { wholePath } from '../app/whole-path';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from './sandbox-fixture';
import type { SettingsPath } from './sandbox-request';
import { MOST_OF_EACH } from './settings-below';
import { MOST_ENTRIES } from './settings-behind';
import { looked, place, titles } from './turn-check-fixture';

useGitTestEnvironment();

const SETTINGS: SettingsPath[] = [{ path: '.agent.json', kind: 'file', text: '{}\n' }, { path: '.agent', kind: 'folder', reads: ['settings.json', 'skills'] }];

// The project's own two are closed, as in a real start.
async function started(put: (project: string) => void = () => {}, below = SETTINGS) {
  const { base, project, home, start } = place();
  put(project);
  const closed = below.map((one) => ({ path: path.join(project, one.path), made: one }));
  return { base, project, home, check: await start(project, { closed, below }), title: `Settings of agents in folders of ${project} changed` };
}

// As the other looks: the sandbox is Linux's so far.
describe.skipIf(process.platform !== 'linux')('settings of agents below the project\'s folder', () => {
  it('are told once of each change, whatever git ignores', async () => {
    const { project, check, title } = await started((at) => write(path.join(at, 'packages/web/.agent.json'), '{}\n'));
    expect(check.notes).toEqual([]);
    expect(await looked(check)).toEqual([]);
    write(path.join(project, '.gitignore'), 'packages\n');
    for (const [name, text] of [['packages/api/.agent.json', '1'], ['packages/api/.agent.json', '2'], ['packages/web/.agent.json', '3'], ['a/b/c/.agent/settings.json', '4'], ['a/.agent/skills/one/run', '5']]) {
      write(path.join(project, name), text);
      const [found, ...more] = await looked(check);
      expect([found?.title, more]).toEqual([title, []]);
      expect(found.description).toContain(`told: ${name}.`);
      expect(await looked(check)).toEqual([]);
    }
    rmSync(path.join(project, 'packages/web/.agent.json'));
    expect((await looked(check))[0].description).toContain('told: packages/web/.agent.json.');
  });

  it('are those of every recipe', async () => {
    const below = RECIPES.flatMap(({ closed }) => closed).filter((one) => wholePath(one.path, homedir()) === undefined);
    const names = below.filter((one) => !one.path.includes('/'));
    // What sandboxRules leaves out has to be in a folder that is looked at.
    for (const one of below) expect(names.map(({ path: name }) => name)).toContain(one.path.split('/')[0]);
    const { project, check } = await started(undefined, names);
    for (const one of names) {
      const file = path.join('packages/api', one.path, ...(one.kind === 'folder' ? [one.reads?.[0] ?? 'any'] : []));
      write(path.join(project, file), 'mine\n');
      expect((await looked(check)).map(({ description }) => description)).toEqual([expect.stringContaining(`told: ${file}.`)]);
    }
  });

  it('are not the project\'s own, ordinary work, or what a package or a git folder has', async () => {
    const { project, check } = await started();
    for (const name of ['.agent.json', '.agent/settings.json', 'packages/api/index.ts', 'packages/api/.agent/cache', 'packages/api/node_modules/one/.agent.json']) write(path.join(project, name), 'x\n');
    git(project, 'init', '--quiet', path.join(project, 'scratch'));
    write(path.join(project, 'scratch/.git/.agent.json'), 'x\n');
    expect(await looked(check)).toEqual([]);
  });

  it('are followed through a link, and told when what it leads to changes', async () => {
    const { project, check, title } = await started();
    write(path.join(project, 'notes/settings.json'), '1\n');
    mkdirSync(path.join(project, 'packages'));
    symlinkSync('../notes', path.join(project, 'packages/.agent'));
    expect(titles(await looked(check))).toEqual([title]);
    write(path.join(project, 'notes/settings.json'), '2\n');
    expect((await looked(check))[0].description).toContain('told: notes/settings.json.');
    expect(await looked(check)).toEqual([]);
  });

  it('are looked for where a link to a folder leads, in a package or outside the project, and once in a loop', async () => {
    const { base, project, home, check } = await started((at) => symlinkSync('.', path.join(at, 'loop')));
    const outside = path.join(home, 'outside');
    for (const [name, folder] of [['one', path.join(project, 'node_modules/one')], ['two', outside]]) {
      write(path.join(folder, 'src/.agent.json'), 'mine\n');
      expect(await looked(check)).toEqual([]);
      symlinkSync(folder, path.join(project, name));
      const [found, ...more] = await looked(check);
      expect(more).toEqual([]);
      expect(found.description).toContain(`${path.relative(project, folder).startsWith('..') ? folder : path.relative(project, folder)}/src/.agent.json.`);
    }
    // Where the agent cannot write, it changes nothing.
    write(path.join(base, 'theirs/.agent.json'), 'theirs\n');
    symlinkSync(path.join(base, 'theirs'), path.join(project, 'three'));
    expect(await looked(check)).toEqual([]);
  });

  it.skipIf(process.getuid?.() === 0)('are told in a folder closed to a listing, where a program reads them by name', async () => {
    const { project, check } = await started((at) => write(path.join(at, 'packages/web/.agent.json'), '{}\n'));
    const folder = path.join(project, 'packages/api');
    write(path.join(folder, '.agent.json'), 'mine\n');
    chmodSync(folder, 0o311);
    const [found, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(found.description).toContain('packages/api is a folder that cannot be opened');
    expect(found.description).toMatch(/told: .*packages\/api\/\.agent\.json/);
    expect(await looked(check)).toEqual([]);
    // Opened again it has nothing that was not told.
    chmodSync(folder, 0o755);
    expect(await looked(check)).toEqual([]);
  });

  it.skipIf(process.getuid?.() === 0)('has a note at the start of a folder that cannot be looked at', async () => {
    const { project, check } = await started((at) => mkdirSync(path.join(at, 'closed'), { mode: 0o000 }));
    expect(check.notes).toEqual([expect.stringMatching(/ closed is a folder that cannot be opened, so what is in it is not known\.$/)]);
    expect(await looked(check)).toEqual([]);
    chmodSync(path.join(project, 'closed'), 0o755);
  });

  it.skipIf(process.getuid?.() === 0)('are not called changed where a folder was closed, until a look has been in it', async () => {
    const { project, check } = await started((at) => {
      write(path.join(at, 'closed/.agent.json'), '{}\n');
      chmodSync(path.join(at, 'closed'), 0o000);
    });
    chmodSync(path.join(project, 'closed'), 0o755);
    const [{ description }, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(description).toContain('New, or not looked at before: closed/.agent.json.');
    expect(description).not.toContain('Changed since');
    write(path.join(project, 'closed/one/.agent.json'), 'mine\n');
    expect((await looked(check))[0].description).toContain('told: closed/one/.agent.json.');
  });

  it('are not called changed where a folder of them had too much in it', async () => {
    const skills = 'packages/api/.agent/skills';
    const { project, check } = await started((at) => {
      for (let index = 0; index <= MOST_ENTRIES; index += 1) write(path.join(at, skills, String(index)), '');
    });
    expect(check.notes).toEqual([expect.stringContaining(`${skills} is a folder with too much in it`)]);
    for (let index = 1; index <= MOST_ENTRIES; index += 1) rmSync(path.join(project, skills, String(index)));
    const [{ description }, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(description).toContain(`New, or not looked at before: ${skills}/0.`);
    expect(description).not.toContain('Changed since');
  });

  const tooMany = (project: string): string => `${project} is a folder with more than ${MOST_OF_EACH} folders, links or settings in it`;

  it('are still looked for near the top when one folder there has too many in it', async () => {
    const { project, check } = await started((at) => write(path.join(at, 'z/y/.agent.json'), '{}\n'));
    for (let index = 0; index <= MOST_OF_EACH; index += 1) mkdirSync(path.join(project, `many/${index}`), { recursive: true });
    const [found, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(found.description).toContain(tooMany(project));
    expect(found.description).not.toContain('z/y/.agent.json');
    write(path.join(project, 'z/y/.agent.json'), 'mine\n');
    write(path.join(project, 'z/.agent.json'), 'mine\n');
    const [{ description }] = await looked(check);
    expect(description).toContain('told: z/y/.agent.json.');
    expect(description).toContain('New, or not looked at before: z/.agent.json.');
  }, 60_000);

  it('are not called changed where the look before did not reach them', async () => {
    const { project, check } = await started((at) => {
      for (let index = 0; index <= MOST_OF_EACH; index += 1) mkdirSync(path.join(at, `many/${index}`), { recursive: true });
      // Below the folders that fill the limit, however the disk lists them.
      write(path.join(at, 'many/0/a/b/.agent.json'), '{}\n');
    });
    expect(check.notes).toEqual([expect.stringContaining(tooMany(project))]);
    for (let index = 1; index <= MOST_OF_EACH; index += 1) rmSync(path.join(project, `many/${index}`), { recursive: true });
    const [{ description }, ...more] = await looked(check);
    expect(more).toEqual([]);
    expect(description).toContain('New, or not looked at before: many/0/a/b/.agent.json.');
    expect(description).not.toContain('Changed since');
    write(path.join(project, 'many/2/.agent.json'), 'mine\n');
    expect((await looked(check))[0].description).toContain('told: many/2/.agent.json.');
  }, 60_000);

  it('are called changed once a look has reached everything, also one with nothing to tell', async () => {
    const { project, check } = await started((at) => {
      for (let index = 0; index <= MOST_OF_EACH; index += 1) mkdirSync(path.join(at, `many/${index}`), { recursive: true });
    });
    rmSync(path.join(project, 'many'), { recursive: true });
    expect(await looked(check)).toEqual([]);
    write(path.join(project, 'packages/.agent.json'), 'mine\n');
    expect((await looked(check))[0].description).toContain('Changed since you were last told: packages/.agent.json.');
  }, 60_000);

  it('are read up to a limit of their own', async () => {
    // Three in each folder, so that the limit on folders is not the one that is met.
    const { project, check } = await started((at) => {
      for (let index = 0; index <= MOST_OF_EACH / 3; index += 1) {
        for (const name of ['.agent.json', '.agent/settings.json', '.agent/skills']) write(path.join(at, `packages/${index}`, name), '');
      }
    });
    expect(check.notes).toEqual([expect.stringContaining(tooMany(project))]);
  }, 60_000);

  it('are looked for past a folder with too many links, which hold up nothing else', async () => {
    const { project, check } = await started();
    write(path.join(project, 'data'), 'one\n');
    mkdirSync(path.join(project, 'links'));
    for (let index = 0; index <= MOST_OF_EACH; index += 1) symlinkSync('../data', path.join(project, `links/${index}`));
    write(path.join(project, 'z/y/.agent.json'), 'mine\n');
    let turns = 0;
    const timer = setInterval(() => { turns += 1; }, 1);
    const [{ description }] = await looked(check);
    clearInterval(timer);
    expect(turns).toBeGreaterThan(100);
    expect(description).toContain(tooMany(project));
    expect(description).toContain('z/y/.agent.json.');
  }, 60_000);

  it('go with their working tree without a word', async () => {
    const { project, check } = await started((at) => write(path.join(at, 'packages/web/.agent.json'), '{}\n'));
    rmSync(project, { recursive: true });
    expect(await looked(check)).toEqual([]);
  });
});
