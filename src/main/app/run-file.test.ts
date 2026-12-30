import { afterEach, describe, expect, it } from 'vitest';
import { runFile, runFilesIn, runHere, type ProgramCall } from './run-file';

afterEach(() => runFilesIn(runHere));

const script = (code: string): [string, string[]] => [process.execPath, ['-e', code]];

describe('runFile', () => {
  it('answers what the program printed, handing it the input', async () => {
    expect(await runFile(...script('process.stdin.pipe(process.stdout); console.error("note")'), {}, 'hello'))
      .toEqual({ stdout: 'hello', stderr: 'note\n' });
  });

  it('rejects with the exit code and what was printed before it', async () => {
    await expect(runFile(...script('console.log("half"); console.error("why"); process.exitCode = 3')))
      .rejects.toMatchObject({ code: 3, stdout: 'half\n', stderr: 'why\n' });
  });

  it('rejects when there is no such program', async () => {
    await expect(runFile('no-such-program-here', [])).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('runs in the helper it was handed, with the environment as it is now', async () => {
    const calls: ProgramCall[] = [];
    runFilesIn((call) => { calls.push(call); return runHere(call); });
    process.env.RUN_FILE_TEST = 'set later';
    try {
      expect((await runFile(...script('process.stdout.write(process.env.RUN_FILE_TEST)'))).stdout).toBe('set later');
    } finally {
      delete process.env.RUN_FILE_TEST;
    }
    expect(calls[0].options.env?.RUN_FILE_TEST).toBe('set later');
  });
});
