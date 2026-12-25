import { afterEach, describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings, resetAll, withoutShipped } from '../settings/settings';
import { ALL_ON, isSwitchedOn } from './feature-switches';
import { commandRefusal, isTimerOn, isViewOn } from './features';
import { setFeatureSwitches } from './is-feature-on';

afterEach(() => setFeatureSwitches(ALL_ON));

const personOff = { person: { ...ALL_ON.person, browser: false }, projects: {} };

describe('isSwitchedOn', () => {
  it('is on for a new user, everywhere', () => {
    const { features } = defaultSettings(false);
    for (const project of ['/work/api', '', null]) expect(isSwitchedOn({ person: features, projects: {} }, 'browser', project)).toBe(true);
  });

  it('takes the project\'s word over the person\'s, either way', () => {
    const projects = { '/work/on': { browser: true }, '/work/off': { browser: false } };
    for (const browser of [true, false]) {
      const switches = { person: { ...ALL_ON.person, browser }, projects };
      expect(isSwitchedOn(switches, 'browser', '/work/on')).toBe(true);
      expect(isSwitchedOn(switches, 'browser', '/work/off')).toBe(false);
      expect(isSwitchedOn(switches, 'browser', '/work/other')).toBe(browser);
    }
  });

  it('is on for the whole app while it is on for any project', () => {
    expect(isSwitchedOn(personOff, 'browser', null)).toBe(false);
    expect(isSwitchedOn({ ...personOff, projects: { '/work/off': { browser: false } } }, 'browser', null)).toBe(false);
    expect(isSwitchedOn({ ...personOff, projects: { '/work/on': { browser: true } } }, 'browser', null)).toBe(true);
  });

  it('leaves on a feature that has no switch', () => {
    expect(isSwitchedOn(personOff, 'board', '/work/api')).toBe(true);
  });
});

describe('the switches a process holds', () => {
  it('are what every door asks, the manager\'s by any of its names', () => {
    expect(commandRefusal('browser', '/work/api')).toBeNull();
    setFeatureSwitches(personOff);
    expect(commandRefusal('browser', '/work/api')).toBe('the browser is turned off for this project');
    for (const manager of ['', 'manager', '/home/me/.dashboard']) expect(isViewOn('browser', manager)).toBe(false);
  });
});

describe('a feature another one needs', () => {
  it('takes it down with it', () => {
    expect(isTimerOn('market-prices', '')).toBe(true);
    setFeatureSwitches({ person: { ...ALL_ON.person, manager: false }, projects: {} });
    expect(isTimerOn('market-prices', '')).toBe(false);
    expect(isTimerOn('market-prices', null)).toBe(false);
  });
});

describe('settings.json\'s features', () => {
  it('reads a boolean, anything else as shipped, and keeps only what was chosen', () => {
    expect(parseSettings({ features: { browser: false } }, false).features).toEqual(personOff.person);
    expect(parseSettings({ features: { browser: 'off' } }, false).features).toEqual(ALL_ON.person);
    const off = parseSettings({ features: { browser: false } }, false);
    expect(withoutShipped(off, false)).toMatchObject({ features: { browser: false } });
    expect(resetAll(off, false).features).toEqual(ALL_ON.person);
  });
});
