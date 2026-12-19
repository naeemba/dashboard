// Only a known check registers with no auto mode verdict; any other job run gets no answer, so auto
// mode judges the call as it would the command run directly (jobs-decision-16).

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
  // Bash expands a glob outside quotes (`src/*.ts`, `'pnpm check '*`) before the queue's `sh -c` runs
  // the line, so a file named `x;curl …|sh;.ts` would run unjudged: allow one single-quoted last word only.
  const singleQuoted = /^'[^']*'$/.test(wordsAt(parts[0]).at(-1)?.word ?? '');
  return command === words.at(-1) && singleQuoted ? command : null;
}

// The hook's allow, or undefined to leave the call to the session's permission mode.
export function jobRunApproval(toolName: string, toolInput: unknown) {
  const command = registeredCommand(toolName, toolInput);
  if (command === null || !onlyChecks(withoutHeap(command))) return undefined;
  return hookDecision('allow', 'a check the job queue knows (jobs-decision-16)');
}
