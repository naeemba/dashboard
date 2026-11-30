import { describe, expect, it } from 'vitest';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import type { Stall } from './stall';
import { lostShellsText, silentWorkflowText, watchdog, WORKFLOW_SILENT_MINUTES, type Pause, type WatchdogPorts, type WorkflowRun } from './watchdog';

const MINUTE = 60_000;

// One pane, 2:1, whose readings a test sets; what the watchdog did, in order, in `did`.
function watched(set: { inTurn?: boolean; stall?: Stall | null; pause?: Pause | null; shells?: number | null; run?: WorkflowRun | null } = {}) {
  const clock = { now: 0 };
  const facts = { inTurn: true, stall: null as Stall | null, pause: null as Pause | null, shells: 0 as number | null, run: null as WorkflowRun | null, ...set };
  const did: string[] = [];
  const ports: WatchdogPorts = {
    panes: () => ['2:1'],
    inTurn: () => facts.inTurn,
    unanswered: () => facts.stall,
    paused: () => facts.pause,
    shellsAlive: () => facts.shells,
    lastWorkflowRun: () => facts.run,
    interrupt: (id) => { did.push(`interrupt ${id}`); },
    failed: (id, apiError) => { did.push(`failed ${id} ${apiError}`); },
    tell: (id, text) => { did.push(`tell ${id} ${text}`); },
    log: () => undefined,
    now: () => clock.now,
  };
  return { clock, facts, did, dog: watchdog(ports) };
}

describe('a model request with no answer', () => {
  it('interrupts the turn and hands it to the API error resume', () => {
    const { did, dog } = watched({ stall: { minutes: 15, since: 0 } });
    dog.sweep();
    expect(did).toEqual(['interrupt 2:1', 'failed 2:1 unanswered']);
  });

  // An interrupt that did not take is left to the stall's notice, not sent each minute.
  it('interrupts one silence once, and the next after a sign of life', () => {
    const { facts, did, dog } = watched({ stall: { minutes: 15, since: 0 } });
    dog.sweep();
    facts.stall = { minutes: 16, since: 0 };
    dog.sweep();
    expect(did).toHaveLength(2);
    // A sleep moves the silence's start on (stall.ts's catchUp): still the same silence.
    facts.stall = { minutes: 16, since: 60 * MINUTE };
    dog.sweep();
    expect(did).toHaveLength(2);
    facts.stall = null;
    dog.sweep();
    facts.stall = { minutes: 15, since: 80 * MINUTE };
    dog.sweep();
    expect(did).toHaveLength(4);
  });

  it('leaves a session that is not mid-turn', () => {
    const { did, dog } = watched({ inTurn: false, stall: { minutes: 40, since: 0 } });
    dog.sweep();
    expect(did).toEqual([]);
  });
});

describe('background shells whose process is gone', () => {
  const waiting: StopWaiting = { background: 1, scheduled: 0, tasks: ['pnpm check'], shells: 1 };

  // The task may have ended a moment ago, its completion notice on its way.
  it('tells the session on the second sweep that sees none, once', () => {
    const { did, dog } = watched({ inTurn: false, pause: { waiting, since: 0 }, shells: 0 });
    dog.sweep();
    expect(did).toEqual([]);
    dog.sweep();
    dog.sweep();
    expect(did).toEqual([`tell 2:1 ${lostShellsText(waiting)}`]);
  });

  it('starts again when a shell is seen between', () => {
    const { facts, did, dog } = watched({ inTurn: false, pause: { waiting, since: 0 }, shells: 0 });
    dog.sweep();
    facts.shells = 1;
    dog.sweep();
    facts.shells = 0;
    dog.sweep();
    expect(did).toEqual([]);
  });

  // A pause only on a subagent or a job has no shell to look for, and a mac no /proc to look in.
  it('says nothing of a pause with no shell task, or where processes cannot be read', () => {
    const none = watched({ inTurn: false, pause: { waiting: { background: 1, scheduled: 0 }, since: 0 }, shells: 0 });
    const unread = watched({ inTurn: false, pause: { waiting, since: 0 }, shells: null });
    for (const { dog } of [none, unread, none, unread]) dog.sweep();
    expect([...none.did, ...unread.did]).toEqual([]);
  });
});

describe('a workflow whose agents stopped writing', () => {
  const waiting: StopWaiting = { background: 1, scheduled: 0, workflows: ['w7'] };
  const silent = WORKFLOW_SILENT_MINUTES * MINUTE;

  // Once per pause: the folders are not read again for it. The pause the resume ends in is a new one.
  it('tells the session to resume it from its run id, once per pause', () => {
    const { clock, facts, did, dog } = watched({ inTurn: false, pause: { waiting, since: 0, transcript: '/t/s.jsonl' }, run: { runId: 'wf_1', writtenAt: 0 } });
    clock.now = silent + 5 * MINUTE;
    dog.sweep();
    dog.sweep();
    expect(did).toEqual([`tell 2:1 ${silentWorkflowText('wf_1', 65, ['w7'])}`]);
    clock.now += 2 * silent;
    dog.sweep();
    expect(did).toHaveLength(1);
    facts.pause = { waiting, since: clock.now - silent, transcript: '/t/s.jsonl' };
    dog.sweep();
    expect(did).toHaveLength(2);
  });

  // A pause younger than the silence may be on a workflow that has not written its first agent yet,
  // beside an older run that finished.
  it('waits out the silence on the pause as well as on the run', () => {
    const { clock, did, dog } = watched({ inTurn: false, pause: { waiting, since: 30 * MINUTE, transcript: '/t/s.jsonl' }, run: { runId: 'wf_1', writtenAt: 0 } });
    clock.now = silent + 5 * MINUTE;
    dog.sweep();
    expect(did).toEqual([]);
  });

  it('says nothing while the run still writes', () => {
    const { clock, did, dog } = watched({ inTurn: false, pause: { waiting, since: 0, transcript: '/t/s.jsonl' }, run: { runId: 'wf_1', writtenAt: 30 * MINUTE } });
    clock.now = silent + 5 * MINUTE;
    dog.sweep();
    expect(did).toEqual([]);
  });
});
