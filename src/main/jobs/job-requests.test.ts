import { describe, expect, it } from 'vitest';
import type { JobQueue } from '../actions/job/job-queue';
import type { BoundAction } from '../actions/action';
import { answered } from '../workers/session-cli';
import { JOB_REQUEST } from './job-cli';
import { jobRequests } from './job-requests';

// A queue whose actions answer with what they were called with.
function recording(): { queue: JobQueue; calls: [string, Record<string, unknown>][] } {
  const calls: [string, Record<string, unknown>][] = [];
  const bound = (name: string): BoundAction => ({ name, words: [], call: async (raw) => { calls.push([name, raw]); return { output: name }; } });
  const queue = { run: bound('job.run'), list: bound('job.list'), cancel: bound('job.cancel') } as JobQueue;
  return { queue, calls };
}

describe('the job door', () => {
  const slotOfProject = (projectPath: string) => (projectPath === '/work/app' ? 3 : -1);
  const otherwise = async () => answered('elsewhere');

  it('hands a run to the queue for the pane as this run numbers it', async () => {
    const { queue, calls } = recording();
    const answer = jobRequests({ slotOfProject, queue }, otherwise);
    const request = { verb: 'run', command: 'pnpm check', folder: '/work/app', environment: { PATH: '/bin' } };
    expect(await answer({ directory: '/work/app', args: [JOB_REQUEST, '1:2', '/work/app', JSON.stringify(request)] })).toEqual(answered('job.run'));
    expect(calls).toEqual([['job.run', { ...request, pane: '3:2', paneProject: '/work/app' }]]);
  });

  // Without it an agent in the sandbox would stop any job of the project.
  it('hands on whose job is cancelled', async () => {
    const { queue, calls } = recording();
    await jobRequests({ slotOfProject, queue }, otherwise)({ directory: '/work/app', args: [JOB_REQUEST, '1:2', '/work/app', '{"verb":"cancel","id":"j7","session":"s1"}'] });
    expect(calls).toEqual([['job.cancel', { id: 'j7', session: 's1', pane: '3:2', paneProject: '/work/app' }]]);
  });

  it('marks a refusal from the queue as recorded, and a throw as not', async () => {
    const run = (call: BoundAction['call']) => jobRequests({ slotOfProject, queue: { ...recording().queue, run: { name: 'job.run', words: [], call } } }, otherwise)(
      { directory: '/work/app', args: [JOB_REQUEST, '1:2', '/work/app', '{"verb":"run"}'] },
    );
    expect(await run(async () => ({ refused: 'no cd' }))).toEqual({ ok: false, output: 'no cd', recorded: true });
    expect(await run(async () => { throw new Error('disk full'); })).toEqual({ ok: false, output: 'disk full' });
  });

  it('refuses a pane whose project is not open, and a request it cannot read', async () => {
    const { queue } = recording();
    const answer = jobRequests({ slotOfProject, queue }, otherwise);
    expect(await answer({ directory: '/', args: [JOB_REQUEST, '1:2', '/work/gone', '{"verb":"list"}'] })).toMatchObject({ ok: false, output: expect.stringContaining('not open') });
    expect(await answer({ directory: '/', args: [JOB_REQUEST, '1:2', '/work/app', 'not json'] })).toEqual({ ok: false, output: 'the job request was not one the app could read' });
    expect(await answer({ directory: '/', args: [JOB_REQUEST, '1:2', '/work/app', '{"verb":"wait"}'] })).toEqual({ ok: false, output: 'the job request was not one the app could read' });
  });

  it('passes anything else on', async () => {
    const { queue } = recording();
    expect(await jobRequests({ slotOfProject, queue }, otherwise)({ directory: '/', args: ['list'] })).toEqual(answered('elsewhere'));
  });
});
