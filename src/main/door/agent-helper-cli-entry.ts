import { readFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';
import { failureText } from '../../shared/errors/failure';
import { put } from './closed-files';
import { factsIn, type DoorFacts } from './door-protocol';
import { runForgeHelper } from './helper-forge';
import { runGit } from './helper-git';
import { runLfs } from './helper-lfs';
import { runHttp, runSsh } from './helper-remote';
import { realGit } from './real-git';

// The one program behind `git`, `gh`, `glab` and what git starts for a connection, for an agent in the sandbox. Run as
// `node agent-helper-cli-entry.js <the door's folder> <which> <words>` by the scripts door.ts writes.
const [door, which, ...words] = process.argv.slice(2);

// Closed files put right after an update, by the app and in the update's own sandbox: `door` is the working
// folder. An agent that runs it does only what it may do anyway.
async function putThem(folder: string): Promise<number> {
  const wrong = JSON.parse(await text(process.stdin)) as { name: string; found: { mode: string; text: string } | null }[];
  let code = 0;
  for (const { name, found } of wrong) {
    // Each by itself: one that cannot be written must not keep the next one wrong.
    try {
      put(folder, name, found && { mode: found.mode, text: Buffer.from(found.text, 'base64') });
    } catch (error: unknown) {
      process.stderr.write(`${name}: ${failureText(error)}\n`);
      code = 1;
    }
  }
  return code;
}

async function run(): Promise<number> {
  if (which === 'put') return putThem(door);
  const facts = JSON.parse(readFileSync(factsIn(door), 'utf8')) as DoorFacts;
  if (which === 'gh' || which === 'glab') return runForgeHelper(which, door, facts, words);
  if (which === 'ssh') return runSsh(door, words, realGit(facts.git, []));
  if (which === 'lfs') return runLfs(door, realGit(facts.git, []));
  return which === 'git' ? runGit(door, facts, words) : runHttp(door, facts, words, realGit(facts.git, []));
}

// Whoever read this has enough: git closes its helper's output once there is nothing to push.
process.stdout.on('error', () => process.exit(which === 'http' || which === 'ssh' ? 0 : 1));
run().then((code) => process.exit(code), (error: unknown) => {
  process.stderr.write(`${which === 'gh' || which === 'glab' ? which : 'git'}: ${failureText(error)}\n`);
  process.exit(1);
});
