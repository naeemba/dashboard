import { filtered, frictionListText } from '../../shared/friction/friction-list';
import { appUserDataFolder } from '../command/app-address';
import { parseFeedbackCommand } from './feedback-cli';
import { paneContext, readFriction, recordFriction } from './friction-log';

// The whole of `dashboard feedback` outside feedback-cli.ts: the entry written with where it was sent
// from, or the log read back. Needs no running app: the file is the app's userData folder's.
export function runFeedbackProgram(words: readonly string[]): number {
  const parsed = parseFeedbackCommand(words);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`);
    return 1;
  }
  const userData = appUserDataFolder();
  const { command } = parsed;
  if (command.verb === 'list') {
    process.stdout.write(`${frictionListText(filtered(readFriction(userData), command.filter), command.limit)}\n`);
    return 0;
  }
  const draft = { ...paneContext(process.env, process.cwd()), level: command.level, kind: 'feedback' as const, text: command.text };
  if (!recordFriction(userData, draft)) {
    process.stderr.write(`feedback not recorded: ${userData} could not be written\n`);
    return 1;
  }
  process.stdout.write(`feedback recorded as ${command.level}; thank you\n`);
  return 0;
}
