import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { failureText } from '../../shared/errors/failure';
import { isWorker, paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import type { Page } from '../app/page';
import type { ChatView } from '../chat/chat-view';
import { paneChips } from './comment-chips';
import { startsCommand } from './comment-message';
import { diffComments } from './comment-store';
import { unsentIn, type LineComment } from './line-comments';

type SenderPorts = {
  bridge: Pick<DashboardBridge, 'readChanges' | 'commentAgent' | 'sendComments'>;
  // A pane's message box: main's of the page, or a worker's screen's. Undefined for a worker in a terminal.
  boxOf(page: Page, pane: string): ChatView['box'] | undefined;
  // The keyboard to the pane the comments went to, on the terminals view.
  landed(page: Page, index: number): void;
  report(message: string): void;
  notice(message: string): void;
};

export type CommentSender = {
  // A comment just written or reworded on the page's diff, onto its agent's pane.
  copy(page: Page, comment: LineComment): void;
  // The send key: every comment waiting on the branch goes with what is in its agent's message box. Given
  // a pane, by the button beside its chips, those are the ones, whatever is checked out there now.
  send(page: Page, root: string, pane?: string): void;
};

// The comments on a branch's diff and the agent they are for (drawer-decision-16): the one at work in its
// folder, else the page's main. A Claude or agent screen sends its box itself, as Enter does, and the
// comments go with it (comment-chips.ts). A worker in a terminal is typed to.
export function commentSender(ports: SenderPorts): CommentSender {
  const agentFor = (page: Page, root: string): Promise<CommentAgent | Refused> =>
    ports.bridge.commentAgent(page.slot, root, terminalId(page.slot, page.focused));

  const nameOf = (agent: CommentAgent): string => paneLabel(paneFromId(agent.pane).index, agent.project);

  function place(page: Page, pane: string, { id, root, branch }: LineComment): void {
    const { path } = page.project;
    const isThere = isWorker(paneFromId(pane).index) || root === path;
    paneChips.place(id, pane, isThere ? { branch } : { branch, folder: root.startsWith(`${path}/`) ? root.slice(path.length + 1) : root });
  }

  async function putOn(page: Page, comment: LineComment): Promise<void> {
    const agent = await agentFor(page, comment.root);
    // By name: one half typed is kept as the person goes to another project, where "here" is that one.
    if ('refused' in agent) return ports.notice(`The comment waits in ${page.project.name}'s changes: ${agent.refused}`);
    place(page, agent.pane, comment);
    // On this page its chip is seen.
    if (agent.project !== undefined) ports.notice(`Comment added to ${nameOf(agent)}, to go with your next message`);
  }

  async function waitingOn(root: string): Promise<LineComment[]> {
    const changes = await ports.bridge.readChanges(root);
    return changes === null ? [] : unsentIn(diffComments.all(), root, changes.branch).filter(paneChips.isWaiting);
  }

  async function sendWaiting(page: Page, root: string, pane?: string): Promise<void> {
    const waiting = pane === undefined ? await waitingOn(root) : paneChips.on(pane);
    if (waiting.length === 0) return ports.notice('No comment is waiting to be sent');
    const agent = await agentFor(page, root);
    if ('refused' in agent) return ports.report(`The comments were not sent: ${agent.refused}`);
    for (const comment of waiting) place(page, agent.pane, comment);
    const said = (): void => ports.notice(`Comments sent to ${nameOf(agent)}`);
    const box = ports.boxOf(page, agent.pane);
    if (box === undefined) {
      const message = paneChips.leave(agent.pane, '', waiting);
      const sent = await ports.bridge.sendComments(page.slot, root, message.text, terminalId(page.slot, page.focused))
        .catch((error: unknown) => ({ refused: failureText(error) }));
      message.settled(!('refused' in sent));
      if ('refused' in sent) return ports.report(`The comments were not sent: ${sent.refused}`);
      said();
    } else {
      if (startsCommand(box.text())) return ports.report(`The comments were not sent: ${nameOf(agent)}'s message box holds a command. Send or clear it first`);
      // The screen may yet refuse it, and says so itself.
      paneChips.onceSent(agent.pane, said);
      box.submit();
    }
    const { slot, index } = paneFromId(agent.pane);
    if (slot === page.slot) ports.landed(page, index);
  }

  const sending = new Set<string>();
  return {
    copy(page, comment) {
      putOn(page, comment).catch((error: unknown) => ports.report(`The comment was not added to its agent: ${failureText(error)}`));
    },
    send(page, root, pane) {
      // The key pressed twice sends once.
      if (sending.has(root)) return;
      sending.add(root);
      sendWaiting(page, root, pane)
        .catch((error: unknown) => ports.report(`The comments were not sent: ${failureText(error)}`))
        .finally(() => sending.delete(root));
    },
  };
}
