import { describe, expect, it } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';

// A project's main asks another project's main for work there rather than opening a pane on its page
// (workers-decision-19); a released worker's report stays readable to whoever asks after it.

const crm = { findProject: (word: string) => ({ ok: true as const, name: word, path: word === 'api' ? '/work/api' : '/work/crm' }) };
const fromMain = { directory: '/work/api', pane: '2:0', paneProject: '/work/api' };

describe('work in another project', () => {
  it('refuses a start or a claim on another project\'s page from a project\'s main, naming who to ask', async () => {
    const answer = readyRequests(project(crm).ports);
    const started = await answer({ ...fromMain, args: ['start', '--project', 'crm', 'run the live test'] });
    expect(started.ok).toBe(false);
    expect(started.output).toContain('/work/crm is another project\'s');
    expect(started.output).toContain('give that session the task with `node "$DASHBOARD_COMMAND" message send <that name> "<the task>"`');
    expect((await answer({ ...fromMain, args: ['claim', '--project', 'crm'] })).output).toContain('another project\'s');
  });

  it('leaves alone a start on main\'s own project, from a worker, or typed outside the app', async () => {
    const answer = readyRequests(project(crm).ports);
    const asks = [
      { ...fromMain, args: ['start', '--project', 'api', 'run the tests'] },
      { ...fromMain, pane: '2:1', args: ['start', '--project', 'crm', 'run the tests'] },
      { directory: '/work/api', args: ['start', '--project', 'crm', 'run the tests'] },
    ];
    for (const ask of asks) expect((await answer(ask)).output).not.toContain('another project\'s');
  });
});

describe('pane report on a released pane', () => {
  it('answers with when and by whom it was released, and its worker\'s last message', async () => {
    const answer = readyRequests(project().ports);
    await answer({ ...fromMain, args: ['claim'] });
    await answer({ ...fromMain, args: ['run', '2:1', 'run the tests'] });
    answer.notify('2:1', 'done', undefined, { lastMessage: 'Tests pass.' });
    expect((await answer({ ...fromMain, args: ['release', '2:1'] })).ok).toBe(true);
    const report = await answer({ ...fromMain, args: ['report', '2:1'] });
    expect(report.ok).toBe(true);
    expect(report.output).toMatch(/^2:1 was released at \d+:\d\d[ap]m by main-api; api-terminal-2's last message:\n\nTests pass\.$/);
  });

  it('refuses as before for a pane no worker was released from', async () => {
    const answer = readyRequests(project().ports);
    expect(await answer({ ...fromMain, args: ['report', '2:3'] })).toEqual({ ok: false, output: '2:3 is not open — claim prints one that is' });
  });
});
