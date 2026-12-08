// The part of `board guard --jobs` that keeps a job's answer whole where it is waited on
// (jobs-decision-15): `job run --wait` is never piped or run in the background, and a workflow
// subagent never registers through the job_run tool, whose result goes to the session that started it.

import { hookRefusal, pipelines, simpleCommands, textField, wordsOf } from './hook-answer';
import { LONGEST_BASH_MS } from '../jobs/job-cli';
import { MCP_SERVER_NAME } from '../command/mcp-tools';
import { registerLine } from './heavy-runs';

export const JOB_RUN_TOOL = `mcp__${MCP_SERVER_NAME}__job_run`;

// Whether a simple command is `job run --wait`, the flag among run's own before the command.
function waitsOnJob(part: string): boolean {
  const words = wordsOf(part);
  const at = words.findIndex((word, index) => word === 'job' && words[index + 1] === 'run');
  if (at === -1) return false;
  const flags = words.slice(at + 2);
  const end = flags.indexOf('--');
  return (end === -1 ? flags : flags.slice(0, end)).includes('--wait');
}

// A `2>&1` cuts nothing a pipe is read by: without it, its `&` would end the pipeline there.
const MERGED_OUTPUT = /\d*>&\d+/g;

// Whether `job run --wait` on this line feeds a pipe: `| tail -25` cut the verdict off the answer.
function pipedWait(command: string): boolean {
  return pipelines(command.replace(MERGED_OUTPUT, '')).some((pipeline) => {
    const parts = simpleCommands(pipeline);
    const at = parts.findIndex(waitsOnJob);
    return at !== -1 && at < parts.length - 1;
  });
}

const FOREGROUND = `in a call of its own, in the foreground with the Bash timeout at ${LONGEST_BASH_MS}`;

// The refusal, or undefined to let the call through. `subagent` when the call is a workflow subagent's.
export function jobWaitGuard(toolName: string, toolInput: unknown, subagent: boolean) {
  if (toolName === JOB_RUN_TOOL) {
    if (!subagent) return undefined;
    return hookRefusal('Nothing was registered: you are a subagent, and the job_run tool\'s result is typed into the'
      + ' session that started you, never into your turn, which cannot end to wait for it. Run'
      + ` ${registerLine(textField(toolInput, 'command') || '<command>', true)}`);
  }
  if (toolName !== 'Bash') return undefined;
  const command = textField(toolInput, 'command');
  if (!simpleCommands(command).some(waitsOnJob)) return undefined;
  if ((toolInput as { run_in_background?: unknown }).run_in_background === true) {
    return hookRefusal('Nothing ran: job run --wait waits in its call and prints the job\'s result there, which in the'
      + ` background lands in a file you would have to read. Run it ${FOREGROUND}.`);
  }
  if (pipedWait(command)) {
    return hookRefusal('Nothing ran: job run --wait already answers with only the end of the log, how the job ended its'
      + ' first and last line, and a pipe after it (`| tail`) can cut that off.'
      + ` Run it with nothing after it, ${FOREGROUND}.`);
  }
  return undefined;
}
