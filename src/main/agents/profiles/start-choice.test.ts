import { describe, expect, it } from 'vitest';
import type { AgentOffer } from './agent-offer';
import { readChoices, unreadChoices } from './profile';
import { looserMistakes, mistakeRefusal, nameMistakes, pickedChoice, ruledFor, startChoice, unheldReason, type Asked, type StartPorts } from './start-choice';

const OFFER: AgentOffer = { models: ['small', 'large'], efforts: ['low', 'high'], usedUp: null };
type Offers = Record<string, Partial<AgentOffer> | string>;

function ports(offers: Offers, more: Partial<StartPorts> = {}): StartPorts {
  const offerOf = (id: string) => async () => {
    const offer = offers[id] ?? {};
    return typeof offer === 'string' ? { refused: offer } : { ...OFFER, ...offer };
  };
  return {
    agents: [{ id: 'one', name: 'One', asks: true, needsModel: false, offer: offerOf('one') }, { id: 'two', name: 'Two', asks: false, needsModel: false, offer: offerOf('two') }],
    noSandbox: null,
    ...more,
  };
}

const named = Object.fromEntries(['dispatched', 'carded', 'stepped', 'projects', 'projects-any', 'persons', 'persons-any'].map((name) => [name, { agent: 'one' }]));
type Written = { profiles?: unknown; rules?: unknown };
const choose = (asked: Asked, { project, person }: { project?: Written; person?: Written }, given = ports({})) => startChoice(asked, {
  project: project === undefined ? null : readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }),
  personHere: null,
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

describe('an agent the person picked on the screen', () => {
  const given = (person: Written, project?: Written) => ({
    project: project === undefined ? null : readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }), personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {}, ...person }),
  });
  const written = given({ profiles: { closed: { agent: 'one', model: 'small', effort: 'high', level: 'ask', second: 'two', sandbox: { pushing: false } }, two: { agent: 'two' } }, rules: { main: 'closed' } });

  it('is held as the rules say, with nothing else of the profile they name', async () => {
    expect(await pickedChoice('main', { agent: 'one', model: 'large' }, undefined, written, ports({})))
      .toMatchObject({ profile: { agent: 'one', model: 'large', effort: null, level: 'ask', sandbox: { pushing: false }, second: null } });
    expect(await pickedChoice('main', { agent: 'one', model: null }, undefined, given({}), ports({}))).toMatchObject({ profile: { model: null, level: 'go-ahead', sandbox: {} } });
  });

  it('is held as the chat it goes on from, whatever the rules say since', async () => {
    const before = { level: 'read-only' as const, switches: { pushing: true } };
    expect(await pickedChoice('main', { agent: 'one', model: 'large' }, before, written, ports({}))).toMatchObject({ profile: { level: 'read-only', sandbox: { pushing: true } } });
    expect(await pickedChoice('main', { agent: 'one', model: 'large' }, before, written, ports({}, { noSandbox: 'none here' }))).toEqual({ refused: expect.stringContaining('read-only') as string });
  });

  it('is refused with the reason, and no other agent is started in its place', async () => {
    expect(await pickedChoice('main', { agent: 'one', model: 'large' }, undefined, written, ports({ one: 'One is not signed in' }))).toEqual({ refused: 'One is not signed in' });
    expect(await pickedChoice('main', { agent: 'one', model: 'gone' }, undefined, written, ports({}))).toEqual({ refused: expect.stringContaining('no model gone') as string });
  });

  it('is never one left to choose a hosted model by itself', async () => {
    const [one] = ports({}).agents;
    expect(await pickedChoice('main', { agent: 'one', model: null }, undefined, written, ports({}, { agents: [{ ...one, needsModel: true }] }))).toEqual({ refused: expect.stringContaining('would choose a model by itself') as string });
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
    expect(await startChoice({ purpose: 'worker' }, { project, personHere: null, person }, ports({}))).toMatchObject({ why: [passedOver, 'the rule for worker in settings.json names it'] });
    expect(await startChoice({ purpose: 'worker', dispatch: 'gone' }, { project, personHere: null, person }, ports({}))).toEqual({ refused: `${passedOver}\nthere is no profile gone` });
    expect(await startChoice({ purpose: 'manager' }, { project, personHere: null, person }, ports({}))).toMatchObject({ why: [expect.stringContaining('no rule names')] });
  });

  it('is told in the answer, for a rule that names nothing', async () => {
    expect(await startChoice({ purpose: 'main' }, { project: null, personHere: null, person }, ports({})))
      .toMatchObject({ why: ['the rule for main in settings.json is passed over: it names nothing', expect.stringContaining('no rule names')] });
  });
});

describe('names that lead nowhere', () => {
  const agents = [{ id: 'one' }, { id: 'two' }];
  const mistakes = (project: Written | null, person: Written) => nameMistakes({
    project: project === null ? null : readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }),
    personHere: null,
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
    const personHere = readChoices('settings.json, projects "/crm"', written);
    expect(nameMistakes({ project: null, personHere, person: readChoices('settings.json', written) }, agents)).toEqual([expect.stringContaining('it never counts here')]);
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

  it('asks about the model only when an effort depends on it, and in the profile\'s own sandbox', async () => {
    const asked: unknown[] = [];
    const given = ports({});
    const agents = given.agents.map((agent) => ({ ...agent, offer: (...question: Parameters<typeof agent.offer>) => { asked.push(question); return agent.offer(...question); } }));
    await whyNot({ model: 'large' }, { ...given, agents });
    await whyNot({ model: 'large', effort: 'low', sandbox: { internet: ['example.com'] } }, { ...given, agents });
    expect(asked).toEqual([[null, {}], ['large', { internet: ['example.com'] }]]);
  });

  it('is told of a choice the agent does not have', async () => {
    const given = ports({ one: { models: null, efforts: null } });
    expect(await whyNot({ model: 'small' }, given)).toBe('mine cannot start: One lets no model be chosen');
    expect(await whyNot({ effort: 'low' }, given)).toBe('mine cannot start: One lets no effort be chosen');
  });

  it('is told of a model left out, for an agent that needs one named, once it is known to be there', async () => {
    const needing = (offers: Offers): StartPorts => { const given = ports(offers); return { ...given, agents: given.agents.map((agent) => ({ ...agent, needsModel: true })) }; };
    expect(await whyNot({}, needing({}))).toContain('mine cannot start: One would choose a model by itself');
    expect(await whyNot({ model: 'small' }, needing({}))).toBe('this start names it');
    expect(await whyNot({}, needing({ one: 'One is not installed' }))).toBe('mine cannot start: One is not installed');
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

describe('a project\'s profile, held to the person\'s settings', () => {
  const careful = { agent: 'one', level: 'ask', sandbox: { pushing: false } };
  const loose = { agent: 'one', level: 'go-ahead', sandbox: { docker: true } };
  const person = { profiles: { careful, open: { ...loose, sandbox: { sandbox: false } } }, rules: { worker: 'careful' } };
  const isCareful = { profile: { level: 'ask', sandbox: { pushing: false } } };

  it('keeps the person\'s of the same name where it is looser, and says so', async () => {
    const choice = await choose({ purpose: 'worker' }, { project: { profiles: { careful: loose } }, person });
    expect(choice).toMatchObject({ ...isCareful, why: [
      'the rule for worker in settings.json names it',
      'projects.yaml, crm: profile careful: sandbox docker on is looser than settings.json allows, so it stays off; to loosen this project, set it in settings.json under "projects"',
      expect.stringContaining('level go-ahead is looser than settings.json allows, so it stays ask'),
    ] });
  });

  it('has no way past it in a new name, a second choice or a broken profile', async () => {
    const mine = { profiles: { mine: loose } };
    for (const [project, asked] of [
      [{ ...mine, rules: { worker: 'mine' } }, {}],
      [{ ...mine, rules: { default: 'mine' } }, {}],
      [mine, { dispatch: 'mine' }],
      [{ profiles: { gone: { agent: 'three', second: 'mine' }, ...mine.profiles }, rules: { worker: 'gone' } }, {}],
      [{ profiles: { careful: {} } }, {}],
      [{ profiles: { careful: {} } }, { dispatch: 'careful' }],
    ] as const) expect(await choose({ purpose: 'worker', ...asked }, { project, person }), JSON.stringify([project, asked])).toMatchObject(isCareful);
  });

  it('is held to the first values where the person says nothing', async () => {
    expect(await choose({ purpose: 'main' }, { project: { profiles: { mine: loose }, rules: { main: 'mine' } } })).toMatchObject({ profile: { level: 'go-ahead', sandbox: { docker: false } } });
  });

  it('may be one the person wrote, however loose', async () => {
    expect(await choose({ purpose: 'worker' }, { project: { rules: { worker: 'open' } }, person })).toMatchObject({ profile: { name: 'open', sandbox: { sandbox: false } } });
  });

  it('is loosened by the person for one project, in settings.json', async () => {
    const choices = {
      project: readChoices('projects.yaml, crm', { profiles: { mine: loose }, rules: { worker: 'mine' } }),
      personHere: readChoices('settings.json, projects "/crm"', { profiles: { here: loose }, rules: { worker: 'here' } }),
      person: readChoices('settings.json', { profiles: person.profiles, rules: person.rules }),
    };
    expect(await startChoice({ purpose: 'worker' }, choices, ports({}))).toMatchObject({ profile: { name: 'mine', ...loose }, why: ['the rule for worker in projects.yaml, crm names it'] });
    expect(await startChoice({ purpose: 'worker' }, { ...choices, project: null }, ports({}))).toMatchObject({ profile: { name: 'here', ...loose } });
    expect(await startChoice({ purpose: 'manager' }, choices, ports({}))).toMatchObject({ profile: { sandbox: {} } });
  });

  describe('is listed', () => {
    const mine = { mine: { agent: 'one', level: 'go-ahead', second: 'other' }, other: loose };
    const looser = (project: Written, own: Written = person) => looserMistakes({
      project: readChoices('projects.yaml, crm', { profiles: {}, rules: {}, ...project }), personHere: null,
      person: readChoices('settings.json', { profiles: {}, rules: {}, ...own }),
    }, ['main', 'manager', 'worker']);
    const line = (what: string, about: string) => expect.stringMatching(new RegExp(`^projects\\.yaml, crm: profile ${what} is looser .* \\(for ${about}\\)$`));

    it('for the purposes that use it, once each', () => {
      expect(looser({ profiles: mine, rules: { worker: 'mine' } })).toEqual([line('mine: level go-ahead', 'worker'), line('other: sandbox docker on', 'worker'), line('other: level go-ahead', 'worker')]);
      expect(looser({ profiles: { mine: mine.mine }, rules: { main: 'mine' } })).toEqual([]);
    });

    it('for every purpose when no rule uses it, as a start can name it', () => {
      expect(looser({ profiles: { other: loose } })).toEqual([line('other: sandbox docker on', 'main, worker, any other purpose'), line('other: level go-ahead', 'worker')]);
    });

    it('for a purpose of no rule\'s own, when the project\'s default uses it', () => {
      const own = { profiles: { docker: loose }, rules: { worker: 'docker', main: 'docker' } };
      expect(looser({ profiles: { other: loose }, rules: { default: 'other' } }, own)).toEqual([line('other: sandbox docker on', 'any other purpose')]);
    });

    it('as the second choice of a profile of the person\'s own', () => {
      const own = { profiles: { careful: { ...careful, second: 'other' } }, rules: { worker: 'careful' } };
      expect(looser({ profiles: { other: loose } }, own)).toEqual([line('other: sandbox docker on', 'worker'), line('other: level go-ahead', 'worker')]);
    });

    it('not at all outside a project', () => {
      expect(looserMistakes({ project: null, personHere: null, person: readChoices('settings.json', { profiles: {}, rules: {} }) }, ['worker'])).toEqual([]);
    });
  });
});

it('starts nothing where a mistake in the rules leads to a profile with its sandbox off', async () => {
  const person = { profiles: { broken: { agent: 'one', level: 'yolo' }, open: { agent: 'one', sandbox: { sandbox: false } } }, rules: { worker: 'broken', main: 'open', default: 'open' } };
  expect(await choose({ purpose: 'worker' }, { person })).toEqual({ refused: expect.stringMatching(/Nothing is started for worker[^]*level must be one of/) as string });
  expect(await nameOf({ purpose: 'main' }, { person })).toBe('open');
  const refused = { refused: expect.stringContaining('Nothing is started for') as string };
  // A broken one there, and the person's of the same name.
  const project = { profiles: { open: { agent: 'one', level: 'yolo' } } };
  expect(await choose({ purpose: 'main' }, { project, person })).toEqual(refused);
  // The project's own, which is held to what the person wrote: a broken rule, or a broken one of its name.
  const theirs = (name: string) => ({ profiles: { [name]: { agent: 'one', sandbox: { sandbox: false } } }, rules: { worker: name, main: name } });
  expect(await choose({ purpose: 'worker' }, { project: theirs('new'), person })).toEqual(refused);
  expect(await choose({ purpose: 'main' }, { project: theirs('broken'), person })).toEqual(refused);
  expect(await nameOf({ purpose: 'main' }, { project: theirs('new'), person })).toBe('new');
  // The second choice of one whose agent is mistyped, and of one that is only signed out.
  const withSecond = (agent: string) => ({ person: { profiles: { ...person.profiles, first: { agent, second: 'open' } }, rules: { main: 'first' } } });
  expect(await choose({ purpose: 'main' }, withSecond('nobody'))).toEqual(refused);
  expect(await nameOf({ purpose: 'main' }, withSecond('two'), ports({ two: 'signed out' }))).toBe('open');
  // The agent the person picked is held as the rules say.
  const given = { project: null, personHere: null, person: readChoices('settings.json', person) };
  expect(await pickedChoice('worker', { agent: 'one', model: null }, undefined, given, ports({}))).toEqual(refused);
});

it('says why a start would not be held in the sandbox, and nothing of one that would', async () => {
  const reason = (sandbox: object, given = ports({})) => unheldReason({ purpose: 'worker' }, {
    project: null, personHere: null, person: readChoices('settings.json', { profiles: { mine: { agent: 'one', sandbox } }, rules: { worker: 'mine' } }),
  }, given);
  expect(await reason({})).toBeNull();
  expect(await reason({ sandbox: false })).toBe('its sandbox is switched off');
  expect(await reason({}, ports({}, { noSandbox: 'bubblewrap is not installed' }))).toBe('bubblewrap is not installed');
  expect(await reason({}, ports({ one: 'signed out' }))).toEqual({ refused: expect.stringContaining('signed out') as string });
});

it('asks about an agent named for the start in place of the rules\' own, held as the rules say', async () => {
  const reason = (agent: string, sandbox: object, given = ports({})) => unheldReason({ purpose: 'worker' }, {
    project: null, personHere: null, person: readChoices('settings.json', { profiles: { mine: { agent: 'one', sandbox } }, rules: { worker: 'mine' } }),
  }, given, { agent, model: null });
  expect(await reason('two', {}, ports({ one: 'signed out' }))).toBeNull();
  expect(await reason('two', {}, ports({ two: 'signed out' }))).toEqual({ refused: expect.stringContaining('signed out') as string });
  expect(await reason('one', { sandbox: false })).toBe('its sandbox is switched off');
});

it('tells each mistake once', () => {
  const person = unreadChoices('settings.json', ['settings.json: Unexpected token']);
  const project = readChoices('projects.yaml, crm', { profiles: { mine: { agent: 'one', sandbox: { sandbox: false } } }, rules: { main: 'mine' } });
  const { passedOver } = ruledFor('main', { project, personHere: null, person });
  expect(passedOver).toHaveLength(2);
  expect(mistakeRefusal('main', passedOver).refused.match(/Unexpected token/g)).toHaveLength(1);
});
