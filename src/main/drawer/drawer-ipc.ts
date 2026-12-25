import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import type { OpenProjects } from '../../shared/app/bridge';
import type { Channels } from '../app/channels';
import { registerChanges, type ChangesMain } from './changes-ipc';
import { listFiles, projectEntries, readForViewer } from './drawer-files';
import { resumeChoice } from '../workers/session-index';
import type { SessionIndexStore } from '../workers/session-index-store';
import type { ResumeReply, SessionList } from '../../shared/drawer/drawer';
import { sessionState } from '../../shared/drawer/session-state';
import type { WorkerStatus } from '../../shared/workers/worker-roster';
import type { PaneActions } from '../actions/pane/pane-actions';
import { isRefused } from '../actions/action';
import { MANAGER_FOLDER, sessionsFolder } from '../manager/manager-terminals';
import { pageFolder } from '../projects/page-folder';

// The folders the manager's page lists the docs of: its own and Claude's.
const MANAGER_ROOTS = [MANAGER_FOLDER, path.join(homedir(), '.claude')];

// The drawer's channels. Main-process wiring only, out of core.ts; what
// a row is and when a resume is refused are drawer-files.ts's and session-index.ts's. Main hands over the
// one thing only it can do, pane.open: a new worker pane carrying the conversation on. A rename is
// session.rename's, on its own door (session-actions.ts).
export function registerDrawer(table: Channels, main: Pick<PaneActions, 'open'> & ChangesMain & {
  sessions: SessionIndexStore;
  openProjects(): OpenProjects;
  // What the agent in a pane is doing, by the roster's rule (session-lines.ts).
  statusOf(pane: string): WorkerStatus;
}): void {
  registerChanges(table, main);
  table.handle('files:list', (_screen, projectPath: string, open: string[]) => listFiles(projectPath, open, MANAGER_ROOTS));
  table.handle('files:project', (_screen, projectPath: string) => projectEntries(projectPath));
  table.handle('files:read', (_screen, file: string) => readForViewer(file));
  // Each row with how it stands now, which the index does not keep: it changes with every hook.
  table.handle('sessions:list', (_screen, projectPath: string, count: number, memory: boolean): SessionList => {
    const { rows, more } = main.sessions.page(sessionsFolder(projectPath), count, memory === true);
    const { sessions, statusOf } = main;
    return { rows: rows.map((row) => ({ ...row, state: sessionState(sessions.onClaudeScreen(row.id), sessions.paneOf(row.id), statusOf) })), more };
  });
  // Always a new worker, never a pane already open: one that is busy would have its program replaced.
  table.handle('sessions:resume', async (_screen, slot: number, id: string): Promise<ResumeReply> => {
    const projectPath = pageFolder(main, slot);
    if (isRefused(projectPath)) return projectPath;
    const choice = resumeChoice(main.sessions.find(projectPath, id), existsSync, main.sessions.runningIn(id));
    if ('refused' in choice) return choice;
    main.sessions.used(projectPath, id);
    const opened = await main.open.call({ slot, directory: choice.record.directory, kind: 'claude', resume: id, as: choice.record.kind ?? null });
    return isRefused(opened) ? opened : { index: opened.index, open: main.openProjects() };
  });
}
