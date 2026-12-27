import type { AgentPick } from '../../shared/agents/agent-pick';
import type { Project, Refused } from '../../shared/app/bridge';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { isRefused } from '../actions/action';
import type { registerChatSessions } from '../chat/chat-sessions';
import type { Address } from '../messages/message-store';
import { pageProject } from '../projects/page-folder';
import { mainSessionName } from '../workers/dispatch';
import type { AgentPanes } from './agent-panes';

// Which kind of main a page has: the app's own Claude screen, or an agent of the runner's when the rules name
// one (agents-decision-18). Asked as the page opens. A main that something was said to stays as it is until
// then, whatever the rules say since.

export type PageMainsPorts = {
  // Whose page is in the slot, the manager's included.
  project(slot: number): Pick<Project, 'path' | 'missing'> | undefined;
  openSlots(): readonly number[];
  // Who runs its main in the runner, null for the Claude screen, refused for nobody. The same one agent-panes.ts writes down as a
  // conversation begins, or a main would lose its conversation at each open.
  mainAgent(slot: number, folder: string): AgentPick | Refused | null;
  panes: Pick<AgentPanes, 'has' | 'openMain' | 'stopKeptMain' | 'leaveMain' | 'isMainUnused' | 'isMainBegun' | 'startAgain' | 'goOnFrom'>;
  chats: Pick<ReturnType<typeof registerChatSessions>, 'open' | 'stop' | 'forget' | 'actionPorts'>;
  // Gives it what waits for it.
  deliver(to: Address): void;
};

export function pageMains(ports: PageMainsPorts) {
  const { panes, chats } = ports;
  const claude = chats.actionPorts;
  const mainPane = (slot: number): string => terminalId(slot, MAIN_INDEX);
  const has = (slot: number): boolean => panes.has(mainPane(slot));
  // The page each slot is or was. Kept past its close, as a slot is never used again: a worker's report for
  // a main whose project closed meanwhile waits for it to open.
  const folders = new Map<number, string>();
  // None for a project whose folder is gone: its page says so, and an agent has nothing to run in.
  function folderOf(slot: number): string | undefined {
    const project = pageProject(ports, slot);
    return isRefused(project) || project.missing ? undefined : project.path;
  }

  // Whether its Claude goes on with a conversation, which is then told what changed in the app. `adopt` is one a
  // terminal left.
  function open(slot: number, adopt?: string): boolean {
    const folder = folderOf(slot);
    if (folder === undefined) return false;
    const agent = ports.mainAgent(slot, folder);
    if (agent === null) {
      panes.stopKeptMain(folder);
      return chats.open(slot, adopt);
    }
    folders.set(slot, folder);
    panes.openMain(slot, folder, agent);
    return false;
  }
  function close(slot: number): void {
    if (has(slot)) panes.leaveMain(slot);
    else chats.stop(slot);
  }

  return {
    open,
    close,
    address(slot: number): Address | null {
      const project = folders.get(slot);
      return project === undefined ? null : { project, place: MAIN_INDEX };
    },
    // The rules changed: a main that nothing was said to goes by them at once. The manager's is open before a new
    // person has chosen anything.
    follow(): void {
      for (const slot of ports.openSlots()) {
        const folder = folderOf(slot);
        if (folder === undefined) continue;
        const [isRunners, agent] = [has(slot), ports.mainAgent(slot, folder)];
        if (isRunners ? !panes.isMainUnused(slot) : agent === null || claude.conversation(slot).live !== undefined || claude.working(slot)) continue;
        if (isRunners && agent !== null) panes.startAgain(mainPane(slot));
        else {
          close(slot);
          open(slot);
        }
      }
    },
    // A new conversation in a pane, on the agent the rules name by now: for a main that can be the Claude screen's.
    startAgain(id: string): Refused | null {
      const { slot, index } = paneFromId(id);
      const folder = index === MAIN_INDEX ? folderOf(slot) : undefined;
      const agent = folder === undefined ? undefined : ports.mainAgent(slot, folder);
      // The conversation there stays in its pane, as no other could take its place.
      if (isRefused(agent)) return agent;
      if (agent !== null) return panes.startAgain(id);
      const before = panes.goOnFrom(id);
      if (isRefused(before)) return before;
      // With nothing said here, the conversation its Claude screen had is still the page's last.
      const isBegun = panes.isMainBegun(slot);
      panes.leaveMain(slot, true);
      if (isBegun) chats.forget(slot);
      open(slot);
      return null;
    },
    // What the session actions ask of a main. One of the runner's starts with what it is told, so its start is
    // to give it what waits.
    actionPorts: {
      ...claude,
      newConversationRefusal(slot: number): Refused | null {
        const folder = folderOf(slot);
        const agent = folder === undefined ? null : ports.mainAgent(slot, folder);
        return isRefused(agent) ? agent : null;
      },
      // A new conversation on a page's Claude screen goes by the rules too.
      change(slot: number, projectPath: string, from: Parameters<typeof claude.change>[2], next: Parameters<typeof claude.change>[3]): Promise<Refused | null> {
        const folder = next === undefined ? folderOf(slot) : undefined;
        const agent = folder === undefined ? null : ports.mainAgent(slot, folder);
        if (folder === undefined || agent === null) return claude.change(slot, projectPath, from, next);
        // The conversation there stays, as no other could take its place.
        if (isRefused(agent)) return Promise.resolve(agent);
        chats.stop(slot);
        chats.forget(slot);
        folders.set(slot, folder);
        panes.openMain(slot, folder, agent, true);
        return Promise.resolve(null);
      },
      start(slot: number): Promise<string> {
        const folder = folders.get(slot);
        if (!has(slot) || folder === undefined) return claude.start(slot);
        ports.deliver({ project: folder, place: MAIN_INDEX });
        return Promise.resolve(mainSessionName(folder));
      },
    },
  };
}
