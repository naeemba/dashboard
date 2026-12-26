import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionPorts } from './session-ports';
import { readyRequests, project } from './session-requests-fixture';
import { lostShellsText } from './watchdog';

// watchdog.test.ts holds its decisions; this is what each session the app runs is sent, through the
// app's sweep each minute, and the resume path a turn ended on an API error takes.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

async function worker(overrides: Partial<SessionPorts> = {}) {
  const fake = project(overrides);
  const answer = readyRequests(fake.ports);
  await answer({ directory: '/work/api', args: ['claim'] });
  await answer({ directory: '/work/api', args: ['run', '2:1', 'run the tests'] });
  // The sweep each minute, as the app runs it: a longer gap is the machine asleep.
  const sweeps = (count: number) => {
    for (let at = 0; at < count; at++) {
      vi.advanceTimersByTime(60_000);
      answer.tellStalls();
    }
  };
  return { ...fake, answer, sweeps };
}

describe('the watchdog', () => {
  it('interrupts a worker whose request had no answer for 15 minutes, and sends it continue', async () => {
    const { answer, sweeps, interrupted, typed } = await worker();
    answer.notify('2:1', 'running', undefined, { promptSource: 'sdk', handed: true });
    sweeps(14);
    expect(interrupted).toEqual([]);
    sweeps(1);
    expect(interrupted).toEqual(['2:1']);
    sweeps(1);
    expect(typed).toEqual(['2:1 continue']);
  });

  // An agent of the runner's can answer the interrupted prompt with an error, not with `cancelled`.
  it('sends continue to a worker whose interrupted turn ends on an error', async () => {
    const { answer, sweeps, interrupted, typed } = await worker();
    answer.notify('2:1', 'running', undefined, { promptSource: 'sdk', handed: true });
    sweeps(15);
    expect(interrupted).toEqual(['2:1']);
    answer.ended('2:1', 'Request aborted');
    sweeps(1);
    expect(typed).toEqual(['2:1 continue']);
  });

  // Escape runs no Stop hook: only the pane's status, or a screen's result, says the turn is over.
  it('leaves a worker whose turn you stopped, until a hook says it works again', async () => {
    const { answer, sweeps, interrupted } = await worker();
    answer.notify('2:1', 'running', undefined, { promptSource: 'sdk', handed: true });
    answer.turnOver('2:1');
    sweeps(20);
    expect(interrupted).toEqual([]);
    answer.notify('2:1', 'running', undefined, { promptSource: 'user' });
    sweeps(15);
    expect(interrupted).toEqual(['2:1']);
  });

  // Main's clock is its own hooks', heard in process (main-hooks.ts).
  it('interrupts main mid-turn the same way, and queues it continue', async () => {
    const { answer, sweeps, interrupted, told } = await worker();
    answer.mainTurn(2, true);
    answer.mainSigned(2, {});
    sweeps(15);
    expect(interrupted).toEqual(['2:0']);
    answer.mainTurn(2, false);
    sweeps(1);
    expect(told).toEqual(['2 continue']);
  });

  it('leaves main in a tool call, and main between turns', async () => {
    const { answer, sweeps, interrupted } = await worker();
    answer.mainTurn(2, true);
    answer.mainSigned(2, { toolStarted: { id: 'c1', name: 'Bash', about: 'pnpm check' } });
    sweeps(20);
    answer.mainSigned(2, { toolEnded: 'c1' });
    answer.mainTurn(2, false);
    sweeps(20);
    expect(interrupted).toEqual([]);
  });

  // The CLI holds main's turn while a background agent, a Monitor or a workflow runs (workers-decision-1).
  it('leaves main mid-turn and paused on its background work', async () => {
    const { answer, sweeps, interrupted } = await worker();
    answer.mainTurn(2, true);
    answer.mainSigned(2, {}, { background: 1, scheduled: 0, shells: 1 });
    sweeps(17);
    expect(interrupted).toEqual([]);
  });

  // A new conversation has run no hook yet: it is never told of the old one's shells.
  it('forgets main paused once its session stops', async () => {
    const { answer, sweeps, told } = await worker({ shellsAlive: () => 0 });
    answer.mainSigned(2, {}, { background: 1, scheduled: 0, tasks: ['pnpm check'], shells: 1 });
    answer.mainStopped(2, true);
    sweeps(3);
    expect(told).toEqual([]);
  });

  // New conversation after an interrupt: the old outage's `continue` would land in the new one.
  it('calls off main\'s continue once you stop its session, and keeps it for an end nobody asked for', async () => {
    const { answer, sweeps, told } = await worker();
    answer.mainTurn(2, true);
    answer.mainSigned(2, {});
    sweeps(15);
    answer.mainTurn(2, false);
    answer.mainStopped(2, true);
    sweeps(1);
    expect(told).toEqual([]);
    answer.mainTurn(2, true);
    answer.mainSigned(2, {});
    sweeps(15);
    answer.mainTurn(2, false);
    answer.mainStopped(2, false);
    sweeps(1);
    expect(told).toEqual(['2 continue']);
  });

  // Main's pause is its in-process Stop hook's, read the same way as a worker's.
  it('tells main paused on shells that are gone to read their output, into its queue', async () => {
    const { answer, sweeps, told } = await worker({ shellsAlive: () => 0 });
    const waiting = { background: 1, scheduled: 0, tasks: ['pnpm check'], shells: 1 };
    answer.mainSigned(2, {}, waiting);
    sweeps(2);
    expect(told).toEqual([`2 ${lostShellsText(waiting)}`]);
    answer.mainSigned(2, {});
    sweeps(2);
    expect(told).toHaveLength(1);
  });

  it('tells a worker paused on shells that are gone to read their output', async () => {
    const { answer, sweeps, typed } = await worker({ shellsAlive: () => 0 });
    const waiting = { background: 1, scheduled: 0, tasks: ['pnpm check'], shells: 1 };
    answer.notify('2:1', 'done', waiting);
    sweeps(2);
    expect(typed).toEqual([`2:1 ${lostShellsText(waiting)}`]);
  });

  // `job run` answers at once and the app types the result in (docs/jobs): no shell of the session's
  // waits on it, so a pause on a job alone has none to lose.
  it('never calls a pause on a job of the job queue lost', async () => {
    const { answer, sweeps, typed } = await worker({ shellsAlive: () => 0, jobsWaiting: () => ['job j4 (pnpm check)'] });
    answer.notify('2:1', 'done', { background: 0, scheduled: 0 });
    sweeps(3);
    expect(typed).toEqual([]);
  });
});
