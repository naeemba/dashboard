import type { Refused, WorktreeEntry } from '../../../shared/app/bridge';
import type { PaneCommand } from '../../../shared/panes/pane-reading';
import { nextPaneIndex } from '../../../shared/panes/pane-layout';
import { EDITOR_INDEX, MAIN_INDEX, cardPaneName, paneFromId, terminalId } from '../../../shared/panes/terminals';
import { isPlainShell } from '../../../shared/panes/shell';
import { adoptedPane } from '../../panes/adopted-pane';
import { paneOfKey, type Survivor } from '../../panes/pane-host-protocol';
import type { PaneShell } from '../../panes/pane-shell';
import type { PaneBack, TurnBack } from '../../workers/turns-back';
import { agentToResume, isPaneConversation, workerDispatcher, type PaneConversation } from '../../workers/claude-resume';
import { NO_CHOICE, type WorkerChoice } from '../../../shared/workers/worker-choice';
import { action, isRefused } from '../action';
import type { PaneDispatchInput } from './dispatch';
import { isFilledText, isSlot } from '../input';

// What each pane a page had when the app last quit comes back as, once the page opens again: a shell
// the pane host kept, adopted as it was; a conversation saved for a pane, carried on through
// pane.dispatch; a plain shell the launch's replace of another build's host ended, started again; a
// worker screen, back over its pane. A card's agent names its pane on the card's
// record again, so the status bar prints the branch, a second ship is refused and the review sweep waits
// for it; a worker main dispatched is main's again.
//
// Every pane is set before the first await, as dispatch's are: the page's open goes on to start the
// mains its workers report to and to send the page list, and both read what is here.

type PaneRestoreInput = {
  slot: number;
  projectPath: string;
  // The conversation saved for the page's first pane that was not main's (mainResume), which comes back
  // in a worker after the rest, or null.
  firstPane: PaneConversation | null;
};

// A worker screen saved for the page (screen-workers.ts's comeBack), with what it was started on. One of the
// runner's names no turn: its records say what it does (agent-panes.ts's comeBack).
export type ScreenBack = { index: number; directory: string; session: string; dispatcherPath: string | null; choice?: WorkerChoice; taskName?: string | null; turn?: TurnBack };

export type PaneRestorePorts = {
  // The shells the pane host kept for the project (pane-host-client.ts).
  kept(projectPath: string): { survivor: Survivor; shell: PaneShell }[];
  // The project's shells the launch's replace of another build's host ended (panes-decision-3).
  ended(projectPath: string): Survivor[];
  // `unit` is the systemd scope the host started it in, when it has one.
  listenTo(id: string, shell: PaneShell, file: string, unit: string | undefined): void;
  takeResume(projectPath: string, index: number, id: string): PaneConversation | null;
  owedResumes(projectPath: string): number[];
  moveResume(fromId: string, toId: string): void;
  // The page's worker screens back in their panes, each started again (screen-workers.ts).
  screensBack(slot: number, projectPath: string): ScreenBack[];
  worktrees(): readonly WorktreeEntry[];
  // The pane each card's record named before the launch cleared them.
  panesBeforeLaunch: ReadonlyMap<string, number>;
  realPath(path: string): string;
  // The card's record names the pane again (worktree-keeper.ts's givePane).
  givePane(entry: WorktreeEntry, index: number): void;
  // What main calls the pane (pane-actions.ts's names): a card's pane kept or brought back without a
  // dispatch is named for its card, as one resumed through pane.dispatch is.
  name(id: string, name: string): void;
  mainsWorkers: Pick<Map<string, string>, 'set'>;
  hasCommand(id: string): boolean;
  // What the pane runs, announced to every screen when the pane is new.
  setPaneCommand(id: string, command: PaneCommand): void;
  // The pane held for a resume about to start in it, unannounced: the page's open sends the list once.
  reserve(id: string, directory: string): void;
  spawn(id: string): void;
  openPanes(slot: number): readonly number[];
  dispatch(input: PaneDispatchInput): Promise<{ output: string } | Refused>;
  // Every Claude back in its pane, said to be main's worker where it is, so what it does can be told.
  cameBack(slot: number, projectPath: string, panes: readonly PaneBack[]): void;
};

function paneRestoreInput(raw: Record<string, unknown>): PaneRestoreInput | Refused {
  const { slot, projectPath, firstPane = null } = raw;
  if (!isSlot(slot) || !isFilledText(projectPath)) return { refused: 'no page was given' };
  if (firstPane !== null && !isPaneConversation(firstPane)) return { refused: 'the saved conversation was not one the app could read' };
  return { slot, projectPath, firstPane };
}

export const paneRestore = action<PaneRestorePorts, PaneRestoreInput, { output: string }>('pane.restore', {
  words: [],
  input: paneRestoreInput,
  async run(ports, { slot, projectPath, firstPane }) {
    const back: PaneBack[] = [];
    // Before the resumes, which skip the panes taken here. One no page takes back is
    // pane.reap's, once the launch's restore is done.
    for (const { survivor, shell } of ports.kept(projectPath)) {
      const { index } = paneOfKey(survivor.key);
      const id = terminalId(slot, index);
      const saved = ports.takeResume(projectPath, index, id);
      const pane = adoptedPane(survivor, saved, ports.worktrees(), ports.panesBeforeLaunch, ports.realPath);
      ports.setPaneCommand(id, pane.command);
      ports.listenTo(id, shell, survivor.file, survivor.unit);
      if (pane.card !== undefined) {
        ports.givePane(pane.card, index);
        ports.name(id, cardPaneName(pane.card));
      }
      if (pane.worker && saved !== null) ports.mainsWorkers.set(id, workerDispatcher(saved, projectPath));
      back.push({ index, turn: 'unheard' });
    }

    // A card's agent comes back as it, exactly as the ship started it; agentToResume says which sessions
    // those are. A worker main dispatched comes back as main's worker, its hooks reporting to the pane it
    // is in now. Anything else is a Claude of yours. Each was a terminal's, so it is one again: a screen
    // comes back below, through screen-workers.ts, on its own.
    const resume = (id: string, savedIndex: number, conversation: PaneConversation) => {
      const card = agentToResume(ports.worktrees(), ports.panesBeforeLaunch, conversation, projectPath, savedIndex, ports.realPath);
      if (card !== undefined) ports.givePane(card, paneFromId(id).index);
      const dispatcherPath = conversation.dispatched === true ? workerDispatcher(conversation, projectPath) : null;
      back.push({ index: paneFromId(id).index, turn: 'lost' });
      return ports.dispatch({
        id, projectPath, directory: card?.worktreePath ?? conversation.directory, prompt: null,
        resume: conversation.session, cardId: null, dispatcherPath, as: 'terminal', choice: NO_CHOICE,
        // A card's agent is named for its card again, any other worker of main's by the name it was saved with.
        name: card === undefined ? conversation.name ?? null : cardPaneName(card),
      });
    };
    const started: Promise<{ output: string } | Refused>[] = [];
    const owedIndexes = ports.owedResumes(projectPath);
    for (const index of owedIndexes) {
      const id = terminalId(slot, index);
      const saved = ports.takeResume(projectPath, index, id);
      ports.reserve(id, projectPath);
      if (saved !== null) started.push(resume(id, index, saved));
    }
    if (firstPane !== null) {
      const id = terminalId(slot, nextPaneIndex(ports.openPanes(slot)));
      ports.reserve(id, projectPath);
      ports.moveResume(terminalId(slot, MAIN_INDEX), id);
      started.push(resume(id, MAIN_INDEX, firstPane));
    }

    // A plain shell the replace ended starts again where it ran, as Enter would start it. An agent's
    // conversation is among the resumes above, a Claude of yours in a plain shell's pane included, and the
    // editor is started by the screen once no kept nvim is said to run.
    for (const { key, args, cwd } of ports.ended(projectPath)) {
      const { index } = paneOfKey(key);
      if (index === EDITOR_INDEX || !isPlainShell(args) || owedIndexes.includes(index)) continue;
      const id = terminalId(slot, index);
      ports.setPaneCommand(id, { args: [], directory: cwd });
      ports.spawn(id);
    }

    // The pane opened again if it closed. One opened by hand comes back as yours, not as main's worker.
    for (const screen of ports.screensBack(slot, projectPath)) {
      const id = terminalId(slot, screen.index);
      if (!ports.hasCommand(id)) {
        ports.setPaneCommand(id, { args: [], directory: screen.directory });
        ports.spawn(id);
      }
      if (screen.dispatcherPath !== null) ports.mainsWorkers.set(id, screen.dispatcherPath);
      if (screen.turn !== undefined) back.push({ index: screen.index, turn: screen.turn });
      const card = agentToResume(ports.worktrees(), ports.panesBeforeLaunch, screen, projectPath, screen.index, ports.realPath);
      // A worker with no card keeps the name it started with, saved with its screen (a prompt's words).
      if (card !== undefined) {
        ports.givePane(card, screen.index);
        ports.name(id, cardPaneName(card));
      } else if (screen.taskName) ports.name(id, screen.taskName);
    }
    ports.cameBack(slot, projectPath, back);

    const refusals = (await Promise.all(started)).filter(isRefused);
    if (refusals.length > 0) return { refused: refusals.map((each) => each.refused).join('; ') };
    return { output: `${started.length} conversations carried on in ${projectPath}` };
  },
});
