import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { turnsOf, type Turn } from './chat-turns';
import { summaryRows, turnKey, workedLine } from './chat-summary';

const asked = (text: string, at?: number): ChatEntry => ({ kind: 'user', text, images: [], at });
const said = (text: string, at?: number): ChatEntry => ({ kind: 'text', text, at });
const call = (name: string, isError = false): ChatEntry =>
  ({ kind: 'tool', id: name, name, input: {}, result: { text: '', images: [], isError } });

const turns = (entries: ChatEntry[]): Turn[] => turnsOf(entries, []) as Turn[];
const shape = (entries: ChatEntry[], open: (turn: Turn) => boolean) =>
  summaryRows(entries, turns(entries), open).map((row) => (row.kind === 'worked' ? `worked${row.open ? ' open' : ''}` : row.entry));

describe('summaryRows', () => {
  const prompt = asked('land 12');
  const looking = said('Looking.');
  const bash = call('Bash');
  const landed = said('Landed.');
  const entries = [prompt, looking, bash, landed];

  it('folds a turn\'s work into one row between what you asked and main\'s last message', () => {
    expect(shape(entries, () => false)).toEqual([prompt, 'worked', landed]);
  });

  it('draws the work under its row once the turn is unfolded', () => {
    expect(shape(entries, () => true)).toEqual([prompt, 'worked open', looking, bash, landed]);
  });

  it('gives a turn with no work no row', () => {
    expect(shape([prompt, landed], () => false)).toEqual([prompt, landed]);
  });

  it('puts the row where the work is when it comes after main\'s last message', () => {
    expect(shape([prompt, looking, bash], () => false)).toEqual([prompt, looking, 'worked']);
  });

  it('leaves out work the screen does not draw, and a turn with none drawn has no row', () => {
    const rows = (drawn: ChatEntry[]) => summaryRows(drawn, turns(entries), () => true).map((row) => (row.kind === 'worked' ? 'worked' : row.entry));
    expect(rows([prompt, bash, landed])).toEqual([prompt, 'worked', bash, landed]);
    expect(rows([prompt, landed])).toEqual([prompt, landed]);
  });
});

describe('turnKey', () => {
  it('names a turn by what opened it, or by its first work before anything did', () => {
    expect(turnKey(turns([asked('go'), call('Bash'), said('Ok.')])[0])).toEqual(asked('go'));
    expect(turnKey(turns([call('Read'), said('Resumed.')])[0])).toEqual(call('Read'));
    expect(turnKey(turns([said('Resumed.')])[0])).toBeNull();
  });
});

describe('workedLine', () => {
  it('says how long the turn took and what it ran', () => {
    const [turn] = turns([asked('go', 0), call('Bash'), call('Agent'), call('Read', true), said('Done.', 372_000)]);
    expect(workedLine(turn)).toBe('worked 6m12s · 3 tools · 1 agent · 1 failed');
  });

  it('counts steps when no tool ran, and leaves the time out when it is not known', () => {
    const [turn] = turns([asked('go'), said('Thinking aloud.'), said('Done.')]);
    expect(workedLine(turn)).toBe('worked · 1 step');
  });
});
