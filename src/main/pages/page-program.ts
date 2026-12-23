import { homedir } from 'node:os';
import { readText } from '../app/missing-file';
import { failureLine } from '../command/failure-line';
import { runPageCommand } from './page-cli';
import { PAGES_FOLDER } from './pages-store';

// The whole of `dashboard page` outside page-cli.ts: the file read and the answer printed.
export function runPageProgram(commandArguments: readonly string[]): number {
  try {
    const answer = runPageCommand(commandArguments, PAGES_FOLDER, homedir(), readText);
    if (answer.out !== '') process.stdout.write(`${answer.out}\n`);
    if (answer.error !== '') process.stderr.write(`${answer.error}\n`);
    return answer.code;
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 2;
  }
}
