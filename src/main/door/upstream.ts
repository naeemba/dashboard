import { closeSync, constants, lstatSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import type { DoorReply, DoorRequest } from './door-protocol';
import type { OutsideRepository } from './outside-repository';
import { answerOf } from './run-outside';

// Which remote branch a branch follows, written in the project's git config after `git push -u`. The config is
// closed to the agent, and git there says the branch is tracked and writes nothing.

const TRIES = 20;
const TRY_AGAIN_MS = 50;

// Git's own lock file keeps git out meanwhile. It is only a mark, and nothing is read from it or written to
// it: main may write in `.git`, and could put a link in its place.
async function whileLocked(file: string, change: () => Promise<void>): Promise<void> {
  const lock = `${file}.lock`;
  let held: number | undefined;
  for (let tried = 1; held === undefined; tried += 1) {
    try {
      held = openSync(lock, 'wx');
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || tried === TRIES) throw error;
      await pause(TRY_AGAIN_MS);
    }
  }
  try {
    await change();
  } finally {
    closeSync(held);
    rmSync(lock, { force: true });
  }
}

export async function recordUpstream(
  { branch, remote, onRemote }: Extract<DoorRequest, { type: 'upstream' }>, gitFolder: string, repository: OutsideRepository,
): Promise<DoorReply> {
  const { folder: cwd, environment, remotes } = repository;
  if (!remotes.includes(remote)) return { refused: `${remote} is no remote of this project` };
  for (const name of [branch, onRemote]) {
    const isName = await answerOf('git', ['check-ref-format', `refs/heads/${name}`], { cwd, environment }).then(() => true, () => false);
    if (!isName) return { refused: `${name} is no name of a branch` };
  }
  const file = path.join(gitFolder, 'config');
  if (!lstatSync(file).isFile()) return { refused: `${file} is not a plain file` };
  await whileLocked(file, async () => {
    const before = readFileSync(file);
    // In the repository made for this command, which no agent sees.
    const copy = path.join(cwd, 'project-config');
    writeFileSync(copy, before);
    for (const [key, value] of [['remote', remote], ['merge', `refs/heads/${onRemote}`]]) {
      await answerOf('git', ['config', '--file', copy, '--replace-all', `branch.${branch}.${key}`, value], { cwd, environment });
    }
    const after = readFileSync(copy);
    // Written into the file that is there, never moved into its place: a file closed by name opens for an
    // agent that runs once another one stands there.
    if (after.equals(before)) return;
    const config = openSync(file, constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW);
    try {
      writeFileSync(config, after);
    } finally {
      closeSync(config);
    }
  });
  return { code: 0 };
}
