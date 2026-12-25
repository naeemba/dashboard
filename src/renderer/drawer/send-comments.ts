import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { failureText } from '../../shared/errors/failure';
import { isWorker, paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import type { Page } from '../app/page';
import type { WrittenBox } from '../chat/chat-prompt-view';
import { commentChanges, commentEntry, commentsMessage, findEntry, replaceEntry, withEntry, withoutEntry, type CommentEntry } from './comment-box';
import { diffComments } from './comment-store';
import { unsentIn, type LineComment } from './line-comments';

type SenderPorts = {
  bridge: Pick<DashboardBridge, 'readChanges' | 'commentAgent' | 'sendComments'>;
  // The page in front, whose diff a comment was just written on.
  page(): Page | null;
  // A pane's message box: main's of the page, or a worker's screen's. Undefined for a worker in a terminal.
  boxOf(page: Page, pane: string): WrittenBox | undefined;
  // The keyboard to the pane the comments went to, on the terminals view.
  landed(page: Page, index: number): void;
  report(message: string): void;
  notice(message: string): void;
};

// `name` is what the pane the box is in is called.
type Copy = { comment: LineComment; box: WrittenBox; entry: CommentEntry; name: string };

// The comments on a branch's diff and the message box of the agent they are for (drawer-decision-16). Each
// is copied in as it is written, reworded there and taken out again with it. The function answered is the
// send key: the waiting ones not copied yet go in, and the box is sent. A comment is marked sent when a
// message with it in leaves the box, whoever sent that.
//
// A worker in a terminal has no box the app can read or write, so its comments wait in the panel and the
// send key types them.
export function commentSender(ports: SenderPorts): (page: Page, root: string) => void {
  // Which box each comment was copied into, and as what.
  const copies = new Map<string, Copy>();
  const heard = new WeakSet<WrittenBox>();
  const entriesBeside = (box: WrittenBox, id: string): CommentEntry[] =>
    [...copies.values()].filter((copy) => copy.box === box && copy.comment.id !== id).map(({ entry }) => entry);
  const isIn = (text: string, { box, comment, entry }: Copy): boolean => findEntry(text, entry, entriesBeside(box, comment.id)) !== null;

  const nameOf = (agent: CommentAgent): string => paneLabel(paneFromId(agent.pane).index, agent.project);
  const sentTo = (name: string): string => `Comments sent to ${name}`;

  function hear(box: WrittenBox): void {
    if (heard.has(box)) return;
    heard.add(box);
    box.onSent((text) => {
      const inBox = [...copies.values()].filter((copy) => copy.box === box);
      const went = inBox.filter((copy) => isIn(text, copy));
      const left = inBox.filter((copy) => !isIn(box.text(), copy));
      for (const { comment } of left) copies.delete(comment.id);
      if (went.length === 0) return;
      diffComments.markSent(went.map(({ comment }) => comment));
      ports.notice(sentTo(went[0].name));
    });
  }

  function takeOut(id: string): void {
    const copy = copies.get(id);
    if (copy === undefined) return;
    copy.box.edit((text) => withoutEntry(text, copy.entry, entriesBeside(copy.box, id)));
    copies.delete(id);
  }

  function write(page: Page, agent: CommentAgent, box: WrittenBox, comment: LineComment): void {
    hear(box);
    const at = isWorker(paneFromId(agent.pane).index) || comment.root === page.project.path ? null : { branch: comment.branch, folder: comment.root.replace(`${page.project.path}/`, '') };
    const entry = commentEntry(comment, at);
    const was = copies.get(comment.id);
    if (was?.box === box) box.edit((text) => replaceEntry(text, was.entry, entry, entriesBeside(box, comment.id)));
    else {
      takeOut(comment.id);
      box.edit((text) => withEntry(text, entry));
    }
    copies.set(comment.id, { comment, box, entry, name: nameOf(agent) });
  }

  const agentFor = (page: Page, root: string): Promise<CommentAgent | Refused> =>
    ports.bridge.commentAgent(page.slot, root, terminalId(page.slot, page.focused));

  // One reworded that no box can take now leaves the one it was in, or the send key would send its old words.
  function wait(comment: LineComment, why: string): void {
    takeOut(comment.id);
    ports.notice(`The comment waits here: ${why}`);
  }

  async function copyIn(page: Page, comment: LineComment): Promise<void> {
    const agent = await agentFor(page, comment.root);
    if ('refused' in agent) return wait(comment, agent.refused);
    const box = ports.boxOf(page, agent.pane);
    const name = nameOf(agent);
    if (box === undefined) return wait(comment, `${name} is a terminal, with no message box to copy it into. S sends it`);
    write(page, agent, box, comment);
    ports.notice(`Comment copied into ${name}'s message box`);
  }

  async function send(page: Page, root: string): Promise<void> {
    const changes = await ports.bridge.readChanges(root);
    const waiting = changes === null ? [] : unsentIn(diffComments.all(), root, changes.branch);
    if (waiting.length === 0) return ports.notice('No comment is waiting to be sent');
    let agent = await agentFor(page, root);
    if ('refused' in agent) return ports.report(`The comments were not sent: ${agent.refused}`);
    const box = ports.boxOf(page, agent.pane);
    if (box === undefined) {
      agent = await ports.bridge.sendComments(page.slot, root, commentsMessage(waiting), terminalId(page.slot, page.focused));
      if ('refused' in agent) return ports.report(`The comments were not sent: ${agent.refused}`);
      for (const { id } of waiting) takeOut(id);
      diffComments.markSent(waiting);
      ports.notice(sentTo(nameOf(agent)));
    } else {
      // One the person took out of the box by hand stays out, unless the box holds none of them any more:
      // it was emptied, by a restart or the stash key.
      const inBox = waiting.filter(({ id }) => copies.get(id)?.box === box);
      const isEmptied = !inBox.some(({ id }) => isIn(box.text(), copies.get(id) as Copy));
      for (const comment of isEmptied ? waiting : waiting.filter((each) => !inBox.includes(each))) write(page, agent, box, comment);
      // Said to be sent by `hear`, once a message with them in is out: the screen may refuse it, or run what
      // is in the box as a command.
      box.submit();
    }
    const { slot, index } = paneFromId(agent.pane);
    if (slot === page.slot) ports.landed(page, index);
  }

  // One step at a time, in the order they were asked: a comment deleted while its agent was being looked
  // up is copied in first and then taken out.
  let last: Promise<void> = Promise.resolve();
  const next = (step: () => Promise<void> | void, failed: string): Promise<void> => {
    last = last.then(step).catch((error: unknown) => ports.report(`${failed}: ${failureText(error)}`));
    return last;
  };

  let known = diffComments.all();
  diffComments.onChange(() => {
    const { written, removed } = commentChanges(known, diffComments.all());
    known = diffComments.all();
    const page = ports.page();
    for (const { id } of removed) void next(() => takeOut(id), 'The comment is still in the message box');
    if (page !== null) for (const comment of written) void next(() => copyIn(page, comment), 'The comment was not copied into the message box');
  });

  const sending = new Set<string>();
  return (page, root) => {
    // The key pressed twice sends once.
    if (sending.has(root)) return;
    sending.add(root);
    void next(() => send(page, root), 'The comments were not sent').finally(() => sending.delete(root));
  };
}
