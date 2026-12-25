import { loginShellSearchPath } from '../../app/shell-path';
import { projectRoot } from '../../board/board-store';
import { recordedCheckoutOf } from '../../board/linked-worktree';
import { failureLine } from '../../command/failure-line';
import { projectNamedInFile } from '../../projects/project-named';
import { RECIPES } from '../recipes/recipes';
import { startPorts, writtenChoices } from './machine-choice';
import { listLines, parseProfileCommand, printable, projectHere, purposesOf, whichAnswer } from './profile-cli';
import { startChoice } from './start-choice';

export async function runProfileProgram(words: readonly string[]): Promise<number> {
  const command = parseProfileCommand(words);
  const fail = (message: string): number => {
    process.stderr.write(`${message}\n`);
    return 1;
  };
  if ('message' in command) return fail(command.message);
  try {
    const named = command.project === undefined ? null : projectNamedInFile(command.project);
    if (named !== null && !named.ok) return fail(named.message);
    const folder = named === null ? projectHere(process.env.DASHBOARD_PANE_PROJECT, process.cwd(), (from) => projectRoot(from, recordedCheckoutOf), recordedCheckoutOf)
      // A worktree listed as a project of its own is still held to what the person says for its checkout.
      : recordedCheckoutOf(named.path) ?? named.path;
    const choices = writtenChoices(folder);
    const ports = startPorts(loginShellSearchPath, process.env.PATH ?? '');
    if (command.verb === 'which') {
      const { text, code } = whichAnswer(await startChoice(command.asked, choices, ports));
      (code === 0 ? process.stdout : process.stderr).write(`${printable(text)}\n`);
      return code;
    }
    const starts = await Promise.all(purposesOf(choices).map(async (purpose) => ({ purpose, choice: await startChoice({ purpose }, choices, ports) })));
    process.stdout.write(`${printable(listLines(choices, starts, RECIPES))}\n`);
    return 0;
  } catch (error: unknown) {
    return fail(failureLine(error));
  }
}
