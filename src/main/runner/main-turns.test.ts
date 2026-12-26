import { expect, it } from 'vitest';
import { mainTurns } from './main-turns';

function wired() {
  const calls: string[] = [];
  const heard = new Proxy({}, { get: (_target, name) => (...words: unknown[]) => { calls.push([String(name), ...words.map((word) => JSON.stringify(word) ?? '-')].join(' ')); } });
  const turns = mainTurns(() => heard as ReturnType<Parameters<typeof mainTurns>[0]>, (slot) => { calls.push(`spoke ${slot}`); });
  return { turns, calls };
}

it('passes on what a worker does as it is', () => {
  const { turns, calls } = wired();
  turns.notify('2:3', 'done', { background: 0, scheduled: 0 }, { lastMessage: 'Done' });
  turns.turnOver('2:3');
  turns.typedBefore('2:3', true);
  turns.atRest('2:3', { background: 1, scheduled: 0 }, 'Done');
  turns.ended('2:3', 'gone');
  expect(calls).toEqual(['notify "2:3" "done" {"background":0,"scheduled":0} {"lastMessage":"Done"}', 'turnOver "2:3"', 'typedBefore "2:3" true', 'atRest "2:3" {"background":1,"scheduled":0} "Done" -', 'ended "2:3" "gone"']);
});

it('holds the reports for a page\'s main from its turn\'s start to its end', () => {
  const { turns, calls } = wired();
  turns.notify('2:0', 'running', undefined, { promptSource: 'user' });
  turns.notify('2:0', 'done', { background: 1, scheduled: 0 });
  expect(calls).toEqual([
    'spoke 2', 'mainSigned 2 {"promptSource":"user"} -', 'mainTurn 2 true',
    'mainSigned 2 {} {"background":1,"scheduled":0}', 'mainTurn 2 false',
  ]);
});

it('takes a main\'s question for no silence of its agent, and holds the reports on', () => {
  const { turns, calls } = wired();
  turns.notify('2:0', 'blocked');
  expect(calls).toEqual(['turnOver "2:0"', 'mainTurn 2 true']);
});

it('ends the turn of a main that was stopped, that ended by itself or that begins anew', () => {
  const { turns, calls } = wired();
  turns.turnOver('2:0');
  turns.ended('2:0', 'gone');
  turns.atRest('2:0', { background: 0, scheduled: 0 }, '', true);
  turns.typedBefore('2:0', true);
  expect(calls).toEqual(['mainStopped 2 true', 'mainTurn 2 false', 'mainStopped 2 false', 'mainTurn 2 false', 'mainStopped 2 true', 'mainTurn 2 false']);
});
