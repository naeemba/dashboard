import { cardById } from '../../shared/board/board';
import { filtered, frictionListText } from '../../shared/friction/friction-list';
import { entryId, triageState, withHandled, withLink } from '../../shared/friction/friction-triage';
import { appUserDataFolder } from '../command/app-address';
import { isManagerHomeDirectory, peekBoard, projectRoot } from '../board/board-store';
import { wholeId } from '../board/board-cli';
import { boardTarget } from '../board/board-target';
import { worktreeCheckoutOf } from '../board/linked-worktree';
import { projectNamedInFile } from '../projects/project-named';
import { parseFeedbackCommand, type FeedbackCommand } from './feedback-cli';
import { paneContext, readFriction, recordFriction } from './friction-log';
import { changeTriage, readTriage } from './friction-triage-store';

// The whole of `dashboard feedback` outside feedback-cli.ts: the entry written with where it was sent
// from, the log read back, or an entry linked or ticked. Needs no running app: the files are the app's
// userData folder's.
export function runFeedbackProgram(words: readonly string[]): number {
  const parsed = parseFeedbackCommand(words);
  if (!parsed.ok) return fail(parsed.message);
  const userData = appUserDataFolder();
  const { command } = parsed;
  if (command.verb === 'list') {
    const triage = readTriage(userData);
    const entries = filtered(readFriction(userData), command.filter)
      .filter((entry) => !command.onlyNew || triageState(triage, entryId(entry)) === 'new');
    process.stdout.write(`${frictionListText(entries, triage, command.limit)}\n`);
    return 0;
  }
  if (command.verb === 'link' || command.verb === 'handled') return triage(userData, command);
  const draft = { ...paneContext(process.env, process.cwd()), level: command.level, kind: 'feedback' as const, text: command.text };
  if (!recordFriction(userData, draft)) return fail(`feedback not recorded: ${userData} could not be written`);
  process.stdout.write(`feedback recorded as ${command.level}; thank you\n`);
  return 0;
}

function fail(message: string): number {
  process.stderr.write(`${message}\n`);
  return 1;
}

// An entry id the log has, the card on the board `board` would use here (the checkout's, from one of
// its worktrees), then the triage file changed.
function triage(userData: string, command: Extract<FeedbackCommand, { verb: 'link' | 'handled' }>): number {
  if (!readFriction(userData).some((entry) => entryId(entry) === command.entry)) {
    return fail(`no entry ${command.entry} in the friction log; feedback list prints each one's id`);
  }
  if (command.verb === 'handled') {
    changeTriage(userData, (records) => withHandled(records, command.entry, new Date().toISOString()));
    process.stdout.write(`${command.entry} handled\n`);
    return 0;
  }
  const target = boardTarget(command.project === null ? [] : ['--project', command.project], process.cwd(), {
    isHome: isManagerHomeDirectory, projectRoot, named: projectNamedInFile,
  });
  if (!target.ok) return fail(target.message);
  const project = worktreeCheckoutOf(target.project) ?? target.project;
  const board = peekBoard(project);
  const card = board === null ? command.card : wholeId(board, command.card);
  if (typeof card !== 'string') return fail(card.message);
  const found = board === null ? undefined : cardById(board, card);
  if (found === undefined) return fail(`no card ${command.card} on the board of ${project}`);
  changeTriage(userData, (records) => withLink(records, command.entry, { id: card, project }));
  process.stdout.write(`${command.entry} linked to ${found.title}\n`);
  return 0;
}
