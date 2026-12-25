import { readFileSync } from 'node:fs';
import { failureText } from '../../shared/errors/failure';
import { factsIn, type DoorFacts } from './door-protocol';
import { runGhHelper } from './helper-gh';
import { runGit } from './helper-git';
import { runRemote } from './helper-remote';
import { realGit } from './real-git';

// The one program behind `git`, `gh` and git's remote helper on the path of an agent in the sandbox. Run as
// `node agent-helper-cli-entry.js <the door's folder> <which> <words>` by the scripts door.ts writes.
const [door, which, ...words] = process.argv.slice(2);

async function run(): Promise<number> {
  const facts = JSON.parse(readFileSync(factsIn(door), 'utf8')) as DoorFacts;
  if (which === 'gh') return runGhHelper(door, facts, words);
  return which === 'git' ? runGit(door, facts, words) : runRemote(door, words, realGit(facts.git, []));
}

// Whoever read this has enough: git closes its helper's output once there is nothing to push.
process.stdout.on('error', () => process.exit(which === 'remote' ? 0 : 1));
run().then((code) => process.exit(code), (error: unknown) => {
  process.stderr.write(`${which === 'gh' ? 'gh' : 'git'}: ${failureText(error)}\n`);
  process.exit(1);
});
