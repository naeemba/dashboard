import { isAgentPick } from '../../shared/agents/agent-pick';
import type { AgentActions } from '../actions/agent/agent-actions';
import { registerActions } from '../actions/action';
import type { Channels } from '../app/channels';
import type { AgentPanes } from './agent-panes';

// The channels of a pane that holds a session of the runner's. What is about the pane goes by its id; what
// is about the session in it is the action's own channel.
export function registerAgentChannels(table: Channels, actions: AgentActions, panes: Pick<AgentPanes, 'read' | 'send' | 'startAgain' | 'pickAgent' | 'folder'>, prompts: (folder: string) => string[][]): void {
  table.handle('agent-pane:read', (_screen, id: string) => panes.read(id));
  table.handle('agent-pane:send', (_screen, id: string, content: unknown) => panes.send(id, content));
  table.handle('agent-pane:new', (_screen, id: string) => panes.startAgain(id));
  table.handle('agent-pane:pick', (_screen, id: string, pick: unknown) => (isAgentPick(pick) ? panes.pickAgent(id, pick) : { refused: 'No agent was picked' }));
  table.handle('agent-pane:prompts', (_screen, id: string) => {
    const folder = panes.folder(id);
    return folder === undefined ? [] : prompts(folder);
  });
  registerActions(table, [actions.answer, actions.cancel, actions.withdraw, actions.choose]);
}
