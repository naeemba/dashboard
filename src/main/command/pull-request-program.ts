import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { text } from 'node:stream/consumers';
import { isManagerHomeDirectory, projectRoot } from '../board/board-store';
import { boardTarget } from '../board/board-target';
import { projectNamedInFile } from '../projects/project-named';
import { projectRemote } from '../app/base-branch';
import { readOnce } from '../app/read-once';
import { fastForwardCheckout } from './fast-forward-checkout';
import { failureLine } from './failure-line';
import { answering, gitHubIn } from './gh-answer';
import { conflictedFiles, landedAroundVerdict, landPullRequest, parsePullRequestCommand, pushCleanMerge, releaseLanded, waitOnPullRequest } from './pull-request-cli';
import { type Conflicts } from './pull-request-head';
import { gitHubFolder, readCommentBody, writePullRequest } from './pull-request-write-cli';
import { askCiSlot, askConflicted, askLanded } from '../workers/session-socket';

// The whole of `dashboard pr` outside pull-request-cli.ts: the folder, gh, and the answer printed. The
// project is found as `board` finds it (board-target.ts): --project, else the one the folder is in.
export async function runPullRequestProgram(commandArguments: readonly string[]): Promise<number> {
  const here = process.cwd();
  const project = boardTarget(commandArguments, here, { isHome: isManagerHomeDirectory, projectRoot, named: projectNamedInFile, paneProject: process.env.DASHBOARD_PANE_PROJECT || undefined });
  const parsed = project.ok ? parsePullRequestCommand(project.commandArguments) : project;
  if (!project.ok || !parsed.ok) {
    process.stderr.write(`${parsed.ok ? '' : parsed.message}\n`);
    return 1;
  }
  const folder = gitHubFolder('write' in parsed ? parsed.write.verb : parsed.verb, { here, project: project.project, named: project.named });
  if (!folder.ok) {
    process.stderr.write(`${folder.message}\n`);
    return 1;
  }
  const github = gitHubIn(folder.folder);
  const git = answering('git');
  // Asked once, and only by a conflict or a merge.
  const remote = readOnce(() => projectRemote(project.project));
  // A conflict is printed as the files it conflicts on, in place of the answer's own line.
  const filesOr = (output: string, conflicts: Conflicts | undefined) => conflicts === undefined
    ? output
    : remote().then((name) => conflictedFiles(git, project.project, name, conflicts));
  try {
    if ('write' in parsed) {
      // A --body-file is the folder the command ran in's, as gh reads it, and `-` is standard input.
      const write = await readCommentBody(parsed.write, (file) => (file === '-' ? text(process.stdin) : readFile(resolve(file), 'utf8')));
      const written = await writePullRequest(github, write);
      (written.ok ? process.stdout : process.stderr).write(`${await filesOr(written.output, written.conflicts)}\n`);
      return written.ok ? 0 : 1;
    }
    // What resolves a conflict is said at once, since the wait then goes on for the new head.
    const said = ({ handed, line }: { handed: boolean; line: string }) => {
      if (line !== '') process.stdout.write(`${line}\n`);
      return handed;
    };
    const cleanMerge = async (conflicts: Conflicts) => said(await pushCleanMerge(git, project.project, await remote(), conflicts));
    const agent = async ({ branch }: Conflicts, target: string) => said(await askConflicted(branch, target, project.project));
    // A worker waiting only on CI gives its slot back meanwhile; main's own run changes nothing.
    const slot = { giveBack: () => askCiSlot('wait', project.project), reclaim: () => askCiSlot('resume', project.project) };
    const answer = parsed.verb === 'land'
      ? await landPullRequest({ ...github, slot }, parsed.target, { cleanMerge, agent })
      : await waitOnPullRequest({ ...github, slot }, parsed.target, cleanMerge);
    // The verdict is the last line printed, so the session that ran it reads its end and nothing more.
    const found = await filesOr(answer.output, answer.conflicts);
    const verdict = answer.pull === undefined ? found : `${found}; ${answer.pull}`;
    const { base } = answer;
    // The merge has gone through: a git that throws (none installed) is a line, never the exit code.
    const forwarded = answer.ok && base !== undefined
      ? `${await remote().then(
        async (name) => (await fastForwardCheckout(git, project.project, name, base)).line,
        (error: unknown) => `${base} is not fast-forwarded: ${failureLine(error)}`,
      )}\n`
      : '';
    // The worker on the merged branch, as the app answers it: released above the verdict, kept in it.
    const landed = landedAroundVerdict(await releaseLanded((branch) => askLanded('branch', branch, project.project), answer, parsed.keep), verdict);
    (answer.ok ? process.stdout : process.stderr).write(`${answer.moved ?? ''}${forwarded}${landed}\n`);
    return answer.ok ? 0 : 1;
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 1;
  }
}

