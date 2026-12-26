import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openRecords } from '../records/open-records';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { temporaryFolder } from '../testing/temporary-folder';
import { agentStore } from './agent-store';
import { createSpool, SPOOL_VERSION, type SpoolHeader } from './spool';

const HEADER: SpoolHeader = { version: SPOOL_VERSION, session: 'one', agent: 'stand-in', project: '/work', role: 'main', folder: '/work', level: 'ask', model: null, effort: null, switches: FIRST_SWITCHES };
const PROTECTED = { isProtected: true as const, notes: [] };

function records() {
  const folder = temporaryFolder('agent-store-');
  const database = openRecords(path.join(folder, 'dashboard.sqlite'), () => undefined);
  const found: string[] = [];
  const heard: string[] = [];
  const follow = { said: (session: string, lines: { order: number }[]) => heard.push(`${session}: ${lines.map(({ order }) => order).join(' ')}`), interrupted: (session: string) => heard.push(`${session}: interrupted`) };
  return { store: agentStore(database, ({ session }, { title }) => found.push(`${session}: ${title}`), follow), found, heard, database, file: path.join(folder, 'one.jsonl') };
}

describe('the copying of a spool', () => {
  it('repeats nothing when the file is read again from its start', () => {
    const { store, database, file, heard } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    const place = store.copy(file);
    spool.append({ kind: 'event', session: 'theirs', record: { kind: 'state', state: 'running' } });
    store.copy(file, place);
    // As after a crash, which forgets the place.
    store.copy(file);
    spool.close();
    expect(store.lines('one', 0).map(({ order }) => order)).toEqual([1, 2]);
    expect(heard).toEqual(['one: 1', 'one: 2']);
    expect(store.session('one')).toMatchObject({ state: 'running', agentSession: 'theirs', copied: 2, protection: PROTECTED, model: null, effort: null, switches: FIRST_SWITCHES });
    database.close();
  });

  it('knows whether anything was said in a session', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    const place = store.copy(file);
    expect(store.isBegun('one')).toBe(false);
    spool.append({ kind: 'event', session: 'theirs', record: { kind: 'message', id: '1', who: 'agent', content: [{ type: 'text', text: 'Hi' }] } });
    store.copy(file, place);
    spool.close();
    expect(store.isBegun('one')).toBe(true);
    expect(store.isBegun('another')).toBe(false);
    database.close();
  });

  it('tells what the app found once, and not what the agent says by itself', () => {
    const { store, found, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'event', session: 'theirs', record: { kind: 'notice', severity: 'warning', title: 'A hook changed', by: 'app' } });
    spool.append({ kind: 'event', session: 'theirs', record: { kind: 'notice', severity: 'warning', title: 'Low on context' } });
    store.copy(file);
    store.copy(file);
    spool.close();
    expect(found).toEqual(['one: A hook changed']);
    database.close();
  });

  it('gives back the prompts of the project\'s sessions, without what a subagent was told', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    const person = (session: string, text: string) => spool.append({ kind: 'event', session, record: { kind: 'message', id: text, who: 'person', content: [{ type: 'image', data: 'x', mimeType: 'image/png' }, ...text.split('|').map((words) => ({ type: 'text' as const, text: words }))] } });
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    spool.append({ kind: 'event', session: 'theirs', record: { kind: 'message', id: 'picture', who: 'person', content: [{ type: 'image', data: 'x', mimeType: 'image/png' }] } });
    person('theirs', 'Fir|st');
    person('a subagent', 'Look for it');
    person('theirs', 'Second');
    spool.close();
    store.copy(file);
    expect(store.prompts('/work')).toEqual([['First', 'Second']]);
    expect(store.prompts('/elsewhere')).toEqual([]);
    database.close();
  });

  it('takes the model and the effort that the person picked', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    spool.append({ kind: 'chosen', model: 'large', effort: 'high' });
    spool.close();
    store.copy(file);
    expect(store.session('one')).toMatchObject({ state: 'idle', model: 'large', effort: 'high' });
    database.close();
  });

  it('takes the state of the session itself, not of a subagent', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    spool.append({ kind: 'event', session: 'child', record: { kind: 'state', state: 'running' } });
    store.copy(file);
    spool.close();
    expect(store.session('one')?.state).toBe('idle');
    database.close();
  });

  it('has how the last turn ended, until the agent is started again', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    const idle = (session: string, background?: { type: string; id: string }[]) => spool.append({ kind: 'event', session, record: { kind: 'state', state: 'idle', background } });
    const last = () => { store.copy(file); return store.lastState('one'); };
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    expect(last()).toBeUndefined();
    idle('theirs', [{ type: 'terminal', id: 't' }]);
    idle('a subagent');
    expect(last()).toEqual({ kind: 'state', state: 'idle', background: [{ type: 'terminal', id: 't' }] });
    expect([store.lastState('one', 1)?.state, store.lastState('one', 2)]).toEqual(['idle', undefined]);
    spool.append({ kind: 'opened', session: 'theirs', protection: PROTECTED });
    expect(last()).toBeUndefined();
    spool.close();
    database.close();
  });

  it('leaves a file of a newer version, and one that is no spool', () => {
    const { store, database, file } = records();
    writeFileSync(file, `${JSON.stringify({ ...HEADER, version: SPOOL_VERSION + 1 })}\n`);
    expect(() => store.copy(file)).toThrow('a newer Dashboard');
    writeFileSync(file, '{"order":1}\n');
    expect(() => store.copy(file)).toThrow('does not say whose');
    writeFileSync(file, '{"version":');
    expect(store.copy(file)).toBeUndefined();
    expect(store.sessions()).toEqual([]);
    database.close();
  });

  it('waits for no answer in a session its agent never opened', () => {
    const { store, database, file } = records();
    const spool = createSpool(file, HEADER, 0);
    spool.append({ kind: 'closed', reason: 'question' });
    spool.close();
    store.copy(file);
    expect(store.session('one')).toMatchObject({ state: 'closed', reason: 'question' });
    database.close();
  });

  it('interrupts what nobody holds, but for a question that waits', () => {
    const { store, database, file, heard } = records();
    for (const [session, reason] of [['held', null], ['lost', null], ['asks', 'question'], ['done', 'finished']] as const) {
      const own = `${file}.${session}`;
      const spool = createSpool(own, { ...HEADER, session }, 0);
      spool.append({ kind: 'opened', session, protection: PROTECTED });
      if (reason !== null) spool.append({ kind: 'closed', reason });
      store.copy(own);
      spool.close();
    }
    store.interruptOthers(['held']);
    expect(Object.fromEntries(store.sessions().map(({ id, state }) => [id, state]))).toEqual({ held: 'idle', lost: 'interrupted', asks: 'needs-you', done: 'closed' });
    expect(heard.at(-1)).toBe('lost: interrupted');
    database.close();
  });
});
