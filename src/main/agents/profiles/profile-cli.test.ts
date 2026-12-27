import { describe, expect, it } from 'vitest';
import { readChoices } from './profile';
import { askedOnce, choiceLines, listLines, parseProfileCommand, personChoices, printable, projectChoices, projectHere, PROFILE_USAGE, purposesOf, whichAnswer } from './profile-cli';

const person = readChoices('settings.json', {
  profiles: { quick: { agent: 'one', model: 'small', effort: 'low', sandbox: { docker: true, internet: ['a.com', 'b.com'] }, second: 'plain' }, plain: { agent: 'two', level: 'ask' }, bad: {} },
  rules: { research: 'quick', default: 'plain' },
});

describe('the words after profile', () => {
  it('are list, or which with a purpose', () => {
    expect(parseProfileCommand(['list'])).toEqual({ verb: 'list', project: undefined });
    expect(parseProfileCommand(['list', '--project', 'crm'])).toEqual({ verb: 'list', project: 'crm' });
    expect(parseProfileCommand(['which', 'worker', '--profile=quick'])).toEqual({ verb: 'which', project: undefined, asked: { purpose: 'worker', dispatch: 'quick' } });
  });

  it('are answered with the usage when they are anything else', () => {
    for (const words of [[], ['which'], ['which', 'a', 'b'], ['list', 'x'], ['set'], ['list', '--profile', 'x']]) {
      expect(parseProfileCommand(words), words.join(' ')).toEqual({ message: expect.stringContaining(PROFILE_USAGE) });
    }
  });
});

describe('what projects.yaml says', () => {
  const read = (text: string | null, folder = '/crm') => projectChoices({ text, filePath: 'projects.yaml' }, folder, '/home/me', (each) => each);

  it('is the entry of that folder, a mistake in it costing one profile', () => {
    const choices = read('- name: crm\n  path: /crm\n  profiles: { good: { agent: one }, bad: {} }\n  rules: { worker: good }\n');
    expect([...choices?.profiles.keys() ?? []]).toEqual(['good']);
    expect(choices?.rules.get('worker')).toBe('good');
    expect(choices?.mistakes).toEqual(['projects.yaml, crm: profile bad: it names no agent']);
  });

  it('is nothing for no file, or a folder it does not list', () => {
    expect(read(null)).toBeNull();
    expect(read('- name: crm\n  path: /crm\n', '/other')).toBeNull();
  });

  it('is what is wrong with a file that does not read', () => {
    expect(read('- path: /crm\n')).toMatchObject({ mistakes: ['projects.yaml:1: project has no name'], rules: new Map() });
  });
});

describe('what settings.json says', () => {
  const read = (text: string | null) => personChoices({ text, filePath: '/me/settings.json' }, '/crm', '/home/me', (each) => (each === '/link' ? '/crm' : each));

  it('is its profiles and rules, none for no file', () => {
    expect([...read('{ "rules": { "worker": "quick" } }').person.rules]).toEqual([['worker', 'quick']]);
    expect(read(null)).toMatchObject({ personHere: null, person: { mistakes: [], rules: new Map() } });
  });

  it('is what is wrong with a file that does not read', () => {
    const { mistakes, unread } = read('{ "rules": { "worker": "quick" }, }').person;
    expect(mistakes).toEqual(['/me/settings.json does not read, line 1: a comma with nothing after it']);
    expect(unread).toEqual(mistakes);
    expect(read('[]').person.unread).toEqual(['/me/settings.json does not hold an object']);
  });

  it('is also what it says for this project alone, found by its folder', () => {
    for (const folder of ['/crm', '/link']) {
      const { personHere } = read(JSON.stringify({ projects: { '/other': { rules: { main: 'other' } }, [folder]: { rules: { main: 'mine' } } } }));
      expect([...personHere?.rules ?? []], folder).toEqual([['main', 'mine']]);
    }
    expect(read('{ "projects": { "/other": {} } }').personHere).toBeNull();
  });

  it('names what is wrong with its projects, and still reads the rest', () => {
    const wrong = read('{ "rules": { "main": "quick" }, "projects": { "crm": {}, "/crm": { "sandbox": {}, "rules": { "main": "mine" } } } }');
    expect(wrong.person.mistakes).toEqual(['settings.json: projects "crm" must be a whole path, or start with ~/']);
    expect(wrong.personHere?.mistakes).toEqual(['settings.json, projects "/crm": there is no field "sandbox" (it takes profiles, rules)']);
    expect(wrong.personHere?.rules.get('main')).toBe('mine');
    expect(read('{ "projects": { "/crm": 3 } }').personHere?.unread).toEqual(['settings.json, projects "/crm": it must hold profiles and rules']);
    const { person } = read('{ "rules": { "main": "quick" }, "projects": [] }');
    expect(person.unread).toEqual(['settings.json: projects must be a set of folders']);
    expect(person.rules.get('main')).toBe('quick');
  });
});

describe('the project a command is about', () => {
  const rootOf = (folder: string): string | null => (folder === '/none' ? null : folder);
  const checkoutOf = (folder: string): string | undefined => (folder === '/crm.worktrees/card' ? '/crm' : undefined);

  it('is the pane\'s before the folder\'s, and a worktree\'s checkout', () => {
    expect(projectHere('/crm', '/other', rootOf, checkoutOf)).toBe('/crm');
    expect(projectHere('/crm.worktrees/card', '/other', rootOf, checkoutOf)).toBe('/crm');
    expect(projectHere(undefined, '/crm.worktrees/card', rootOf, checkoutOf)).toBe('/crm');
    expect(projectHere('', '/other', rootOf, checkoutOf)).toBe('/other');
    expect(projectHere(undefined, '/none', rootOf, checkoutOf)).toBeNull();
  });
});

it('asks an agent about each model once in each sandbox', async () => {
  const asked: unknown[] = [];
  const offer = askedOnce(async (model: string | null, sandbox: object) => { asked.push([model, sandbox]); return model; });
  expect(await Promise.all([offer(null, {}), offer('large', {}), offer(null, {}), offer(null, { localServers: false })])).toEqual([null, 'large', null, null]);
  expect(asked).toEqual([[null, {}], ['large', {}], [null, { localServers: false }]]);
});

describe('the answers', () => {
  it('to which exits 1 when nothing can start', () => {
    expect(whichAnswer({ refused: 'no' }, [])).toEqual({ text: 'nothing can start\n  no', code: 1 });
    expect(whichAnswer({ profile: person.profiles.get('plain')!, why: [] }, []).code).toBe(0);
  });

  it('lists the profiles, the mistakes and what each purpose would use', () => {
    const plain = person.profiles.get('plain')!;
    expect(listLines({ project: null, personHere: null, person }, [{ purpose: 'main', choice: { profile: plain, why: ['first', 'then'] } }, { purpose: 'worker', choice: { refused: 'no\nreally' } }], [{ id: 'one' }])).toBe(`Profiles
  quick: one, model small, effort low, go-ahead, sandbox docker on, sandbox internet a.com b.com, second choice plain (settings.json)
  plain: two, its own model, its own effort, ask (settings.json)
Mistakes
  settings.json: profile bad: it names no agent
  settings.json: profile plain: there is no agent two (known: one)
What a start would use
  main → plain: two, its own model, its own effort, ask
    first
    then
  worker → nothing can start
    no
    really`);
  });

  it('say of an agent that nobody signed in has tried that it is not tried yet', () => {
    const plain = person.profiles.get('plain')!;
    const agents = [{ id: 'one' }, { id: 'two', untried: true as const }];
    const listed = listLines({ project: null, personHere: null, person }, [{ purpose: 'main', choice: { profile: plain, why: [] } }], agents);
    expect(listed).toContain('  plain: two (not tried yet), its own model, its own effort, ask (settings.json)');
    expect(listed).toContain('  main → plain: two (not tried yet), its own model');
    expect(listed).toContain('quick: one, model small');
    expect(whichAnswer({ profile: plain, why: [] }, agents).text).toContain('plain: two (not tried yet), ');
    expect(listLines({ project: null, personHere: null, person }, [], agents.slice(1))).toContain('there is no agent one (known: two (not tried yet))');
  });

  it('lists what a project\'s profile loosens with the mistakes', () => {
    const project = readChoices('projects.yaml, crm', { profiles: { open: { agent: 'one', sandbox: { docker: true } } }, rules: {} });
    expect(listLines({ project, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) }, [], [{ id: 'one' }]))
      .toContain('Mistakes\n  projects.yaml, crm: profile open: sandbox docker on is looser than settings.json allows, so it stays off;');
  });

  it('show the codes a terminal would act on', () => {
    expect(printable('a\u001b[8mb\u009b8m\r\nc')).toBe('a?[8mb?8m?\nc');
  });

  it('says when there is no profile', () => {
    expect(listLines({ project: null, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) }, [], [])).toBe('Profiles\n  none\nWhat a start would use');
    expect(choiceLines({ refused: 'no' }, [])).toBe('nothing can start\n  no');
  });

  it('asks about the purposes there always are and those the rules name', () => {
    expect(purposesOf({ project: readChoices('x', { profiles: {}, rules: { testing: 'quick', main: 'quick' } }), personHere: null, person })).toEqual(['main', 'manager', 'worker', 'testing', 'research']);
  });
});
