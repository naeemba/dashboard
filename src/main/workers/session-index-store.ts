import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { replaceFile } from '../app/replace-file';
import { projectName } from './project-names';
import { paneLabel, paneFromId } from '../../shared/panes/terminals';
import {
  NOT_IN_DRAWER, parseSessionIndex, projectOf, removed, renamed, reportSummary, sessionPage, withKind, withLive, withReport, withSession,
  withUse, type SessionIndex,
} from './session-index';
import type { SessionPlacement } from './resume-ledger';
import type { SessionPage, SessionRecord } from '../../shared/drawer/drawer';
import type { PaneKind } from '../../shared/panes/pane-kind';
import { NO_CHOICE, workerChoiceOf, type WorkerChoice } from '../../shared/workers/worker-choice';

// session-index.json in the app's user data, read once at launch and written by main alone, plus what
// is running now, which only main can see: the token sweep's latest reading of the panes and each
// project's main conversation. Every rule about the rows is session-index.ts's.

export type SessionIndexStore = {
  // A fresh id for a Claude the app is about to start as `kind` on `choice`, recorded before it starts.
  launched(projectPath: string, directory: string, card: string | null, kind: PaneKind, choice?: WorkerChoice): string;
  // What the conversation was started on, none for one the index does not know.
  choiceOf(id: string): WorkerChoice;
  // A conversation carried on as `kind`, which the next resume opens it as.
  ranAs(id: string, kind: PaneKind): void;
  // The main session's conversation, reported when it begins or changes; undefined when it has none.
  mainIs(projectPath: string, id: string | undefined): void;
  // The conversation main's next launch resumes, undefined for none. Taken as well, since main resumes
  // it without asking: between a project opening and its session's init, while the SDK loads, nothing
  // is running yet, and after main's session ended (a crash, say) the next prompt resumes it.
  mainRemembers(projectPath: string, id: string | undefined): void;
  placed(placement: SessionPlacement): void;
  // The Sessions list's newest `count`, or with `memory` Memory's.
  page(projectPath: string, count: number, memory?: boolean): SessionPage;
  find(projectPath: string, id: string): SessionRecord | undefined;
  // The row for a conversation in whichever project holds it: ids are UUIDs, so at most one does.
  row(id: string): SessionRecord | undefined;
  // The conversation's row relabelled, or why not. session.rename is the one caller.
  rename(id: string, label: string): string | null;
  // The conversation's row taken into Memory, or why not. session.remove is the one caller.
  remove(id: string): string | null;
  // The worker in `pane` ended a turn on `text`, kept as its Memory summary. Its transcript's file is
  // named for the conversation; without one, the conversation found running in the pane is taken.
  // session.report is the one caller.
  reported(pane: string, text: string, transcript: string | undefined): void;
  used(projectPath: string, id: string): void;
  // Where the conversation runs now, as a person names it, or null.
  runningIn(id: string): string | null;
  // The conversation is the main session's, running on its Claude screen or to be resumed there.
  onClaudeScreen(id: string): boolean;
  // The id of the worker pane running the conversation now, or null.
  paneOf(id: string): string | null;
  // The worker pane running the conversation now, as a person names it, or null: runningIn without
  // the Claude screen, for the Claude screen's own /resume.
  inPane(id: string): string | null;
};

function readIndex(file: string): SessionIndex {
  try {
    return parseSessionIndex(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    // No file yet, or one that does not parse: the drawer starts empty, as on a first launch.
    return {};
  }
}

// `onScreen` is the worker pane whose Claude screen runs the conversation (screen-workers.ts): its Claude
// is the app's child, not the pane shell's, so the usage sweep never places it.
export function sessionIndexStore(file: string, onScreen: (id: string) => string | undefined = () => undefined): SessionIndexStore {
  let index = readIndex(file);
  let livePanes = new Map<string, string>();
  const mains = new Map<string, string>();
  const mainsNext = new Map<string, string>();

  function save(next: SessionIndex): void {
    if (next === index) return;
    index = next;
    try {
      replaceFile(file, JSON.stringify(index));
    } catch {
      // ponytail: a write that fails costs the rows since the last one on the next launch, nothing else.
    }
  }

  const paneOf = (id: string): string | null => livePanes.get(id) ?? onScreen(id) ?? null;
  function inPane(id: string): string | null {
    const pane = paneOf(id);
    return pane === null ? null : paneLabel(paneFromId(pane).index);
  }
  const onClaudeScreen = (id: string): boolean => [...mains.values(), ...mainsNext.values()].includes(id);

  const record = (projectPath: string, id: string, directory: string, card: string | null, kind?: PaneKind, choice?: WorkerChoice): void => (
    save(withSession(index, projectPath, projectName(projectPath), { id, directory, card, at: Date.now(), kind, choice }))
  );
  const row = (id: string) => Object.values(index).flat().find((each) => each.id === id);

  return {
    launched(projectPath, directory, card, kind, choice) {
      const id = randomUUID();
      record(projectPath, id, directory, card, kind, choice);
      return id;
    },
    choiceOf: (id) => workerChoiceOf(row(id)?.choice) ?? NO_CHOICE,
    ranAs: (id, kind) => save(withKind(index, id, kind)),
    mainIs(projectPath, id) {
      if (id === undefined) return void mains.delete(projectPath);
      mains.set(projectPath, id);
      // A row already there is left to the sweep, so an init does not rewrite the file.
      if (index[projectPath]?.some((row) => row.id === id) !== true) record(projectPath, id, projectPath, null);
    },
    mainRemembers(projectPath, id) {
      if (id === undefined) mainsNext.delete(projectPath);
      else mainsNext.set(projectPath, id);
    },
    placed(placement) {
      livePanes = new Map([...placement.byPane].map(([pane, live]) => [live.session, pane]));
      save(withLive(index, [...livePanes.keys(), ...mains.values()], placement.takenAt));
    },
    page: (projectPath, count, memory) => sessionPage(index, projectPath, count, memory),
    find: (projectPath, id) => index[projectPath]?.find((row) => row.id === id),
    row,
    rename(id, label) {
      const projectPath = projectOf(index, id);
      if (projectPath === undefined) return NOT_IN_DRAWER;
      const next = renamed(index, projectPath, id, label);
      if (typeof next === 'string') return next;
      save(next);
      return null;
    },
    remove(id) {
      const next = removed(index, id, Date.now());
      if (typeof next === 'string') return next;
      save(next);
      return null;
    },
    reported(pane, text, transcript) {
      // A transcript names its conversation, which has no row after a /clear in the pane: then nothing
      // is kept, never the pane's earlier conversation. ponytail: without one, the last sweep's
      // placement names it, half a minute old at worst.
      const id = transcript !== undefined ? path.basename(transcript, '.jsonl') : Object.values(index).flat().find((each) => paneOf(each.id) === pane)?.id;
      if (id !== undefined) save(withReport(index, id, reportSummary(text, Date.now())));
    },
    used: (projectPath, id) => save(withUse(index, projectPath, id, Date.now())),
    runningIn: (id) => (onClaudeScreen(id) ? 'the Claude screen' : inPane(id)),
    onClaudeScreen,
    paneOf,
    inPane,
  };
}
