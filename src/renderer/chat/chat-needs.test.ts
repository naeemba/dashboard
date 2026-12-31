import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import type { Need } from '../../shared/manager/needs-you';
import { foldedParts, heldPick, needsRows, seenRows } from './chat-needs';

const asked = (text: string): ChatEntry => ({ kind: 'user', text, images: [] });
const said = (text: string): ChatEntry => ({ kind: 'text', text, at: 500 });
const need = (index: number, subject: string): Need =>
  ({ kind: 'asking', slot: 1, project: 'api', projectPath: '/api', subject, since: 100, target: { kind: 'pane', index } });
const onCard = (kind: 'review' | 'failed', cardId: string, pullRequest?: Need['pullRequest']): Need => ({
  ...need(2, cardId), kind, pullRequest,
  target: kind === 'review' ? { kind: 'card', cardId } : { kind: 'pull-request', cardId, url: `https://github.com/o/r/pull/${cardId}`, pane: null },
});

const failedJob = (id: string, isWorkers: boolean): Need =>
  ({ ...need(2, 'pnpm test'), kind: 'job', isWorkers, target: { kind: 'job', id, log: `/logs/${id}.log`, pane: null } });

const DECIDE = said('Both work.\n\n**Decision:** merge now or wait?\n- now\n- wait');
const texts = (entries: ChatEntry[]) => needsRows(null, entries, []).map((row) => row.text);

describe('needsRows', () => {
  it('has no rows, so no strip, when nothing needs you', () => {
    expect(needsRows(null, [asked('land 12'), said('Landed.')], [])).toEqual([]);
  });

  it('lists the project\'s items with no question and no decision, each going to its own place', () => {
    const items = [need(2, 'terminal 2'), need(3, 'terminal 3')];
    const rows = needsRows(null, [said('Landed.')], items);
    expect(rows.map((row) => [row.text, row.target])).toEqual([['terminal 2', items[0]], ['terminal 3', items[1]]]);
    expect(new Set(rows.map((row) => row.key)).size).toBe(2);
  });

  it('puts main\'s question first, then its decision, then the items', () => {
    const item = need(2, 'terminal 2');
    expect(needsRows('Which branch?', [asked('land 12'), DECIDE], [item]).map((row) => [row.text, row.target])).toEqual([
      ['Which branch?', 'question'],
      ['merge now or wait?', { reply: 1 }],
      ['terminal 2', item],
    ]);
  });

  it('lists main\'s question once, though it is an item of the project\'s too', () => {
    const rows = needsRows('Which branch?', [], [need(0, 'main')]);
    expect(rows.map((row) => [row.text, row.since])).toEqual([['Which branch?', 100]]);
  });

  it('gives main\'s question no age when the project\'s items do not have it yet', () => {
    expect(needsRows('Which branch?', [], []).map((row) => row.since)).toEqual([0]);
  });

  it('keeps an item about main that is not its question', () => {
    const memory: Need = { ...need(0, 'main'), kind: 'memory' };
    expect(needsRows('Which branch?', [], [need(0, 'main'), memory]).map((row) => row.target)).toEqual(['question', memory]);
  });

  it('carries the whole decision block, options included', () => {
    expect(needsRows(null, [DECIDE], [])[0].said).toMatch(/merge now or wait\?\n- now\n- wait$/);
  });

  it.each(['Decision: merge?', '**Decision**: merge?', 'Done.\n\nDecision:\nmerge?'])('reads the decision in %j', (text) => {
    expect(texts([said(text)])).toEqual(['merge?']);
  });

  it('takes prose about a decision for no decision', () => {
    expect(texts([said('The Decision: line is gone.\nDecision made, it is merged.')])).toEqual([]);
  });

  it('drops the decision once you answer or main says something else', () => {
    expect(texts([DECIDE, asked('now')])).toEqual([]);
    expect(texts([DECIDE, said('Merged.')])).toEqual([]);
  });

  it('lists Review cards and failed jobs under To check, a red Review card once, with the age of its failed checks and going to them', () => {
    const red = onCard('review', 'red', 'failed');
    const redChecks = { ...onCard('failed', 'red'), since: 400 };
    const ready = onCard('review', 'ready', 'mergeable');
    const unknown = onCard('review', 'unknown');
    const job = failedJob('j1', false);
    const doing = onCard('failed', 'doing');
    expect(needsRows(null, [], [redChecks, red, ready, unknown, job, doing]).map((row) => [row.heading, row.text, row.label, row.since, row.target])).toEqual([
      ['Needs you', 'doing', 'checks failed', 100, doing],
      ['To check', 'ready', 'ready to merge', 100, ready],
      ['To check', 'unknown', 'in Review', 100, unknown],
      ['To check', 'pnpm test', 'job failed', 100, job],
      ['To check', 'red', 'checks failed', 400, redChecks],
    ]);
  });

  it('leaves out a failed job of a worker\'s and keeps any other', () => {
    const others = failedJob('others', false);
    expect(needsRows(null, [], [failedJob('workers', true), others]).map((row) => row.target)).toEqual([others]);
  });

  it('ends with the count of workers, only while there is another row', () => {
    expect(needsRows(null, [], [onCard('review', 'a')], '2 workers').map((row) => [row.heading, row.text, row.target]).slice(1))
      .toEqual([['Running', '2 workers', 'workers']]);
    expect(needsRows(null, [], [], '2 workers')).toEqual([]);
  });
});

describe('the folded strip', () => {
  const NONE: ReadonlySet<string> = new Set();
  const first = need(2, 'terminal 2');
  const second = need(3, 'terminal 3');
  const isLit = (rows: ReturnType<typeof needsRows>, seen: ReadonlySet<string>) => foldedParts(rows, seen).some((part) => part.isLit);

  it('counts what needs you and what is to check, then says what runs', () => {
    const texts = (items: Need[], workers?: string) => foldedParts(needsRows(null, [], items, workers), NONE).map((part) => part.text);
    expect(texts([first, second, onCard('review', 'a')], '2 workers')).toEqual(['2 need you', '1 to check', '2 workers']);
    expect(texts([first])).toEqual(['1 needs you']);
    expect(texts([onCard('review', 'a')])).toEqual(['1 to check']);
  });

  it('lights only "needs you", for a row that came while it was folded, until it is opened or the row goes', () => {
    const before = needsRows(null, [], [first]);
    const seen = seenRows(before, NONE, false);
    expect(isLit(before, seen)).toBe(false);

    const after = needsRows(null, [], [first, second, onCard('review', 'a')], '2 workers');
    const stillSeen = seenRows(after, seen, true);
    expect(foldedParts(after, stillSeen).map((part) => part.isLit)).toEqual([true, false, false]);
    expect(isLit(after, seenRows(after, stillSeen, false))).toBe(false);
    expect(isLit(before, seenRows(before, stillSeen, true))).toBe(false);
  });

  it('stays dark for a new row to check', () => {
    const rows = needsRows(null, [], [onCard('review', 'a')]);
    expect(isLit(rows, seenRows(rows, NONE, true))).toBe(false);
  });

  it('lights for another question of main\'s, and for a row that went and came back', () => {
    const seen = seenRows(needsRows('Which branch?', [], []), NONE, false);
    const another = needsRows('Merge now?', [], []);
    expect(isLit(another, seenRows(another, seen, true))).toBe(true);

    const back = needsRows('Which branch?', [], []);
    expect(isLit(back, seenRows(back, seenRows([], seen, true), true))).toBe(true);
  });
});

describe('heldPick', () => {
  it('keeps the picked row while it is listed', () => {
    expect(heldPick(['a', 'b'], ['new', 'a', 'b'], 'b')).toBe('b');
  });

  it('moves to the row that took the place of one that went, or to the last', () => {
    expect(heldPick(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
    expect(heldPick(['a', 'b', 'c'], ['a', 'b'], 'c')).toBe('b');
  });

  it('picks nothing when nothing was picked or nothing is left', () => {
    expect(heldPick(['a'], ['a'], null)).toBeNull();
    expect(heldPick(['a'], [], 'a')).toBeNull();
  });
});
