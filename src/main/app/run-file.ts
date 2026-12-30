import { execFile } from 'node:child_process';
import { failureText } from '../../shared/errors/failure';

// A short program run to its end, in this process or, in the app, in the program helper (program-helper.ts).
// Starting a program copies the memory map of the process that starts it, so with main at 340 to 505 MB one
// start held the window for up to 0.4 s; the helper is small and nobody waits on it.

// What crosses to the helper and back: plain data only.
export type ProgramCall = {
  file: string;
  args: string[];
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeout?: number; maxBuffer?: number };
  // Written to the program's standard input, which is closed after it.
  input?: string;
};
type ProgramFailure = { message: string; code?: string | number | null; killed?: boolean; signal?: NodeJS.Signals | null };
export type ProgramAnswer = { stdout: string; stderr: string; failure: ProgramFailure | null };

// Never rejects: a failure is an answer.
export function runHere({ file, args, options, input }: ProgramCall): Promise<ProgramAnswer> {
  return new Promise<ProgramAnswer>((resolve) => {
    const child = execFile(file, args, { ...options, encoding: 'utf8' }, (error, stdout, stderr) => {
      resolve({ stdout, stderr, failure: error && { message: error.message, code: error.code, killed: error.killed, signal: error.signal } });
    });
    if (input === undefined) return;
    // A program that exits before reading all of it closes the pipe: its exit code is the answer, the EPIPE is not.
    child.stdin?.on('error', () => {});
    child.stdin?.end(input);
  }).catch((error: unknown) => ({ stdout: '', stderr: '', failure: { message: failureText(error) } }));
}

let run = runHere;

// Where every runFile after this runs. The `dashboard` command and the runner never call it: they are
// small themselves.
export function runFilesIn(runner: typeof runHere): void {
  run = runner;
}

// Rejects as a promisified execFile does, with the exit code, the signal and what the program printed on
// the error.
export async function runFile(file: string, args: string[], options: ProgramCall['options'] = {}, input?: string): Promise<{ stdout: string; stderr: string }> {
  // The environment as it is now: the helper's own is main's from when it was started.
  const { stdout, stderr, failure } = await run({ file, args, options: { ...options, env: options.env ?? { ...process.env } }, input });
  if (failure !== null) throw Object.assign(new Error(failure.message), failure, { stdout, stderr });
  return { stdout, stderr };
}
