import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, actionByName, type ActionEntry } from '../keys/actions';
import { MODES } from '../keys/modes';
import { defaultSettings, type Settings } from '../settings/settings';
import {
  actionOwners, FEATURES, guideOwners, isActionOn, isCommandOn, isTimerOn, settingOwners, timerOwners, viewOwners, whileOn,
  type Feature, type FeatureName, type GuideName, type TimerName,
} from './features';

const entries = Object.entries(FEATURES) as [FeatureName, Feature][];
const named = (field: 'actions' | 'guides' | 'timers' | 'needs') => entries.flatMap(([, feature]) => feature[field] ?? []);

describe('the feature list', () => {
  it('gives every view to one feature', () => {
    for (const mode of MODES) expect(viewOwners(mode), mode).toHaveLength(1);
  });

  it('gives every action to one feature', () => {
    for (const entry of ACTIONS) expect(actionOwners(entry), entry.name).toHaveLength(1);
  });

  it('gives every setting in the file to one feature', () => {
    for (const key of Object.keys(defaultSettings(false)) as (keyof Settings)[]) expect(settingOwners(key), key).toHaveLength(1);
  });

  it('gives every guide and timer to one feature', () => {
    for (const guide of named('guides')) expect(guideOwners(guide as GuideName), guide).toHaveLength(1);
    for (const timer of named('timers')) expect(timerOwners(timer as TimerName), timer).toHaveLength(1);
  });

  it('names only actions there are', () => {
    for (const name of named('actions')) expect(actionByName(name), name).toBeDefined();
  });

  it('needs only features that can be turned off, a need of a core one saying nothing', () => {
    for (const name of named('needs')) expect(FEATURES[name as FeatureName].optional, name).toBe(true);
  });

  it('gives a key that opens a view to the view, and a named one to who names it', () => {
    expect(actionOwners(actionByName('mode-browser')!)).toEqual(['browser']);
    expect(actionOwners(actionByName('claude-workers')!)).toEqual(['workers']);
    expect(actionOwners(actionByName('claude-new')!)).toEqual(['agents']);
  });
});

describe('the predicate', () => {
  it('says yes to every feature today', () => {
    for (const entry of ACTIONS) expect(isActionOn(entry, '/work/api'), entry.name).toBe(true);
    expect(isCommandOn('browser', null)).toBe(true);
    expect(isTimerOn('idle-tabs')).toBe(true);
  });

  it('leaves on what no feature owns', () => {
    const stray = { name: 'stray', group: 'modes', action: { kind: 'help' } } as ActionEntry;
    expect(actionOwners(stray)).toEqual([]);
    expect(isActionOn(stray, null)).toBe(true);
  });

  it('runs what a timer calls', () => {
    const run = vi.fn();
    whileOn('stalls', run)();
    expect(run).toHaveBeenCalledOnce();
  });
});
