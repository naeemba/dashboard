import type { DashboardBridge, OpenProjects } from '../../shared/app/bridge';
import { commentsMessage, unsentIn } from './line-comments';
import { failureText } from '../../shared/errors/failure';
import { paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import { confirmOverlay } from '../app/overlay';
import type { Page } from '../app/page';
import { diffComments } from './comment-store';

type SenderPorts = {
  bridge: Pick<DashboardBridge, 'readChanges' | 'sendComments'>;
  // The keyboard to the worker the comments went to, on the terminals view. `open` when it was started for them.
  landed(page: Page, index: number, open: OpenProjects | null): void;
  report(message: string): void;
  notice(message: string): void;
};

// Every comment waiting on a branch, sent as one prompt to the agent at work in its folder, or, once
// asked, to a new one started there; marked sent only when main says they were typed. The person goes to
// that pane, to talk it through there.
export function commentSender(ports: SenderPorts): (page: Page, root: string) => void {
  const sending = new Set<string>();

  async function send(page: Page, root: string): Promise<void> {
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const changes = await ports.bridge.readChanges(root);
    const waiting = changes === null ? [] : unsentIn(diffComments.all(), root, changes.branch);
    if (changes === null || waiting.length === 0) return ports.notice('No comment is waiting to be sent');
    const text = commentsMessage(waiting, changes.base);
    const focused = terminalId(page.slot, page.focused);
    let reply = await ports.bridge.sendComments(page.slot, root, text, false, focused);
    if (!('refused' in reply) && reply.pane === null) {
      const count = waiting.length === 1 ? 'this comment' : `these ${waiting.length} comments`;
      const start = await confirmOverlay(
        `No agent is at work on ${changes.branch || root}. Start one there with ${count}?`, 'Enter starts it · Escape keeps the comments',
      );
      // The question took the keyboard: back to Explorer's filter or the diff, until a pane has it.
      back?.focus();
      if (!start) return;
      reply = await ports.bridge.sendComments(page.slot, root, text, true, focused);
    }
    if ('refused' in reply) return ports.report(`The comments were not sent: ${reply.refused}`);
    diffComments.markSent(waiting);
    if (reply.opened !== null) return ports.landed(page, reply.opened.index, reply.opened.open);
    if (reply.pane === null) return;
    const { slot, index } = paneFromId(reply.pane);
    ports.notice(`Comments sent to ${paneLabel(index, reply.project)}`);
    if (slot === page.slot) ports.landed(page, index, null);
  }

  return (page, root) => {
    // The key pressed twice sends once.
    if (sending.has(root)) return;
    sending.add(root);
    send(page, root)
      .catch((error: unknown) => ports.report(`The comments were not sent: ${failureText(error)}`))
      .finally(() => sending.delete(root));
  };
}
