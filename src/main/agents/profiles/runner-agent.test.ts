import { describe, expect, it } from 'vitest';
import { MANAGER_SLOT } from '../../../shared/manager/manager';
import { readChoices } from './profile';
import { mainPurpose, namedAgent, runnerAgent } from './runner-agent';

const recipes = [{ id: 'screened', hasOwnScreen: true as const }, { id: 'other' }];
const profiles = {
  screened: { agent: 'screened' }, other: { agent: 'other', model: 'large' }, unknown: { agent: 'nobody' }, unknownWithSecond: { agent: 'nobody', second: 'other' },
  broken: { agent: 'other', level: 'yolo' }, unheld: { agent: 'other', sandbox: { sandbox: false } },
};
const choices = (rules: Record<string, string>, project?: Record<string, string>) => ({
  project: project === undefined ? null : readChoices('projects.yaml, crm', { profiles, rules: project }),
  personHere: null,
  person: readChoices('settings.json', { profiles, rules }),
});

describe('who runs a main, its workers and the manager', () => {
  it('is the agent the rules name, and the app\'s own screen with no rule at all', () => {
    expect(runnerAgent('main', choices({ default: 'other' }), recipes, 'linux')).toEqual({ agent: 'other', model: 'large' });
    expect(runnerAgent('main', choices({}), recipes, 'linux')).toBeNull();
  });

  it('is the app\'s own screen for the agent it is for', () => {
    expect(runnerAgent('worker', choices({ default: 'other', worker: 'screened' }), recipes, 'linux')).toBeNull();
  });

  it('is the app\'s own screen where the runner does not run', () => {
    expect(runnerAgent('main', choices({ default: 'other' }), recipes, 'win32')).toBeNull();
    expect(runnerAgent('main', choices({ default: 'broken' }), recipes, 'win32')).toBeNull();
  });

  it.each([
    ['a profile with a mistake', { main: 'broken' }, /the rule for main in settings\.json.*level must be one of/],
    ['a profile that is not there', { main: 'gone' }, /there is no profile gone/],
    ['nothing', { main: '' }, /it names nothing/],
    ['an agent the app does not know', { main: 'unknown' }, /profile unknown: there is no agent nobody \(known: screened, other\)/],
    ['a broken profile, and the next one is for the app\'s own screen', { main: 'broken', default: 'screened' }, /level must be one of/],
    ['a broken profile, and the next one is held by no sandbox', { main: 'broken', default: 'unheld' }, /level must be one of/],
  ])('is nobody, with the reason, when the rule names %s', (_what, rules, reason) => {
    expect(runnerAgent('main', choices(rules), recipes, 'linux')).toEqual({ refused: expect.stringMatching(reason) as string });
  });

  it('is nobody when a broken profile leads to one of its name for the app\'s own screen', () => {
    const project = readChoices('projects.yaml, crm', { profiles: { screened: { agent: 'other', level: 'yolo' } }, rules: {} });
    expect(runnerAgent('main', { ...choices({ main: 'screened' }), project }, recipes, 'linux')).toEqual({ refused: expect.stringContaining('level must be one of') as string });
  });

  it('is nobody when the rules cannot be read, as they could name one', () => {
    const person = readChoices('settings.json', { profiles, rules: ['main'] });
    expect(runnerAgent('main', { project: null, personHere: null, person }, recipes, 'linux')).toEqual({ refused: expect.stringContaining('rules must be a set of names') as string });
  });

  it('is what the start finds in the sandbox after the mistake', () => {
    expect(runnerAgent('main', choices({ main: 'broken', default: 'other' }), recipes, 'linux')).toEqual({ agent: 'other', model: 'large' });
    // The start itself takes the second choice, as for an agent that is signed out.
    expect(runnerAgent('main', choices({ main: 'unknownWithSecond' }), recipes, 'linux')).toEqual({ agent: 'nobody', model: null });
    expect(runnerAgent('main', choices({ main: 'unheld' }), recipes, 'linux')).toEqual({ agent: 'other', model: null });
  });

  it('is asked for the manager on its own page, and for a main on a project\'s', () => {
    expect(mainPurpose(MANAGER_SLOT)).toBe('manager');
    expect(mainPurpose(1)).toBe('main');
  });

  it('goes by the person\'s own rules for the manager, which works in no project', () => {
    expect(runnerAgent('manager', choices({}, { default: 'other' }), recipes, 'linux')).toBeNull();
    expect(runnerAgent('main', choices({}, { default: 'other' }), recipes, 'linux')).toEqual({ agent: 'other', model: 'large' });
  });
});

describe('who runs a worker whose column names the agent', () => {
  const named = [{ id: 'screened', name: 'Screened', hasOwnScreen: true as const }, { id: 'other', name: 'Other' }];
  it('is that agent, on the app\'s own screen only where the rules leave workers to it', () => {
    expect(namedAgent('other', null, named, 'linux')).toBe('other');
    expect(namedAgent('screened', null, named, 'linux')).toBeNull();
    expect(namedAgent('screened', 'other', named, 'linux')).toBe('screened');
  });

  it('is nobody for one the app does not know, a mistake in the rules, or one that cannot run here', () => {
    expect(namedAgent('gone', null, named, 'linux')).toEqual({ refused: 'there is no agent gone (known: screened, other)' });
    expect(namedAgent('screened', { refused: 'a mistake' }, named, 'linux')).toEqual({ refused: 'a mistake' });
    expect(namedAgent('other', null, named, 'win32')).toHaveProperty('refused');
    expect(namedAgent('screened', null, named, 'win32')).toBeNull();
  });
});
