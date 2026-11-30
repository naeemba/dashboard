import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { paneOfKey } from '../panes/pane-host-protocol';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';
import { exitFile, JOB_HOST_FOLDER, jobArguments, jobKey, jobLog, lastLines, writtenExit } from './job-command';

describe('a job as the pane host runs it', () => {
  it('is keyed on a folder no project has, by its number', () => {
    expect(paneOfKey(jobKey('j12'))).toEqual({ projectPath: JOB_HOST_FOLDER, index: 12 });
    expect(path.isAbsolute(JOB_HOST_FOLDER)).toBe(false);
  });

  posixCommandsOnly('writes the command\'s output to the log and its exit code beside it, in its own shell', () => {
    const log = jobLog(temporaryFolder('job-command-'), 'j3');
    const { file, args } = jobArguments('echo out; echo err >&2; exit 3', log, { SHELL: '/bin/sh' });
    expect(() => execFileSync(file, args)).toThrow();
    expect(readFileSync(log, 'utf8')).toBe('out\nerr\n');
    expect(writtenExit(readFileSync(exitFile(log), 'utf8'))).toBe(3);
  });

  it('runs sh on Windows by name, and the command in /bin/sh when the call had no SHELL', () => {
    expect(jobArguments('pnpm check', 'j1.log', {}, 'win32').file).toBe('sh');
    expect(jobArguments('pnpm check', 'j1.log', {}, 'linux').args.slice(-3)).toEqual(['/bin/sh', '-c', 'pnpm check']);
  });

  it('reads an exit file only when it holds a code', () => {
    expect(writtenExit(null)).toBeNull();
    expect(writtenExit('')).toBeNull();
    expect(writtenExit('0\n')).toBe(0);
  });

  it('keeps the last lines of a log, its blank end left out', () => {
    expect(lastLines('a\nb\nc\n\n', 2)).toEqual(['b', 'c']);
    expect(lastLines('', 5)).toEqual([]);
  });
});
