import { describe, expect, it } from 'vitest';
import { holdParts } from './hold-line';
import type { QueuedWorker, QueueStanding } from '../../shared/workers/worker-roster';

const entry = (id: string, waits: string | null = null): QueuedWorker => ({
  id, dispatcher: 1, project: 'acme', place: '1st', about: 'review of #12', title: 'review', waits,
});

const EMPTY: QueueStanding = { entries: [], held: null, heldBy: null };

describe('holdParts', () => {
  it('says nothing while nothing holds', () => {
    expect(holdParts(null, EMPTY)).toEqual([]);
    expect(holdParts(null, { entries: [entry('q1')], held: null, heldBy: null })).toEqual([]);
  });

  it('shows the usage limit even with nothing queued', () => {
    expect(holdParts('usage limit until 4:40pm', EMPTY)).toEqual(['usage limit until 4:40pm']);
  });

  it('counts the starts the budget holds and names it', () => {
    const standing: QueueStanding = { entries: [entry('q1'), entry('q2'), entry('q3')], held: '61% of week, over', heldBy: 'budget' };
    expect(holdParts(null, standing)).toEqual(['3 starts held: budget']);
  });

  it('names the total cap, and one start in the singular', () => {
    expect(holdParts(null, { entries: [entry('q1')], held: '3 running, the total cap is 3', heldBy: 'cap' })).toEqual(['1 start held: cap']);
  });

  it('leaves out a start waiting on a reason of its own', () => {
    const standing: QueueStanding = { entries: [entry('q1'), entry('q2', 'after "Login"')], held: '3 running, the total cap is 3', heldBy: 'cap' };
    expect(holdParts(null, standing)).toEqual(['1 start held: cap']);
    expect(holdParts(null, { ...standing, entries: [entry('q2', 'after "Login"')] })).toEqual([]);
  });

  it('puts the limit first, then the starts it holds', () => {
    const standing: QueueStanding = { entries: [entry('q1'), entry('q2')], held: "Claude's usage limit is reached until 4:40pm", heldBy: 'limit' };
    expect(holdParts('usage limit until 4:40pm', standing)).toEqual(['usage limit until 4:40pm', '2 starts held: usage limit']);
  });
});
