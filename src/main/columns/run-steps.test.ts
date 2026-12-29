import { describe, expect, it } from 'vitest';
import { STOP_SETTLE_MS } from '../workers/pane-pool';
import { ASKED_MS, nextStep, type RunLook, type RunSoFar } from './run-steps';

const STOPPED = 100_000;
const run: RunSoFar = { startedAt: 1_000 };
const stopped: RunLook = { hasAgent: true, isAtWork: false, stop: { state: 'done', since: STOPPED, byUser: false }, now: STOPPED + STOP_SETTLE_MS };

describe('nextStep', () => {
  it.each([['the app started', false], ['the person typed', true]])('asks an agent that ended a turn %s without a result once, and gives the run up when it stops again', (_turn, byUser) => {
    expect(nextStep(run, { ...stopped, stop: { state: 'done', since: STOPPED, byUser } })).toBe('ask');
    const asked = { ...run, askedAt: STOPPED + STOP_SETTLE_MS };
    expect(nextStep(asked, { ...stopped, now: asked.askedAt + 1 })).toBe('wait');
    const again = asked.askedAt + 1_000;
    expect(nextStep(asked, { ...stopped, stop: { state: 'done', since: again, byUser: false }, now: again + STOP_SETTLE_MS })).toBe('lost');
  });

  it('gives the run up when the question never starts a turn', () => {
    const asked = { ...run, askedAt: STOPPED + STOP_SETTLE_MS };
    expect(nextStep(asked, { ...stopped, now: asked.askedAt + ASKED_MS })).toBe('lost');
  });

  it.each<[string, Partial<RunLook>]>([
    ['whatever it left running', { isAtWork: true }],
    ['though the person typed that turn', { stop: { state: 'done', since: STOPPED, byUser: true } }],
    ['before the next turn can begin', { now: STOPPED }],
    ['though the person interrupted it, which leaves no stop', { stop: undefined }],
  ])('closes an agent once the turn it reported in is over, %s', (_state, look) => {
    const reported: RunSoFar = { ...run, result: 'pass' };
    expect(nextStep(reported, { ...stopped, stop: undefined, isAtWork: true })).toBe('wait');
    expect(nextStep(reported, { ...stopped, ...look })).toBe('close');
  });

  it.each<[string, Partial<RunLook>]>([
    ['is in a turn', { stop: undefined }],
    ['stopped a moment ago', { now: STOPPED + STOP_SETTLE_MS - 1 }],
    ['waits on work of its own', { isAtWork: true }],
    ['is blocked on a question', { stop: { state: 'blocked', since: STOPPED, byUser: false } }],
    ['has only the stop of the agent before it', { stop: { state: 'done', since: run.startedAt - 1, byUser: false } }],
  ])('leaves an agent alone that %s', (_state, look) => {
    expect(nextStep(run, { ...stopped, ...look })).toBe('wait');
  });

  it('shows the question again once an answer\'s turn was interrupted, which leaves no stop, and not while it is on or just begun', () => {
    const answered: RunSoFar = { startedAt: STOPPED, question: { answeredAt: STOPPED } };
    const idle: RunLook = { ...stopped, stop: undefined, now: STOPPED + ASKED_MS };
    expect(nextStep(answered, idle)).toBe('reopen');
    expect(nextStep(answered, { ...idle, now: idle.now - 1 })).toBe('wait');
    expect(nextStep(answered, { ...idle, isAtWork: true })).toBe('wait');
    expect(nextStep(answered, { ...idle, stop: { state: 'blocked', since: STOPPED + 1, byUser: true } })).toBe('wait');
    expect(nextStep({ ...answered, question: {} }, idle)).toBe('wait');
  });

  it('ends the run of an agent that is gone, lost unless its result is in', () => {
    expect(nextStep(run, { ...stopped, hasAgent: false })).toBe('lost');
    expect(nextStep({ ...run, result: 'fail' }, { ...stopped, hasAgent: false })).toBe('forget');
  });
});
