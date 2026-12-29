import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';
import { PAUSE_CEILING_MS } from '../../shared/workers/done-report';
import { REPORT_SETTLE_MS } from './stop-notices';

// The pane's finished mark follows the verdict main's stop notice is told on (panes-decision-9).
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('a worker\'s finished mark', () => {
  it('marks main\'s worker finished only on its notice\'s verdict, never on a stop paused on its own work', async () => {
    const { ports, marked } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(marked).toEqual(['2:1 running']);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    expect(marked).toEqual(['2:1 running']);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(marked).toEqual(['2:1 running', '2:1 reported']);
  });

  it('marks a worker no main dispatched finished on a stop that waits on nothing, never on a pause', async () => {
    const { ports, marked, open, agents } = project();
    open.push(1);
    agents.add('2:1');
    const answer = readyRequests(ports);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    expect(marked).not.toContain('2:1 done');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    expect(marked).toContain('2:1 done');
  });
});

// Ten seconds, and the whole of main's turn, pass between a worker's last word and the notice of it: a
// quit in between used to lose the report.
describe('a finished worker\'s report', () => {
  it('is written down the moment it stops, and told as that same message', async () => {
    const { ports, drafts, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0', '--last-message', 'All tests pass.'] });
    expect([...drafts.values()]).toEqual([expect.stringMatching(/^2 [^]*All tests pass\./)]);
    expect(told).toEqual([]);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(drafts.size).toBe(0);
    expect(told).toEqual([expect.stringMatching(/^2 [^]*All tests pass\./)]);
  });

  it('starts the count between it and its main again, which a pause does not', async () => {
    const { ports, told, reportsGiven } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    vi.advanceTimersByTime(PAUSE_CEILING_MS);
    expect([told.length, reportsGiven]).toEqual([1, []]);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect([told.length, reportsGiven]).toEqual([2, ['2:1 to 2']]);
  });

  it('is taken back when the worker goes on, and never written for a turn you typed', async () => {
    const { ports, drafts, told, personTyped } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running', '--prompt-source', 'user'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0', '--last-message', 'first'] });
    expect(drafts.size).toBe(1);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running', '--prompt-source', 'user'] });
    expect(drafts.size).toBe(0);
    expect(personTyped).toEqual(['2:1']);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running', '--prompt-source', 'user', '--app-wrote', 'yes'] });
    expect(personTyped).toEqual(['2:1']);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0', '--last-message', 'yours'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect([drafts.size, told]).toEqual([0, []]);
  });
});

describe('a prompt on a turn of yours', () => {
  it('counts as typed by you, except for the words the app has just sent', async () => {
    const { ports, agents, open, prompted, personTyped } = project();
    open.push(1);
    agents.add('2:1');
    const answer = readyRequests(ports);
    const prompt = () => answer({ directory: '/anywhere', args: ['notify', '2:1', 'running', '--prompt-source', 'user'] });
    // The first is the one the worker was started on.
    await prompt();
    await prompt();
    expect(personTyped).toEqual(['2:1']);
    answer.ask('2:1', 'continue');
    expect(prompted).toEqual(['2:1 continue']);
    await prompt();
    expect(personTyped).toEqual(['2:1']);
    await prompt();
    expect(personTyped).toEqual(['2:1', '2:1']);
  });

  // A worker on a turn of yours, so that the app's words go to it bare.
  function onYourTurn(overrides: Parameters<typeof project>[0] = {}) {
    const fake = project(overrides);
    fake.open.push(1);
    fake.agents.add('2:1');
    const answer = readyRequests(fake.ports);
    const youType = () => { answer.notify('2:1', 'running', undefined, { promptSource: 'user' }); };
    youType();
    youType();
    fake.personTyped.length = 0;
    return { ...fake, answer, youType };
  }

  it('counts as typed by you after a turn of the app\'s words whose hook named no source', () => {
    const { answer, youType, personTyped } = onYourTurn();
    answer.ask('2:1', 'continue');
    answer.notify('2:1', 'running');
    answer.notify('2:1', 'done');
    youType();
    expect(personTyped).toEqual(['2:1']);
  });

  it('counts as typed by you after words of the app\'s the pane refused, which are logged', () => {
    const logged: string[] = [];
    const { answer, youType, personTyped } = onYourTurn({ prompt: () => 'its agent is gone', log: (id, text) => { logged.push(`${id} ${text}`); } });
    answer.ask('2:1', 'continue');
    expect(logged).toEqual(['2:1 `continue` not sent: its agent is gone']);
    youType();
    expect(personTyped).toEqual(['2:1']);
  });

  it('counts as typed by you in the turn an agent of the runner\'s was handed the app\'s words for', () => {
    // The runner tells the hook of the prompt while it is given it.
    const { answer, youType, personTyped } = onYourTurn({
      prompt: (id) => { answer.notify(id, 'running', undefined, { promptSource: 'sdk', handed: true }); return null; },
    });
    answer.ask('2:1', 'continue');
    expect(personTyped).toEqual([]);
    youType();
    expect(personTyped).toEqual(['2:1']);
  });
});
