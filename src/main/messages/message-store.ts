import type { DatabaseSync } from 'node:sqlite';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import { inTransaction } from '../records/state';

// The `messages` table (docs/messages): what the app or a session says to a session, from before it is
// handed over until it is known to have arrived. Only SQL here; what is handed over, when and how is
// mailbox.ts's.

// A session by where it sits, which a restart keeps: its project's folder and its place on that page,
// 0 for the project's main.
export type Address = { project: string; place: number };

// `wakes` starts a turn; `waits` rides along with the next prompt that does.
export type Urgency = 'wakes' | 'waits';

export type Message = { key: string; from: Address | null; to: Address; text: string; urgency: Urgency; fromSandbox?: boolean; writtenFor?: string };

// `writtenFor`: the session it was let through to, for one an agent in the sandbox wrote.
export type Outgoing = { key: string; text: string; repeated: boolean; writtenFor?: string };

// How long a delivered or dropped message is kept (messages-decision-5).
export const KEPT_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MessageStore = ReturnType<typeof messageStore>;

// A call that fails is told to `failed` and answers as if there were nothing there. `now` in ms.
export function messageStore(database: DatabaseSync, failed: (error: unknown) => void, now: () => number) {
  const TO = 'receiver_project = ? AND receiver_place = ?';
  // Both ways between two sessions: each address twice, the pair turned round the second time.
  const BETWEEN = `((sender_project = ? AND sender_place = ? AND ${TO}) OR (sender_project = ? AND sender_place = ? AND ${TO}))`;
  const pair = (one: Address, other: Address) => [
    one.project, one.place, other.project, other.place, other.project, other.place, one.project, one.place,
  ];
  const insert = database.prepare(`INSERT INTO messages
    (key, time, sender_project, sender_place, receiver_project, receiver_place, text, urgency, state, counted, from_sandbox, receiver_session)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'written', ?, ?, ?)`);
  const outgoing = database.prepare(`SELECT key, text, repeated, receiver_session FROM messages WHERE ${TO} AND state = 'written' AND urgency = ? ORDER BY id`);
  const revise = database.prepare("UPDATE messages SET text = ? WHERE key = ? AND state = 'written'");
  const hand = database.prepare("UPDATE messages SET state = 'handed', carrier = ? WHERE state = 'written' AND key IN (SELECT value FROM json_each(?))");
  const take = database.prepare("UPDATE messages SET state = 'delivered' WHERE carrier = ? AND state = 'handed'");
  const dropWritten = database.prepare("UPDATE messages SET state = 'dropped' WHERE key = ? AND state = 'written'");
  const dropCarrier = database.prepare("UPDATE messages SET state = 'dropped' WHERE key = ? AND state = 'handed'");
  const putBack = database.prepare("UPDATE messages SET state = 'written', carrier = NULL WHERE carrier = ? AND state = 'handed'");
  const refuse = database.prepare("UPDATE messages SET state = 'written', carrier = NULL, repeated = 1 WHERE carrier = ? AND state = 'handed'");
  const recover = database.prepare(`UPDATE messages SET state = 'written', carrier = NULL, repeated = 1 WHERE ${TO} AND state = 'handed'`);
  const recoverMains = database.prepare(`UPDATE messages SET state = 'written', carrier = NULL, repeated = 1 WHERE receiver_place = ${MAIN_INDEX} AND state = 'handed'`);
  const forget = database.prepare(`UPDATE messages SET state = 'dropped' WHERE ${TO} AND state IN ('written', 'handed')`);
  const dropFromSandbox = database.prepare(`UPDATE messages SET state = 'dropped' WHERE ${TO} AND state = 'written' AND from_sandbox = 1`);
  const closeProject = database.prepare(`UPDATE messages SET state = 'dropped' WHERE receiver_project = ? AND state IN ('written', 'handed')
    AND (receiver_place <> ${MAIN_INDEX} OR urgency = 'waits')`);
  const exchange = database.prepare(`SELECT count(*) AS sent, count(DISTINCT sender_project || char(0) || sender_place) AS senders FROM messages WHERE counted = 1 AND ${BETWEEN}`);
  const uncountBetween = database.prepare(`UPDATE messages SET counted = 0 WHERE counted = 1 AND ${BETWEEN}`);
  const uncountSession = database.prepare(`UPDATE messages SET counted = 0 WHERE counted = 1 AND ((sender_project = ? AND sender_place = ?) OR (${TO}))`);
  const uncountWorkers = database.prepare(`UPDATE messages SET counted = 0 WHERE counted = 1
    AND ((sender_project = ? AND sender_place <> ${MAIN_INDEX}) OR (receiver_project = ? AND receiver_place <> ${MAIN_INDEX}))`);
  const uncountProject = database.prepare('UPDATE messages SET counted = 0 WHERE counted = 1 AND (sender_project = ? OR receiver_project = ?)');
  const prune = database.prepare("DELETE FROM messages WHERE state IN ('delivered', 'dropped') AND time < ?");

  function attempt<T>(nothing: T, work: () => T): T {
    // The records close last in a quit, and a session's end is heard after that.
    if (!database.isOpen) return nothing;
    try {
      return work();
    } catch (error: unknown) {
      failed(error);
      return nothing;
    }
  }
  const changes = (work: () => { changes: number | bigint }) => attempt(false, () => Number(work().changes) > 0);
  const run = (work: () => unknown): void => attempt(undefined, () => { work(); });

  return {
    // Whether it was written: one that was not is still to be said, only not kept.
    write: ({ key, from, to, text, urgency, fromSandbox = false, writtenFor }: Message): boolean => changes(() => insert.run(
      key, new Date(now()).toISOString(), from?.project ?? null, from?.place ?? null, to.project, to.place, text, urgency, from === null ? 0 : 1, fromSandbox ? 1 : 0, writtenFor ?? null,
    )),
    // What was not given to the session there, oldest first.
    outgoing: (to: Address, urgency: Urgency): Outgoing[] => attempt([], () => outgoing.all(to.project, to.place, urgency)
      .map((row) => ({ key: String(row.key), text: String(row.text), repeated: row.repeated === 1, writtenFor: row.receiver_session === null ? undefined : String(row.receiver_session) }))),
    revise: (key: string, text: string): boolean => changes(() => revise.run(text, key)),
    // Whether an agent in the sandbox had written something for the session there that it was not given.
    dropFromSandbox: (to: Address): boolean => changes(() => dropFromSandbox.run(to.project, to.place)),
    // These go in the prompt `carrier`, from now until the session says it took it.
    hand: (carrier: string, keys: readonly string[]): void => run(() => hand.run(carrier, JSON.stringify(keys))),
    taken: (carrier: string): void => run(() => take.run(carrier)),
    dropWritten: (key: string): boolean => changes(() => dropWritten.run(key)),
    // The prompt was withdrawn: its own message is over, and what rode on it waits for the next.
    withdrawn(carrier: string): void {
      run(() => inTransaction(database, () => {
        dropCarrier.run(carrier);
        putBack.run(carrier);
      }));
    },
    // The session did not take the prompt, as far as it said: all of it waits again.
    refused: (carrier: string): void => run(() => refuse.run(carrier)),
    // The session there ended: what it did not say it took may or may not have arrived.
    recover: (to: Address): void => run(() => recover.run(to.project, to.place)),
    // The same for every main, whose sessions all end with the app.
    recoverMains: (): void => run(() => recoverMains.run()),
    // The worker there is gone: what was on its way to it, and what it and others sent each other, are
    // not the next one's.
    forget(at: Address): void {
      run(() => inTransaction(database, () => {
        forget.run(at.project, at.place);
        uncountSession.run(at.project, at.place, at.project, at.place);
      }));
    },
    // The project closed: its workers are gone, and what only rode along with its main's next message
    // goes too. What wakes its main stays, for when it opens again.
    closeProject(project: string): void {
      run(() => inTransaction(database, () => {
        closeProject.run(project);
        uncountWorkers.run(project, project);
      }));
    },
    // What two sessions sent each other since the last thing that ends an exchange, and by how many of the two.
    exchange: (one: Address, other: Address): { sent: number; senders: number } => attempt({ sent: 0, senders: 0 }, () => {
      const row = exchange.get(...pair(one, other));
      return { sent: Number(row?.sent ?? 0), senders: Number(row?.senders ?? 0) };
    }),
    uncountBetween: (one: Address, other: Address): void => run(() => uncountBetween.run(...pair(one, other))),
    uncountSession: (at: Address): void => run(() => uncountSession.run(at.project, at.place, at.project, at.place)),
    uncountProject: (project: string): void => run(() => uncountProject.run(project, project)),
    prune: (): void => run(() => prune.run(new Date(now() - KEPT_DAYS * DAY_MS).toISOString())),
  };
}
