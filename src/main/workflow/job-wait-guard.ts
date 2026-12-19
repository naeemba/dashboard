// The part of `board guard --jobs` that keeps a job's answer whole where it is waited on
// (jobs-decision-15): `job run --wait` is never piped or run in the background, and a workflow
// subagent never registers through the job_run tool, whose result goes to the session that started it.

import { hookRefusal, pipelines, simpleCommands, textField, withoutHeredocBodies, wordsOf } from './hook-answer';
import { LONGEST_BASH_MS, parseJobCommand } from '../jobs/job-cli';
import { REDIRECT_AMPERSAND, registerLine } from './heavy-runs';

// The dashboard MCP server's job_run tool (command/mcp-tools.ts), spelled out so this hook's bundle
// does not load the server's whole tool table on every call; the test holds the two together.
export const JOB_RUN_TOOL = 'mcp__dashboard__job_run';

// The `job run` a simple command's words hold from `at`, the `job` word, read as the job command reads
// them; null for none.
export function jobRunAt(words: readonly string[], at: number): { command: string; wait: boolean } | null {
  if (words[at] !== 'job' || words[at + 1] !== 'run') return null;
  const parsed = parseJobCommand(words.slice(at + 1));
  return parsed.ok && parsed.command.verb === 'run' ? parsed.command : null;
}

// Whether a simple command is `job run --wait`.
function waitsOnJob(part: string): boolean {
  const words = wordsOf(part);
  return jobRunAt(words, words.findIndex((word, index) => word === 'job' && words[index + 1] === 'run'))?.wait === true;
}

// Whether `job run --wait` on this line feeds a pipe: `| tail -25` cut the verdict off the answer. A
// redirect's `&` (`2>&1`) is dropped first, as the split cuts there.
const pipedWait = (command: string) => pipelines(command.replace(REDIRECT_AMPERSAND, ''))
  .some((pipeline) => simpleCommands(pipeline).slice(0, -1).some(waitsOnJob));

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
  // A heredoc's body is text, never a command: a commit message quoting a piped wait is not one.
  const command = withoutHeredocBodies(textField(toolInput, 'command'));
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
