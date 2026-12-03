import { describe, expect, it } from 'vitest';
import { JOB_USAGE, parseJobCommand } from './job-cli';

describe('parseJobCommand', () => {
  it('reads run\'s words as the command, after a -- or not', () => {
    expect(parseJobCommand(['run', '--', 'pnpm', 'check'])).toEqual({ ok: true, command: { verb: 'run', command: 'pnpm check', wait: false } });
    expect(parseJobCommand(['run', 'cd web && pnpm test'])).toEqual({ ok: true, command: { verb: 'run', command: 'cd web && pnpm test', wait: false } });
    expect(parseJobCommand(['run', '--wait', '--', 'pnpm', 'check'])).toEqual({ ok: true, command: { verb: 'run', command: 'pnpm check', wait: true } });
    expect(parseJobCommand(['run', '--wait', '--'])).toMatchObject({ ok: false });
    expect(parseJobCommand(['run', '--wiat', '--', 'pnpm', 'check'])).toEqual({ ok: false, message: 'no --wiat here; this command takes --wait' });
    expect(parseJobCommand(['run', '--', 'vitest', 'run', '--coverage'])).toMatchObject({ ok: true, command: { command: 'vitest run --coverage', wait: false } });
    expect(parseJobCommand(['run', '--'])).toEqual({ ok: false, message: 'job run needs a command: job run -- <command>' });
  });

  it('reads list and cancel, and answers anything else with the usage', () => {
    expect(parseJobCommand(['list'])).toEqual({ ok: true, command: { verb: 'list' } });
    expect(parseJobCommand(['cancel', 'j12'])).toEqual({ ok: true, command: { verb: 'cancel', id: 'j12' } });
    expect(parseJobCommand(['cancel', '12'])).toMatchObject({ ok: false });
    expect(parseJobCommand(['list', 'all'])).toMatchObject({ ok: false });
    expect(parseJobCommand(['wait', 'j1'])).toEqual({ ok: false, message: JOB_USAGE });
  });
});
