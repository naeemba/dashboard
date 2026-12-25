import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { paneFromId } from '../../shared/panes/terminals';
import { hashed } from '../app/hashed';
import { readRecord } from '../app/record-file';
import { replaceFile } from '../app/replace-file';
import { HOOK_VERBS } from './session-cli';

// The last hook of each terminal worker that ran while no app was there to hear it: its shell outlives the
// app in the pane host, and the saved stop alone may be out of date (workers-decision-27). Of a worker
// screen only a failed turn's, the one hook of its that runs a command: the screen host holds the rest
// (screen-host-server.ts).
//
// One file for each pane, by project and number, since an id is only good for the run that gave it. Only
// the last: what a worker does now is what its last hook said.

// The hook's words and when it ran: one left by a single failed connection may be older than what the app
// heard since.
export type HookLeft = { args: string[]; at: number };

const HOOKS_LEFT_FOLDER = 'hooks-left';
const fileOf = (userData: string, projectPath: string, index: number) => path.join(userData, HOOKS_LEFT_FOLDER, `${hashed(`${index} ${projectPath}`, 32)}.json`);

export function leaveHook(userData: string, commandArguments: readonly string[], projectPath: string | undefined): void {
  if (projectPath === undefined || !HOOK_VERBS.includes(commandArguments[0])) return;
  const { index } = paneFromId(commandArguments[1]);
  // It may hold the worker's whole last message, so only its owner reads it.
  replaceFile(fileOf(userData, projectPath, index), JSON.stringify({ projectPath, index, args: commandArguments, at: Date.now() }), 0o600);
}

// The app heard a later hook of the pane's, so one left by a connection that failed before it is no news.
export function dropHookLeft(userData: string, projectPath: string, index: number): void {
  rmSync(fileOf(userData, projectPath, index), { force: true });
}

// The words of each hook left for the project's panes, by pane number, each file gone once read.
export function takeHooksLeft(userData: string, projectPath: string): ReadonlyMap<number, HookLeft> {
  const folder = path.join(userData, HOOKS_LEFT_FOLDER);
  const left = new Map<number, HookLeft>();
  for (const name of filesIn(folder)) {
    const file = path.join(folder, name);
    const hook = hookIn(file);
    if (hook?.projectPath !== projectPath) continue;
    left.set(hook.index, hook.left);
    rmSync(file, { force: true });
  }
  return left;
}

// None for a folder that does not read: a throw here would stop the project's panes coming back.
function filesIn(folder: string): string[] {
  try {
    return readdirSync(folder).filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
}

function hookIn(file: string): { projectPath: string; index: number; left: HookLeft } | null {
  const { projectPath, index, args, at } = readRecord(file);
  if (typeof projectPath !== 'string' || typeof index !== 'number' || typeof at !== 'number') return null;
  return Array.isArray(args) && args.every((each) => typeof each === 'string') ? { projectPath, index, left: { args, at } } : null;
}
