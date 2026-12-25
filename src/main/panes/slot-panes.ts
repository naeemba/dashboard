import type { OpenProjects, Project } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { nextPaneIndex } from '../../shared/panes/pane-layout';
import { freePane, hasAnAgent, type PaneCommand, type PaneReading, type PaneUse } from '../../shared/panes/pane-reading';
import { EDITOR_INDEX, PANEL_INDEX, terminalId, workersOfSlot } from '../../shared/panes/terminals';
import type { WorkingPanes } from '../../shared/panes/working-panes';
import { realPath } from '../app/real-path';
import { projectInSlot } from '../manager/manager-terminals';
import { holdsWorktree } from '../workers/run-folder';
import { agentAtWorkIn as agentStandingIn, agentsAtWorkIn as agentsStandingIn } from './agent-in-worktree';
import type { AgentPanes } from '../runner/agent-panes';
import type { screenWorkers } from '../workers/screen-workers';

// What main reads off its open projects and their panes: which page a project is on, the workers it has
// open, what each one runs, and whether an agent is in one and still working. Out of main.ts, which had
// reached its 600-line ceiling; main holds the maps and hands them over, and every question asked of
// them is answered here.
export type SlotPaneSources = {
  projects: readonly (Project | undefined)[];
  // What each terminal id runs and where. A pane is open while it has a command.
  commands: ReadonlyMap<string, PaneCommand>;
  // The panes with a live shell: a pane missing here has exited.
  shells: ReadonlyMap<string, unknown>;
  foregroundOf(id: string): string | undefined;
  startedWith: ReadonlyMap<string, string>;
  // The Claude screens, read late: they are made after these readers, and only asked once both exist.
  workerScreens(): Pick<ReturnType<typeof screenWorkers>, 'has' | 'working' | 'ids' | 'folder'>;
  // The agents of the runner's, read late too.
  agentPanes(): Pick<AgentPanes, 'has' | 'working' | 'ids'>;
  agentsAtWork: Pick<WorkingPanes, 'works'>;
  // The clock agentsAtWork was told by.
  now(): number;
  // What the pane's pause waits on while worker-roster.ts's pausedAtWork holds for it, else null; read
  // late: the session answers are made after these readers.
  pausedOn(id: string, now: number): string | null;
  // What main called each pane it started work in, by pane id; read late: the pane actions are made
  // after these readers.
  names(): Record<string, string>;
};

export function slotPanes(sources: SlotPaneSources) {
  const { projects, commands } = sources;
  // Whether an agent is drawn over the pane's shell, which then says nothing of it.
  const hasScreen = (id: string): boolean => sources.workerScreens().has(id) || sources.agentPanes().has(id);

  // Which page a project is open on, or -1. Two questions want it — opening a project that is already
  // open, and finding the panes a review can take — and two copies of the walk would answer differently
  // the day a slot means something other than an index into this array. Compared through realPath, as
  // projectOfFolder does for the session command, so a folder opened through a symlink and named in
  // projects.yaml by its real path is one project, not two pages on the same shells and board.
  function slotOfProject(projectPath: string): number {
    const real = realPath(projectPath);
    return projects.findIndex((project) => project !== undefined && realPath(project.path) === real);
  }

  // The workers a project has open, ascending: every pane main holds a command for, less the editor
  // and the terminal panel.
  function openPanes(slot: number): number[] {
    return workersOfSlot(commands.keys(), slot);
  }

  // Every open terminal of the project as pane-reading.ts reads them.
  function paneReadingsIn(slot: number, indexes: readonly number[] = openPanes(slot)): PaneReading[] {
    const projectPath = projectInSlot(projects, slot)?.path;
    return indexes.map((index): PaneReading => {
      const id = terminalId(slot, index);
      const command = commands.get(id);
      return {
        index,
        foreground: sources.foregroundOf(id),
        shell: sources.startedWith.get(id),
        command,
        inWorktree: command !== undefined && command.directory !== projectPath,
        screen: hasScreen(id),
      };
    });
  }

  // `exited` is the one field a reading has no room for, and it is main's too — the shells map is what
  // `pty:exit` is sent from, so the renderer's own flag is a copy of this one.
  // The terminal panel's shell is one more while it runs: hidden, what runs in it is the easiest to forget.
  function paneUsesIn(slot: number): PaneUse[] {
    const panel = sources.shells.has(terminalId(slot, PANEL_INDEX)) ? [PANEL_INDEX] : [];
    return paneReadingsIn(slot, [...openPanes(slot), ...panel])
      .map((pane) => ({ ...pane, exited: !sources.shells.has(terminalId(slot, pane.index)) }));
  }

  // The lowest-numbered worker of this project that nobody is using, or the number a new one would get
  // when every worker is taken: workers are opened as they are needed, so there is always one going.
  // What counts as free is shipCanTake's.
  function freePaneIn(slot: number): number {
    return freePane(paneReadingsIn(slot)) ?? nextPaneIndex(openPanes(slot));
  }

  // An agent on a screen runs no command in its pane, whose shell stays a plain one under it.
  const agentIn = (id: string): boolean => hasAnAgent({ command: commands.get(id), screen: hasScreen(id) });

  // Whether an agent is running in this card's pane: what the review sweep builds agentWorksIn on, and
  // what a pane's exit is logged with.
  function agentRunsIn(slot: number, pane: number | null): boolean {
    return pane !== null && agentIn(terminalId(slot, pane));
  }

  // The folder a pane was started in: its Claude screen's, or its command's.
  const directoryOf = (id: string): string | undefined => sources.workerScreens().folder(id) ?? commands.get(id)?.directory;

  // The worker at work in this worktree, which every door that starts an agent there refuses on
  // (agent-in-worktree.ts). Every open pane of every project: the folder decides, not the page.
  const agentAtWorkIn = (worktree: string, except?: string): string | undefined =>
    agentStandingIn(worktree, { ids: commands.keys(), agentIn, directoryOf, holdsWorktree, realPath }, except);
  const agentsAtWorkIn = (worktree: string): string[] =>
    agentsStandingIn(worktree, { ids: commands.keys(), agentIn, directoryOf, holdsWorktree, realPath });

  // The question the review asks, which is `agentRunsIn` with "and has not finished" on the end. A ship
  // is a keystroke and refuses on the weaker answer: you pressed it, and the status bar you are already
  // looking at says why. The sweep runs on a five-second timer with nobody to tell, so an answer that
  // only goes false when you close the pane by hand would mean no review ever starts by itself — the
  // card sits in Ship reading `shipped · fix-login · terminal 3` all day with nothing on screen saying
  // the app is waiting on you. A worker paused on its own checks has ended its turn but not its work:
  // taking its worktree then killed it mid-gates, once with fix commits not yet pushed.
  function agentWorksIn(slot: number, pane: number | null): boolean {
    if (pane === null || !agentRunsIn(slot, pane)) return false;
    const id = terminalId(slot, pane);
    return inTurn(id) || sources.pausedOn(id, sources.now()) !== null;
  }

  // Whether the pane's agent is in a turn, read off its screen.
  const inTurn = (id: string): boolean => sources.workerScreens().working(id) ?? sources.agentPanes().working(id) ?? sources.agentsAtWork.works(id, sources.now());

  // What a card's pane waits on when agentWorksIn holds only for its pause: the review's refusal and
  // main's notice name it (review-notices.ts). Null while its agent is at work in a turn. Asked only
  // once agentWorksIn said yes, so the agent's being there is not asked again.
  function pausedOn(slot: number, pane: number | null): string | null {
    if (pane === null) return null;
    const id = terminalId(slot, pane);
    return inTurn(id) ? null : sources.pausedOn(id, sources.now());
  }

  // The list every screen draws its tabs from, with the terminals each one has open, so a screen arriving
  // at the session builds every worker before the replay of what they printed. Which session it is the
  // list of travels on its own, as `host:change` from remote-ipc.ts.
  const openProjects = (): OpenProjects => ({
    projects: projects.map((project) => project ?? null),
    panes: projects.map((_project, slot) => openPanes(slot)),
    manager: openPanes(MANAGER_SLOT),
    screens: sources.workerScreens().ids(),
    agents: sources.agentPanes().ids(),
    editors: projects.flatMap((_project, slot) => (sources.shells.has(terminalId(slot, EDITOR_INDEX)) ? [slot] : [])),
    names: sources.names(),
  });

  return { slotOfProject, openPanes, paneReadingsIn, paneUsesIn, freePaneIn, agentIn, agentRunsIn, agentWorksIn, inTurn, pausedOn, directoryOf, agentAtWorkIn, agentsAtWorkIn, openProjects };
}

export type SlotPanes = ReturnType<typeof slotPanes>;
