import { emptyBoard, type Board } from '../../shared/board/board';
import { BOARD_FOLDER_PATH, peekBoard } from './board-store';
import { runBoardCommand } from './board-cli';
import { ExpectedFailure, failureLine } from '../command/failure-line';
import { noDefaultBranchMessage } from '../app/default-branch';
import { defaultBranchNow, projectRemoteNow } from '../app/base-branch';
import { git, gitMessage } from '../app/git';
import { mayHaveLanded } from './board-sync';
import { publishBoard, type PublishBase, type PublishChange } from './board-publish-git';
import { boardAddArguments, commitMessage, noBoardMessage, parseCreateTaskArguments, type CreateTaskOptions } from './create-task';

// The whole of the create-task program outside create-task.ts: git, the file and the terminal. The
// card goes onto the remote's default branch through publishBoard, the same fetch, commit and push the
// `board` command's sync makes, so the branch, HEAD, index and working tree it is run from are left
// exactly as they were, and a board change never rides along in a feature branch. Unlike the sync, the
// checkout's own board edits are not published with it, and the checkout is not moved.
//
// No DASHBOARD_BOARD needed: the board is written in-process by the `board` command's own `add`, so
// this runs the same from a plain terminal, another project or a headless agent.

// What the card's edit says of it: the `add`'s own line, and the note --seed ends it with.
type Added = { output: string; seedNote: string };

// --seed with no board on the default branch: this checkout's copy when it has one, otherwise the empty
// board readBoard answers with.
function seedBoard(repositoryRoot: string, branch: string): { board: Board; seedNote: string } {
  const local = peekBoard(repositoryRoot);
  if (local === null) return { board: emptyBoard(), seedNote: ` — ${BOARD_FOLDER_PATH} created on ${branch}` };
  return { board: local, seedNote: ` — ${BOARD_FOLDER_PATH} created on ${branch} from the local copy` };
}

function addCard(repositoryRoot: string, branch: string, options: CreateTaskOptions & { remote: string }) {
  return async ({ board }: PublishBase): Promise<PublishChange<Added>> => {
    let seedNote = '';
    if (board === null) {
      if (!options.seed) return { refusal: noBoardMessage(options.remote, branch) };
      ({ board, seedNote } = seedBoard(repositoryRoot, branch));
    }
    const result = runBoardCommand(board, boardAddArguments(options));
    if (!result.ok) return { refusal: result.message };
    // `add` always answers with a changed board; the type only says it might not.
    if (result.board === null) return { refusal: 'add changed nothing' };
    return { board: result.board, message: commitMessage(options.title), value: { output: result.output, seedNote } };
  };
}

function refuse(message: string): number {
  process.stderr.write(`create-task: ${message}\n`);
  return 1;
}

async function run(commandArguments: readonly string[], directory: string): Promise<number> {
  const parsed = parseCreateTaskArguments(commandArguments);
  if ('message' in parsed) return refuse(parsed.message);
  const [repositoryRoot, gitDirectory] = (await git(['rev-parse', '--show-toplevel', '--absolute-git-dir'], directory).catch((error: unknown) => {
    throw new ExpectedFailure(gitMessage(error));
  })).split('\n');
  const remote = parsed.options.remote ?? projectRemoteNow(repositoryRoot);
  const options = { ...parsed.options, remote };
  const branch = defaultBranchNow(repositoryRoot, remote);
  if (branch === null) return refuse(noDefaultBranchMessage(remote));

  const request = { cwd: repositoryRoot, gitDirectory, remote, branch, edit: addCard(repositoryRoot, branch, options) };
  if (options.dryRun) {
    const staged = await publishBoard({ ...request, dryRun: true });
    if ('refusal' in staged) return refuse(staged.refusal);
    // What the commit would hold: the card's own file, and on a board still kept in board.json, the
    // move of every card into the folder.
    process.stdout.write(`${staged.staged}\n(dry run) would add ${staged.value.output} on ${branch}${staged.value.seedNote}\n`);
    return 0;
  }
  const published = await publishBoard(request);
  if ('refusal' in published) {
    const target = `${remote}/${branch}`;
    return refuse(mayHaveLanded(published.refusal) ? `${published.refusal}; check ${target} for the card before running create-task again` : published.refusal);
  }
  const { commit, value } = published;
  process.stdout.write(`${value.output}  on ${branch} (${(commit ?? published.tip).slice(0, 8)})${value.seedNote}\n`);
  return 0;
}

export async function runCreateTask(commandArguments: readonly string[], directory: string): Promise<number> {
  try {
    return await run(commandArguments, directory);
  } catch (error: unknown) {
    process.stderr.write(`create-task: ${failureLine(error)}\n`);
    return 1;
  }
}
