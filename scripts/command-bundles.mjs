// Whether the built command bundles can run under plain node, which is how every `dashboard`, `board`,
// `session` and create-task call runs them, with no electron to load. 2.69.0 shipped all of them
// requiring electron (through an import of browser-page.ts) and every call failed. Asked by
// scripts/rebuild.sh before it installs and by CI after it builds, through command-bundles-step.mjs.

export const isCommandBundle = (name) => name.endsWith('-cli-entry.js');

// Why these bundles cannot ship, or '' when they can. `bundles` is every command bundle built, each
// `{ name, text }`. None at all is a build that went wrong, never a pass.
export function commandBundlesRefusal(bundles) {
  if (bundles.length === 0) return 'no *-cli-entry.js command bundle was built';
  const needElectron = bundles.filter(({ text }) => text.includes('require("electron")')).map(({ name }) => name);
  if (needElectron.length === 0) return '';
  return `require("electron"), which plain node cannot load, in ${needElectron.join(', ')}`;
}
