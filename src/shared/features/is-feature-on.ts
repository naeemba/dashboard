import type { FeatureName } from './features';

// Whether a feature is on for a project: the one place that answers, for every door (features.ts).
// `project` is the project's folder, the manager's own for the manager's screens, and null for what
// serves the whole app at once (a timer, an installed skill, a command run outside any project): on
// there means on for any project.
export const isFeatureOn: (feature: FeatureName, project: string | null) => boolean = () => true;
