import { commandTargetPorts } from '../board/command-target';
import { filtered, frictionListText, newEntries } from '../../shared/friction/friction-list';
import { appUserDataFolder } from '../command/app-address';
import { peekBoard } from '../board/board-store';
import { boardTarget } from '../board/board-target';
import { worktreeCheckoutOf } from '../board/linked-worktree';
import { LINE_VARIABLE } from '../line/line-words';
import { askRunningApp } from '../workers/session-socket';
import { FEEDBACK_REQUEST, parseFeedbackCommand } from './feedback-cli';
import { feedbackTriage } from './feedback-triage';
import { paneContext, readFriction, recordFriction } from './friction-log';
import { changeTriage, readTriage } from './friction-triage-store';

// The whole of `dashboard feedback` outside feedback-cli.ts: the entry written with where it was sent
// from, the log read back, or an entry linked or ticked. Needs no running app: the files are the app's
// userData folder's. The sandbox hides them, so an agent in it hands its entry to the app.
export function runFeedbackProgram(words: readonly string[]): number | Promise<number> {
  const parsed = parseFeedbackCommand(words);
  if (!parsed.ok) return fail(parsed.message);
  const { command } = parsed;
  if (process.env[LINE_VARIABLE] !== undefined) {
    return command.verb === 'send' ? askRunningApp([FEEDBACK_REQUEST, command.level, command.text]) : fail(`feedback ${command.verb} is not for an agent in the sandbox, which does not see the log`);
  }
  const userData = appUserDataFolder();
  if (command.verb === 'list') {
    const triage = readTriage(userData);
    const kept = filtered(readFriction(userData), command.filter);
    const entries = command.onlyNew ? newEntries(kept, triage) : kept;
    process.stdout.write(`${frictionListText(entries, triage, command.limit)}\n`);
    return 0;
  }
  if (command.verb === 'link' || command.verb === 'handled') {
    const result = feedbackTriage(command, {
      entries: () => readFriction(userData),
      target: (project) => boardTarget(project === null ? [] : ['--project', project], process.cwd(), commandTargetPorts()),
      checkoutOf: worktreeCheckoutOf,
      peekBoard,
      change: (change) => changeTriage(userData, change),
      now: () => new Date().toISOString(),
    });
    if (!result.ok) return fail(result.message);
    process.stdout.write(`${result.line}\n`);
    return 0;
  }
  const draft = { ...paneContext(process.env, process.cwd()), level: command.level, kind: 'feedback' as const, text: command.text };
  if (!recordFriction(userData, draft)) return fail(`feedback not recorded: ${userData} could not be written`);
  process.stdout.write(`feedback recorded as ${command.level}; thank you\n`);
  return 0;
}

function fail(message: string): number {
  process.stderr.write(`${message}\n`);
  return 1;
}
