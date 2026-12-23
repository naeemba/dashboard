import { describe, expect, it } from 'vitest';
import { rpmVersion, squirrelVersion } from './forge.package-versions';

describe('squirrelVersion', () => {
  it('sorts a stage\'s pre-releases right as text, once the maker has taken their dots out', () => {
    const versions = ['3.0.0-alpha.2', '3.0.0-alpha.9', '3.0.0-alpha.10', '3.0.0-beta.1'].map(squirrelVersion);
    expect(versions).toEqual(['3.0.0-alpha.02', '3.0.0-alpha.09', '3.0.0-alpha.10', '3.0.0-beta.01']);
    expect(versions.toSorted()).toEqual(versions);
  });
});

describe('rpmVersion', () => {
  it('marks a pre-release with the tilde rpm sorts before its release', () => {
    expect(rpmVersion('3.0.0-alpha.1')).toBe('3.0.0~alpha.1');
  });
});

it('leaves a stable version as it is', () => {
  for (const version of ['2.86.1', '3.0.0', '3.10.10']) expect([squirrelVersion(version), rpmVersion(version)]).toEqual([version, version]);
});
