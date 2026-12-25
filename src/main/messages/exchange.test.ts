import { describe, expect, it } from 'vitest';
import { testRecords } from '../testing/kept-state';
import { EXCHANGE_LIMIT, exchanges } from './exchange';
import { messageStore, type Address } from './message-store';

const API: Address = { project: '/work/api', place: 0 };
const WEB: Address = { project: '/work/web', place: 0 };
const WORKER: Address = { project: '/work/api', place: 2 };

function talk() {
  const store = messageStore(testRecords().database, (error) => { throw error; }, () => Date.now());
  const told: string[] = [];
  const names = new Map([[API, 'main-api'], [WEB, 'main-web'], [WORKER, 'api-terminal-2']]);
  const talks = exchanges({ store, nameOf: (at) => names.get(at) ?? '?', tellPerson: (text) => { told.push(text); } });
  let written = 0;
  const say = (from: Address | null, to: Address): string | null => {
    const refused = from === null ? null : talks.refusal(from, to);
    if (refused === null) store.write({ key: `m${++written}`, from, to, text: 'and you?', urgency: 'wakes' });
    return refused;
  };
  // The two answer each other, `count` messages in all.
  const answerEachOther = (one: Address, other: Address, count = EXCHANGE_LIMIT) => {
    for (let sent = 0; sent < count; sent++) expect(sent % 2 === 0 ? say(one, other) : say(other, one)).toBeNull();
  };
  return { ...talks, say, answerEachOther, told };
}

describe('two sessions answering each other', () => {
  it('are stopped after 10 messages, either of them, and the person is told', () => {
    const { say, answerEachOther, told } = talk();
    expect(EXCHANGE_LIMIT).toBe(10);
    answerEachOther(API, WEB);
    expect(say(API, WEB)).toContain('not sent: you and main-web have sent each other 10 messages');
    expect(say(WEB, API)).toContain('not sent: you and main-api');
    expect(told[0]).toBe('main-api and main-web were stopped after 10 messages to each other: write to either one to let them go on');
  });

  it('may still write to anybody else', () => {
    const { say, answerEachOther } = talk();
    answerEachOther(API, WEB);
    expect(say(API, WORKER)).toBeNull();
  });

  // A main that hands a worker one thing after another, whose reports are the app's own messages.
  it('are not stopped when only one of them writes', () => {
    const { say } = talk();
    for (let sent = 0; sent < 3 * EXCHANGE_LIMIT; sent++) {
      expect(say(API, WORKER)).toBeNull();
      say(null, API);
    }
  });

  it.each([
    ['the person wrote to one of them', (talks: ReturnType<typeof talk>) => { talks.personSpoke(WEB); }],
    ['a card of one\'s project is done', (talks: ReturnType<typeof talk>) => { talks.cardDone(API.project); }],
    ['the one gave the other its report', (talks: ReturnType<typeof talk>) => { talks.reported(WEB, API); }],
  ])('go on for another 10 once %s', (_what, happens) => {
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
