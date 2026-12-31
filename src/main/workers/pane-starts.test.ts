import { describe, expect, it } from 'vitest';
import { callsOf, codeOf, sourceFiles } from '../testing/source-files';

// workers-decision-11: every start of a main's worker holds a slot of the pane pool and waits on
// its gates (queue.ts): a queued start through `begin` and the drain, and `pane run` into a pane
// main holds through `hold`, which reads the same gates (startHeld). These are the calls that put
// an agent in a pane, and every place each is made today. A new caller fails here: route it through
// pane.start or the pool's `hold`, then add it. Restore and New Claude (pane-actions.ts) carry on
// work already begun or are a person's own.
const STARTS: { call: string; allowed: Record<string, number> }[] = [
  // attachPane's (a ship's and a column's run's), startWorker's (a run's), and pane.open's and pane.restore's.
  { call: 'dispatch.call', allowed: { 'src/main/ship/attach-pane.ts': 1, 'src/main/workers/session-request-ports.ts': 1, 'src/main/actions/pane/pane-actions.ts': 2 } },
  // Its definition, the ship's port and its two calls in shipCard, and the port and the call of a column's run.
  { call: 'attachPane(', allowed: { 'src/main/ship/attach-pane.ts': 1, 'src/main/ship/ship-flow.ts': 3, 'src/main/columns/column-runs.ts': 2 } },
  // Called only by the card pool's `begin`, which pane.start's begin calls.
  { call: 'shipCard(', allowed: { 'src/main/ship/ship-flow.ts': 1, 'src/main/actions/card/card-actions.ts': 1 } },
  // The same `begin`, and the tests' own harness over fakes.
  { call: 'runs.begin(', allowed: { 'src/main/actions/card/card-actions.ts': 1, 'src/main/columns/column-runs-fixture.ts': 1 } },
  // A run's start: in `run`, which startRun calls from `begin` and the `run` command from `hold`.
  { call: 'ports.startWorker(', allowed: { 'src/main/workers/worker-starts.ts': 1 } },
  // Its definition, and its calls from `begin` and from startAgentOnCard.
  { call: 'startRun(', allowed: { 'src/main/workers/worker-starts.ts': 1, 'src/main/workers/session-requests.ts': 2 } },
  // A ship's or a column's run's agent of the runner's: the port types, core.ts's wiring, and one call each, in
  // shipCard and in the run's start, for which the pool holds the slot.
  { call: 'startAgentOnCard(', allowed: { 'src/main/core.ts': 1, 'src/main/workers/session-requests.ts': 1, 'src/main/ship/ship-flow.ts': 2, 'src/main/columns/column-runs.ts': 2 } },
];

// `run` itself, a name too common to look for outside the files it is used in: its definition and the
// call in startRun, and the one the `run` command makes.
const RUNS = { 'src/main/workers/worker-starts.ts': 2, 'src/main/workers/session-requests.ts': 1 };

describe('starts of a worker', () => {
  it.each(STARTS)('$call is made only where the pane pool holds its slot', ({ call, allowed }) => {
    expect(callsOf(call)).toEqual(allowed);
  });

  // The entries are readonly, so the queue is only ever replaced: in queue.ts alone, by two drops and
  // pane.start. A new door adding an entry fails here: put it through
  // pane.start.
  it('adds an entry to the queue only in pane.start', () => {
    expect(callsOf('pool.entries =')).toEqual({ 'src/main/actions/pane/queue.ts': 3 });
  });

  it('runs a worker only from startRun and the run command', () => {
    for (const [file, count] of Object.entries(RUNS)) expect(codeOf(file).match(/[^\w.]run\(/g), file).toHaveLength(count);
  });

  it('names no review loop of one person\'s machine anywhere in the app', () => {
    expect(sourceFiles('src').filter((file) => /\b[mp]r-loop\b/.test(codeOf(file)))).toEqual([]);
  });
});
