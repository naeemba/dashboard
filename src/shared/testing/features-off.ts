import { afterEach } from 'vitest';

// Stands in for is-feature-on.ts in a test that asks a door with a feature off:
//   vi.mock('<path>/features/is-feature-on', () => import('<path>/testing/features-off'));
// A feature named in `off` is off for every project but this one, until the test ends.
export const PROJECT_WITH_ALL = '/work/on';
export const off = new Set<string>();
afterEach(() => off.clear());

export const isFeatureOn = (feature: string, project: string | null): boolean => !off.has(feature) || project === PROJECT_WITH_ALL;
