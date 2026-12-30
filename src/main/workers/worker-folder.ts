import type { Refused, WorkerState } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { isRefused, wholeCardId } from '../actions/action';
import type { Throwaway } from '../actions/worktree/throwaway';
import type { RunWords } from './session-cli';
import type { SessionPorts } from './session-ports';
import { neighboursCaveat, worktreeNeighbours, worktreePrompt } from './worktree-neighbours';
import type { WorktreeHeld } from './worktree-held';

// Which folder a worker runs in: its card's worktree, a new throwaway, the one `--in` names, or the
// project's own checkout.

type FolderPorts = Pick<SessionPorts, 'cardWorktree' | 'makeWorktree' | 'makeCardWorktree' | 'setUpLeft' | 'agentIn' | 'markThrowaway' | 'checkRunFolder' | 'pool'>;

type FolderLedger = {
  // The throwaway each pane was given; a new one is put in here.
  throwaways: Map<string, Throwaway>;
  worktreeHeld(worktree: string): WorktreeHeld | undefined;
  // What another pane's worker was asked, and what its hooks last said.
  about(id: string): string | undefined;
  state(id: string): WorkerState | undefined;
};

// `addedPrompt`: what the folder has its worker told after its task. `caveats`: what the asker is told.
type WorkerFolder = { directory: string; cardId: string | null; addedPrompt: string; caveats: string };

const warned = (warning: string | undefined): string => (warning === undefined ? '' : ` (${warning})`);
const setUpPrompt = (command: string | undefined): string => (command === undefined ? '' : `\n\nNothing is installed in this worktree yet. Before you run anything of the project: \`${command}\``);
// To an agent in the sandbox that is not the first there: the one before it may have ended before it installed.
const setUpAgainPrompt = (command: string | undefined): string => (command === undefined ? '' : `\n\nThe app installed nothing in this worktree, and an agent before you may not have either. If nothing is installed, before you run anything of the project: \`${command}\``);

export async function workerFolder(id: string, projectPath: string, words: RunWords, ports: FolderPorts, ledger: FolderLedger): Promise<WorkerFolder | Refused> {
  const { prompt, card, worktree, from, folder, as } = words;
  // One throwaway per pane, or release would forget the first.
  const held = ledger.throwaways.get(id);
  if (worktree && held !== undefined) return { refused: `${id} still holds ${held.worktreePath} — release it first` };
  const cardId = card === null ? null : wholeCardId(projectPath, card, ports.pool.board);
  if (isRefused(cardId)) return cardId;
  const plain = { cardId, addedPrompt: '', caveats: '' };
  const standing = (directory: string, itsWorktree = directory): WorkerFolder =>
    ({ ...plain, directory, addedPrompt: as === 'agent' ? setUpAgainPrompt(ports.setUpLeft(itsWorktree)) : '' });
  if (cardId !== null) {
    const directory = ports.cardWorktree(projectPath, cardId);
    if (directory === undefined) {
      if (as !== 'agent') return { refused: `card ${cardId} has no worktree — dashboard board ship ${cardId} makes one and starts an agent in it` };
      const made = await ports.makeCardWorktree(projectPath, cardId);
      return isRefused(made) ? made : { directory: made.worktreePath, cardId, addedPrompt: setUpPrompt(made.toSetUp), caveats: warned(made.warning) };
    }
    // Two agents in one checkout write over each other's work.
    const holding = ledger.worktreeHeld(directory);
    return holding === undefined ? standing(directory) : { refused: holding.refused };
  }
  if (worktree) {
    const made = await ports.makeWorktree(projectPath, prompt, from, as === 'agent');
    const directory = made.worktreePath;
    ledger.throwaways.set(id, { worktreePath: directory, projectPath });
    const neighbours = worktreeNeighbours(projectPath, ledger.throwaways, ports.agentIn, ledger.about, ledger.state);
    // Marked only once held here, so the sweep never takes one still being made for a pane. A mark
    // that fails costs only the sweep finding it after a restart, so the worker starts anyway.
    const unmarked = await ports.markThrowaway(directory).then(
      () => '',
      (error: unknown) => ` (not marked a throwaway, so a restart will not sweep it: ${failureText(error)})`,
    );
    return {
      directory, cardId,
      addedPrompt: worktreePrompt(neighbours, as === 'agent') + setUpPrompt(made.toSetUp),
      caveats: warned(made.warning) + unmarked + neighboursCaveat(neighbours, as === 'agent'),
    };
  }
  if (folder === null) return { ...plain, directory: projectPath };
  // The caller's folder: never a throwaway, so release leaves it on disk.
  const checked = await ports.checkRunFolder(projectPath, folder);
  if (isRefused(checked)) return checked;
  // Two agents in one checkout write over each other's work, as with a card's. The project's own
  // checkout is left out: main's agent stands there, and a plain run starts one beside it.
  const holding = checked.worktree === undefined ? undefined : ledger.worktreeHeld(checked.worktree);
  return holding === undefined ? standing(folder, checked.worktree) : { refused: holding.refused };
}
