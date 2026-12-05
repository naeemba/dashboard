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

// Entry ids the log has, every one, the card on the board `board` would use here, then the triage file
// changed for each, a line each: triage of a long list is one call, and a typo in one changes none.
// From a worktree, its checkout's board even when the worktree has a committed copy of its own, which
// `board` would read: the link must name the board the app watches, not a copy deleted after merge.
export function feedbackTriage(
  command: Extract<FeedbackCommand, { verb: 'link' | 'handled' }>, ports: FeedbackTriagePorts,
): FeedbackTriageResult {
  const known = new Set(ports.entries().map(entryId));
  const unknown = command.entries.filter((entry) => !known.has(entry));
  if (unknown.length > 0) {
    return { ok: false, message: `no entry ${unknown.join(', ')} in the friction log, so nothing changed; feedback list prints each one's id` };
  }
  if (command.verb === 'handled') {
    const now = ports.now();
    ports.change((records) => command.entries.reduce((changed, entry) => withHandled(changed, entry, now), records));
    return { ok: true, line: command.entries.map((entry) => `${entry} handled`).join('\n') };
  }
  const target = ports.target(command.project);
  if (!target.ok) return target;
  const project = ports.checkoutOf(target.project) ?? target.project;
  const board = ports.peekBoard(project);
  if (board === null) return { ok: false, message: `the board of ${project} could not be read` };
  const at = findCard(board, command.card);
  if ('message' in at) return { ok: false, message: `${at.message} on the board of ${project}` };
  const found = cardAt(board, at)!;
  ports.change((records) => command.entries.reduce((changed, entry) => withLink(changed, entry, { id: found.id, project }), records));
  return { ok: true, line: command.entries.map((entry) => `${entry} linked to ${found.title}`).join('\n') };
}
