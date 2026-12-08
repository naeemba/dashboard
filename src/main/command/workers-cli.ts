import type { Settings } from '../../shared/settings/settings';
import { readFlagMap } from './flags';

// The `workers` noun: what the sessions a main starts run on, kept in settings.json (workers). This
// file holds the decisions; workers-program.ts the file and the terminal.

export const WORKERS_USAGE = `workers — what the sessions a main starts run on, kept in settings.json

  workers                       print workers.model, workers.effort and workers.everyModel
  workers --model <name>        what a worker runs on when its start names no --model: a name or an
                                alias, such as fable; none clears it, back to Claude Code's own
  workers --effort <level>      the same for --effort: low, medium, high, xhigh, max, or none
  workers --every-model <name>  every worker, review round and resume a main starts runs on this
                                model, past a typed pane start --model, and so does each subagent
                                it starts, past an Agent call's model and an agent's own
  workers --every-model none    clear it: each stage starts on its own default again; a worker
                                started under it resumes on it, and pane model switches one

The three go in one call or apart. Read at each start, so the next one takes a change with no
restart; a session already running keeps its model. A Claude you open by hand is left on Claude Code's own. A typed skill or command whose
frontmatter names a model still runs that turn on it. Needs no app.`;

// Each flag as typed, the last of a repeated one, left out when not given.
export type WorkersWrite = { everyModel?: string; model?: string; effort?: string };

export type WorkersCommand =
  | { kind: 'read' }
  | { kind: 'write'; write: WorkersWrite }
  | { kind: 'refused'; message: string };

// The words after `workers`, `--help` already answered by the router. Each value as typed:
// settings.every-model and settings.worker-defaults are the one check of them.
export function parseWorkersCommand(commandArguments: readonly string[]): WorkersCommand {
  const read = readFlagMap(commandArguments, ['every-model', 'model', 'effort']);
  if ('message' in read) return { kind: 'refused', message: `${read.message}\n\n${WORKERS_USAGE}` };
  if (read.positional.length > 0) return { kind: 'refused', message: `not a flag: ${read.positional[0]}\n\n${WORKERS_USAGE}` };
  if (read.flags.size === 0) return { kind: 'read' };
  const { flags } = read;
  return { kind: 'write', write: { everyModel: flags.get('every-model'), model: flags.get('model'), effort: flags.get('effort') } };
}

export function workersLines(workers: Settings['workers']): string {
  return [
    `model: ${workers.model ?? 'none: Claude Code\'s own'}`,
    `effort: ${workers.effort ?? 'none: Claude Code\'s own'}`,
    `every model: ${workers.everyModel ?? 'none: each stage runs on its own default'}`,
  ].join('\n');
}
