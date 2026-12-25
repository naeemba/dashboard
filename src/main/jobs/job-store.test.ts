import { statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { parseJobs, readJobs, writeJobs } from './job-store';
import type { Job } from './jobs';

const stored: Job = {
  id: 'j3', command: 'pnpm check', folder: '/w/app', worktree: '/w/app', environment: { PATH: '/bin' },
  askers: [{ pane: '1:2', paneProject: '/w/app', gone: false }], queuedAt: '2026-11-30T10:00:00.000Z', log: '/d/jobs/j3.log',
  state: 'running', startedAt: '2026-11-30T10:01:00.000Z', unit: 'job-app-j3-ab12.scope',
};

describe('jobs.json', () => {
  it('reads back what it wrote', () => {
    const file = path.join(temporaryFolder('jobs-'), 'jobs.json');
    writeJobs(file, { next: 4, jobs: [stored] });
    expect(readJobs(file)).toEqual({ next: 4, jobs: [{ ...stored, endedAt: undefined, exitCode: undefined, cancelledBy: undefined, failure: undefined }] });
  });

  posixModesOnly('is written private: a job carries its call\'s environment', () => {
    const file = path.join(temporaryFolder('jobs-'), 'jobs.json');
    writeJobs(file, { next: 1, jobs: [] });
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it('keeps whose sandbox a job runs in: without it a restart would run it outside', () => {
    expect(parseJobs({ next: 4, jobs: [{ ...stored, session: 's1' }] }).jobs[0].session).toBe('s1');
  });

  it('leaves out a job that does not read, and starts empty on no file or a broken one', () => {
    expect(parseJobs({ next: 2, jobs: [stored, { ...stored, state: 'lost' }, { ...stored, askers: [] }, 'junk'] }).jobs).toHaveLength(1);
    expect(parseJobs(null)).toEqual({ next: 1, jobs: [] });
    expect(parseJobs({ next: -1 })).toEqual({ next: 1, jobs: [] });
    expect(readJobs(path.join(temporaryFolder('jobs-'), 'none.json'))).toEqual({ next: 1, jobs: [] });
  });

  it('reads a waiting asker back as an ordinary one: a restart cut its wait, so its result is typed in', () => {
    const waited = { ...stored, askers: [{ ...stored.askers[0], waits: true }] };
    expect(parseJobs({ next: 4, jobs: [waited] }).jobs[0].askers).toEqual([{ pane: '1:2', paneProject: '/w/app', gone: false }]);
  });
});
