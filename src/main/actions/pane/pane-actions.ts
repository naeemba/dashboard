import type { ChatPreferences } from '../../../shared/app/bridge';
import { screenKey } from '../../../shared/workers/screen-key';
import type { ModelInfo } from '@anthropic-ai/claude-agent-sdk';
import { agentStartEntry } from '../../../shared/app/log-entry';
import type { PaneCommand } from '../../../shared/panes/pane-reading';
import { paneFromId, terminalId } from '../../../shared/panes/terminals';
import { bind, type BoundAction } from '../action';
import { paneClose, type PaneClosePorts } from './close';
import { paneDispatch, type PaneDispatchPorts } from './dispatch';
import { paneReap, type PaneReapPorts } from './reap';
import { paneOpen, type PaneOpenPorts } from './open';
import { paneRestart } from './restart';
import { paneRestore, type PaneRestorePorts } from './restore';
import { paneSend, type PaneSendPorts } from './send';
import { paneModel, type PaneModelPorts } from './model';

// Main's wiring for the pane actions: what main hands over, and each action's ports built on it. Out of
// main.ts, which is at its 600-line ceiling. pane.claim and pane.release are bound by the session
// command (session-requests.ts), whose ledger of who claimed what they need. The claim on main's worker
// is tested in pane-actions.test.ts, every other decision in its action's own test.
type PaneActionsMain = Pick<PaneDispatchPorts, 'platform' | 'shellCommand' | 'userData' | 'workerOff' | 'newSession' | 'ranAs' | 'startedWith' | 'defaults'>
  & Omit<PaneClosePorts, 'project'> & Pick<PaneOpenPorts, 'project'> & Omit<PaneSendPorts, 'handTo' | 'mainsWorkerIn'> & Pick<PaneModelPorts, 'screenIn' | 'agentIn' | 'prompt'>
  & Omit<PaneRestorePorts, 'dispatch' | 'mainsWorkers' | 'hasCommand' | 'reserve'> & Pick<PaneReapPorts, 'unclaimed' | 'keep' | 'inSession' | 'killKept' | 'pruneLeases'> & {
    // The session command's answers about the pane, forgotten: it is the new agent's.
    forgetAnswers(id: string): void;
    // Main's claim on each pane: the main its worker reports to.
    mainsWorkers: Pick<Map<string, string>, 'set' | 'delete' | 'has'>;
    commands: Pick<Map<string, PaneCommand>, 'get' | 'has' | 'set'>;
    shells: Pick<Map<string, { kill(): void }>, 'get' | 'has' | 'delete'>;
    // Working from this instant, rather than from the first report that catches its spinner: there is a
    // second or two of Claude Code starting before the spinner exists, and the sweep in between would
    // read the pane as quiet and take the folder away from the agent.
    agentStarted(id: string): void;
    startScreen: PaneDispatchPorts['screen'];
    // The session running under a page's slot or a Claude screen's key, and session.configure on it:
    // what the screen's own /model reads its models from and moves it with.
    modelsUnder(key: number): Promise<ModelInfo[]> | undefined;
    configure(key: number, change: ChatPreferences): Promise<unknown>;
  };

export type PaneActions = {
  dispatch: BoundAction;
  open: BoundAction<{ output: string; index: number }>;
  close: BoundAction;
  send: BoundAction<{ output: string; handed: boolean }>;
  model: BoundAction;
  restore: BoundAction;
  restart: BoundAction;
  // The model the pane's agent was started on, or switched to since (pane.model), when one was chosen,
  // for pane list and pane status.
  modelOf(id: string): string | null;
  // The pane let go of for good (main's dropPane): a later pane at its id starts on no model.
  forget(id: string): void;
  reap: BoundAction;
};

export function paneActions(main: PaneActionsMain): PaneActions {
  const models = new Map<string, string>();
  const startedOn = (id: string, model: string | null | undefined) => (model ? models.set(id, model) : models.delete(id));
  const restart = bind(paneRestart, { ...main, running: (id) => main.shells.has(id) });
  // The pane's shell started over in the folder, running `args`. The pane keeps its id; the old shell
  // is killed first, since two processes writing to one id is what retargeting a live pane would leave.
  // pane.restart starts the new one and stops the old one's scope; its spawn is done when `call` returns.
  function shellIn(id: string, directory: string, args: string[]): void {
    main.setPaneCommand(id, { args, directory });
    main.shells.get(id)?.kill();
    main.shells.delete(id);
    void restart.call({ id });
  }
  const plainShell = (id: string, directory: string) => shellIn(id, directory, []);

  const dispatch = bind(paneDispatch, {
    platform: main.platform,
    shellCommand: main.shellCommand,
    userData: main.userData,
    workerOff: main.workerOff,
    newSession: main.newSession,
    ranAs: main.ranAs,
    startedWith: main.startedWith,
    defaults: main.defaults,
    starting(id, projectPath, dispatcherPath, model) {
      main.forgetAnswers(id);
      startedOn(id, model);
      // Set to the main it reports to, or cleared for an agent that is not main's worker.
      if (dispatcherPath === null) main.mainsWorkers.delete(id);
      else main.mainsWorkers.set(id, dispatcherPath);
      main.log(agentStartEntry(projectPath, paneFromId(id).index));
    },
    shellOf: (id) => ({ directory: main.commands.get(id)?.directory, running: main.shells.has(id) }),
    terminal(id, directory, agentArguments) {
      main.agentStarted(id);
      shellIn(id, directory, agentArguments);
    },
    plainShell,
    screen: main.startScreen,
  });

  return {
    dispatch,
    open: bind(paneOpen, {
      project: main.project, openPanes: main.openPanes, dispatch: dispatch.call, shell: plainShell,
    }),
    close: bind(paneClose, main),
    send: bind(paneSend, {
      ...main,
      mainsWorkerIn: (id) => main.mainsWorkers.has(id),
      handTo: (id, dispatcherPath) => main.mainsWorkers.set(id, dispatcherPath),
    }),
    model: bind(paneModel, {
      ...main,
      screenModels: (id) => main.modelsUnder(screenKey(id)),
      mainModels: (id) => main.modelsUnder(paneFromId(id).slot),
      configureScreen: (id, change) => main.configure(screenKey(id), change),
      runsOn: startedOn,
    }),
    restart,
    restore: bind(paneRestore, {
      ...main,
      hasCommand: (id) => main.commands.has(id),
      reserve: (id, directory) => main.commands.set(id, { args: [], directory }),
      dispatch: dispatch.call,
      // A worker screen comes back without a dispatch, so its model is read off what it started on.
      screensBack(slot, projectPath) {
        const back = main.screensBack(slot, projectPath);
        for (const { index, choice } of back) startedOn(terminalId(slot, index), choice?.model);
        return back;
      },
    }),
    modelOf: (id) => models.get(id) ?? null,
    forget: (id) => { models.delete(id); },
    reap: bind(paneReap, main),
  };
}
