import { isManagerHomeDirectory, projectRoot } from '../board/board-store';
import { boardTarget } from '../board/board-target';
import { projectNamedInFile } from '../projects/project-named';
import { baseBranch } from '../app/base-branch';
import { projectForge } from '../app/forge';
import { runProgram } from '../app/git';
import { findNextDocsId, othersNumbers, parseDocsCommand } from './docs-cli';
import { failureLine } from './failure-line';
import { answering, gitHubIn, retried } from './gh-answer';
import { openPullRequests } from '../board/merge-request';

// Each call to git, gh or glab: a stalled fetch or diff fails rather than holding the answer forever.
const TIMEOUT_MS = 60_000;

// The whole of `dashboard docs` outside docs-cli.ts: the folder, git, gh or glab, and the answer
// printed. The project is found as `pr` finds it: --project, else the one the folder is in.
export async function runDocsProgram(commandArguments: readonly string[]): Promise<number> {
  const project = boardTarget(commandArguments, process.cwd(), { isHome: isManagerHomeDirectory, projectRoot, named: projectNamedInFile, paneProject: process.env.DASHBOARD_PANE_PROJECT || undefined });
  const parsed = project.ok ? parseDocsCommand(project.commandArguments) : project;
  if (!project.ok || !parsed.ok) {
    process.stderr.write(`${parsed.ok ? '' : parsed.message}\n`);
    return 1;
  }
  const folder = project.project;
  try {
    const [base, forge] = await Promise.all([baseBranch(folder), projectForge(folder, runProgram)]);
    const github = gitHubIn(folder, TIMEOUT_MS);
    const answer = await findNextDocsId({
      git: (words) => answering('git', TIMEOUT_MS)(folder, words),
      openNumbers: async () => {
        // The branch the command ran on, none when its folder is in no repository.
        const [open, head] = await Promise.all([
          openPullRequests(runProgram, folder, TIMEOUT_MS),
          answering('git', TIMEOUT_MS)(process.cwd(), ['rev-parse', '--abbrev-ref', 'HEAD']),
        ]);
        return othersNumbers(open, head.ok ? head.output : '');
      },
      diff: forge === 'github'
        ? (number) => retried(github, ['pr', 'diff', String(number)])
        : (number) => answering('glab', TIMEOUT_MS)(folder, ['mr', 'diff', String(number), '--raw']),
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
