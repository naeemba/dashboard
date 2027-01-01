import type { DatabaseSync } from 'node:sqlite';
import type { Refused } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';
import { messageSend } from '../actions/message/send';
import { bind } from '../actions/action';
import { existingProjects } from '../app/projects';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { sessionNameAt } from '../workers/dispatch';
import { NOT_FOR_IT } from '../runner/agent-panes';
import { openedProjects } from '../workers/project-names';
import { exchanges } from './exchange';
import { mailbox, type Hand } from './mailbox';
import { messageStore, type Address } from './message-store';
import { wakesMain, type MainNotice } from './notice';

// The mailbox on what the app has open: which session sits at an address, how each kind is given a
// prompt, and the doors of everything that tells a session something. Wiring; what is decided is
// mailbox.ts's and exchange.ts's.

export type AppMailPorts = {
  database: DatabaseSync;
  failed(error: unknown): void;
  now(): number;
  // The open project's slot, or -1; the manager's folder is no project's.
  slotOfProject(projectPath: string): number;
  projectPath(slot: number): string | undefined;
  openSlots(): readonly number[];
  // Its workers' places: main is not among them.
  openPanes(slot: number): readonly number[];
  agentIn(pane: string): boolean;
  // The session of the agent of the runner's in the pane, a page's main included. Undefined when there is none.
  sessionIn(pane: string): string | undefined;
  // Whether the pane's agent is a Claude screen.
  screenIn(pane: string): boolean;
  // A Claude session's prompt, by its slot or screen key, and where that one gets its messages.
  hand(key: number): Hand;
  address(key: number): Address | null;
  // Text for the agent of the runner's in the pane, answered once the agent has it; undefined when there
  // is none in it. `writtenFor` as a Hand has it: NOT_FOR_IT for a session that may do more than that one.
  tellAgent(pane: string, text: string, writtenFor?: string): Promise<Refused | null> | undefined;
  // Text typed into a pane's shell, Enter after it.
  type(pane: string, text: string): void;
  // pane.send's own way into a worker: refused while its session is being replaced.
  prompt(pane: string, text: string, from: Address): string | null;
  // The main in the slot wrote to the worker in the pane, which is work for one of its own.
  gaveWork(pane: string, slot: number): void;
  tellPerson(text: string): void;
  exchangeLimit(): number;
};

export function appMail(ports: AppMailPorts) {
  const store = messageStore(ports.database, ports.failed, ports.now);
  store.recoverMains();
  store.prune();
  setInterval(store.prune, 24 * 60 * 60_000).unref();
  const slotOf = (project: string) => (project === MANAGER_FOLDER ? MANAGER_SLOT : ports.slotOfProject(project));

  // How each kind of session is reached. A new kind of agent is a new branch here and nothing else.
  function reach(to: Address): Hand | null {
    const slot = slotOf(to.project);
    if (slot === -1) return null;
    const pane = terminalId(slot, to.place);
    if (to.place === MAIN_INDEX) return ports.sessionIn(pane) !== undefined ? words(to, pane) : ports.hand(slot);
    if (ports.screenIn(pane)) return ports.hand(screenKey(pane));
    return ports.agentIn(pane) ? words(to, pane) : null;
  }
  // An agent of the runner's says whether it has it, and what it did not get goes with the next. A
  // terminal says nothing of what it took.
  const words = (to: Address, pane: string): Hand => (key, content, writtenFor) => {
    const text = content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n');
    const told = ports.tellAgent(pane, text, writtenFor);
    if (told === undefined) {
      ports.type(pane, text);
      return 'given';
    }
    void told.then((refused) => {
      if (refused === null) return store.taken(key);
      if (refused !== NOT_FOR_IT) return store.refused(key);
      store.withdrawn(key);
      notGiven(nameOf(to), 'the agent there now may do more than the one it was written to');
    });
    return 'queued';
  };

  const nameOf = ({ project, place }: Address) => sessionNameAt(project, place);
  const notGiven = (name: string, why: string): void => { ports.tellPerson(`Not given to ${name}: what an agent in the sandbox wrote to it, as ${why}.`); };
  const mail = mailbox({
    store, reach,
    sessionAt: ({ project, place }) => ports.sessionIn(terminalId(slotOf(project), place)),
    dropped: (to) => { notGiven(nameOf(to), 'it is no longer an agent in the sandbox itself'); },
  });
  const talk = exchanges({ store, limit: ports.exchangeLimit, nameOf, tellPerson: ports.tellPerson });

  // What the app says to a session. One that wakes nobody is not kept for a project that is closed, where
  // it would be old news by the time that opens (messages-decision-2).
  const say = (to: Address, notice: MainNotice, from: Address | null = null): string => (
    !wakesMain(notice) && slotOf(to.project) === -1 ? '' : mail.send(to, notice, from)
  );

  function addressOfPane(pane: string): Address | null {
    const { slot, index } = paneFromId(pane);
    const project = ports.projectPath(slot);
    return project === undefined ? null : { project, place: index };
  }
  const running = (): Address[] => ports.openSlots().flatMap((slot) => [
    MAIN_INDEX, ...ports.openPanes(slot).filter((index) => ports.agentIn(terminalId(slot, index))),
  ].flatMap((index) => addressOfPane(terminalId(slot, index)) ?? []));

  function addressNamed(name: string): Address | null {
    // A project whose folder is gone never opens again, so nothing is kept for it.
    const closed = () => existingProjects(openedProjects()).map(({ path }) => ({ project: path, place: MAIN_INDEX }));
    const named = (at: Address) => nameOf(at) === name;
    return running().find(named) ?? closed().find(named) ?? null;
  }
  const sendMessage = bind(messageSend, {
    addressOf: addressNamed,
    nameOf,
    names: () => running().map(nameOf),
    isOpen: (to) => slotOf(to.project) !== -1,
    give(to, text, from) {
      if (to.place !== MAIN_INDEX) {
        const pane = terminalId(slotOf(to.project), to.place);
        const refused = ports.prompt(pane, text, from);
        if (refused === null && from.place === MAIN_INDEX) ports.gaveWork(pane, slotOf(from.project));
        return refused;
      }
      const stopped = talk.refusal(from, to);
      if (stopped === null) mail.send(to, text, from);
      return stopped;
    },
  });

  return {
    ...mail,
    sendMessage,
    addressOfPane,
    // The pane of the session of that name, while its project is open.
    paneNamed(name: string): string | undefined {
      const at = addressNamed(name);
      return at === null || slotOf(at.project) === -1 ? undefined : terminalId(slotOf(at.project), at.place);
    },
    cardDone: talk.cardDone,
    // Said to the session under the slot or screen key.
    tell(key: number, notice: MainNotice, from: Address | null = null): string {
      const to = ports.address(key);
      return to === null ? '' : say(to, notice, from);
    },
    // Said to the main of the project, open or not: a closed one's is given it when it opens.
    tellProject(projectPath: string, notice: MainNotice): void {
      const slot = slotOf(projectPath);
      say({ project: ports.projectPath(slot) ?? projectPath, place: MAIN_INDEX }, notice);
    },
    // Text for whatever runs in the pane's terminal: a message when that is an agent. A shell or a REPL
    // is no session, and what was typed into one is never typed again.
    tellTerminal(pane: string, text: string, from: Address | null = null): void {
      const to = addressOfPane(pane);
      if (to === null || !ports.agentIn(pane)) ports.type(pane, text);
      else mail.send(to, text, from);
    },
    draftTo(slot: number, text: string): string {
      const to = ports.address(slot);
      return to === null ? '' : mail.draft(to, text);
    },
    sendDraftTo(slot: number, key: string, text: string): string {
      const to = ports.address(slot);
      return to === null ? '' : mail.sendDraft(to, key, text);
    },
    // Why one session's message to the pane's is not sent (exchange.ts).
    stopped(from: Address | null, pane: string): string | null {
      const to = addressOfPane(pane);
      return from === null || to === null ? null : talk.refusal(from, to);
    },
    personSpoke(key: number): void {
      const at = ports.address(key);
      if (at !== null) talk.personSpoke(at);
    },
    // Into a worker's terminal: a screen's box says itself what you sent (personSpoke).
    personTyped(pane: string): void {
      const at = addressOfPane(pane);
      if (at !== null && !ports.screenIn(pane)) talk.personSpoke(at);
    },
    // The worker in the pane gave the main in the slot its report.
    reported(pane: string, slot: number): void {
      const [worker, main] = [addressOfPane(pane), ports.address(slot)];
      if (worker !== null && main !== null) talk.reported(worker, main);
    },
    // Whether there is anything to start the session under the key for.
    owed(key: number): boolean {
      const to = ports.address(key);
      return to !== null && mail.waiting(to);
    },
    // The worker's session under the key did not outlive the app. The mains' were recovered at launch.
    sessionLost(key: number): void {
      const at = ports.address(key);
      if (at !== null) mail.ended(at);
    },
    // The project's panes are back after a restart: what waited for an agent in a terminal is typed. A
    // Claude session is given its own when it starts.
    panesBack(slot: number): void {
      for (const place of ports.openPanes(slot)) {
        const to = addressOfPane(terminalId(slot, place));
        if (to === null || ports.screenIn(terminalId(slot, place))) continue;
        mail.ended(to);
        mail.deliver(to);
      }
    },
    // An agent of the runner's is there that did not get what it was told before.
    agentUp(pane: string): void {
      const to = addressOfPane(pane);
      if (to !== null) mail.deliver(to);
    },
    // The worker in the pane is gone.
    forgetPane(pane: string): void {
      const at = addressOfPane(pane);
      if (at !== null && at.place !== MAIN_INDEX) mail.forget(at);
    },
  };
}
