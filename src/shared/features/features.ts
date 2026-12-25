import type { ActionEntry } from '../keys/actions';
import type { Mode } from '../keys/modes';
import { baseName } from '../app/base-name';
import { MANAGER_BROWSER_PATH, MANAGER_PROJECT } from '../manager/manager';
import type { Settings } from '../settings/settings';
import { FEATURES, type Feature, type FeatureName } from './feature-list';
import { isFeatureOn } from './is-feature-on';

// The questions the app's doors ask of the feature list (feature-list.ts).
type Named<Field extends 'guides' | 'timers'> = {
  [Name in FeatureName]: typeof FEATURES[Name] extends Record<Field, readonly (infer Value)[]> ? Value : never
}[FeatureName];
// Spelled from the list, so a door cannot name one the list has not.
export type GuideName = Named<'guides'>;
export type TimerName = Named<'timers'>;

const ENTRIES = Object.entries(FEATURES) as [FeatureName, Feature][];

// Who owns a row, which is one feature each: the tests hold that, and a door asks the first.
type Owned = 'views' | 'groups' | 'actions' | 'commands' | 'settings' | 'guides' | 'timers';
export const ownersOf = <Field extends Owned>(field: Field, value: NonNullable<Feature[Field]>[number]): FeatureName[] =>
  ENTRIES.filter(([, feature]) => (feature[field] as readonly unknown[] | undefined)?.includes(value)).map(([name]) => name);

export function actionOwners(entry: Pick<ActionEntry, 'name' | 'group' | 'action'>): FeatureName[] {
  const named = ownersOf('actions', entry.name);
  if (named.length > 0) return named;
  if (entry.action.kind === 'mode-set') return ownersOf('views', entry.action.mode);
  return ownersOf('groups', entry.group);
}

// The manager goes by three names: its page's empty path, what its browser is filed under, and the
// folder its sessions run in, ~/.dashboard, known here by its last part since the renderer cannot ask
// for the home folder. A project is never itself a .dashboard folder. All three get one answer.
export function askedProject(project: string | null): string | null {
  if (project === null) return null;
  return project === MANAGER_BROWSER_PATH || baseName(project) === '.dashboard' ? MANAGER_PROJECT.path : project;
}

// A row nobody owns is on: a gap in the list fails a test, and never takes a key away.
// A feature is off with one it needs.
function isOwnerOn(owner: FeatureName | undefined, project: string | null): boolean {
  if (owner === undefined) return true;
  const { needs = [] }: Feature = FEATURES[owner];
  return [owner, ...needs].every((name) => isFeatureOn(name, askedProject(project)));
}

// Kept by row: a key press asks about every key its screen hears.
const actionOwner = new WeakMap<ActionEntry, { owner: FeatureName | undefined }>();
export function isActionOn(entry: ActionEntry, project: string | null): boolean {
  let known = actionOwner.get(entry);
  if (known === undefined) actionOwner.set(entry, known = { owner: actionOwners(entry)[0] });
  return isOwnerOn(known.owner, project);
}

export const isViewOn = (mode: Mode, project: string | null): boolean => isOwnerOn(ownersOf('views', mode)[0], project);
export const isCommandOn = (word: string, project: string | null): boolean => isOwnerOn(ownersOf('commands', word)[0], project);
export const isSettingOn = (key: keyof Settings, project: string | null): boolean => isOwnerOn(ownersOf('settings', key)[0], project);
export const isGuideOn = (guide: GuideName, project: string | null): boolean => isOwnerOn(ownersOf('guides', guide)[0], project);
export const isTimerOn = (timer: TimerName, project: string | null): boolean => isOwnerOn(ownersOf('timers', timer)[0], project);

// The view a page shows when asked for this one: the terminals, which are always there, for one off.
export const shownView = (mode: Mode, project: string): Mode => (isViewOn(mode, project) ? mode : 'terminals');

// The lines of a text for agents that are about one feature, none while it is off.
export const guideLines = (guide: GuideName, project: string | null, ...lines: string[]): string[] => (isGuideOn(guide, project) ? lines : []);

// Why the command answers nothing under this word, or null when it does.
export function commandRefusal(word: string, project: string | null): string | null {
  if (isCommandOn(word, project)) return null;
  const owner = ownersOf('commands', word)[0];
  return `the ${owner} ${owner.endsWith('s') ? 'are' : 'is'} turned off${project === null ? '' : ' for this project'}`;
}

// What a clock calls, run only while the feature owning the timer is on for any project, asked at each
// tick. One that walks the projects asks isTimerOn about each.
export function whileOn(timer: TimerName, run: () => void): () => void {
  return () => { if (isTimerOn(timer, null)) run(); };
}
