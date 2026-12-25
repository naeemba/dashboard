import type { FeatureName } from './feature-list';
import { ALL_ON, isSwitchedOn, type FeatureSwitches } from './feature-switches';

// The switches as this process last heard them: main and the window at each change, a command as it
// starts (docs/features).
let switches = ALL_ON;
export function setFeatureSwitches(next: FeatureSwitches): void {
  switches = next;
}
export const featureSwitches = (): FeatureSwitches => switches;

// Whether a feature is on for a project: the one place that answers, for every door (features.ts).
// `project` is the project's folder, the empty path for the manager whichever of its names a door asked
// with (askedProject), and null for what serves the whole app at once (a timer, an installed skill, a
// command run outside any project): on there means on for any project.
export const isFeatureOn = (feature: FeatureName, project: string | null): boolean => isSwitchedOn(switches, feature, project);
