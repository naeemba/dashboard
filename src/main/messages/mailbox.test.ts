import { describe, expect, it } from 'vitest';
import type { ChatContent } from '../../shared/app/bridge';
import { heldNoticesText } from '../../shared/chat/held-notices';
import { MAYBE_REPEATED, MAYBE_REPEATED_SHORT } from '../../shared/chat/session-message';
import { copyAsKilled, testRecords } from '../testing/kept-state';
import { mailbox, type Hand } from './mailbox';
import { KEPT_DAYS, messageStore, type Address } from './message-store';
import { informationOnly } from './notice';

const API: Address = { project: '/work/api', place: 0 };
const WEB: Address = { project: '/work/web', place: 0 };
const WORKER: Address = { project: '/work/api', place: 2 };
const text = (said: string): ChatContent => [{ type: 'text', text: said }];

// The app over a records file: the sessions there are, and what each was given. `restart` is the app
// killed where it stands and opened again on what the file held.
function app(records = testRecords()) {
  const given: { to: Address; key: string; content: ChatContent }[] = [];
  const here = new Map<Address, 'queued' | 'given'>();
  const failures: unknown[] = [];
  let time = Date.parse('2026-12-25T00:00:00.000Z');
  const store = messageStore(records.database, (error) => { failures.push(error); }, () => time);
  const reach = (to: Address): Hand | null => {
    const at = [...here].find(([each]) => each.project === to.project && each.place === to.place);
    if (at === undefined) return null;
    return (key, content) => { given.push({ to: at[0], key, content }); return at[1]; };
  };
  return {
    mail: mailbox({ store, reach, sessionAt: () => undefined, dropped: () => undefined }), store, given, failures, records,
    opens: (at: Address, takes: 'queued' | 'given' = 'queued') => { here.set(at, takes); },
    closes: (at: Address) => { here.delete(at); },
    said: (to?: Address) => given.filter((each) => to === undefined || each.to === to).map(({ content }) => content.map((part) => (part.type === 'text' ? part.text : 'image')).join(' + ')),
    states: () => records.database.prepare('SELECT text, state FROM messages ORDER BY id').all().map((row) => `${row.text}: ${row.state}`),
    passes: (days: number) => { time += days * 24 * 60 * 60_000; },
    restart: () => app(testRecords(copyAsKilled(records.file))),
  };
}

// What a worker's session does as it starts after a restart it did not outlive.
function starts(at: Address, { mail, opens }: ReturnType<typeof app>): void {
  opens(at);
  mail.ended(at);
  mail.deliver(at);
}

describe('mailbox', () => {
  it('writes a message down before it is handed over, and marks it before and after', () => {
    const { mail, store, records, states } = app();
    const seen: string[][] = [];
    const watched = mailbox({ store, sessionAt: () => undefined, dropped: () => undefined, reach: () => () => { seen.push(states()); return 'queued'; } });
    const key = watched.send(API, 'the tests pass');
    expect(seen).toEqual([['the tests pass: handed']]);
    expect(records.database.prepare('SELECT sender_project, receiver_project, receiver_place, urgency FROM messages').all())
      .toEqual([{ sender_project: null, receiver_project: '/work/api', receiver_place: 0, urgency: 'wakes' }]);
    mail.taken(key);
    expect(states()).toEqual(['the tests pass: delivered']);
  });

  it('gives a message written before a quit to the session of the next launch, once and with no mark', () => {
    const before = app();
    before.mail.send(API, 'worker 2 is done');
    expect(before.given).toEqual([]);
    const after = before.restart();
    expect(after.mail.waiting(API)).toBe(true);
    starts(API, after);
    expect(after.said()).toEqual(['worker 2 is done']);
    after.mail.taken(after.given[0].key);
    const later = after.restart();
    starts(API, later);
    expect(later.given).toEqual([]);
  });

  // Handed over, and the app quit before the session said it had it: it may be in the conversation.
  it('gives a message handed over before a quit again, marked as maybe a repeat, under the key it had', () => {
    const before = app();
    before.opens(API);
    const key = before.mail.send(API, 'worker 2 is done');
    const after = before.restart();
    starts(API, after);
    expect(after.said()).toEqual([`worker 2 is done + ${MAYBE_REPEATED}`]);
    expect(after.given[0].key).toBe(key);
  });

  it('gives what waited in the order it was written, what was handed over before included', () => {
    const before = app();
    before.opens(API);
    before.mail.send(API, 'one');
    before.closes(API);
    before.mail.send(API, 'two');
    before.mail.send(API, 'three');
    const after = before.restart();
    starts(API, after);
    expect(after.said()).toEqual([`one + ${MAYBE_REPEATED}`, 'two', 'three']);
  });

  it('keeps two projects apart, through a restart too', () => {
    const before = app();
    before.opens(WEB);
    before.mail.send(API, 'for api', WEB);
    before.mail.send(WEB, 'for web', API);
    expect(before.said()).toEqual(['for web']);
    before.mail.taken(before.given[0].key);
    const after = before.restart();
    expect(after.mail.waiting(WEB)).toBe(false);
    starts(WEB, after);
    expect(after.given).toEqual([]);
    starts(API, after);
    expect(after.said(API)).toEqual(['for api']);
  });

  it('counts what was typed into a terminal as delivered, since a terminal says nothing', () => {
    const { mail, opens, states } = app();
    opens(WORKER, 'given');
    mail.send(WORKER, 'run the tests');
    expect(states()).toEqual(['run the tests: delivered']);
  });

  it('still gives a message the records would not take', () => {
    const { mail, opens, said, failures, records } = app();
    records.database.exec("CREATE TRIGGER full BEFORE INSERT ON messages BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    opens(API);
    mail.send(API, 'the tests pass');
    expect(said()).toEqual(['the tests pass']);
    expect(failures).toHaveLength(1);
  });

  it('forgets a worker that is gone, so the next one in its pane hears nothing of it', () => {
    const { mail, opens, said } = app();
    mail.send(WORKER, 'for the one before');
    mail.forget(WORKER);
    opens(WORKER);
    mail.deliver(WORKER);
    expect(said()).toEqual([]);
  });

  it('keeps what wakes the main of a project that closed, and drops its workers\' messages and the held notices', () => {
    const { mail, opens, said } = app();
    mail.send(API, 'the review found two bugs');
    mail.send(API, informationOnly('review started'));
    mail.send(WORKER, 'run the tests');
    mail.send(WEB, 'other project');
    mail.projectClosed(API.project);
    expect(mail.waiting(WORKER)).toBe(false);
    opens(API);
    mail.deliver(API);
    expect(said()).toEqual(['the review found two bugs']);
    expect(mail.waiting(WEB)).toBe(true);
  });

  it(`removes what was delivered or dropped ${KEPT_DAYS} days ago, never what still waits`, () => {
    const { mail, store, opens, states, passes } = app();
    opens(API, 'given');
    mail.send(API, 'delivered');
    mail.send(WEB, 'waits');
    passes(KEPT_DAYS - 1);
    store.prune();
    expect(states()).toHaveLength(2);
    passes(2);
    store.prune();
    expect(states()).toEqual(['waits: written']);
  });
});

describe('information-only notices', () => {
  const held = (...notices: string[]) => heldNoticesText(notices);

  it('wake nobody, and ride before the next message that does, once', () => {
    const { mail, opens, said } = app();
    opens(API);
    mail.send(API, informationOnly('review started'));
    mail.send(API, informationOnly('q1 started'));
    expect(said()).toEqual([]);
    mail.send(API, 'report');
    mail.send(API, 'next');
    expect(said()).toEqual([`${held('review started', 'q1 started')} + report`, 'next']);
  });

  it('ride before what you type, and past a slash command', () => {
    const { mail } = app();
    mail.send(API, informationOnly('review started'));
    expect(mail.carrying(API, 'p1', text('/compact'))).toEqual(text('/compact'));
    expect(mail.carrying(API, 'p2', text('hi'))).toEqual([...text(held('review started')), ...text('hi')]);
    expect(mail.carrying(API, 'p3', text('again'))).toEqual(text('again'));
  });

  it('come back after a restart, marked when the prompt they rode on was handed over', () => {
    const before = app();
    before.mail.send(API, informationOnly('review started'));
    before.mail.carrying(API, 'p1', text('hi'));
    before.mail.send(API, informationOnly('q1 started'));
    const after = before.restart();
    starts(API, after);
    expect(after.said()).toEqual([]);
    after.mail.send(API, 'report');
    expect(after.said()).toEqual([`${held(`review started${MAYBE_REPEATED_SHORT}`, 'q1 started')} + report`]);
  });

  it('wait again when the message they rode on is withdrawn, before anything held since', () => {
    const { mail, opens, said } = app();
    opens(API);
    mail.send(API, informationOnly('first'));
    const key = mail.send(API, 'report');
    mail.send(API, informationOnly('second'));
    mail.withdrawn('another');
    mail.withdrawn(key);
    mail.send(API, 'again');
    expect(said().at(-1)).toBe(`${held('first', 'second')} + again`);
  });
});

describe('drafts', () => {
  it('are told as they read when they are due, and not before', () => {
    const { mail, opens, said } = app();
    opens(API);
    const key = mail.draft(API, 'worker 2 stopped, pull request unknown');
    mail.send(API, 'something else');
    expect(mail.waiting(API)).toBe(false);
    expect(mail.sendDraft(API, key, 'worker 2 stopped, #5 open')).toBe(key);
    expect(said()).toEqual(['something else', 'worker 2 stopped, #5 open']);
  });

  // The report a worker gave ten seconds before the app quit, or while its main was mid-turn.
  it('go out as they were written after a quit that came before they were due', () => {
    const before = app();
    before.opens(API);
    before.mail.draft(API, 'worker 2 stopped');
    const after = before.restart();
    starts(API, after);
    expect(after.said()).toEqual(['worker 2 stopped']);
  });

  it('are never told once taken back, and cannot be once told', () => {
    const { mail, opens, said } = app();
    opens(API);
    const read = mail.draft(API, 'read already');
    expect(mail.dropDraft(read)).toBe(true);
    const told = mail.draft(API, 'told');
    mail.sendDraft(API, told, 'told');
    expect(mail.dropDraft(told)).toBe(false);
    expect(said()).toEqual(['told']);
  });

  // The forge answers after the project closed, or after it closed and opened again.
  it.each([true, false])('reach a receiver whose project closed meanwhile (opened again before they are due: %s)', (openedFirst) => {
    const { mail, opens, said } = app();
    const key = mail.draft(API, 'worker 2 stopped');
    mail.projectClosed(API.project);
    if (openedFirst) opens(API);
    mail.sendDraft(API, key, 'worker 2 stopped, #5 open');
    if (!openedFirst) opens(API);
    mail.deliver(API);
    expect(said()).toEqual(['worker 2 stopped, #5 open']);
  });
});
