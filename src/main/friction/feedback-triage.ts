import { cardAt, type Board } from '../../shared/board/board';
import type { FrictionEntry } from '../../shared/friction/friction-entry';
import { entryId, withHandled, withLink, type TriageRecords } from '../../shared/friction/friction-triage';
import { findCard } from '../board/board-cli';
import type { BoardTarget } from '../board/board-target';
import type { FeedbackCommand } from './feedback-cli';

// `feedback link` and `feedback handled`, every file and folder behind a port so a test reaches each
// refusal; feedback-program.ts binds them to the real ones.
export type FeedbackTriagePorts = {
  entries(): readonly FrictionEntry[];
  // The project `board` would use from here, or with --project its name's.
  target(project: string | null): BoardTarget;
  // The checkout a linked worktree belongs to, undefined for any other folder.
  checkoutOf(folder: string): string | undefined;
  peekBoard(project: string): Board | null;
  change(change: (records: TriageRecords) => TriageRecords): void;
  now(): string;
};

export type FeedbackTriageResult = { ok: true; line: string } | { ok: false; message: string };

// An entry id the log has, the card on the board `board` would use here, then the triage file changed.
// From a worktree, its checkout's board even when the worktree has a committed copy of its own, which
// `board` would read: the link must name the board the app watches, not a copy deleted after merge.
export function feedbackTriage(
  command: Extract<FeedbackCommand, { verb: 'link' | 'handled' }>, ports: FeedbackTriagePorts,
): FeedbackTriageResult {
  if (!ports.entries().some((entry) => entryId(entry) === command.entry)) {
    return { ok: false, message: `no entry ${command.entry} in the friction log; feedback list prints each one's id` };
  }
  if (command.verb === 'handled') {
    ports.change((records) => withHandled(records, command.entry, ports.now()));
    return { ok: true, line: `${command.entry} handled` };
  }
  const target = ports.target(command.project);
  if (!target.ok) return target;
  const project = ports.checkoutOf(target.project) ?? target.project;
  const board = ports.peekBoard(project);
  if (board === null) return { ok: false, message: `the board of ${project} could not be read` };
  const at = findCard(board, command.card);
  if ('message' in at) return { ok: false, message: `${at.message} on the board of ${project}` };
  const found = cardAt(board, at)!;
  ports.change((records) => withLink(records, command.entry, { id: found.id, project }));
  return { ok: true, line: `${command.entry} linked to ${found.title}` };
}
