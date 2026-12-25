import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { NO_USAGE } from '../../shared/usage/usage';
import { testState } from '../testing/kept-state';
import { requestSweep, usageThread, type SweepAnswer, type SweepRequest } from './usage-thread';

const request: SweepRequest = { root: '/logs', now: 0, projects: [], paneSessions: new Map() };

const ANSWER: SweepAnswer = { snapshot: NO_USAGE, counts: null };

// A thread that answers each request with whatever the test says, as a Worker would.
function thread(answer: (emitter: EventEmitter) => void) {
  const emitter = Object.assign(new EventEmitter(), { postMessage: () => answer(emitter) });
  return emitter;
}

describe('requestSweep', () => {
  it('resolves with the answer the thread sends back', async () => {
    const fake = thread((emitter) => emitter.emit('message', ANSWER));
    expect(await requestSweep(fake, request)).toBe(ANSWER);
    // None left behind, so the next sweep is answered once.
    expect(fake.listenerCount('message') + fake.listenerCount('error') + fake.listenerCount('exit')).toBe(0);
  });

  it('rejects with the error a sweep that threw sends back', async () => {
    const fake = thread((emitter) => emitter.emit('message', { error: new Error('EACCES') }));
    await expect(requestSweep(fake, request)).rejects.toThrow('EACCES');
  });

  // Pending forever would stop every later sweep, since each is chained on the one before.
  it('rejects when the thread stops before answering', async () => {
    const fake = thread((emitter) => emitter.emit('exit', 1));
    await expect(requestSweep(fake, request)).rejects.toThrow('exit code 1');
  });

  it('rejects with the error the thread raises', async () => {
    const fake = thread((emitter) => emitter.emit('error', new Error('out of memory')));
    await expect(requestSweep(fake, request)).rejects.toThrow('out of memory');
  });
});

describe('usageThread', () => {
  // Kept after it died, every later sweep would wait on a thread that never answers.
  it('starts a new thread for the sweep after one stopped', async () => {
    const dead = thread((emitter) => emitter.emit('exit', 1));
    const alive = thread((emitter) => emitter.emit('message', ANSWER));
    const started = [dead, alive];
    const sweep = usageThread(testState().texts('usage-counts'), () => started.shift()!);
    await expect(sweep(request)).rejects.toThrow('exit code 1');
    expect(await sweep(request)).toBe(NO_USAGE);
    expect(started).toHaveLength(0);
  });

  it('keeps a thread that is still running', async () => {
    let starts = 0;
    const sweep = usageThread(testState().texts('usage-counts'), () => { starts++; return thread((emitter) => emitter.emit('message', ANSWER)); });
    await sweep(request);
    await sweep(request);
    expect(starts).toBe(1);
  });

  it('hands each thread the saved counts until it has answered, and keeps what it answers', async () => {
    const kept = testState().texts('usage-counts');
    kept.change([['/a.jsonl', '1'], ['/b.jsonl', '2']], []);
    const asked: SweepRequest[] = [];
    const answers = [{ error: new Error('EACCES') }, { ...ANSWER, counts: { changed: [['/a.jsonl', '3']], gone: ['/b.jsonl'] } }, ANSWER];
    const sweep = usageThread(kept, () => {
      const emitter = Object.assign(new EventEmitter(), { postMessage: (sent: SweepRequest) => { asked.push(sent); emitter.emit('message', answers.shift()); } });
      return emitter;
    });
    await expect(sweep(request)).rejects.toThrow('EACCES');
    await sweep(request);
    await sweep(request);
    const saved = [['/a.jsonl', '1'], ['/b.jsonl', '2']];
    expect(asked.map((each) => each.saved)).toEqual([saved, saved, undefined]);
    expect(kept.read()).toEqual([['/a.jsonl', '3']]);
  });

  // A full disk. Not handed them, the thread takes the rows it lost for saved and never sends them again.
  it('hands the thread the rows that are there after a save that failed', async () => {
    const kept = testState().texts('usage-counts');
    kept.change([['/a.jsonl', '1']], []);
    const asked: SweepRequest[] = [];
    const answer = { ...ANSWER, counts: { changed: [['/a.jsonl', '3']], gone: [] } };
    const refusals = [true, false];
    const sweep = usageThread({ read: kept.read, change: (changed, gone) => !refusals.shift() && kept.change(changed, gone) }, () => {
      const emitter = Object.assign(new EventEmitter(), { postMessage: (sent: SweepRequest) => { asked.push(sent); emitter.emit('message', answer); } });
      return emitter;
    });
    for (let count = 0; count < 3; count++) await sweep(request);
    expect(asked.map((each) => each.saved)).toEqual([[['/a.jsonl', '1']], [['/a.jsonl', '1']], undefined]);
    expect(kept.read()).toEqual([['/a.jsonl', '3']]);
  });
});
