import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { eventWriter } from './events';
import { openRecords } from './open-records';

const opened = () => openRecords(path.join(temporaryFolder('events-'), 'dashboard.sqlite'), (message) => { throw new Error(message); });
const move = { kind: 'card.moved', project: '/work/shop', card: 'a', detail: { from: 'Todo', to: 'Doing', by: 'app' } } as const;

describe('eventWriter', () => {
  it('keeps what happened, when, and to which card', () => {
    const database = opened();
    const before = new Date().toISOString();
    eventWriter(database, (error) => { throw error; })(move);
    const [row] = database.prepare('SELECT * FROM events').all();
    expect(row).toMatchObject({ kind: 'card.moved', project: '/work/shop', card: 'a' });
    expect(JSON.parse(String(row.detail))).toEqual(move.detail);
    expect(String(row.time) >= before && String(row.time) <= new Date().toISOString()).toBe(true);
    database.close();
  });

  it('reports an event it could not write and throws nothing at the thing that happened', () => {
    const database = opened();
    const failed: unknown[] = [];
    const write = eventWriter(database, (error) => failed.push(error));
    database.close();
    write(move);
    expect(failed).toHaveLength(1);
  });
});

describe('the events table', () => {
  it('is only added to', () => {
    const database = opened();
    eventWriter(database, (error) => { throw error; })(move);
    expect(() => database.exec("UPDATE events SET card = 'b'")).toThrow('events are only added to');
    expect(() => database.exec('DELETE FROM events')).toThrow('events are only added to');
    expect(database.prepare('SELECT card FROM events').all()).toMatchObject([{ card: 'a' }]);
    database.close();
  });
});
