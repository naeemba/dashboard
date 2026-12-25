import { failureText } from '../../shared/errors/failure';
import type { OpenPullRequest } from '../board/merge-request';
import { paneRow, type PaneStatus } from './status-lines';

// How a worker's stop or stall notice reaches main carrying the worker's `pane status` line, so main
// learns where the worker stands, and its pull request's number and CI, without asking pane list and
// gh pr list after the notice (session-requests.ts). Only a card's pane has a pull request to ask the
// forge for; any other pane's notice is told at once.

export type RowNoticePorts = {
  // The notice written down before the forge is asked, so a quit while it answers loses nothing
  // (docs/messages): the id it is told and taken back by.
  draft(text: string): string;
  // Queues the draft in main's session, as `text` says it now, answering the id `withdraw` takes it
  // back by.
  tell(draft: string, text: string): string;
  withdraw(messageId: string): void;
  // The project's open pull requests, asked only for a card's pane. Throws when the forge cannot answer.
  openPullRequests(): Promise<readonly OpenPullRequest[]>;
};

// What a draft says of the card's pull request, and what main reads if the app quit before it was told.
const NOT_ASKED = 'the forge was not asked yet';
export const draftRow = (pane: Omit<PaneStatus, 'report'>): string => paneRow(pane, NOT_ASKED);

// Answers a way to take the notice back: before the forge answers, it is never told. `draft` is the one
// already written for it, when one is.
export function tellWithRow(ports: RowNoticePorts, pane: Omit<PaneStatus, 'report'>, text: (row: string) => string, draft = ports.draft(text(draftRow(pane)))): () => void {
  const say = (pulls: readonly OpenPullRequest[] | string) => ports.tell(draft, text(paneRow(pane, pulls)));
  let messageId = draft;
  if (pane.card === undefined) {
    messageId = say([]);
    return () => ports.withdraw(messageId);
  }
  let withdrawn = false;
  void ports.openPullRequests().catch((error: unknown) => failureText(error)).then((pulls) => {
    if (!withdrawn) messageId = say(pulls);
  });
  return () => {
    withdrawn = true;
    ports.withdraw(messageId);
  };
}
