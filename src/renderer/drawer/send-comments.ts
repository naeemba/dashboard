import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { failureText } from '../../shared/errors/failure';
import { isWorker, paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import type { Page } from '../app/page';
import type { WrittenBox } from '../chat/chat-prompt-view';
import {
  asEdited, commentEntry, entriesMessage, holdsEntry, numbered, replaceEntry, startsCommand, takenOff, withEntry, withoutEntry, type CommentEntry,
} from './comment-box';
import { diffComments } from './comment-store';
import { unsentIn, type LineComment } from './line-comments';

type SenderPorts = {
  bridge: Pick<DashboardBridge, 'readChanges' | 'commentAgent' | 'sendComments'>;
  // A pane's message box: main's of the page, or a worker's screen's. Undefined for a worker in a terminal.
  boxOf(page: Page, pane: string): WrittenBox | undefined;
  // The keyboard to the pane the comments went to, on the terminals view.
  landed(page: Page, index: number): void;
  report(message: string): void;
  notice(message: string): void;
};

export type CommentSender = {
  // A comment just written or reworded on the page's diff, into its agent's message box.
  copy(page: Page, comment: LineComment): void;
  // The send key: the waiting ones not copied yet go in, and the box is sent.
  send(page: Page, root: string): void;
};

// `isAway`: it left the box with the rest of the text and not in a message, by the stash key or a command.
type Copy = { comment: LineComment; box: WrittenBox; entry: CommentEntry; isAway: boolean };

const isIn = (text: string, { entry }: Copy): boolean => holdsEntry(text, entry);

// The comments on a branch's diff and the message box of the agent they are for (drawer-decision-16). Each
// is copied in as it is written, reworded there and taken out again with it. A comment is marked sent when
// a message with it in reaches the agent, whoever sent that.
//
// A worker in a terminal has no box the app can read or write, so its comments wait in the panel and the
// send key types them.
export function commentSender(ports: SenderPorts): CommentSender {
  // Which box each comment was copied into, and as what; and those in a message that went out, by whether
  // the agent has it yet.
  const copies = new Map<string, Copy>();
  const onTheWay = new Set<Copy>();
  let went: Copy[] = [];
  const watched = new WeakSet<WrittenBox>();
  const copiesIn = (box: WrittenBox): Copy[] => [...copies.values()].filter((copy) => copy.box === box);

  function watch(box: WrittenBox): void {
    if (watched.has(box)) return;
    watched.add(box);
    box.watch({
      emptied(text) {
        for (const copy of copiesIn(box)) if (isIn(text, copy)) copy.isAway = true;
      },
      left(text, taken) {
        const leaving = copiesIn(box).filter((copy) => isIn(text, copy));
        for (const copy of copiesIn(box)) if (leaving.includes(copy) || (!copy.isAway && !isIn(box.text(), copy))) copies.delete(copy.comment.id);
        for (const copy of leaving) onTheWay.add(copy);
        void taken.then((isTaken) => {
          for (const copy of leaving) {
            onTheWay.delete(copy);
            if (!isTaken && !copies.has(copy.comment.id)) copies.set(copy.comment.id, { ...copy, isAway: false });
          }
          if (!isTaken || leaving.length === 0) return;
          went.push(...leaving);
          diffComments.markSent(leaving.map(({ comment }) => comment));
        });
      },
      back(text) {
        const returned = went.filter((copy) => copy.box === box && isIn(text, copy));
        went = went.filter((copy) => !returned.includes(copy));
        for (const copy of returned) {
          if (!diffComments.all().some(({ id }) => id === copy.comment.id)) continue;
          copies.set(copy.comment.id, { ...copy, isAway: false });
          diffComments.put(copy.comment);
        }
      },
    });
  }

  function takeOut(id: string): void {
    const copy = copies.get(id);
    if (copy === undefined) return;
    copies.delete(id);
    const beside = copiesIn(copy.box).map(({ entry }) => entry);
    copy.box.edit((text) => withoutEntry(text, copy.entry, beside));
  }

  // The comment as it goes to this agent, with what the person changed of it in the box it is in now.
  function entryFor(page: Page, pane: string, comment: LineComment): CommentEntry {
    const at = isWorker(paneFromId(pane).index) || comment.root === page.project.path
      ? null : { branch: comment.branch, folder: comment.root.replace(`${page.project.path}/`, '') };
    const entry = commentEntry(comment, at);
    const was = copies.get(comment.id);
    return was?.comment.text === comment.text ? asEdited(was.box.text(), was.entry, entry) : entry;
  }

  function write(page: Page, pane: string, box: WrittenBox, comment: LineComment): void {
    watch(box);
    const made = entryFor(page, pane, comment);
    const was = copies.get(comment.id);
    const stands = was?.box === box && isIn(box.text(), was);
    if (!stands) takeOut(comment.id);
    const entry = stands ? { ...made, head: was.entry.head } : numbered(box.text(), made);
    box.edit((text) => (stands ? replaceEntry(text, entry) : withEntry(text, entry)));
    copies.set(comment.id, { comment, box, entry, isAway: false });
  }

  const agentFor = (page: Page, root: string): Promise<CommentAgent | Refused> =>
    ports.bridge.commentAgent(page.slot, root, terminalId(page.slot, page.focused));

  async function copyIn(page: Page, comment: LineComment): Promise<void> {
    const agent = await agentFor(page, comment.root);
    if ('refused' in agent) return ports.notice(`The comment waits here: ${agent.refused}`);
    const box = ports.boxOf(page, agent.pane);
    const name = paneLabel(paneFromId(agent.pane).index, agent.project);
    if (box === undefined) return ports.notice(`The comment waits here: ${name} is a terminal, with no message box to copy it into. S sends it`);
    if (startsCommand(box.text())) return ports.notice(`The comment waits here: ${name}'s message box holds a command`);
    write(page, agent.pane, box, comment);
    ports.notice(`Comment copied into ${name}'s message box`);
  }

  async function sendWaiting(page: Page, root: string): Promise<void> {
    const changes = await ports.bridge.readChanges(root);
    const going = new Set([...onTheWay].map(({ comment }) => `${comment.id} ${comment.text}`));
    const waiting = changes === null ? [] : unsentIn(diffComments.all(), root, changes.branch).filter(({ id, text }) => !going.has(`${id} ${text}`));
    if (waiting.length === 0) return ports.notice('No comment is waiting to be sent');
    let agent = await agentFor(page, root);
    if ('refused' in agent) return ports.report(`The comments were not sent: ${agent.refused}`);
    const { pane } = agent;
    const box = ports.boxOf(page, pane);
    if (box === undefined) {
      const message = entriesMessage(waiting.map((comment) => entryFor(page, pane, comment)));
      agent = await ports.bridge.sendComments(page.slot, root, message, terminalId(page.slot, page.focused));
      if ('refused' in agent) return ports.report(`The comments were not sent: ${agent.refused}`);
      for (const { id } of waiting) takeOut(id);
      diffComments.markSent(waiting);
    } else {
      if (startsCommand(box.text())) {
        return ports.report(`The comments were not sent: ${paneLabel(paneFromId(pane).index, agent.project)}'s message box holds a command. Send or clear it first`);
      }
      // One the person took out of the box by hand stays out, unless the box holds none of them any more.
      const text = box.text();
      const isInBox = ({ id }: LineComment): boolean => copiesIn(box).some((each) => each.comment.id === id && isIn(text, each));
      const isTakenOut = ({ id }: LineComment): boolean => copiesIn(box).some((each) => each.comment.id === id && !each.isAway);
      const holdsNone = !waiting.some(isInBox);
      for (const comment of waiting) if (!isInBox(comment) && (holdsNone || !isTakenOut(comment))) write(page, pane, box, comment);
      box.submit();
    }
    const { slot, index } = paneFromId(agent.pane);
    ports.notice(`Comments sent to ${paneLabel(index, agent.project)}`);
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
    const removed = takenOff(known, diffComments.all());
    known = diffComments.all();
    for (const { id } of removed) void next(() => takeOut(id), 'The comment is still in the message box');
  });

  const sending = new Set<string>();
  return {
    copy: (page, comment) => void next(() => copyIn(page, comment), 'The comment was not copied into the message box'),
    send(page, root) {
      // The key pressed twice sends once.
      if (sending.has(root)) return;
      sending.add(root);
      void next(() => sendWaiting(page, root), 'The comments were not sent').finally(() => sending.delete(root));
    },
  };
}
