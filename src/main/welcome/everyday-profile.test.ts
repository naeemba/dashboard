import { describe, expect, it } from 'vitest';
import { LOOSER_SWITCHES, SHOWN_SWITCHES } from '../../shared/welcome/welcome';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { everydayProfile, withEverydayProfile } from './everyday-profile';

const PROTECTED = { level: 'go-ahead', sandbox: {} } as const;

describe('the profile the welcome screen writes', () => {
  it('starts from the switches every sandbox has', () => {
    expect(FIRST_SWITCHES).toMatchObject(SHOWN_SWITCHES);
    expect(FIRST_SWITCHES).toMatchObject(Object.fromEntries(LOOSER_SWITCHES.map((name) => [name, false])));
  });

  it('is a first one with the rule for every purpose, and reads back', () => {
    const stored = withEverydayProfile({}, { agent: 'opencode', model: 'anthropic/some', permissions: { level: 'ask', sandbox: {} } }, 'claude');
    expect(stored).toEqual({ profiles: { everyday: { agent: 'opencode', model: 'anthropic/some', level: 'ask' } }, rules: { default: 'everyday' } });
    expect(everydayProfile(stored as Record<string, unknown>)).toEqual({ profile: { agent: 'opencode', model: 'anthropic/some', level: 'ask', sandbox: {} }, ruled: [] });
  });

  it('is the one the person\'s rule names, with all the rest left as it is', () => {
    const night = { agent: 'claude', level: 'read-only' };
    const mine = { agent: 'claude', model: 'opus', effort: 'high', second: 'night', sandbox: { docker: true } };
    const stored = { profiles: { mine, night }, rules: { default: 'mine', review: 'night' } };
    expect(withEverydayProfile(stored, { permissions: { level: 'go-ahead', sandbox: { pushing: false } } }, 'claude'))
      .toEqual({ profiles: { mine: { ...mine, level: 'go-ahead', sandbox: { pushing: false } }, night }, rules: stored.rules });
    expect(withEverydayProfile(stored, { permissions: PROTECTED }, 'claude')).toMatchObject({ profiles: { mine: { agent: 'claude', second: 'night' } } });
    expect(withEverydayProfile(stored, { agent: 'opencode', model: 'x/y' }, 'claude'))
      .toEqual({ profiles: { mine: { agent: 'opencode', model: 'x/y', second: 'night', sandbox: { docker: true } }, night }, rules: stored.rules });
    expect(everydayProfile(stored)).toMatchObject({ ruled: ['review'], profile: { level: 'go-ahead', isLevelLeftOut: true } });
  });

  it('keeps the effort only with its model', () => {
    const stored = { profiles: { mine: { agent: 'opencode', model: 'x/y', effort: 'high' } }, rules: { default: 'mine' } };
    const effortWith = (model: string) => withEverydayProfile(stored, { agent: 'opencode', model }, 'claude');
    expect(effortWith('x/y')).toBeNull();
    expect(effortWith('x/z')).toEqual({ profiles: { mine: { agent: 'opencode', model: 'x/z' } }, rules: stored.rules });
    expect(withEverydayProfile(stored, { agent: 'opencode', permissions: { level: 'ask', sandbox: {} } }, 'claude')).toMatchObject({ profiles: { mine: { model: 'x/y', effort: 'high' } } });
  });

  it('is not written for the permissions every start has, so an agent installed later is used', () => {
    expect(withEverydayProfile({}, { permissions: PROTECTED }, 'claude')).toBeNull();
    expect(withEverydayProfile({}, { permissions: { level: 'ask', sandbox: {} } }, 'claude')).toMatchObject({ profiles: { everyday: { agent: 'claude', level: 'ask' } } });
  });

  it('is not written over a profile with a mistake in it, which the screen could not show', () => {
    const mine = { agent: 'claude', level: 'read-only', efort: 'high', sandbox: { pushing: false } };
    const stored = { profiles: { mine }, rules: { default: 'mine' } };
    for (const change of [{ permissions: PROTECTED }, { agent: 'opencode', model: 'x/y' }]) {
      expect(withEverydayProfile(stored, change, 'claude')).toEqual({ refused: expect.stringMatching(/mine .*"efort".*Correct it there/) as string });
    }
  });

  it('takes no name of a profile that is there, and refuses what it cannot read', () => {
    expect(withEverydayProfile({ profiles: { everyday: { agent: 'claude' } } }, { agent: 'opencode', model: 'x/y' }, 'claude'))
      .toEqual({ profiles: { 'everyday': { agent: 'claude' }, 'everyday-2': { agent: 'opencode', model: 'x/y' } }, rules: { default: 'everyday-2' } });
    expect(withEverydayProfile({ profiles: [] }, {}, 'claude')).toHaveProperty('refused');
    expect(withEverydayProfile({ profiles: { mine: 'claude' }, rules: { default: 'mine' } }, {}, 'claude')).toHaveProperty('refused');
    expect(everydayProfile({ profiles: 3, rules: { default: 'mine' } })).toEqual({ profile: null, ruled: [] });
  });
});
