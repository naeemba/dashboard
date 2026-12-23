import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { turnsOf, type Turn } from './chat-turns';
import { doneReport } from '../../shared/workers/done-report';
import { heldNoticesText } from '../../shared/chat/held-notices';
import { noticesLine, OPENING_LESS, standingFor, summaryRows, turnKey, walkTo, workedLine } from './chat-summary';

const asked = (text: string, at?: number): ChatEntry => ({ kind: 'user', text, images: [], at });
const said = (text: string, at?: number): ChatEntry => ({ kind: 'text', text, at });
const notice = (text: string): ChatEntry => ({ kind: 'notice', text });
const call = (name: string, isError = false): ChatEntry =>
  ({ kind: 'tool', id: name, name, input: {}, result: { text: '', images: [], isError } });

const turns = (entries: ChatEntry[]): Turn[] => turnsOf(entries, []) as Turn[];
const shape = (entries: ChatEntry[], open: (turn: Turn) => boolean, noticesOpen: (first: ChatEntry) => boolean = () => false) =>
  summaryRows(entries, turns(entries), open, noticesOpen).map((row) => {
    if (row.kind === 'entry') return row.entry;
    return `${row.kind}${'open' in row && row.open ? ' open' : ''}`;
  });

describe('summaryRows', () => {
  const prompt = asked('land 12');
  const looking = said('Looking.');
  const bash = call('Bash');
  const landed = said('Landed.');
  const entries = [prompt, looking, bash, landed];

  it('folds a turn\'s work into one row between what you asked and main\'s last message', () => {
    expect(shape(entries, () => false)).toEqual([prompt, 'worked', landed]);
  });

  it('draws the work under its row once the turn is unfolded, closed by an end row before the reply', () => {
    expect(shape(entries, () => true)).toEqual([prompt, 'worked open', looking, bash, 'end', landed]);
  });

  it('marks only the unfolded turn\'s work as inside its box', () => {
    const inBox = summaryRows(entries, turns(entries), () => true, () => false)
      .flatMap((row) => (row.kind === 'entry' && row.work ? [row.entry] : []));
    expect(inBox).toEqual([looking, bash]);
  });

  it('ends the box after the last piece of work drawn, even when main\'s last message came before it', () => {
    expect(shape([prompt, looking, bash], () => true)).toEqual([prompt, looking, 'worked open', bash, 'end']);
  });

  it('gives a turn with no work no row', () => {
    expect(shape([prompt, landed], () => false)).toEqual([prompt, landed]);
  });

  it('puts the row where the work is when it comes after main\'s last message', () => {
    expect(shape([prompt, looking, bash], () => false)).toEqual([prompt, looking, 'worked']);
  });

  it('never folds the notice a turn ends on, so a cut-off turn does not read as finished', () => {
    const ended = notice('The session ended.');
    expect(shape([prompt, looking, bash, ended], () => false)).toEqual([prompt, looking, 'worked', ended]);
  });

  it('leaves out work the screen does not draw, and a turn with none drawn has no row', () => {
    const rows = (drawn: ChatEntry[]) => summaryRows(drawn, turns(entries), () => true, () => true).map((row) => (row.kind === 'entry' ? row.entry : row.kind));
    expect(rows([prompt, bash, landed])).toEqual([prompt, 'worked', bash, 'end', landed]);
    expect(rows([prompt, landed])).toEqual([prompt, landed]);
  });

  describe('notices that opened a turn together', () => {
    const held = notice(heldNoticesText(['review started on #12']));
    const report = notice(doneReport('api-terminal-2', '2:1', 'idle\tcard\tbranch\t/p', false, 'Opened #12.'));
    const woke = [held, report, bash, landed];

    it('folds them into one row before the turn\'s work', () => {
      expect(shape(woke, () => false)).toEqual(['notices', 'worked', landed]);
    });

    it('draws each notice under its row once the row is unfolded, named by its first notice', () => {
      expect(shape(woke, () => false, (first) => first === held)).toEqual(['notices open', held, report, 'worked', landed]);
    });

    it('leaves a lone notice as its own row', () => {
      expect(shape([report, bash, landed], () => false)).toEqual([report, 'worked', landed]);
    });
  });
});

describe('noticesLine', () => {
  it('counts the notices that arrived together', () => {
    expect(noticesLine([notice('a'), notice('b')])).toBe('2 notices arrived together');
  });
});

describe('turnKey', () => {
  it('names a turn by what opened it, and the turn before anything did by one key its work never changes', () => {
    expect(turnKey(turns([asked('go'), call('Bash'), said('Ok.')])[0])).toEqual(asked('go'));
    expect(turnKey(turns([call('Read'), said('Resumed.')])[0])).toBe(OPENING_LESS);
    expect(turnKey(turns([{ kind: 'tool', id: 'Read', name: 'Read', input: {}, result: null }, said('Resumed.')])[0])).toBe(OPENING_LESS);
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

  it('says a turn under way is working, for as long as it has run so far', () => {
    const [turn] = turns([asked('go', 0), call('Bash'), said('Looking.', 5_000)]);
    expect(workedLine(turn, 31_000)).toBe('working 31s · 1 tool');
  });
});

describe('walkTo', () => {
  it('goes up from none or a row off the screen to the last row, and down from there to none', () => {
    expect(walkTo(3, -1, -1)).toBe(2);
    expect(walkTo(3, -1, 1)).toBeNull();
    expect(walkTo(0, -1, -1)).toBeNull();
  });

  it('moves one row and stops at either end', () => {
    expect(walkTo(3, 1, -1)).toBe(0);
    expect(walkTo(3, 0, -1)).toBe(0);
    expect(walkTo(3, 2, 1)).toBe(2);
  });
});

describe('standingFor', () => {
  const stands = new Map([['folded', 'worked'], ['worked', 'first work']]);

  it('keeps a selection on screen, and moves one that folded away to its stand-in', () => {
    expect(standingFor('shown', ['shown', 'worked'], stands)).toBe('shown');
    expect(standingFor('folded', ['shown', 'worked'], stands)).toBe('worked');
  });

  it('leaves nothing selected when nothing stands for it', () => {
    expect(standingFor('gone', ['shown'], stands)).toBeNull();
    expect(standingFor(null, ['shown'], stands)).toBeNull();
  });
});
