import type { Settings } from '../../shared/settings/settings';
import { readFlagList } from './flags';

// The `workers` noun: what the sessions a main starts run on, kept in settings.json (workers). This
// file holds the decisions; workers-program.ts the file and the terminal.

export const WORKERS_USAGE = `workers — what the sessions a main starts run on, kept in settings.json

  workers                       print workers.model, workers.effort and workers.everyModel
  workers --every-model <name>  every worker, review round and resume a main starts runs on this
                                model, past a typed pane start --model, and so does each subagent
                                it starts, past an Agent call's model and an agent's own
  workers --every-model none    clear it: each stage starts on its own default again; a worker
                                started under it resumes on it, and pane model switches one

Read at each start, so the next one takes a change with no restart; a session already running keeps
its model. A Claude you open by hand is left on Claude Code's own. A typed skill or command whose
frontmatter names a model still runs that turn on it. Needs no app.`;

export type WorkersCommand =
  | { kind: 'read' }
  | { kind: 'every-model'; model: string }
  | { kind: 'refused'; message: string };

// The words after `workers`, `--help` already answered by the router. The model as typed:
// settings.every-model is the one check of it.
export function parseWorkersCommand(commandArguments: readonly string[]): WorkersCommand {
  const read = readFlagList(commandArguments, ['every-model']);
  if ('message' in read) return { kind: 'refused', message: `${read.message}\n\n${WORKERS_USAGE}` };
  const last = read.flags.at(-1);
  return last === undefined ? { kind: 'read' } : { kind: 'every-model', model: last[1] };
}

export function workersLines(workers: Settings['workers']): string {
  return [
    `model: ${workers.model ?? 'none: Claude Code\'s own'}`,
    `effort: ${workers.effort ?? 'none: Claude Code\'s own'}`,
    `every model: ${workers.everyModel ?? 'none: each stage runs on its own default'}`,
  ].join('\n');
}
