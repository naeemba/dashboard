// The version two of the makers are given in place of package.json's, whose pre-releases their package
// managers would order wrong (workflow-decision-21). A stable version is the same in all of them.

// Squirrel's package version holds no second dot, so the maker turns alpha.10 into alpha10, which sorts
// before alpha2 as text: Windows would find nothing to update to from alpha.2 to alpha.10. Two digits
// sort right either way.
// ponytail: right up to 99 of a stage; a third digit when one gets there.
export function squirrelVersion(version: string): string {
  return version.replace(/(?<=-[a-z]+\.)\d$/, '0$&');
}

// rpm refuses a hyphen, and the maker's dot in its place makes 3.0.0.alpha.1 newer than 3.0.0. A tilde
// sorts before everything, as the .deb's already does.
export function rpmVersion(version: string): string {
  return version.replace('-', '~');
}
