import type { FeatureName } from './feature-list';

// The features a person can turn off today, each a row under Features on the settings screen, a line
// under `features` in settings.json and, for one project, in its entry in projects.yaml. A feature
// joins once every door of its own is shut by the switch (docs/features, Open questions).
export const SWITCHED_FEATURES = ['browser'] as const satisfies readonly FeatureName[];
export type SwitchedFeature = typeof SWITCHED_FEATURES[number];

export type FeatureChoices = Record<SwitchedFeature, boolean>;

// The person's choice for each, and what a project says instead, by the project's folder.
export type FeatureSwitches = { person: FeatureChoices; projects: Readonly<Record<string, Partial<FeatureChoices>>> };

// Every switched feature, each with what `make` gives it.
export const perSwitch = <Value>(make: (name: SwitchedFeature) => Value): Record<SwitchedFeature, Value> =>
  Object.fromEntries(SWITCHED_FEATURES.map((name) => [name, make(name)])) as Record<SwitchedFeature, Value>;

export const ALL_ON: FeatureSwitches = { person: perSwitch(() => true), projects: {} };

// Whether a feature is on under these switches, for a project's folder or, with null, for any project.
export function isSwitchedOn({ person, projects }: FeatureSwitches, feature: FeatureName, project: string | null): boolean {
  const name = SWITCHED_FEATURES.find((each) => each === feature);
  if (name === undefined) return true;
  if (project !== null) return projects[project]?.[name] ?? person[name];
  return person[name] || Object.values(projects).some((choices) => choices[name] === true);
}
