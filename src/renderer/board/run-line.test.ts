import { describe, expect, it } from 'vitest';
import { newColumn, type Board } from '../../shared/board/board';
import type { RunMark, RunProgress } from '../../shared/board/column-run';
import { runLine } from './run-line';

const board: Board = { columns: [newColumn('Doing', []), newColumn('QA', [], { type: 'in progress', instruction: '/qa' }), newColumn('Check', [], { type: 'in progress', instruction: '/check', pass: 'Nowhere' }), newColumn('Ship', [], { type: 'in progress', instruction: '/ship', working: 'qa' })] };
const [DOING, QA, CHECK] = [0, 1, 2];
const mark = (ended: RunMark['ended'], column = 'QA'): RunMark => ({ column, ended, reason: 'the reason', since: 1 });
const on = (stage: RunProgress['stage'], reason = ''): RunProgress => ({ column: 'QA', stage, reason });
const line = (over: Partial<Parameters<typeof runLine>[2]>, column = QA) => runLine(board, column, { mark: undefined, progress: undefined, isAsking: false, isProjectBoard: true, ...over }, { read: 'I', again: 'Shift+R' });

describe('runLine', () => {
  it.each([
    [on('queued'), 'QA waits for a place'],
    [on('queued', '4 running'), 'QA waits for a place: 4 running'],
    [on('held', 'its files are not committed'), 'QA waits: its files are not committed'],
    [on('starting'), 'QA is starting'],
    [on('working'), 'QA is at work'],
  ])('says what a run that is on does, and offers no other: %j', (progress, text) => {
    expect(line({ progress })).toEqual({ look: 'on', text, offer: null });
  });

  it('says that a run at work waits for you while its agent asks in its pane, and not of one still queued', () => {
    expect(line({ progress: on('working'), isAsking: true })).toEqual({ look: 'waits', text: expect.stringContaining('waits for you'), offer: null });
    expect(line({ progress: on('queued'), isAsking: true })).toMatchObject({ look: 'on' });
  });

  it('shows what waits for you over the run in the queue, offering to read the instruction or to run again', () => {
    expect(line({ mark: mark('instruction to read'), progress: on('held', 'unread') })).toMatchObject({ look: 'waits', offer: { does: 'read', text: 'Read it (I)' } });
    for (const ended of ['failed', 'no result', 'not started', 'start by hand', 'failed twice', 'too many runs'] as const) {
      expect(line({ mark: mark(ended) })).toMatchObject({ look: 'waits', offer: { does: 'again', text: 'Run QA again (Shift+R)' } });
    }
    expect(line({ mark: mark('passed') })).toMatchObject({ look: 'passed', offer: { does: 'again', text: 'Run QA again (Shift+R)' } });
  });

  it('offers no run while the agent of this one waits for its answer, but one of the column the card was moved on to', () => {
    expect(line({ mark: mark('question') })).toMatchObject({ look: 'waits', offer: null });
    expect(line({ mark: mark('question', 'Doing') })).toMatchObject({ offer: { does: 'again', text: 'Run QA again (Shift+R)' } });
  });

  it('offers no run of the column a card sits in while the run it is on asks', () => {
    expect(line({ mark: mark('question', 'Ship') })).toMatchObject({ look: 'waits', offer: null });
  });

  it('offers no run of a column that has one queued under the question of another', () => {
    expect(line({ mark: mark('question', 'Doing'), progress: on('queued') })).toEqual({ look: 'waits', text: 'Doing asks you: the reason', offer: null });
    expect(line({ mark: mark('failed'), progress: { ...on('working'), column: 'Doing' } })).toMatchObject({ offer: { does: 'again' } });
  });

  it('offers nothing on a board that is no project\'s own', () => {
    expect(line({ isProjectBoard: false })).toBeNull();
  });

  it('only offers the run of a card with none, and is not there in a column that runs nothing', () => {
    expect(line({})).toEqual({ look: 'none', text: '', offer: { does: 'again', text: 'Run QA (Shift+R)' } });
    expect(line({}, DOING)).toBeNull();
    expect(line({}, CHECK)).toBeNull();
    expect(line({ mark: mark('question') }, DOING)).toMatchObject({ offer: null });
  });
});
