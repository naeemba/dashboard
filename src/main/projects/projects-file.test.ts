import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { agentCapsFor, bumpsVersion, findProjects, landsPullRequest, projectFeatures, projectsListed, worktreesFor, worktreeSetupFor, readProjects, type Project } from './projects-file';

const FILE = `- name: new-crm
  aka: [crm]
  path: ~/Workspace/new-crm
  site: https://crm.example.com
  about: The sales team's CRM
  deploy:
    - name: new-raxel
      role: test
      address: https://test.example.com
    - name: armytech
      role: production
      address: https://armytech.example.com
- name: screensaver
  aka: [mandala]
  path: ~/Workspace/screensaver
  about: Drawing patterns while idle
`;

function projects(text: string): Project[] {
  const read = readProjects(text);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  return read.projects;
}

describe('readProjects', () => {
  it('reads every field, with the optional ones empty where absent', () => {
    const [crm, screensaver] = projects(FILE);
    expect(crm).toEqual({
      name: 'new-crm', aka: ['crm'], path: '~/Workspace/new-crm', site: 'https://crm.example.com',
      about: 'The sales team\'s CRM',
      deploy: [
        { name: 'new-raxel', role: 'test', address: 'https://test.example.com' },
        { name: 'armytech', role: 'production', address: 'https://armytech.example.com' },
      ],
      bumpVersion: false, autoMerge: null, worktreeSetup: '', worktrees: '', agents: {}, features: {}, profiles: {}, rules: {},
    });
    expect(screensaver).toMatchObject({ site: '', deploy: [] });
  });

  it('reads bumpVersion as true or false, and refuses anything else', () => {
    expect(projects('- name: a\n  path: /a\n  bumpVersion: true\n')[0]?.bumpVersion).toBe(true);
    expect(projects('- name: a\n  path: /a\n  bumpVersion:\n')[0]?.bumpVersion).toBe(false);
    expect(readProjects('- name: a\n  path: /a\n  bumpVersion: yes\n'))
      .toEqual({ ok: false, problems: ['projects.yaml:3: bumpVersion must be true or false'] });
  });

  it('reads an empty file as no projects', () => {
    expect(readProjects('')).toEqual({ ok: true, projects: [] });
    expect(readProjects('# nothing yet\n')).toEqual({ ok: true, projects: [] });
  });

  it('names the line of a parse error', () => {
    const read = readProjects('- name: a\n  path: b\n  about: [unclosed\n');
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.problems[0]).toMatch(/^projects\.yaml:\d+: /);
  });

  it('names the line of every problem, all in one pass', () => {
    const read = readProjects(`- name: a
  path: /a
  alias: [x]
- path: /b
  aka: x
- name: c
  path: /c
  deploy:
    - name: test
      address: http://c
- name: d
  path: /d
  aka: [A]
`);
    expect(read).toEqual({ ok: false, problems: [
      'projects.yaml:3: project has no field "alias" (it takes name, aka, path, site, about, deploy, bumpVersion, autoMerge, worktreeSetup, worktrees, agents, features, profiles, rules)',
      'projects.yaml:4: project has no name',
      'projects.yaml:5: aka must be a list of names, like aka: [mandala]',
      'projects.yaml:9: deploy has no role',
      'projects.yaml:11: "A" already names a (line 1)',
    ] });
  });

  it('refuses a file that is not a list, a duplicate key and a field that is not text', () => {
    expect(readProjects('name: a\npath: b\n')).toEqual({ ok: false, problems: ['projects.yaml:1: the file must be a list of projects, each starting with "- name:"'] });
    expect(readProjects('- name: a\n  name: b\n  path: c\n').ok).toBe(false);
    expect(readProjects('- name: [a]\n  path: c\n')).toEqual({ ok: false, problems: ['projects.yaml:1: name must be one line of text'] });
  });

  it('reads a key with nothing after it as absent', () => {
    expect(projects('- name: a\n  path: /a\n  site:\n  about: ~\n  aka:\n  deploy: null\n')[0])
      .toMatchObject({ site: '', about: '', aka: [], deploy: [] });
    expect(readProjects('- name: a\n  path:\n')).toEqual({ ok: false, problems: ['projects.yaml:2: project a has no path'] });
  });

  it('refuses text on two lines and keeps a number as written', () => {
    expect(readProjects('- name: a\n  path: /a\n  about: |\n    one\n    two\n'))
      .toEqual({ ok: false, problems: ['projects.yaml:3: about must be one line of text'] });
    expect(projects("- name: a\n  path: /a\n  about: >\n    The sales team's CRM,\n    used by everyone\n")[0].about)
      .toBe("The sales team's CRM, used by everyone");
    expect(projects('- name: a\n  path: /a\n  about: |\n    one line\n')[0].about).toBe('one line');
    expect(projects('- name: 0123\n  aka: [1.10]\n  path: /a\n')[0]).toMatchObject({ name: '0123', aka: ['1.10'] });
  });

  it('lets an entry repeat its own word and names a nameless earlier owner by its line', () => {
    expect(projects('- name: crm\n  aka: [CRM]\n  path: /crm\n')[0]).toMatchObject({ name: 'crm', aka: ['CRM'] });
    expect(readProjects('- path: /a\n  aka: [x]\n- name: b\n  path: /b\n  aka: [x]\n')).toEqual({ ok: false, problems: [
      'projects.yaml:1: project has no name',
      'projects.yaml:3: "x" already names the project on line 1',
    ] });
  });
});

describe('projectsListed', () => {
  const listed = (text: string) => {
    const read = projectsListed(text, 'projects.yaml');
    if (!read.ok) throw new Error(read.message);
    return read.projects;
  };

  it('parses the file again only when it changed, and sees the change at once', () => {
    const before = listed('- name: a\n  path: /a\n');
    expect(listed('- name: a\n  path: /a\n')).toBe(before);
    expect(listed('- name: b\n  path: /a\n')).toMatchObject([{ name: 'b' }]);
  });
});

describe('findProjects', () => {
  const all = projects(FILE);
  const names = (word: string) => findProjects(all, word).map((project) => project.name);

  it('matches name, aka and about, ignoring case', () => {
    expect(names('screensaver')).toEqual(['screensaver']);
    expect(names('MANDALA')).toEqual(['screensaver']);
    expect(names('sales')).toEqual(['new-crm']);
  });

  it('lists a project once, at its best match, and nothing for no match', () => {
    expect(names('crm')).toEqual(['new-crm']);
    expect(names('zzz')).toEqual([]);
  });

  it('matches about only where it contains the word, after name and aka', () => {
    const photos = projects('- name: shop\n  path: /shop\n  about: Photo sharing app for a retail chain\n');
    expect(findProjects(photos, 'pharia')).toEqual([]);
    expect(findProjects(photos, 'SHARING').map((project) => project.name)).toEqual(['shop']);
    expect(names('idle')).toEqual(['screensaver']);
    const billing = projects('- name: billing\n  path: /billing\n  about: Invoices sent from the crm\n' + FILE);
    expect(findProjects(billing, 'crm').map((project) => project.name)).toEqual(['new-crm', 'billing']);
  });
});

describe('bumpsVersion', () => {
  const same = (folder: string) => folder;
  const file = '- name: a\n  path: ~/a\n  bumpVersion: true\n- name: b\n  path: /b\n';

  it('is the entry for the folder, matched through ~ and through a link', () => {
    const a = path.join('/home/me', 'a');
    expect(bumpsVersion(file, a, '/home/me', same)).toBe(true);
    expect(bumpsVersion(file, '/b', '/home/me', same)).toBe(false);
    expect(bumpsVersion(file, '/link-to-a', '/home/me', (folder) => (folder === '/link-to-a' ? a : folder))).toBe(true);
  });

  it('is false with no file, a file that does not read, or a folder it does not list', () => {
    expect(bumpsVersion(null, '/home/me/a', '/home/me', same)).toBe(false);
    expect(bumpsVersion(`${file}  bumpVersion: maybe\n`, '/home/me/a', '/home/me', same)).toBe(false);
    expect(bumpsVersion(file, '/elsewhere', '/home/me', same)).toBe(false);
  });
});

describe('worktreeSetupFor', () => {
  const same = (folder: string) => folder;
  const entry = (setup: string) => `- name: a\n  path: /a\n${setup}`;

  it('is the entry\'s line, else nothing: no entry, no file, or a file that does not read', () => {
    expect(worktreeSetupFor(() => entry('  worktreeSetup: pnpm install --offline\n'), '/a', '/home/me', same)).toBe('pnpm install --offline');
    expect(worktreeSetupFor(() => entry(''), '/a', '/home/me', same)).toBe('');
    expect(worktreeSetupFor(() => entry('  worktreeSetup: pnpm i\n'), '/elsewhere', '/home/me', same)).toBe('');
    expect(worktreeSetupFor(() => null, '/a', '/home/me', same)).toBe('');
    expect(worktreeSetupFor(() => entry('  worktreeSetup: [a, b]\n'), '/a', '/home/me', same)).toBe('');
  });
});

describe('worktreesFor', () => {
  const same = (folder: string) => folder;
  const entry = (worktrees: string) => `- name: a\n  path: /a\n${worktrees}`;

  it('is the entry\'s folder, ~ read as home, else nothing: no entry, no file, or a file that does not read', () => {
    expect(worktreesFor(() => entry('  worktrees: .worktrees\n'), '/a', '/home/me', same)).toBe('.worktrees');
    expect(worktreesFor(() => entry('  worktrees: ~/trees/a\n'), '/a', '/home/me', same)).toBe(path.join('/home/me', 'trees/a'));
    expect(worktreesFor(() => entry(''), '/a', '/home/me', same)).toBe('');
    expect(worktreesFor(() => entry('  worktrees: .worktrees\n'), '/elsewhere', '/home/me', same)).toBe('');
    expect(worktreesFor(() => null, '/a', '/home/me', same)).toBe('');
  });

  // Every worktree of the repository would be the app's to sweep, or git's own folder written into.
  it('is a problem in the file when it names the project itself, a folder above it, or .git', () => {
    for (const [worktrees, said] of [['.', /folder or one above it/], ['..', /folder or one above it/], ['.git/trees', /inside \.git/]] as const) {
      const read = readProjects(entry(`  worktrees: ${worktrees}\n`), 'projects.yaml', '/home/me');
      expect(read).toEqual({ ok: false, problems: [expect.stringMatching(/^projects\.yaml:3: worktrees /)] });
      if (!read.ok) expect(read.problems[0]).toMatch(said);
    }
    expect(readProjects('- name: a\n  path: ~/a\n  worktrees: ~/\n', 'projects.yaml', '/home/me').ok).toBe(false);
  });
});

describe('landsPullRequest', () => {
  const same = (folder: string) => folder;
  const entry = (autoMerge: string) => `- name: a\n  path: /a\n${autoMerge}`;

  for (const global of [false, true]) {
    it(`with settings review.autoMerge ${global ? 'on' : 'off'}, the entry's value wins when it has one`, () => {
      expect(landsPullRequest(() => entry(''), '/a', '/home/me', same, global)).toBe(global);
      expect(landsPullRequest(() => entry('  autoMerge: false\n'), '/a', '/home/me', same, global)).toBe(false);
      expect(landsPullRequest(() => entry('  autoMerge: true\n'), '/a', '/home/me', same, global)).toBe(true);
    });
  }

  it('is the setting for a folder the file does not list', () => {
    expect(landsPullRequest(() => entry('  autoMerge: false\n'), '/elsewhere', '/home/me', same, true)).toBe(true);
  });

  it('is the setting with no file, since no entry can be saying false', () => {
    expect(landsPullRequest(() => null, '/a', '/home/me', same, true)).toBe(true);
    expect(landsPullRequest(() => null, '/a', '/home/me', same, false)).toBe(false);
  });

  it('is false with a file that does not read or cannot be read, whatever the setting', () => {
    expect(landsPullRequest(() => entry('  autoMerge: maybe\n'), '/a', '/home/me', same, true)).toBe(false);
    const denied = () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); };
    expect(landsPullRequest(denied, '/a', '/home/me', same, true)).toBe(false);
  });
});

describe('projectFeatures', () => {
  const real = (folder: string) => ({ '/a': '/disk/a', '/link/a': '/disk/a' }[folder] ?? folder);
  const file = '- name: a\n  path: /a\n  features:\n    browser: false\n- name: b\n  path: ~/b\n  features:\n    browser: true\n- name: c\n  path: /c\n';

  it('is what each entry says, by the path it is written at and the folder it really is', () => {
    expect(projectFeatures(() => file, [], '/home/me', real)).toEqual({
      '/a': { browser: false }, '/disk/a': { browser: false }, [path.join('/home/me', 'b')]: { browser: true },
    });
  });

  it('answers a project opened by another path to a listed folder, and none that says nothing', () => {
    expect(projectFeatures(() => file, ['/link/a', '/c', '/elsewhere'], '/home/me', real)).toMatchObject({ '/link/a': { browser: false } });
    expect(Object.keys(projectFeatures(() => file, ['/c', '/elsewhere'], '/home/me', real) ?? {})).not.toContain('/c');
  });

  it('is nothing with no file, and unknown, not nothing, for one that does not read', () => {
    expect(projectFeatures(() => null, [], '/home/me', real)).toEqual({});
    expect(projectFeatures(() => '- name: a\n  path: /a\n  features:\n    browser: maybe\n', [], '/home/me', real)).toBeNull();
    expect(projectFeatures(() => { throw new Error('EACCES'); }, [], '/home/me', real)).toBeNull();
  });

  it('refuses a feature with no switch and a value that is no yes or no', () => {
    expect(readProjects('- name: a\n  path: /a\n  features:\n    agents: false\n    browser: maybe\n')).toEqual({ ok: false, problems: [
      'projects.yaml:4: features has no field "agents" (it takes board, workers, browser, files, notes, editor, manager, jobs, usage, remote-host, markets)', 'projects.yaml:5: browser must be true or false',
    ] });
  });
});

describe('agentCapsFor', () => {
  const same = (folder: string) => folder;
  const settings = { memoryMaxGigabytes: 4, tasksMax: 1024 };
  const entry = (agents: string) => `- name: a\n  path: /a\n${agents}`;

  it("is the entry's fields over the settings, field by field", () => {
    expect(agentCapsFor(() => entry('  agents:\n    memoryMaxGigabytes: 6.5\n'), '/a', '/home/me', same, settings))
      .toEqual({ memoryMaxGigabytes: 6.5, tasksMax: 1024 });
    expect(agentCapsFor(() => entry(''), '/a', '/home/me', same, settings)).toEqual(settings);
  });

  // A file written while the scopes had a high mark (processes-decision-11) still reads, and the mark
  // is dropped rather than making every project in it unreadable.
  it('reads an entry that still names the retired high mark, and leaves the mark out', () => {
    expect(agentCapsFor(() => entry('  agents:\n    memoryHighGigabytes: 5\n    memoryMaxGigabytes: 6\n'), '/a', '/home/me', same, settings))
      .toEqual({ memoryMaxGigabytes: 6, tasksMax: 1024 });
  });

  it('is the settings for a folder the file does not list, with no file, and with a file that does not read', () => {
    expect(agentCapsFor(() => entry('  agents:\n    tasksMax: 2048\n'), '/elsewhere', '/home/me', same, settings)).toEqual(settings);
    expect(agentCapsFor(() => null, '/a', '/home/me', same, settings)).toEqual(settings);
    const denied = () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); };
    expect(agentCapsFor(denied, '/a', '/home/me', same, settings)).toEqual(settings);
  });

  it('names a figure out of range, and a field it does not know, on its line', () => {
    expect(readProjects(entry('  agents:\n    tasksMax: 10.5\n    memoryMaxGigabytes: lots\n    memory: 4\n'))).toEqual({ ok: false, problems: [
      'projects.yaml:6: agents has no field "memory" (it takes memoryMaxGigabytes, tasksMax)',
      'projects.yaml:4: agents tasksMax must be a whole number from 1',
      'projects.yaml:5: agents memoryMaxGigabytes must be a number of gigabytes above 0',
    ] });
    expect(agentCapsFor(() => entry('  agents:\n    tasksMax: 0\n'), '/a', '/home/me', same, settings)).toEqual(settings);
  });
});

describe('profiles and rules', () => {
  const entry = (lines: string) => readProjects(`- name: a\n  path: /a\n${lines}- name: b\n  path: /b\n`);

  it('are kept as written, so a mistake in one never costs the file', () => {
    const read = entry('  profiles:\n    quick: { agent: one, level: yolo }\n  rules:\n    worker: quick\n');
    expect(read).toMatchObject({ ok: true, projects: [{ profiles: { quick: { agent: 'one', level: 'yolo' } }, rules: { worker: 'quick' } }, { profiles: {}, rules: {} }] });
    expect(entry('  profiles: oops\n  rules:\n')).toMatchObject({ ok: true, projects: [{ profiles: 'oops', rules: {} }, {}] });
  });

  it('are refused on their line when the YAML itself leads nowhere', () => {
    expect(entry('  profiles: { quick: *gone }\n')).toEqual({ ok: false, problems: [expect.stringMatching(/^projects\.yaml:3: /)] });
  });
});
