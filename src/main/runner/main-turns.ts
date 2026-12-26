import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import type { SessionAnswers } from '../workers/session-requests';
import type { AgentPanePorts } from './agent-panes';

// Who hears of the turns of the runner's agents: a worker's go to its books, and a page's main's to what holds
// a report back until its turn ends, as those of a Claude main do.

type Workers = Pick<SessionAnswers, 'notify' | 'turnOver' | 'typedBefore' | 'atRest' | 'ended' | 'mainTurn' | 'mainSigned' | 'mainStopped'>;

// `workers` is read late: the panes are made before it. `personSpoke`: the person wrote to the main in the slot.
export function mainTurns(workers: () => Workers, personSpoke: (slot: number) => void): Pick<AgentPanePorts, 'notify' | 'turnOver' | 'typedBefore' | 'atRest' | 'ended'> {
  // The slot of the page the pane is the main of, null for a worker's.
  const mainOf = (id: string): number | null => (paneFromId(id).index === MAIN_INDEX ? paneFromId(id).slot : null);
  function over(slot: number, isAsked: boolean): void {
    workers().mainStopped(slot, isAsked);
    workers().mainTurn(slot, false);
  }
  return {
    notify(id, state, waiting, told = {}) {
      const slot = mainOf(id);
      if (slot === null) return void workers().notify(id, state, waiting, told);
      // Its question waits on the person, however long. It is still in its turn, so a report waits.
      if (state === 'blocked') {
        workers().turnOver(id);
        return workers().mainTurn(slot, true);
      }
      if (told.promptSource === 'user') personSpoke(slot);
      workers().mainSigned(slot, told, waiting);
      workers().mainTurn(slot, state === 'running');
    },
    turnOver(id) {
      const slot = mainOf(id);
      if (slot === null) workers().turnOver(id);
      else over(slot, true);
    },
    typedBefore(id, isTyped) {
      if (mainOf(id) === null) workers().typedBefore(id, isTyped);
    },
    atRest(id, waiting, lastMessage, isNew) {
      const slot = mainOf(id);
      if (slot === null) workers().atRest(id, waiting, lastMessage, isNew);
      else over(slot, true);
    },
    ended(id, why) {
      const slot = mainOf(id);
      if (slot === null) workers().ended(id, why);
      else over(slot, false);
    },
  };
}
