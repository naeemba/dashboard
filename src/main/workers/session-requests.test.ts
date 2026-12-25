import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import type { WorkerStart } from './session-ports';
import { readyRequests, project, rowOf } from './session-requests-fixture';
import { doneReport, PAUSE_CEILING_MS } from '../../shared/workers/done-report';
import { REPORT_SETTLE_MS, STOP_GRACE_MS } from './stop-notices';
import { paneFromId } from '../../shared/panes/terminals';

// A stop is told only once it has lasted the grace period; stop-notices.test.ts holds what it waits for.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const stayStopped = () => vi.advanceTimersByTime(STOP_GRACE_MS);

describe('sessionRequests', () => {
  it('claims a fresh worker and answers with its id', async () => {
    const { ask, open } = project();
    expect(await ask(['claim'])).toEqual({ ok: true, output: '2:1' });
    expect(open).toEqual([0, 1]);
  });

  it('refuses a folder that is in no open project', async () => {
    expect(await project().ask(['claim'], '/elsewhere')).toMatchObject({ ok: false });
    expect(await project().ask(['list'], '/elsewhere')).toMatchObject({ ok: false });
  });

  it('types into a worker of the project, and never into main or a closed pane', async () => {
    const { ask, typed } = project();
    await ask(['claim']);
    expect(await ask(['send', '2:1', 'npm test'])).toEqual({ ok: true, output: 'typed into 2:1' });
    expect(await ask(['send', '2:0', 'hi'])).toMatchObject({ ok: false });
    expect(await ask(['send', '2:5', 'hi'])).toMatchObject({ ok: false });
    expect(typed).toEqual(['2:1 npm test']);
  });

  it('moves a worker of the project onto another model, and never main or a closed pane', async () => {
    const { ask } = project();
    await ask(['claim']);
    expect(await ask(['model', '2:1', 'opus'])).toEqual({ ok: true, output: '2:1 runs on opus now' });
    expect(await ask(['model', '2:0', 'opus'])).toEqual({ ok: false, output: '2:0 is the main session, which is never a worker' });
    expect(await ask(['model', '2:5', 'opus'])).toMatchObject({ ok: false });
  });

  // A plain terminal stands in no project: the pane id, or --project, names the target instead.
  it('from outside every project, acts on the project the pane id or --project names', async () => {
    const { ports, started, typed } = project({ findProject: () => ({ ok: true, name: 'api', path: '/work/api' }) });
    const answer = readyRequests(ports);
    const outside = (args: string[]) => answer({ directory: '/home/ann', args });
    expect(await outside(['claim', '--project', 'api'])).toEqual({ ok: true, output: '2:1' });
    expect(await outside(['run', '2:1', 'look around'])).toMatchObject({ ok: true });
    expect(started[0]).toMatchObject({ id: '2:1', directory: '/work/api' });
    expect(await outside(['send', '2:1', 'y'])).toMatchObject({ ok: true });
    expect(typed).toEqual(['2:1 y']);
    expect((await outside(['list', '--all'])).output).toContain('api\t2:1');
    expect(await outside(['release', '2:1'])).toMatchObject({ ok: true });
    expect(await outside(['send', '9:1', 'hi'])).toEqual({ ok: false, output: '9:1 is not in a project open in Dashboard' });
  });

  // Main ran `cd /tmp && … pane queue` and was told /tmp is in no open project.
  it('from a folder outside every project, answers for the project of the pane the command runs in', async () => {
    const answer = readyRequests(project().ports);
    expect(await answer({ directory: '/tmp', args: ['queue'], paneProject: '/work/api' })).toEqual({ ok: true, output: 'nothing queued' });
    expect(await answer({ directory: '/tmp', args: ['queue'], paneProject: '/work/gone' })).toMatchObject({ ok: false });
  });

  // A queue id names no pane, so it says nothing of the project: the folder is what is refused.
  it('refuses an unqueue from outside every project for its folder, not its queue id', async () => {
    const answer = readyRequests(project().ports);
    expect(await answer({ directory: '/home/ann', args: ['unqueue', 'q7'] }))
      .toEqual({ ok: false, output: '/home/ann is not in a project open in Dashboard' });
  });

  it('runs a worker in the project on its prompt, as asked for', async () => {
    const { ports, started } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', '--terminal', 'research the cache'] }))
      .toEqual({ ok: true, output: 'started api-terminal-2 in 2:1, in /work/api dashboard://pane/2:1' });
    expect(started[0]).toEqual({ id: '2:1', directory: '/work/api', prompt: 'research the cache', as: 'terminal', choice: NO_CHOICE, cardId: null, dispatcherPath: '/work/api' });
  });

  it('answers a run pane.dispatch refused with the refusal, and records no worker', async () => {
    const { ports, marked } = project({ startWorker: async () => ({ refused: '/work/api is not there' }) });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] })).toEqual({ ok: false, output: '/work/api is not there' });
    expect(marked).toEqual([]);
  });

  it('names the model a worker was started on in pane list, after its state', async () => {
    const { ports } = project({ modelOf: (id) => (id === '2:1' ? 'opus' : null) });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', '--model', 'opus', 'research the cache'] });
    const lines = (await answer({ directory: '/work/api', args: ['list'] })).output.split('\n');
    expect(lines[1].split('\t')[2]).toMatch(/ on opus$/);
    expect(lines[0]).not.toContain(' on ');
  });

  it('hears a worker screen\'s hooks through notify', async () => {
    const { ports, marked } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', '--screen', 'research the cache'] });
    expect(answer.notify('2:1', 'blocked')).toEqual({ ok: true, output: '' });
    expect(marked).toContain('2:1 blocked');
    expect((await answer({ directory: '/work/api', args: ['list'] })).output).toContain('2:1\tterminal 2\tblocked');
  });

  // The card's own agent is refused through its folder, as any other pane's: no second question about
  // the pane on the card's record.
  it('runs a card task in the card\'s worktree, and refuses a card with none or one being worked', async () => {
    const { ports, started } = project({ directoryOf: (id) => (id === '2:1' ? '/work/api.worktrees/card-one' : '/work/api') });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', '--card', 'card-1', 'work it'] });
    expect(started[0]).toMatchObject({ directory: '/work/api.worktrees/card-one', cardId: 'card-1' });
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:2', '--card', 'card-2', 'work it'] }))
      .toMatchObject({ ok: false, output: expect.stringContaining('has no worktree') });
    expect(await answer({ directory: '/work/api', args: ['run', '2:2', '--card', 'card-1', 'work it'] }))
      .toEqual({ ok: false, output: '2:1 already has an agent at work in /work/api.worktrees/card-one' });
    expect(started).toHaveLength(1);
  });

  // The worktree guard's question: the holding pane alone, which the guard words in its own refusal.
  it('says which agent holds a worktree for pane held, and nothing for one none holds', async () => {
    const { ports } = project({ directoryOf: (id) => (id === '2:1' ? '/work/api.worktrees/card-one' : '/work/api') });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', '--card', 'card-1', 'work it'] });
    expect(await answer({ directory: '/work/api', args: ['held', '/work/api.worktrees/card-one'] }))
      .toEqual({ ok: true, output: '2:1' });
    expect(await answer({ directory: '/work/api', args: ['held', '/work/api.worktrees/card-two'] })).toEqual({ ok: true, output: '' });
    expect(await answer({ directory: '/work/api', args: ['held'] })).toMatchObject({ ok: false, output: expect.stringContaining('pane held takes <worktree>') });
  });

  // Main is where the asking happens; a worker already running is somebody's.
  it('never runs a worker in main, a closed pane or a pane already working', async () => {
    const { ports } = project();
    const answer = readyRequests(ports);
    const run = (id: string) => answer({ directory: '/work/api', args: ['run', id, 'go'] });
    expect(await run('2:0')).toMatchObject({ ok: false, output: expect.stringContaining('main session') });
    expect(await run('2:4')).toMatchObject({ ok: false, output: expect.stringContaining('not open') });
    expect(await run('3:1')).toMatchObject({ ok: false, output: expect.stringContaining('not a pane of this project') });
    await answer({ directory: '/work/api', args: ['claim'] });
    await run('2:1');
    expect(await run('2:1')).toMatchObject({ ok: false, output: expect.stringContaining('already has a worker') });
  });

  // A hook reports from its worker's worktree, wherever that is; the id is all it needs.
  it('marks a worker from its hook and lists what it said', async () => {
    const { ports, marked } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    expect(await answer({ directory: '/anywhere', args: ['notify', '2:1', 'blocked'] })).toEqual({ ok: true, output: '' });
    expect(marked).toEqual(['2:1 running', '2:1 blocked']);
    expect((await answer({ directory: '/work/api', args: ['list'] })).output.split('\n').map((line) => line.split('\t')[2]))
      .toEqual(['main', 'blocked', 'idle']);
    expect(await answer({ directory: '/work/api', args: ['notify', '2:7', 'done'] })).toMatchObject({ ok: false });
  });

  it('lists the workers main ran, with what each was asked and how it stands, until released', async () => {
    const { ports, agents, workers } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(answer.workers()).toEqual([]);
    await answer({ directory: '/work/api', args: ['run', '2:1', 'research the cache'] });
    expect(answer.workers()).toEqual([
      { id: '2:1', dispatcher: 2, project: 'api', name: 'api-terminal-2', about: 'research the cache', status: 'working' },
    ]);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    expect(answer.workers()[0].status).toBe('done');
    // The agent exited: the pane is a shell again.
    agents.delete('2:1');
    workers.delete('2:1');
    expect(answer.workers()[0].status).toBe('idle');
    await answer({ directory: '/work/api', args: ['release', '2:1'] });
    expect(answer.workers()).toEqual([]);
  });

  // Pane numbers are reused, so the record goes with the pane: closed by hand and claimed again, or
  // forgotten when main closes it or starts something else there, the number is nobody's worker.
  it('drops a worker from the list once its pane is claimed again or forgotten', async () => {
    const { ports, workers } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'research the cache'] });
    await ports.close('2:1');
    expect(await answer({ directory: '/work/api', args: ['claim'] })).toEqual({ ok: true, output: '2:1' });
    expect(answer.workers()).toEqual([]);
    await answer({ directory: '/work/api', args: ['run', '2:1', 'research the cache'] });
    // Something that is not main's worker starting there clears main's record with the forget.
    answer.forget('2:1');
    workers.delete('2:1');
    expect(answer.workers()).toEqual([]);
  });

  // A card shipped from the board, or a Claude handed work with pane send, holds main's worker with no
  // run behind it: it reports to main, so it is listed under main, as a resumed worker is.
  it('lists a pane holding main\'s worker that no run started, with no prompt words', () => {
    const { ports, open, agents, workers } = project();
    open.push(1);
    agents.add('2:1');
    workers.set('2:1', '/work/api');
    expect(readyRequests(ports).workers()).toEqual([
      { id: '2:1', dispatcher: 2, project: 'api', name: 'api-terminal-2', about: '', status: 'working' },
    ]);
  });

  // A worker resumed at launch whose dispatcher's page is not open: its own page's main hears it.
  it('tells the pane\'s own main when a resumed worker\'s dispatcher page is not open', async () => {
    const { ports, open, agents, workers, told } = project();
    open.push(1);
    agents.add('2:1');
    workers.set('2:1', '/work/gone');
    const answer = readyRequests(ports);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
  });

  it('tells main when a worker it started is done, and not when anything else in a pane is', async () => {
    const { ports, agents, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'blocked'] });
    expect(told).toEqual([]);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
    // A Claude opened by hand in the other pane runs the same hooks only if somebody gave it them; its
    // done is still nobody's report to main.
    agents.add('2:2');
    await answer({ directory: '/anywhere', args: ['notify', '2:2', 'done'] });
    stayStopped();
    expect(told).toHaveLength(1);
  });

  it('tells main nothing for a stop the worker already reported to it', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    answer.heard(2, 'api-terminal-2');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told).toEqual([]);
  });

  it('takes back a notice already queued when main reads the report only after it', async () => {
    const { ports, told, withdrawn } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toHaveLength(1);
    answer.heard(2, 'api-terminal-2');
    expect(withdrawn).toEqual(['2 0']);
  });

  it('holds a notice due while main is mid-turn and drops it when that turn read the report', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/work/api', args: ['run', '2:2', 'go'] });
    answer.mainTurn(2, true);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:2', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    // Another main's turn ending says nothing of this one's workers.
    answer.mainTurn(3, false);
    expect(told).toEqual([]);
    answer.heard(2, 'api-terminal-2');
    answer.mainTurn(2, false);
    expect(told).toEqual([`2 ${doneReport('api-terminal-3', '2:2', rowOf('2:2'))}`]);
  });

  // The kamandsystem retro: main read the report mid-turn, the worker's turn ended seconds later, and
  // main's turn ended before the settle did: the held stop notice, with the report heard mid-turn.
  // That the prompt hook calls heard at all is reports-heard.test.ts's.
  it('tells nothing of a stop that came 15 s after main read the report mid-turn', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    answer.mainTurn(2, true);
    answer.heard(2, 'api-terminal-2');
    vi.advanceTimersByTime(15_000);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS / 2);
    answer.mainTurn(2, false);
    stayStopped();
    expect(told).toEqual([]);
  });

  // `idle` waits on main's background work too, which may never end. One clock, the turn's: a notice
  // due late in it is told at the turn's ceiling with every other one held, not a ceiling later.
  it('tells every held notice once main has been mid-turn for the ceiling, in the order they came due', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/work/api', args: ['run', '2:2', 'go'] });
    answer.mainTurn(2, true);
    vi.advanceTimersByTime(PAUSE_CEILING_MS - 2 * REPORT_SETTLE_MS);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    answer.mainTurn(2, true);
    expect(told).toEqual([]);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
    await answer({ directory: '/anywhere', args: ['notify', '2:2', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`, `2 ${doneReport('api-terminal-3', '2:2', rowOf('2:2'))}`]);
  });

  // A finished stop's notice is the worker's report (workers-decision-18): releasing the worker keeps it.
  it('keeps a notice still queued when main releases the worker, and tells nothing of it after', async () => {
    const { ports, told, withdrawn } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toHaveLength(1);
    await answer({ directory: '/work/api', args: ['release', '2:1'] });
    expect(withdrawn).toEqual([]);
    answer.heard(2, 'api-terminal-2');
    stayStopped();
    expect(told).toHaveLength(1);
  });

  it('takes no report signed by another session, or read by another main, for the worker\'s', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    answer.heard(2, 'somebody-else');
    answer.heard(3, 'api-terminal-2');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told).toHaveLength(1);
  });

  it('lists a worker that waits on its own background work as paused and tells main once it waits on nothing', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '2', '--scheduled', '0'] });
    stayStopped();
    expect(told).toEqual([]);
    expect((await answer({ directory: '/work/api', args: ['list'] })).output.split('\n')[1].split('\t')[2])
      .toBe('paused, waiting on 2 background tasks');
    expect(answer.workers()[0]).toMatchObject({ status: 'paused', detail: 'waiting on 2 background tasks' });
    // A pause nothing wakes is told as one once it passes the ceiling.
    vi.advanceTimersByTime(PAUSE_CEILING_MS);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1', 'paused, waiting on 2 background tasks'), true)}`]);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    expect(answer.workers()[0]).toEqual(expect.not.objectContaining({ detail: expect.anything() }));
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1', 'paused, waiting on 2 background tasks'), true)}`, `2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
  });

  // new-crm's main was told twice in an hour that a worker was paused 30 minutes, each time on its
  // own `pr wait` with the checks queued behind the one self-hosted runner (workers-decision-15).
  it('tells nothing of a pause past the ceiling while its only background work is waiting on CI', async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/work/api', args: ['ci', '2:1', 'wait', '41'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    vi.advanceTimersByTime(2 * PAUSE_CEILING_MS);
    expect(told).toEqual([]);
    expect(answer.pausedOn('2:1', Date.now())).not.toBeNull();
    // The checks done, a `pr land` that goes on in the same task has the ceiling again from there.
    await answer({ directory: '/work/api', args: ['ci', '2:1', 'resume', '41'] });
    vi.advanceTimersByTime(PAUSE_CEILING_MS - 1);
    expect(told).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(told).toHaveLength(1);
    told.length = 0;
    // A second task beside the wait is work no CI wait vouches for: its pause is told at the ceiling.
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '2', '--scheduled', '0'] });
    vi.advanceTimersByTime(PAUSE_CEILING_MS);
    expect(told).toHaveLength(1);
    expect(answer.pausedOn('2:1', Date.now())).toBeNull();
  });

  // A follow-up typed into a finished worker, or a permission answered, puts it back to work.
  it('lists a worker as running again once its hooks say so', async () => {
    const { ports } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    const stateOfWorker = async () => (await answer({ directory: '/work/api', args: ['list'] })).output.split('\n')[1].split('\t')[2];
    await answer({ directory: '/work/api', args: ['notify', '2:1', 'blocked'] });
    expect(await stateOfWorker()).toBe('blocked');
    await answer({ directory: '/work/api', args: ['notify', '2:1', 'running'] });
    expect(await stateOfWorker()).toBe('running');
  });

  // A dev server started by hand in a worker, or a card's agent a ship started: neither is main's to kill.
  it('runs in and releases only a pane nobody else is using', async () => {
    const programs = new Map([['2:1', 'npm'], ['2:2', 'an agent']]);
    const { ports, closed, started } = project({ busyWith: (id) => programs.get(id) ?? null });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] }))
      .toEqual({ ok: false, output: '2:1 is running npm — claim another' });
    expect(started).toEqual([]);
    expect(await answer({ directory: '/work/api', args: ['release', '2:2'] }))
      .toMatchObject({ ok: false, output: expect.stringContaining('which no session run started') });
    expect(closed).toEqual([]);
    expect((await answer({ directory: '/work/api', args: ['list'] })).output.split('\n')[1].split('\t')[2]).toBe('busy npm');
  });

  // Main's worker finished and its Claude Code exited; a dev server you then started in that shell is yours.
  it('refuses to release a pane whose worker has gone and that now runs something else', async () => {
    const { ports, closed } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    ports.agentIn = () => false;
    ports.busyWith = () => 'npm';
    expect(await answer({ directory: '/work/api', args: ['release', '2:1'] }))
      .toMatchObject({ ok: false, output: expect.stringContaining('which no session run started') });
    expect(closed).toEqual([]);
  });

  // Main's worker exited and a ship then started card Y's agent in that pane: main's record went with
  // the worker, so the agent is Y's and release leaves it alone.
  it('refuses to release a pane whose worker has gone and that now holds another agent', async () => {
    const { ports, workers, closed } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    workers.delete('2:1');
    expect(await answer({ directory: '/work/api', args: ['release', '2:1'] }))
      .toMatchObject({ ok: false, output: expect.stringContaining('which no session run started') });
    expect(closed).toEqual([]);
  });

  // After a restart main resumes as its worker only a pane that held one when the app quit. A card's
  // agent a ship started, and a conversation typed back into a shell, are somebody else's.
  it('releases a worker resumed at launch, and nothing else resumed beside it', async () => {
    const programs = new Map([['2:1', 'claude'], ['2:2', 'an agent'], ['2:3', 'an agent']]);
    const { ports, open, agents, workers, closed } = project({ busyWith: (id) => programs.get(id) ?? null });
    open.push(1, 2, 3);
    agents.add('2:2');
    agents.add('2:3');
    workers.set('2:2', '/work/api');
    const answer = readyRequests(ports);
    expect(await answer({ directory: '/work/api', args: ['release', '2:1'] })).toMatchObject({ ok: false });
    expect(await answer({ directory: '/work/api', args: ['release', '2:2'] })).toEqual({ ok: true, output: 'released 2:2' });
    expect(await answer({ directory: '/work/api', args: ['release', '2:3'] })).toMatchObject({ ok: false });
    expect(closed).toEqual(['2:2']);
  });

  it('starts a throwaway on a base it could not fetch, and says it may be stale', async () => {
    const warning = 'fetching origin main failed twice, so the worktree is cut from origin/main as last fetched and may be stale';
    const { ports } = project({ makeWorktree: async () => ({ worktreePath: '/work/api.worktrees/go', warning }) });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', '--worktree', 'go'] }))
      .toMatchObject({ ok: true, output: expect.stringContaining(`in /work/api.worktrees/go (${warning})`) });
  });

  it('says a step failed rather than throwing', async () => {
    const { ports } = project({ makeWorktree: async () => { throw new Error('git said no'); } });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', '--worktree', 'go'] }))
      .toEqual({ ok: false, output: 'session run failed: git said no' });
  });

  // The manager's terminals sit in slot -2, so every id it is handed starts with a minus sign.
  it('claims, runs, notifies and releases through the manager\'s negative slot', async () => {
    const { ports, started, marked, closed } = project({
      slotOf: (directory) => (directory === '/home/me/.dashboard' ? -2 : -1),
      projectPath: (slot) => (slot === -2 ? '/home/me/.dashboard' : undefined),
    });
    const answer = readyRequests(ports);
    const ask = (words: string[]) => answer({ directory: '/home/me/.dashboard', args: words });
    expect(await ask(['claim'])).toEqual({ ok: true, output: '-2:1' });
    expect(await ask(['run', '-2:1', 'review it'])).toMatchObject({ ok: true });
    expect(started[0]).toMatchObject({ id: '-2:1', directory: '/home/me/.dashboard' });
    expect(await ask(['notify', '-2:1', 'blocked'])).toEqual({ ok: true, output: '' });
    expect(marked).toEqual(['-2:1 running', '-2:1 blocked']);
    expect(await ask(['release', '-2:1'])).toEqual({ ok: true, output: 'released -2:1' });
    expect(closed).toEqual(['-2:1']);
  });
});

// The manager in slot -2 asking about two projects: api open in slot 2, shop closed until a claim
// opens it into slot 3. Each page has only its main until a worker is claimed on it.
function pages() {
  const paths = new Map<number, string>([[-2, '/work/desk'], [2, '/work/api']]);
  const panes = new Map<number, number[]>([[-2, [0]], [2, [0]]]);
  const started: ({ id: string } & WorkerStart)[] = [];
  const opened: string[] = [];
  // Each pane with a worker in it, and the path of the page whose main dispatched it.
  const working = new Map<string, string>();
  const known: Record<string, string> = { api: '/work/api', shop: '/work/shop', gone: '/work/gone' };
  const { ports, told } = project({
    slotOf: (directory) => [...paths].find(([, folder]) => directory.startsWith(folder))?.[0] ?? -1,
    projectPath: (slot) => paths.get(slot),
    openSlots: () => [...paths].map(([slot, folder]) => ({ slot, name: folder.split('/')[2] })),
    findProject: (word) => (known[word] ? { ok: true, name: word, path: known[word] } : { ok: false, message: `no project is called ${word}` }),
    // project.open's refusal, which it decides (open.test.ts).
    openProject: async (folder, name) => {
      if (folder === '/work/gone') return { refused: `${name}'s folder, ${folder}, does not exist` };
      const open = [...paths].find(([, each]) => each === folder);
      if (open) return open[0];
      opened.push(folder);
      paths.set(3, folder);
      panes.set(3, [0]);
      return 3;
    },
    openPanes: (slot) => panes.get(slot) ?? [],
    open: async (slot) => {
      const open = panes.get(slot) ?? [];
      open.push(open.length);
      return { index: open.length - 1 };
    },
    directoryOf: (id) => paths.get(paneFromId(id).slot),
    agentIn: (id) => working.has(id),
    inTurn: () => false,
    dispatcherOf: (id) => working.get(id),
    startWorker: async (id, start) => {
      working.set(id, start.dispatcherPath);
      started.push({ id, ...start });
      return { output: '' };
    },
    close: async (id) => {
      const { slot, index } = paneFromId(id);
      panes.set(slot, (panes.get(slot) ?? []).filter((each) => each !== index));
      working.delete(id);
      return { output: '' };
    },
  });
  const answer = readyRequests(ports);
  const ask = (words: string[], directory = '/work/desk') => answer({ directory, args: words });
  return { ask, answer, ports, started, opened, told, panes, working };
}

describe('sessionRequests across projects', () => {
  it('claims a pane on a project already open, and runs it there reporting to the asker\'s main', async () => {
    const { ask, started, opened } = pages();
    expect(await ask(['claim', '--project', 'api'])).toEqual({ ok: true, output: '2:1' });
    expect(opened).toEqual([]);
    expect(await ask(['run', '2:1', '--terminal', 'fix the tests'])).toEqual({ ok: true, output: 'started api-terminal-2 in 2:1, in /work/api dashboard://pane/2:1' });
    expect(started[0]).toMatchObject({ id: '2:1', directory: '/work/api', dispatcherPath: '/work/desk' });
    expect(await ask(['release', '2:1'])).toEqual({ ok: true, output: 'released 2:1' });
    expect(await ask(['release', '2:1'])).toMatchObject({ ok: false });
  });

  it('tells the main that claimed a pane on another page when its worker is done', async () => {
    const { ask, told } = pages();
    await ask(['claim', '--project', 'api']);
    await ask(['run', '2:1', 'fix the tests']);
    await ask(['notify', '2:1', 'done'], '/anywhere');
    stayStopped();
    expect(told).toEqual([`-2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
  });

  // A restart forgets who ran it; the dispatcher main saved with the pane in the saved layout says.
  it('tells the main that dispatched a worker resumed on another page after a restart', async () => {
    const { answer, told, panes, working } = pages();
    panes.set(2, [0, 1]);
    working.set('2:1', '/work/desk');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told).toEqual([`-2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
    expect(await answer({ directory: '/work/desk', args: ['release', '2:1'] })).toEqual({ ok: true, output: 'released 2:1' });
  });

  // The popup reads the same saved dispatcher, so the worker is listed under the main it reports to.
  it('lists a worker resumed on another page after a restart under the main that dispatched it', () => {
    const { answer, panes, working } = pages();
    panes.set(2, [0, 1]);
    working.set('2:1', '/work/desk');
    expect(answer.workers()).toEqual([
      { id: '2:1', dispatcher: -2, project: 'api', name: 'api-terminal-2', about: '', status: 'working' },
    ]);
  });

  it('takes a report read by the main that claimed the pane from another page', async () => {
    const { ask, answer, told } = pages();
    await ask(['claim', '--project', 'api']);
    await ask(['run', '2:1', 'fix the tests']);
    answer.heard(-2, 'api-terminal-2');
    await ask(['notify', '2:1', 'done'], '/anywhere');
    stayStopped();
    expect(told).toEqual([]);
  });

  it('takes no report read by the pane\'s own page main when another page claimed it', async () => {
    const { ask, answer, told } = pages();
    await ask(['claim', '--project', 'api']);
    await ask(['run', '2:1', 'fix the tests']);
    answer.heard(2, 'api-terminal-2');
    await ask(['notify', '2:1', 'done'], '/anywhere');
    stayStopped();
    expect(told).toEqual([`-2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`]);
  });

  it('lists a worker claimed on another page under the main that ran it', async () => {
    const { ask, answer } = pages();
    await ask(['claim', '--project', 'api']);
    await ask(['run', '2:1', 'fix the tests']);
    expect(answer.workers()).toMatchObject([{ id: '2:1', dispatcher: -2, project: 'api', name: 'api-terminal-2' }]);
  });

  it('opens a closed project before claiming a pane on its page', async () => {
    const { ask, opened } = pages();
    expect(await ask(['claim', '--project', 'shop'])).toEqual({ ok: true, output: '3:1' });
    expect(opened).toEqual(['/work/shop']);
  });

  it('refuses a name projects.yaml does not give, and a project whose folder is gone', async () => {
    const { ask } = pages();
    expect(await ask(['claim', '--project', 'zzz'])).toEqual({ ok: false, output: 'no project is called zzz' });
    expect(await ask(['claim', '--project', 'gone'])).toEqual({ ok: false, output: "gone's folder, /work/gone, does not exist" });
  });

  it('keeps a pane another project claimed out of reach of every other asker', async () => {
    const { ask } = pages();
    await ask(['claim', '--project', 'shop']);
    expect(await ask(['run', '3:1', 'go'], '/work/api')).toEqual({ ok: false, output: '3:1 is not a pane of this project' });
    // The project's own main may still use a pane on its own page.
    expect(await ask(['run', '3:1', 'go'], '/work/shop')).toMatchObject({ ok: true });
  });

  it('forgets who claimed a pane once its number is claimed again on its own page', async () => {
    const { ask, ports } = pages();
    await ask(['claim', '--project', 'api']);
    // Closed by hand, not released: the number is free and the api's own claim takes it.
    await ports.close('2:1');
    expect(await ask(['claim'], '/work/api')).toEqual({ ok: true, output: '2:1' });
    expect(await ask(['run', '2:1', 'go'])).toEqual({ ok: false, output: '2:1 is not a pane of this project' });
  });

  it('lists every open page\'s panes with --all, each line led by its project', async () => {
    const { ask } = pages();
    await ask(['claim', '--project', 'api']);
    expect((await ask(['list', '--all'])).output).toBe([
      'desk\t-2:0\tmain\tmain\t/work/desk',
      'api\t2:0\tmain\tmain\t/work/api',
      'api\t2:1\tterminal 2\tidle\t/work/api',
    ].join('\n'));
    expect((await ask(['list'])).output).toBe('-2:0\tmain\tmain\t/work/desk');
  });

  // Main read each worker's report one call at a time.
  it('ends each line with both ends of its worker\'s last message on one line with --reports', async () => {
    const { ports } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    answer.notify('2:1', 'done', undefined, { lastMessage: `Opened #12.\n\t${'x'.repeat(300)}` });
    const lines = (await answer({ directory: '/work/api', args: ['list', '--reports'] })).output.split('\n');
    expect(lines[0]).toBe('2:0\tmain\tmain\t/work/api\t');
    expect(lines[1].split('\t')[4]).toBe(`Opened #12. ${'x'.repeat(88)} … 112 characters cut … ${'x'.repeat(100)}`);
  });

  // The notice cuts a long report in its middle and sends main here for the rest (workers-decision-21).
  it('keeps a report far past the notice\'s cut whole for pane report, before a release and after it', async () => {
    const { ports } = project();
    const answer = readyRequests(ports);
    const message = `Outcome: opened #12.\n${'x'.repeat(60_000)}\nCaveats: none.`;
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    answer.notify('2:1', 'done', undefined, { lastMessage: message });
    expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output.endsWith(`\n\n${message}`)).toBe(true);
    expect((await answer({ directory: '/work/api', args: ['release', '2:1'] })).ok).toBe(true);
    expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output.endsWith(`\n\n${message}`)).toBe(true);
  });
});
