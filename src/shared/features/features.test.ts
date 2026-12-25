import { describe, expect, it } from 'vitest';
import { ACTIONS, actionByName, type ActionEntry } from '../keys/actions';
import { MODES } from '../keys/modes';
import { SWITCHED_FEATURES } from './feature-switches';
import { defaultSettings, type Settings } from '../settings/settings';
import { FEATURES, type Feature, type FeatureName } from './feature-list';
import { actionOwners, isActionOn, ownersOf } from './features';

const entries = Object.entries(FEATURES) as [FeatureName, Feature][];
const named = (field: 'actions' | 'guides' | 'timers' | 'needs') => entries.flatMap(([, feature]) => feature[field] ?? []);

describe('the feature list', () => {
  it('gives every view to one feature', () => {
    for (const mode of MODES) expect(ownersOf('views', mode), mode).toHaveLength(1);
  });

  it('gives every action to one feature', () => {
    for (const entry of ACTIONS) expect(actionOwners(entry), entry.name).toHaveLength(1);
  });

  it('gives every setting in the file to one feature', () => {
    for (const key of Object.keys(defaultSettings(false)) as (keyof Settings)[]) expect(ownersOf('settings', key), key).toHaveLength(1);
  });

  it('gives every guide and timer to one feature', () => {
    for (const guide of named('guides')) expect(ownersOf('guides', guide), guide).toHaveLength(1);
    for (const timer of named('timers')) expect(ownersOf('timers', timer), timer).toHaveLength(1);
  });

  it('names only actions there are', () => {
    for (const name of named('actions')) expect(actionByName(name), name).toBeDefined();
  });

  it('needs only features that can be turned off, a need of a core one saying nothing', () => {
    for (const name of named('needs')) expect(FEATURES[name as FeatureName].optional, name).toBe(true);
  });

  // isOwnerOn asks a feature's needs, not theirs in turn.
  it('needs only features that need none', () => {
    for (const name of named('needs')) expect((FEATURES[name as FeatureName] as Feature).needs, name).toBeUndefined();
  });

  it('gives every optional feature a switch, and no other', () => {
    expect(SWITCHED_FEATURES).toEqual(entries.filter(([, { optional }]) => optional).map(([name]) => name));
  });

  it('gives a key that opens a view to the view, and a named one to who names it', () => {
    expect(actionOwners(actionByName('mode-browser')!)).toEqual(['browser']);
    expect(actionOwners(actionByName('claude-workers')!)).toEqual(['workers']);
    expect(actionOwners(actionByName('claude-new')!)).toEqual(['agents']);
  });
});

describe('the predicate', () => {
  it('leaves on what no feature owns', () => {
    const stray = { name: 'stray', group: 'modes', action: { kind: 'help' } } as ActionEntry;
    expect(actionOwners(stray)).toEqual([]);
    expect(isActionOn(stray, null)).toBe(true);
  });
});
