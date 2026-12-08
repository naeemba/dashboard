import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project, rowOf } from './session-requests-fixture';
import { doneReport, PAUSE_CEILING_MS } from '../../shared/workers/done-report';
import { REPORT_SETTLE_MS } from './stop-notices';

// What main hears of a worker's turns beyond whether it stopped: its last message, and nothing at all
// of a turn you typed into it yourself. stop-notices.test.ts holds when a stop is told.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const NOTHING_WAITING = { background: 0, scheduled: 0 };

async function running(...args: Parameters<typeof project>) {
  const fake = project(...args);
  const answer = readyRequests(fake.ports);
  await answer({ directory: '/work/api', args: ['claim'] });
  await answer({ directory: '/work/api', args: ['run', '2:1', 'fix the tests'] });
  // The prompt it was started on.
  answer.notify('2:1', 'running', undefined, { promptSource: 'user' });
  return { ...fake, answer };
}

const stop = (answer: ReturnType<typeof readyRequests>, lastMessage?: string) => {
  answer.notify('2:1', 'done', NOTHING_WAITING, lastMessage === undefined ? {} : { lastMessage });
  vi.advanceTimersByTime(REPORT_SETTLE_MS);
};

describe('a worker\'s turns, as main hears them', () => {
  it('tells main the worker\'s last message, whole, as its report with its stop', async () => {
    const { answer, told } = await running();
    stop(answer, 'Opened #12.\n\nTests pass.');
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'), false, 'Opened #12.\n\nTests pass.')}`]);
    expect(told[0]).toMatch(/ended the turn with:\n\nOpened #12\.\n\nTests pass\.$/);
  });

  it('carries a card worker\'s card and pull request, once the forge answers', async () => {
    const card = { id: '3a1ee233-161d', title: 'Short reports', column: 'Review', branch: 'short-reports' };
    const pull = { number: 12, state: 'OPEN' as const, title: 't', url: '', statusCheckRollup: [] };
    const { answer, told } = await running({ paneCard: () => card, openPullRequests: () => Promise.resolve([{ branch: 'short-reports', pull }]) });
    stop(answer, 'Opened #12.');
    await vi.advanceTimersByTimeAsync(0);
    const row = `${rowOf('2:1')}\t3a1ee233 Review "Short reports"\tshort-reports\t#12 open`;
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', row, false, 'Opened #12.')}`]);
  });

  it('tells main nothing of a turn you typed into the worker, and again once main sends it work', async () => {
    const { answer, told } = await running();
    stop(answer, 'first');
    answer.notify('2:1', 'running', undefined, { promptSource: 'user' });
    stop(answer, 'answered you');
    expect(told).toHaveLength(1);
    // The worker waking itself on a task notification is still your turn.
    answer.notify('2:1', 'running', undefined, { promptSource: 'system' });
    stop(answer, 'still yours');
    expect(told).toHaveLength(1);
    await answer({ directory: '/work/api', args: ['send', '2:1', 'now merge it'] });
    await answer({ directory: '/work/api', args: ['send', '2:1', 'and rerun the tests'] });
    // Both sends queued, each submitted with the line asking for a report.
    answer.notify('2:1', 'running', undefined, { promptSource: 'user', handed: true });
    answer.notify('2:1', 'running', undefined, { promptSource: 'user', handed: true });
    stop(answer, 'merged');
    expect(told).toHaveLength(2);
    expect(told[1]).toContain('ended the turn with:\n\nmerged');
  });

  it('reports a worker\'s line and its last message, kept while it works again', async () => {
    const { answer } = await running();
    expect(await answer({ directory: '/work/api', args: ['report', '2:1'] })).toEqual({
      ok: true, output: '2:1\tterminal 2\trunning\t/work/api\n\nIt has not ended a turn since it was started.',
    });
    stop(answer, 'Opened #12.');
    answer.notify('2:1', 'running', undefined, { promptSource: 'system' });
    expect(await answer({ directory: '/work/api', args: ['report', '2:1'] })).toEqual({
      ok: true, output: '2:1\tterminal 2\trunning\t/work/api\n\nOpened #12.',
    });
    expect(await answer({ directory: '/work/api', args: ['report', '2:0'] })).toMatchObject({ ok: false });
  });

  it('asks about its tabs once its turn ends with nothing running, and hears the app\'s question as none of its turns', async () => {
    const { answer, told, turnsEnded } = await running();
    answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    expect(turnsEnded).toEqual([]);
    answer.notify('2:1', 'running', undefined, { promptSource: 'system' });
    answer.notify('2:1', 'done', NOTHING_WAITING, { lastMessage: 'Opened #12.' });
    expect(turnsEnded).toEqual(['2:1']);
    // The question, put to it before main's notice of that stop is due: a tool call, then its answer.
    answer.notify('2:1', 'running', undefined, { promptSource: 'sdk', appAsks: true });
    answer.notify('2:1', 'running');
    answer.notify('2:1', 'done', NOTHING_WAITING, { lastMessage: 'Closed tab 4.' });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(turnsEnded).toEqual(['2:1']);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'), false, 'Opened #12.')}`]);
    expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output).toBe('2:1\tterminal 2\tdone\t/work/api\n\nOpened #12.');
    // Main's next prompt is the worker's own turn again.
    await answer({ directory: '/work/api', args: ['send', '2:1', 'now merge it'] });
    answer.notify('2:1', 'running', undefined, { promptSource: 'sdk', handed: true });
    stop(answer, 'merged');
    expect(turnsEnded).toEqual(['2:1', '2:1']);
    expect(told[1]).toContain('ended the turn with:\n\nmerged');
  });

  // A review started in the pane inside the settle forgets the worker: its notice is told then, with
  // the words read before they are cleared, and to the main that dispatched it, though the forge
  // answers only after both are gone.
  it('tells a card worker\'s report to its dispatcher when it is forgotten inside the settle', async () => {
    const paths = new Map([[2, '/work/api'], [3, '/work/crm']]);
    const card = { id: '3a1ee233-161d', title: 'Short reports', column: 'Review', branch: 'short-reports' };
    const fake = project({
      slotOf: (directory) => [...paths].find(([, folder]) => directory.startsWith(folder))?.[0] ?? -1,
      projectPath: (slot) => paths.get(slot),
      openSlots: () => [{ slot: 2, name: 'api' }, { slot: 3, name: 'crm' }],
      findProject: (word) => (word === 'crm' ? { ok: true, name: 'crm', path: '/work/crm' } : { ok: false, message: `no project is called ${word}` }),
      openProject: async () => 3,
      paneCard: () => card,
    });
    const answer = readyRequests(fake.ports);
    const claimed = (await answer({ directory: '/work/api', args: ['claim', '--project', 'crm'] })).output;
    await answer({ directory: '/work/api', args: ['run', claimed, 'fix the tests'] });
    answer.notify(claimed, 'running', undefined, { promptSource: 'user' });
    answer.notify(claimed, 'done', NOTHING_WAITING, { lastMessage: 'Outcome: done.' });
    // Only the run's own record names the dispatching page: the saved one names no open page.
    fake.workers.set(claimed, '/work/gone');
    answer.forget(claimed);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.told).toHaveLength(1);
    expect(fake.told[0]).toMatch(/^2 [^]*ended the turn with:\n\nOutcome: done\.$/);
  });

  // The pane cleared of its agent and its main before anything forgets the worker: a removal that did
  // not let go of it first, or a worker that exited inside the settle (main.ts's releaseAgentPane). The
  // finished stop is still the worker's report, whether it was settling or held for main's turn then.
  describe('when a review starts in the pane after the worker\'s last message', () => {
    const swapped = async (secondsAfter: number, mainBusy: boolean) => {
      const fake = await running();
      if (mainBusy) fake.answer.mainTurn(2, true);
      fake.answer.notify('2:1', 'done', NOTHING_WAITING, { lastMessage: 'Not clicked through in a browser.' });
      vi.advanceTimersByTime(secondsAfter * 1000);
      fake.agents.delete('2:1');
      fake.workers.delete('2:1');
      vi.advanceTimersByTime(REPORT_SETTLE_MS);
      fake.answer.forget('2:1');
      return fake;
    };

    it.each([[8, false], [8, true], [11, true], [14, true], [20, false]])('tells main the report %i seconds after it, main busy: %s', async (seconds, busy) => {
      const { told } = await swapped(seconds, busy);
      expect(told).toHaveLength(1);
      expect(told[0]).toMatch(/ended the turn with:\n\nNot clicked through in a browser\.$/);
    });

    it('keeps the worker\'s last message for pane report until the review ends a turn', async () => {
      const { answer } = await swapped(8, false);
      answer.notify('2:1', 'running', undefined, { promptSource: 'user' });
      expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output)
        .toMatch(/has not ended a turn since it was started\. The worker before it in this pane ended with:\n\nNot clicked through in a browser\.$/);
      answer.notify('2:1', 'done', NOTHING_WAITING, { lastMessage: 'Review clean.' });
      expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output).toMatch(/\n\nReview clean\.$/);
    });
  });

  // Cleared under a pause, its Claude gone and nothing forgotten yet: what the pause waited on is moot.
  it('tells main nothing of a pause once the pane no longer holds its worker', async () => {
    const fake = await running();
    fake.answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
    fake.agents.delete('2:1');
    fake.workers.delete('2:1');
    vi.advanceTimersByTime(PAUSE_CEILING_MS + REPORT_SETTLE_MS);
    expect(fake.told).toEqual([]);
  });

  // A card's agent working on another project's page, with no run of main's to name its dispatcher,
  // that exits while its report is held for that main's turn: the report still goes to that main.
  it('tells a held report to the main its stop was heard for after the worker exits', async () => {
    const paths = new Map([[2, '/work/api'], [3, '/work/crm']]);
    const fake = project({
      slotOf: (directory) => [...paths].find(([, folder]) => directory.startsWith(folder))?.[0] ?? -1,
      projectPath: (slot) => paths.get(slot),
      openSlots: () => [{ slot: 2, name: 'api' }, { slot: 3, name: 'crm' }],
    });
    const answer = readyRequests(fake.ports);
    fake.open.push(1);
    fake.agents.add('2:1');
    fake.workers.set('2:1', '/work/crm');
    answer.mainTurn(3, true);
    answer.notify('2:1', 'done', NOTHING_WAITING, { lastMessage: 'Outcome: done.' });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    fake.agents.delete('2:1');
    fake.workers.delete('2:1');
    answer.mainTurn(3, false);
    expect(fake.told).toHaveLength(1);
    expect(fake.told[0]).toMatch(/^3 [^]*ended the turn with:\n\nOutcome: done\.$/);
  });

  it('forgets the last message once the pane is run again', async () => {
    const { answer } = await running();
    stop(answer, 'Opened #12.');
    await answer({ directory: '/work/api', args: ['release', '2:1'] });
    // The release's close drops the pane, as main.ts's dropPane does.
    await answer.dropped('2:1');
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'next task'] });
    const report = (await answer({ directory: '/work/api', args: ['report', '2:1'] })).output;
    expect(report).toContain('has not ended a turn');
    expect(report).not.toContain('Opened #12.');
  });
});
