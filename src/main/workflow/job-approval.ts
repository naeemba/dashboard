// Which job registrations run with no auto mode verdict (jobs-decision-16). The `--jobs` entry
// answers allow for a call that registers only a check the queue knows and its cd (onlyChecks): a lone
// `job run` line in Bash, or the job_run tool. Any other registration gets no answer here, so auto
// mode's review of the call, which sees the quoted command, decides it as it would the command run
// directly; the queue takes whatever that review lets through but a run that never ends.

import { simpleCommands, textField, wordsOf } from './hook-answer';
import { parseJobCommand } from '../jobs/job-cli';
import { onlyChecks, withoutHeap } from './heavy-runs';
import { JOB_RUN_TOOL } from './job-wait-guard';

// The words every prompt names the command by, with no other command on the line, so nothing but the
// registration rides on the allow.
const JOB_COMMAND = ['node', '$DASHBOARD_COMMAND', 'job'];

function registeredCommand(toolName: string, toolInput: unknown): string | null {
  if (toolName === JOB_RUN_TOOL) return textField(toolInput, 'command');
  if (toolName !== 'Bash') return null;
  const parts = simpleCommands(textField(toolInput, 'command').trim());
  if (parts.length !== 1) return null;
  const words = wordsOf(parts[0]);
  if (!JOB_COMMAND.every((word, index) => words[index] === word)) return null;
  const parsed = parseJobCommand(words.slice(JOB_COMMAND.length));
  return parsed.ok && parsed.command.verb === 'run' ? parsed.command.command : null;
}

// The hook's allow, or undefined to leave the call to the session's permission mode.
export function jobRunApproval(toolName: string, toolInput: unknown) {
  const command = registeredCommand(toolName, toolInput);
  if (command === null || !onlyChecks(withoutHeap(command))) return undefined;
  return { hookSpecificOutput: {
    hookEventName: 'PreToolUse' as const, permissionDecision: 'allow' as const,
    permissionDecisionReason: 'a check the job queue knows (jobs-decision-16)',
  } };
}
