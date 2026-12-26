import { describe, expect, it } from 'vitest';
import { MANAGER_SLOT } from '../../../shared/manager/manager';
import { readChoices } from './profile';
import { mainPurpose, runnerAgent } from './runner-agent';

const recipes = [{ id: 'screened', hasOwnScreen: true as const }, { id: 'other' }];
const profiles = { screened: { agent: 'screened' }, other: { agent: 'other', model: 'large' }, unknown: { agent: 'nobody' } };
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

  it('is the app\'s own screen where the runner does not run, or the agent is not known', () => {
    expect(runnerAgent('main', choices({ default: 'other' }), recipes, 'win32')).toBeNull();
    expect(runnerAgent('main', choices({ default: 'unknown' }), recipes, 'linux')).toBeNull();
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
