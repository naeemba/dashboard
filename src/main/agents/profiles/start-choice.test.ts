import { describe, expect, it } from 'vitest';
import type { AgentOffer } from './agent-offer';
import { readChoices, unreadChoices } from './profile';
import { nameMistakes, startChoice, type Asked, type StartPorts } from './start-choice';

const OFFER: AgentOffer = { models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null };
type Offers = Record<string, Partial<AgentOffer> | string>;

function ports(offers: Offers, more: Partial<StartPorts> = {}): StartPorts {
  const offerOf = (id: string) => async () => {
    const offer = offers[id] ?? {};
    return typeof offer === 'string' ? { refused: offer } : { ...OFFER, ...offer };
  };
  return {
    agents: [{ id: 'one', name: 'One', asks: true, offer: offerOf('one') }, { id: 'two', name: 'Two', asks: false, offer: offerOf('two') }],
    noSandbox: null,
    ...more,
  };
}

const named = Object.fromEntries(['dispatched', 'carded', 'stepped', 'projects', 'projects-any', 'persons', 'persons-any'].map((name) => [name, { agent: 'one' }]));
type Written = { profiles?: unknown; rules?: unknown };
const choose = (asked: Asked, { project, person }: { project?: Written; person?: Written }, given = ports({})) => startChoice(asked, {
  project: project === undefined ? null : readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }),
  person: readChoices('settings.json', { profiles: {}, rules: {}, ...person }),
}, given);
const nameOf = async (...asked: Parameters<typeof choose>): Promise<string> => {
  const choice = await choose(...asked);
  return 'refused' in choice ? choice.refused : choice.profile.name;
};

describe('the order of the rules', () => {
  const near = [
    ['dispatch', 'dispatched'], ['card', 'carded'], ['step', 'stepped'],
  ] as const;
  const person = { profiles: named, rules: { worker: 'persons', default: 'persons-any' } };
  const project = { rules: { worker: 'projects', default: 'projects-any' } };

  it('takes the nearest name there is', async () => {
    for (let from = 0; from <= near.length; from += 1) {
      const asked = { purpose: 'worker', ...Object.fromEntries(near.slice(from)) };
      expect(await nameOf(asked, { project, person })).toBe(near[from]?.[1] ?? 'projects');
    }
    expect(await nameOf({ purpose: 'worker' }, { project: { rules: { default: 'projects-any' } }, person })).toBe('projects-any');
    expect(await nameOf({ purpose: 'worker' }, { project: { rules: { main: 'projects' } }, person })).toBe('persons');
    expect(await nameOf({ purpose: 'worker' }, { person })).toBe('persons');
  });

  it('takes a purpose of the person\'s own, and the default for one with no rule', async () => {
    expect(await nameOf({ purpose: 'research' }, { person: { profiles: named, rules: { research: 'persons' } } })).toBe('persons');
    expect(await nameOf({ purpose: 'research' }, { person })).toBe('persons-any');
  });

  it('gives the manager no project\'s rule', async () => {
    expect(await nameOf({ purpose: 'manager' }, { project, person })).toBe('persons-any');
  });

  it('takes the project\'s profile over the person\'s of the same name', async () => {
    const choice = await choose({ purpose: 'main' }, { project: { profiles: { same: { agent: 'one', model: 'large' } } }, person: { profiles: { same: { agent: 'one' } }, rules: { main: 'same' } } });
    expect(choice).toMatchObject({ profile: { model: 'large' }, why: ['the rule for main in settings.json names it'] });
  });
});

describe('a profile that is broken or not there', () => {
  const person = { profiles: { bad: { agent: 'one', level: 'yolo' }, good: { agent: 'one' } }, rules: { main: 'bad', worker: 'gone', default: 'good' } };

  it('is passed over for the next rule, saying why', async () => {
    expect(await choose({ purpose: 'main' }, { person })).toMatchObject({
      profile: { name: 'good' },
      why: [
        'the rule for main in settings.json is passed over: the profile bad in settings.json has a mistake: level must be one of ask, go-ahead, read-only',
        'the rule for default in settings.json names it',
      ],
    });
    expect(await choose({ purpose: 'worker' }, { person })).toMatchObject({
      profile: { name: 'good' }, why: ['the rule for worker in settings.json is passed over: there is no profile gone', expect.any(String)],
    });
  });

  it('refuses the start that names it', async () => {
    expect(await choose({ purpose: 'main', dispatch: 'gone' }, { person })).toEqual({ refused: 'there is no profile gone' });
  });
});

describe('what was not read', () => {
  const person = readChoices('settings.json', { profiles: { quick: { agent: 'one' } }, rules: { worker: 'quick', main: 3 } });
  const project = unreadChoices('projects.yaml', ['projects.yaml:4: project has no field "sote"']);
  const passedOver = 'passed over, as it does not read: projects.yaml:4: project has no field "sote"';

  it('is told in the answer, for a file', async () => {
    expect(await startChoice({ purpose: 'worker' }, { project, person }, ports({}))).toMatchObject({ why: [passedOver, 'the rule for worker in settings.json names it'] });
    expect(await startChoice({ purpose: 'worker', dispatch: 'gone' }, { project, person }, ports({}))).toEqual({ refused: `${passedOver}\nthere is no profile gone` });
    expect(await startChoice({ purpose: 'manager' }, { project, person }, ports({}))).toMatchObject({ why: [expect.stringContaining('no rule names')] });
  });

  it('is told in the answer, for a rule that names nothing', async () => {
    expect(await startChoice({ purpose: 'main' }, { project: null, person }, ports({})))
      .toMatchObject({ why: ['the rule for main in settings.json is passed over: it names nothing', expect.stringContaining('no rule names')] });
  });
});

describe('names that lead nowhere', () => {
  const agents = [{ id: 'one' }, { id: 'two' }];
  const mistakes = (project: Written | null, person: Written) => nameMistakes({
    project: project === null ? null : readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }),
    person: readChoices('settings.json', { profiles: {}, rules: {}, ...person }),
  }, agents);

  it('are a second choice, an agent and a rule', () => {
    expect(mistakes(null, { profiles: { quick: { agent: 'one', second: 'carefull' }, careful: { agent: 'oen' } }, rules: { worker: 'quik' } })).toEqual([
      'settings.json: profile quick: second choice: there is no profile carefull',
      'settings.json: profile careful: there is no agent oen (known: one, two)',
      'settings.json: the rule for worker: there is no profile quik',
    ]);
  });

  it('are not a profile of the other file, nor a broken one', () => {
    expect(mistakes({ profiles: { near: { agent: 'one', second: 'far' } }, rules: { main: 'bad' } }, { profiles: { far: { agent: 'two' }, bad: {} }, rules: { worker: 'near', main: 3 } })).toEqual([]);
  });

  it('are a rule for the manager in a project, and not in the person\'s own', () => {
    const written = { profiles: { quick: { agent: 'one' } }, rules: { manager: 'quick' } };
    expect(mistakes(written, written)).toEqual(['projects.yaml, crm: the rule for manager: it never counts here, as the manager works in no project']);
  });
});

describe('with no rule', () => {
  it('makes a profile of the first agent that is ready, for every purpose', async () => {
    for (const purpose of ['main', 'manager', 'worker', 'research']) {
      expect(await choose({ purpose }, {})).toEqual({
        profile: { name: 'one', agent: 'one', model: null, effort: null, level: 'go-ahead', sandbox: {}, second: null },
        why: ['no rule names a profile that can be used, and One is the first agent that is ready'],
      });
    }
  });

  it('goes past an agent that is not installed, not signed in or at its limit', async () => {
    for (const one of ['One is not installed', 'One is not signed in', { usedUp: 'Plan' }]) expect(await nameOf({ purpose: 'main' }, {}, ports({ one }))).toBe('two');
  });

  it('says why each cannot start when none can', async () => {
    expect(await choose({ purpose: 'main' }, {}, ports({ one: 'One is not installed', two: 'Two is not signed in' })))
      .toEqual({ refused: 'no rule names a profile that can be used, and no agent is ready\nOne is not installed\nTwo is not signed in' });
  });
});

describe('what an agent cannot do', () => {
  const whyNot = async (profile: Record<string, unknown>, given = ports({})): Promise<string> => {
    const choice = await choose({ purpose: 'main', dispatch: 'mine' }, { person: { profiles: { mine: { agent: 'one', ...profile } } } }, given);
    return 'refused' in choice ? choice.refused.split('\n')[1] : choice.why.join('\n');
  };
  const noSandbox = 'there is none on Windows';

  it.each([
    [{ agent: 'three' }, 'there is no agent three (known: one, two)'],
    [{ model: 'huge' }, 'One has no model huge, only small, large'],
    [{ effort: 'max' }, 'One has no effort max, only low, high'],
    [{ agent: 'two', level: 'ask' }, 'Two asks nobody before it acts, so it cannot be held to ask'],
    [{ level: 'read-only', sandbox: { sandbox: false } }, 'only the sandbox can hold it to read-only: its sandbox is switched off'],
    [{ agent: 'two', sandbox: { sandbox: false } }, 'Two asks nobody before it acts, and nothing else would hold it: its sandbox is switched off'],
  ])('is told of %j', async (profile, reason) => {
    expect(await whyNot(profile)).toBe(`mine cannot start: ${reason}`);
  });

  it('asks about the model only when an effort depends on it', async () => {
    const asked: (string | null)[] = [];
    const given = ports({});
    const agents = given.agents.map((agent) => ({ ...agent, offer: (model: string | null) => { asked.push(model); return agent.offer(model); } }));
    await whyNot({ model: 'large' }, { ...given, agents });
    await whyNot({ model: 'large', effort: 'low' }, { ...given, agents });
    expect(asked).toEqual([null, 'large']);
  });

  it('is told of a choice the agent does not have', async () => {
    const given = ports({ one: { models: null, efforts: null } });
    expect(await whyNot({ model: 'small' }, given)).toBe('mine cannot start: One lets no model be chosen');
    expect(await whyNot({ effort: 'low' }, given)).toBe('mine cannot start: One lets no effort be chosen');
  });

  it('is told of a machine without a sandbox, where going ahead asks', async () => {
    expect(await whyNot({ level: 'read-only' }, ports({}, { noSandbox }))).toBe(`mine cannot start: only the sandbox can hold it to read-only: ${noSandbox}`);
    expect(await whyNot({ level: 'go-ahead' }, ports({}, { noSandbox }))).toBe(`this start names it\nit asks before it acts, as with the level ask: ${noSandbox}`);
    expect(await whyNot({ level: 'read-only' })).toBe('this start names it');
  });
});

describe('the second choice', () => {
  const person = { profiles: { first: { agent: 'one', second: 'other' }, other: { agent: 'two', second: 'third' }, third: { agent: 'one' } }, rules: { worker: 'first' } };

  it('is not used while the first can start', async () => {
    expect(await nameOf({ purpose: 'worker' }, { person })).toBe('first');
  });

  it.each([['Not there', 'Not there'], [{ usedUp: 'Weekly' }, 'its account is at its limit: Weekly']])('is used when the first is %j', async (one, reason) => {
    expect(await choose({ purpose: 'worker' }, { person }, ports({ one }))).toMatchObject({
      profile: { name: 'other' }, why: ['the rule for worker in settings.json names it', `first cannot start: ${reason}`, 'other is its second choice'],
    });
  });

  it('is the last one: its own second is not asked', async () => {
    const choice = await choose({ purpose: 'worker' }, { person }, ports({ one: 'One is gone', two: 'Two is gone' }));
    expect(choice).toEqual({ refused: 'the rule for worker in settings.json names it\nfirst cannot start: One is gone\nits second choice other cannot start: Two is gone' });
  });

  it('is told when it is not there, or when there is none', async () => {
    const alone = { profiles: { first: { agent: 'one', second: 'gone' }, only: { agent: 'one' } }, rules: { worker: 'first', main: 'only' } };
    const given = ports({ one: 'One is gone' });
    expect(await choose({ purpose: 'worker' }, { person: alone }, given)).toMatchObject({ refused: expect.stringContaining('its second choice gone cannot start: there is no profile gone') });
    expect(await choose({ purpose: 'main' }, { person: alone }, given)).toMatchObject({ refused: expect.stringContaining('it has no second choice') });
  });
});
