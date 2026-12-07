// The way into command-bundles.mjs for scripts/rebuild.sh and CI:
//   node scripts/command-bundles-step.mjs <the folder the bundles were built into, .vite/build>
// Prints the refusal and exits 1 when the bundles cannot ship.
/* global process, console */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { commandBundlesRefusal, isCommandBundle } from './command-bundles.mjs';

if (process.argv.length !== 3) {
  console.error('Usage: command-bundles-step.mjs <bundle folder>');
  process.exit(1);
}
const folder = process.argv[2];
const bundles = (existsSync(folder) ? readdirSync(folder) : [])
  .filter(isCommandBundle)
  .map((name) => ({ name, text: readFileSync(join(folder, name), 'utf8') }));
const refusal = commandBundlesRefusal(bundles);
if (refusal) {
  console.log(`${refusal} (${folder})`);
  process.exit(1);
}
