// Which job registrations run with no auto mode verdict (jobs-decision-16). The `--jobs` entry
// answers allow for a call that registers only a check the queue knows and its cd (onlyChecks): a lone
// `job run` line in Bash, or the job_run tool. Any other registration gets no answer here, so auto
// mode's review of the call, which sees the quoted command, decides it as it would the command run
// directly; the queue takes whatever that review lets through but a run that never ends.

import { hookDecision, simpleCommands, textField, wordsAt, wordsOf } from './hook-answer';
import { onlyChecks, withoutHeap } from './heavy-runs';
import { JOB_RUN_TOOL, jobRunAt } from './job-wait-guard';

// The words every prompt names the command by, with no other command on the line, so nothing but the
// registration rides on the allow.
const JOB_COMMAND = ['node', '$DASHBOARD_COMMAND', 'job'];

function registeredCommand(toolName: string, toolInput: unknown): string | null {
  if (toolName === JOB_RUN_TOOL) return textField(toolInput, 'command');
  const line = textField(toolInput, 'command').trim();
  // Every Bash call of every session passes here: most are no job run, and skip the split.
  if (toolName !== 'Bash' || !line.includes(' job ')) return null;
  const parts = simpleCommands(line);
  if (parts.length !== 1) return null;
  const words = wordsOf(parts[0]);
  if (!JOB_COMMAND.every((word, index) => words[index] === word)) return null;
  const command = jobRunAt(words, JOB_COMMAND.length - 1)?.command ?? null;
  // Bash expands an unquoted glob before `job` joins its words into the line `sh -c` runs, so
  // `npx eslint src/*.ts` read here could run a file named `x;curl …|sh;.ts`. Only a command passed as
  // one single-quoted word, as jobRunLine writes it, is what the queue receives: `'pnpm check '*` is one
  // word too, its glob outside the quotes.
  const afterRun = words.slice(JOB_COMMAND.length + 1);
  const commandWords = afterRun.length - afterRun.findIndex((word) => word !== '--wait' && word !== '--');
  const singleQuoted = /^'[^']*'$/.test(wordsAt(parts[0]).at(-1)?.word ?? '');
  return commandWords === 1 && singleQuoted ? command : null;
}

// The hook's allow, or undefined to leave the call to the session's permission mode.
export function jobRunApproval(toolName: string, toolInput: unknown) {
  const command = registeredCommand(toolName, toolInput);
  if (command === null || !onlyChecks(withoutHeap(command))) return undefined;
  return hookDecision('allow', 'a check the job queue knows (jobs-decision-16)');
}
