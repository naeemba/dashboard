import { isAgentPick, type AgentPick } from '../../../shared/agents/agent-pick';
import { nextPaneIndex } from '../../../shared/panes/pane-layout';
import { isPaneId, paneFromId, terminalId } from '../../../shared/panes/terminals';
import type { AgentPanes } from '../../runner/agent-panes';
import { action, isRefused } from '../action';
import { NO_PANE } from '../input';

// The chat of an agent's pane, gone on with on another agent in a new pane beside it. The one there stays as
// it was. Whether the agent can start is said in the new pane, as for any other that New Agent opens.

type PaneContinuePorts = Pick<AgentPanes, 'start' | 'goOnFrom'> & {
  openPanes(slot: number): readonly number[];
  // A plain shell in the folder, the pane opening with it.
  shell(id: string, directory: string): void;
};

export const paneContinue = action<PaneContinuePorts, { id: string; pick: AgentPick }, { output: string; pane: string }>('pane.continue', {
  words: [],
  input({ id, pick }) {
    if (!isPaneId(id)) return NO_PANE;
    return isAgentPick(pick) ? { id, pick } : { refused: 'No agent was picked' };
  },
  async run(ports, { id, pick }) {
    const before = ports.goOnFrom(id);
    if (isRefused(before)) return before;
    const { projectPath, directory, from } = before;
    const { slot } = paneFromId(id);
    const pane = terminalId(slot, nextPaneIndex(ports.openPanes(slot)));
    ports.shell(pane, directory);
    ports.start(pane, projectPath, directory, undefined, { pick, from });
    return { output: `opened ${pane}`, pane };
  },
});
