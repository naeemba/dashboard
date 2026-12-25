import type { OpenProjects } from '../../shared/app/bridge';
import type { NewPane } from '../../shared/panes/pane-kind';
import { panesById, type Page } from '../app/page';
import { MAIN_INDEX, terminalId } from '../../shared/panes/terminals';
import { bellAfterAnswer } from '../../shared/panes/waiting';

// A new worker put on its page, and the manager's answer typed into the pane that asked without
// anybody going to it. Out of renderer.ts at its 600-line ceiling.

export type PaneSendPorts = {
  projectPages(): Page[];
  // Main opens a worker and answers with its number and the list that has it on.
  addPane(slot: number, kind: NewPane): Promise<{ index: number; open: OpenProjects } | null>;
  applyProjects(open: OpenProjects): void;
  renderStatus(): void;
};

export function paneSends(ports: PaneSendPorts): {
  answerPane(slot: number, index: number, key: string): void;
  openWorker(slot: number, kind: NewPane): Promise<number | null>;
} {
  // A new worker on its page before it is given the keyboard.
  async function openWorker(slot: number, kind: NewPane): Promise<number | null> {
    const added = await ports.addPane(slot, kind);
    if (!added) return null;
    ports.applyProjects(added.open);
    return added.index;
  }

  // Answering a pane from the manager, without going to it. terminal.input is the door a dropped file
  // already goes through, so the key reaches the pty by the same path typing into the pane does. The
  // bell comes off because the pane has had its answer, and the pane rings again if it asks again. What
  // tells you the key landed is the row going from yellow `waiting` to dim `quiet` under a highlight
  // that has not moved — the row does not leave the list. That is what the highlight staying put is
  // for: the next character is dropped while the pane is quiet, and goes to that same pane the moment
  // it asks again, without anyone picking the row a second time.
  // Main, and a worker drawn as a Claude screen, are asked in their ask box, not a shell: the key is a
  // digit picking one of the answers the row lists, and any other key answers nothing. A screen queues
  // its questions, so its bell stays up while one is still waiting after the answer.
  function answerPane(slot: number, index: number, key: string): void {
    if (index === MAIN_INDEX) {
      if (ports.projectPages().find((page) => page.slot === slot)?.chat?.answerKey(key)) ports.renderStatus();
      return;
    }
    const pane = panesById.get(terminalId(slot, index));
    if (!pane) return;
    if (pane.screen) {
      // A key that answers nothing leaves the bell as it is.
      if (!pane.screen.answerKey(key)) return;
      pane.bell = bellAfterAnswer(pane.bell, pane.screen.question() !== null);
    } else {
      pane.terminal.input(key);
      pane.bell = 'quiet';
    }
    ports.renderStatus();
  }

  return { answerPane, openWorker };
}
