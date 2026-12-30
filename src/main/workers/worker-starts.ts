import type { Refused, WorkerState } from '../../shared/app/bridge';
import { paneFromId, workerAbout } from '../../shared/panes/terminals';
import { paneLink } from '../../shared/workers/pane-link';
import { bind, isRefused } from '../actions/action';
import { paneClaim } from '../actions/pane/claim';
import type { PanePoolActions } from '../actions/pane/queue';
import type { Throwaway } from '../actions/worktree/throwaway';
import { pageFolder } from '../projects/page-folder';
import { kindRefusal } from './asking-agent';
import { workerSessionName } from './dispatch';
import type { RunWork } from './pane-pool';
import { answered, refused, type RunWords, type SessionCommand, type SessionReply } from './session-cli';
import type { SessionPorts } from './session-ports';
import { ruledKind } from './ruled-kind';
import { workerFolder } from './worker-folder';
import type { WorktreeHeld } from './worktree-held';

// How a main's worker is started: a pane claimed for it, its folder, and its agent in there. What is kept of
// it from then on is session-requests.ts's, which hands its books over as the ledger.

type StartLedger = {
  // Who ran each worker and what it was asked, and who may run the pane of one claimed with --project.
  dispatched: Map<string, { dispatcher: number; about: string }>;
  dispatchers: Map<string, number>;
  throwaways: Map<string, Throwaway>;
  handedWork(id: string): void;
  worktreeHeld(worktree: string): WorktreeHeld | undefined;
  // Why the pane is none the asker may run a worker in, or null.
  refusalOf(id: string, slot: number): string | null;
  // What the worker's hooks last said.
  state(id: string): WorkerState | undefined;
  // What is known of the worker that was in the pane goes.
  forget(id: string): void;
  start(input: Parameters<PanePoolActions['start']['call']>[0]): ReturnType<PanePoolActions['start']['call']>;
  release(id: string): Promise<unknown>;
};

export function workerStarts(ports: SessionPorts, ledger: StartLedger) {
  const claim = bind(paneClaim, {
    ...ports,
    claimedBy(id, slot) {
      ledger.dispatched.delete(id);
      ledger.handedWork(id);
      if (slot === null) ledger.dispatchers.delete(id);
      else ledger.dispatchers.set(id, slot);
    },
  });

  async function run(id: string, slot: number, dispatcherPath: string, words: RunWords): Promise<SessionReply> {
    const { prompt, choice, name, asker, pick } = words;
    // First: a worktree made for another kind is set up with the person's full rights.
    const refusal = kindRefusal(asker, words.as) ?? ledger.refusalOf(id, slot);
    if (refusal !== null) return refused(refusal);
    const projectPath = pageFolder(ports, paneFromId(id).slot);
    if (isRefused(projectPath)) return refused(`${id} is not in a project open in Dashboard`);
    if (ports.agentIn(id)) return refused(`${id} already has a worker running — release it or claim another`);
    const program = ports.busyWith(id);
    if (program !== null) return refused(`${id} is running ${program} — claim another`);
    const as = ruledKind(words, ports.workerAgent(projectPath));
    if (isRefused(as)) return refused(as.refused);
    const place = await workerFolder(id, projectPath, { ...words, as }, ports, {
      throwaways: ledger.throwaways, worktreeHeld: ledger.worktreeHeld, about: (other) => ledger.dispatched.get(other)?.about, state: ledger.state,
    });
    if (isRefused(place)) return refused(place.refused);
    const { directory, cardId, addedPrompt, caveats } = place;
    const { index } = paneFromId(id);
    ledger.forget(id);
    const started = await ports.startWorker(id, { directory, prompt: prompt + addedPrompt, as, choice, cardId, dispatcherPath, name, asker, pick });
    if (isRefused(started)) return refused(started.refused);
    ledger.dispatched.set(id, { dispatcher: slot, about: workerAbout(prompt) });
    ledger.handedWork(id);
    // As its hooks would say it, so a status line counting the asker's workers counts this one now.
    ports.mark(id, 'running');
    return answered(`started ${workerSessionName(projectPath, index)} in ${id}, in ${directory}${caveats} ${paneLink(id)}`);
  }

  // `pane start`: `asked` is its --project's folder, null for the asker's own.
  function start(command: Extract<SessionCommand, { kind: 'start' }>, projectPath: string, folder: string | null, asked: string | null): Promise<{ output: string } | Refused> | Refused {
    const { project, first, after, prompt, card, worktree, from, as, choice, name, asker } = command;
    const refusedKind = kindRefusal(asker, as);
    if (refusedKind !== null) return { refused: refusedKind };
    // Now, and not once a slot is free: whoever typed it is there to read why. What it runs as is asked again then.
    const kind = ruledKind(command, ports.workerAgent(asked ?? projectPath));
    if (isRefused(kind)) return kind;
    return ledger.start({
      dispatcherPath: projectPath, projectPath: asked ?? projectPath, cardId: card, after, first, returnTo: null,
      work: { kind: 'run', project, prompt, card, worktree, from, folder, as, choice, ...(name === undefined ? {} : { name }), ...(asker && { asker }) },
    });
  }

  // A queued `pane start`, started: a pane claimed for it as claim would, and run in it. A pane claimed
  // for a run that is refused is released again.
  async function startRun(dispatcherPath: string, work: RunWork): Promise<{ output: string } | Refused> {
    const slot = ports.slotOf(dispatcherPath);
    if (slot === -1) return { refused: `${dispatcherPath} is not open` };
    const claimed = await claim.call({ slot, project: work.project });
    if (isRefused(claimed)) return claimed;
    const id = claimed.output;
    const ran = await run(id, slot, dispatcherPath, work);
    if (ran.ok) return { output: ran.output };
    await ledger.release(id);
    return { refused: ran.output };
  }

  return { claim, run, start, startRun };
}
