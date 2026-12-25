import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { paneFromId } from '../../shared/panes/terminals';
import { replaceFile } from '../app/replace-file';
import { HOOK_VERBS } from './session-cli';

// The last hook of each terminal worker that ran while no app was there to hear it. Its shell outlives the
// app in the pane host and its hooks run a command, which has nobody to tell; without this a worker that
// finished meanwhile came back at work, its main never told, and one woken meanwhile came back finished,
// for `pane landed` to close in the middle of its turn (workers-decision-27). A worker screen needs none:
// the screen host holds its hooks (screen-host-server.ts).
//
// One file for each pane, by project and number, since an id is only good for the run that gave it. Only
// the last: what a worker does now is what its last hook said.

const HOOKS_LEFT_FOLDER = 'hooks-left';

export function leaveHook(userData: string, commandArguments: readonly string[], projectPath: string | undefined): void {
  if (projectPath === undefined || !HOOK_VERBS.includes(commandArguments[0])) return;
  const { index } = paneFromId(commandArguments[1]);
  const name = createHash('sha256').update(`${index} ${projectPath}`).digest('hex');
  // It may hold the worker's whole last message, so only its owner reads it.
  replaceFile(path.join(userData, HOOKS_LEFT_FOLDER, `${name}.json`), JSON.stringify({ projectPath, index, args: commandArguments }), 0o600);
}

// The words of each hook left for the project's panes, by pane number, each file gone once read.
export function takeHooksLeft(userData: string, projectPath: string): ReadonlyMap<number, string[]> {
  const folder = path.join(userData, HOOKS_LEFT_FOLDER);
  const left = new Map<number, string[]>();
  for (const name of filesIn(folder)) {
    const file = path.join(folder, name);
    const hook = hookIn(file);
    if (hook?.projectPath !== projectPath) continue;
    left.set(hook.index, hook.args);
    rmSync(file, { force: true });
  }
  return left;
}

function filesIn(folder: string): string[] {
  try {
    return readdirSync(folder).filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
}

function hookIn(file: string): { projectPath: string; index: number; args: string[] } | null {
  try {
    const read: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!isRecord(read) || typeof read.projectPath !== 'string' || typeof read.index !== 'number') return null;
    const { projectPath, index, args } = read;
    return Array.isArray(args) && args.every((each) => typeof each === 'string') ? { projectPath, index, args } : null;
  } catch {
    return null;
  }
}
