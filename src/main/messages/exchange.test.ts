import { describe, expect, it } from 'vitest';
import { DEFAULT_EXCHANGE_LIMIT } from '../../shared/settings/settings';
import { testRecords } from '../testing/kept-state';
import { exchanges } from './exchange';
import { messageStore, type Address } from './message-store';

const API: Address = { project: '/work/api', place: 0 };
const WEB: Address = { project: '/work/web', place: 0 };
const WORKER: Address = { project: '/work/api', place: 2 };

function talk(limit = DEFAULT_EXCHANGE_LIMIT) {
  const store = messageStore(testRecords().database, (error) => { throw error; }, () => Date.now());
  const told: string[] = [];
  const names = new Map([[API, 'main-api'], [WEB, 'main-web'], [WORKER, 'api-terminal-2']]);
  const talks = exchanges({ store, limit: () => limit, nameOf: (at) => names.get(at) ?? '?', tellPerson: (text) => { told.push(text); } });
  let written = 0;
  const say = (from: Address | null, to: Address): string | null => {
    const refused = from === null ? null : talks.refusal(from, to);
    if (refused === null) store.write({ key: `m${++written}`, from, to, text: 'and you?', urgency: 'wakes' });
    return refused;
  };
  // The two answer each other, `count` messages in all.
  const answerEachOther = (one: Address, other: Address, count = limit) => {
    for (let sent = 0; sent < count; sent++) expect(sent % 2 === 0 ? say(one, other) : say(other, one)).toBeNull();
  };
  return { ...talks, say, answerEachOther, told, setLimit: (changed: number) => { limit = changed; } };
}

describe('two sessions answering each other', () => {
  it('are stopped at the limit set, either of them, and the person is told where to change it', () => {
    const { say, answerEachOther, told } = talk(4);
    answerEachOther(API, WEB);
    expect(say(API, WEB)).toContain('not sent: you and main-web are at the limit of 4 messages to each other');
    expect(say(WEB, API)).toContain('not sent: you and main-api are at the limit of 4 messages');
    expect(told[0]).toBe('main-api and main-web stopped after 4 messages (limit 4): write to either, or change the limit in Settings, Workers and jobs');
  });

  it('follow a changed limit at the next message', () => {
    const { say, answerEachOther, told, setLimit } = talk(4);
    answerEachOther(API, WEB);
    setLimit(6);
    answerEachOther(API, WEB, 2);
    expect(say(API, WEB)).toContain('the limit of 6 messages');
    setLimit(2);
    expect(say(API, WEB)).toContain('the limit of 2 messages');
    expect(told.at(-1)).toContain('stopped after 6 messages (limit 2)');
  });

  it('are never stopped with a limit of 0', () => {
    const { answerEachOther, told } = talk(0);
    answerEachOther(API, WEB, 3 * DEFAULT_EXCHANGE_LIMIT);
    expect(told).toEqual([]);
  });

  it('may still write to anybody else', () => {
    const { say, answerEachOther } = talk();
    answerEachOther(API, WEB);
    expect(say(API, WORKER)).toBeNull();
  });

  // A main that hands a worker one thing after another, whose reports are the app's own messages.
  it('are not stopped when only one of them writes', () => {
    const { say } = talk();
    for (let sent = 0; sent < 3 * DEFAULT_EXCHANGE_LIMIT; sent++) {
      expect(say(API, WORKER)).toBeNull();
      say(null, API);
    }
  });

  it.each([
    ['the person wrote to one of them', (talks: ReturnType<typeof talk>) => { talks.personSpoke(WEB); }],
    ['a card of one\'s project is done', (talks: ReturnType<typeof talk>) => { talks.cardDone(API.project); }],
    ['the one gave the other its report', (talks: ReturnType<typeof talk>) => { talks.reported(WEB, API); }],
  ])('start the count again once %s', (_what, happens) => {
    const talks = talk();
    talks.answerEachOther(API, WEB);
    happens(talks);
    talks.answerEachOther(API, WEB);
    expect(talks.say(API, WEB)).not.toBeNull();
  });

  it('stay stopped when it happens to somebody else', () => {
    const talks = talk();
    talks.answerEachOther(API, WEB);
    talks.personSpoke(WORKER);
    talks.cardDone('/work/shop');
    talks.reported(WORKER, API);
    expect(talks.say(API, WEB)).not.toBeNull();
  });
});
