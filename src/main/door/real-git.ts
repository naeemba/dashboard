import { execFileSync, spawn } from 'node:child_process';
import { constants } from 'node:os';

// The git the helpers stand before, in the sandbox beside them. `before` is what the agent wrote ahead of the
// command (`-C <folder>`).
export type RealGit = {
  // Its first line. Throws when git does.
  answer(...words: string[]): string;
  // Everything it prints, less the last line's end, or null when it fails.
  tryAnswer(...words: string[]): string | null;
  // As the agent would run it, with its input and output.
  run(words: string[]): Promise<number>;
};

// A program in the place of this one: with its input and output, and the signals it gets.
export const runHere = (program: string, words: string[]): Promise<number> => new Promise((resolve, reject) => {
  const child = spawn(program, words, { stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => { child.kill(signal); });
  child.once('error', reject);
  child.once('exit', (code, signal) => resolve(code ?? 128 + constants.signals[signal ?? 'SIGTERM']));
});

export function realGit(program: string, before: string[]): RealGit {
  const ask = (words: string[]): string => execFileSync(program, [...before, ...words], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  return {
    answer: (...words) => ask(words).split('\n')[0],
    tryAnswer(...words) {
      try {
        return ask(words).trimEnd();
      } catch {
        return null;
      }
    },
    run: (words) => runHere(program, [...before, ...words]),
  };
}

// Not with `--short`, which says `heads/one` where a tag is named `one` too.
export const branchOf = (reference: string): string => reference.trim().replace(/^refs\/heads\//, '');
export function currentBranch(git: RealGit): string | null {
  const reference = git.tryAnswer('symbolic-ref', '-q', 'HEAD');
  return reference === null ? null : branchOf(reference);
}
