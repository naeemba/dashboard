import { isManagerHomeDirectory, projectRoot } from '../board/board-store';
import { boardTarget } from '../board/board-target';
import { projectNamedInFile } from '../projects/project-named';
import { baseBranch } from '../app/base-branch';
import { projectForge } from '../app/forge';
import { runProgram } from '../app/git';
import { findNextDocsId, parseDocsCommand } from './docs-cli';
import { failureLine } from './failure-line';
import { answering, gitHubIn, retried } from './gh-answer';

// The whole of `dashboard docs` outside docs-cli.ts: the folder, git, gh or glab, and the answer
// printed. The project is found as `pr` finds it: --project, else the one the folder is in.
export async function runDocsProgram(commandArguments: readonly string[]): Promise<number> {
  const project = boardTarget(commandArguments, process.cwd(), { isHome: isManagerHomeDirectory, projectRoot, named: projectNamedInFile });
  const parsed = project.ok ? parseDocsCommand(project.commandArguments) : project;
  if (!project.ok || !parsed.ok) {
    process.stderr.write(`${parsed.ok ? '' : parsed.message}\n`);
    return 1;
  }
  const folder = project.project;
  try {
    const [base, forge] = await Promise.all([baseBranch(folder), projectForge(folder, runProgram)]);
    const github = gitHubIn(folder);
    const answer = await findNextDocsId({
      git: (words) => answering('git')(folder, words),
      forge,
      forgeCli: forge === 'github' ? (words) => retried(github, words) : (words) => answering('glab')(folder, words),
    }, base, parsed);
    if (!answer.ok) {
      process.stderr.write(`${answer.message}\n`);
      return 1;
    }
    for (const line of answer.unread) process.stderr.write(`left out, its diff unread: ${line}\n`);
    process.stdout.write(`${answer.id}\n`);
    return 0;
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 1;
  }
}
