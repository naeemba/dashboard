import { describe, expect, it } from 'vitest';
import { readChoices } from './profile';
import { askedOnce, choiceLines, listLines, parseProfileCommand, personChoices, projectChoices, projectHere, PROFILE_USAGE, purposesOf, whichAnswer } from './profile-cli';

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
  const read = (text: string | null) => personChoices({ text, filePath: '/me/settings.json' });

  it('is its profiles and rules, none for no file', () => {
    expect([...read('{ "rules": { "worker": "quick" } }').rules]).toEqual([['worker', 'quick']]);
    expect(read(null)).toMatchObject({ mistakes: [], rules: new Map() });
  });

  it('is what is wrong with a file that does not read', () => {
    const { mistakes, unread } = read('{ "rules": { "worker": "quick" }, }');
    expect(mistakes).toEqual([expect.stringMatching(/^\/me\/settings\.json: .*JSON/)]);
    expect(unread).toEqual(mistakes);
    expect(read('[]').unread).toEqual(['/me/settings.json: it does not hold an object']);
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

it('asks an agent about each model once', async () => {
  const asked: (string | null)[] = [];
  const offer = askedOnce(async (model) => { asked.push(model); return model; });
  expect(await Promise.all([offer(null), offer('large'), offer(null)])).toEqual([null, 'large', null]);
  expect(asked).toEqual([null, 'large']);
});

describe('the answers', () => {
  it('to which exits 1 when nothing can start', () => {
    expect(whichAnswer({ refused: 'no' })).toEqual({ text: 'nothing can start\n  no', code: 1 });
    expect(whichAnswer({ profile: person.profiles.get('plain')!, why: [] }).code).toBe(0);
  });

  it('lists the profiles, the mistakes and what each purpose would use', () => {
    const plain = person.profiles.get('plain')!;
    expect(listLines({ project: null, person }, [{ purpose: 'main', choice: { profile: plain, why: ['first', 'then'] } }, { purpose: 'worker', choice: { refused: 'no\nreally' } }], [{ id: 'one' }])).toBe(`Profiles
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

  it('says when there is no profile', () => {
    expect(listLines({ project: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) }, [], [])).toBe('Profiles\n  none\nWhat a start would use');
    expect(choiceLines({ refused: 'no' })).toBe('nothing can start\n  no');
  });

  it('asks about the purposes there always are and those the rules name', () => {
    expect(purposesOf({ project: readChoices('x', { profiles: {}, rules: { testing: 'quick', main: 'quick' } }), person })).toEqual(['main', 'manager', 'worker', 'testing', 'research']);
  });
});
