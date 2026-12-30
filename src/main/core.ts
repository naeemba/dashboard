import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { claudeFolder } from './workers/language-servers';
import { workerOff } from './workers/worker-off';
import { existingProjects, projectFromPath, readRecentPaths, RECENTS_FILE, rememberRecentPath, replacesProject } from './app/projects';
import { proxyMoved } from '../shared/browser/proxy';
import { holdProjectName, readProjectNames } from './workers/project-names';
import { runProgram, runProgramsOn } from './app/git';
import { loginShellPathRead, reportingFallback } from './app/shell-path';
import { isExecutableFile, warningWithoutNode } from './app/node-on-path';
import { branchPullRequest } from './board/merge-request';
import { failedCheckNames, pullRequestStatus, pullRequestStatuses } from './board/pull-request-status';
import { projectWebAddress, projectWebAddresses } from './board/project-web-address';
import { FOLLOW_TIMER_MS, projectsToFollow } from './board/pull-request-sweep';
import { paneAttacher } from './ship/attach-pane';
import { realPath } from './app/real-path';
import { oncePerTick } from './app/once-per-tick';
import { agentCapsFor, readProjectsFile } from './projects/projects-file';
import { checkReviewLoop } from './ship/review-loop-install';
import { registerWorktreeChannels } from './ship/worktree-channels';
import { shellDirectories, shellLiveness } from './panes/shell-directory-lookup';
import { processTree } from './panes/process-tree';
import { appPaneHost } from './panes/app-pane-host';
import { diesAtQuit, paneShells } from './panes/pane-shells';
import { pickShell } from '../shared/panes/shell';
import { jobRunner } from './jobs/job-runner';
import { registerFriction } from './friction/friction-ipc';
import { recordFriction } from './friction/friction-log';
import { readMachine } from './jobs/job-gate';
import { jobRequests } from './jobs/job-requests';
import { EDITOR_INDEX, MAIN_INDEX, PANEL_INDEX, paneFromId, paneLabel, terminalId } from '../shared/panes/terminals';
import { paneActions } from './actions/pane/pane-actions';
import { stopOrWarn } from './actions/pane/close';
import { projectActions, registerProjectChannels } from './actions/project/project-actions';
import { actionRequests, isRefused, registerActions } from './actions/action';
import { updateActions, type Installer } from './actions/update/update-actions';
import { sessionRequests } from './workers/session-requests';
import { budgetInForce, poolPorts } from './workers/pane-pool-ports';
import { projectRequests } from './projects/project-requests';
import { MANAGER_FOLDER, projectInSlot } from './manager/manager-terminals';
import { listOpenedProject } from './projects/projects-write';
import { MANAGER_SLOT } from '../shared/manager/manager';
import { announceSocket } from './command/app-address';
import { environmentForPanes, keptCommands, paneLeases } from './command/pane-environment';
import { temporaryFolders, temporaryRoot } from './command/pane-temporary';
import { panePortLeases } from './command/pane-ports';
import { buildChangeTeller } from './command/command-surface';
import { isTimerOn, whileOn } from '../shared/features/features';
import { featureSwitches } from '../shared/features/is-feature-on';
import { appMail } from './messages/app-mail';
import { messageRequests } from './messages/message-requests';
import { closeSessionSocket, listenForSessions, sessionSocketPath, socketsFolder } from './workers/session-socket';
import { worktreeActions } from './actions/worktree/worktree-actions';
import { keepsScreenCopies, screens, windowHears } from '../shared/remote-host/screens';
import { appFeatureSwitches } from './features/switches';
import { skillRefresh } from './skills/refresh-skills';
import { launchScopes, stopMainsNow, stopScope } from './processes/launch-scopes';
import { memorySweep, recordedUnits, userServiceCgroup } from './processes/memory-sweep';
import { settlePaneDeath } from './panes/dead-agent';
import { boardChanges } from './board/board-changes';
import { boardFoldersInUse, peekBoard } from './board/board-store';
import { readMarket } from './markets/markets-fetch';
import { boardWatchers } from './board/board-watch';
import { failureText } from '../shared/errors/failure';
import { dropWrittenFiles } from './nvim/nvim-remote';
import { landOnPane, paneInterrupt, panePrompt, registerPaneChannels, typeIntoPane } from './panes/pane-channels';
import { paneHandovers } from './panes/pane-handovers';
import { registerChatSessions } from './chat/chat-sessions';
import { registerSessionChannels, sessionActions } from './actions/session/session-actions';
import { startHost, type HeldByMain } from './remote-host/host-wiring';
import { connectAtLaunch, registerRemote } from './remote-host/remote-ipc';
import { registerPaneOpeners } from './panes/pane-openers';
import { registerWorkerChannels, registerWorkerReadings } from './workers/worker-channels';
import { screenWorkers } from './workers/screen-workers';
import { workerScreenHost } from './workers/screen-host-client';
import { channels } from './app/channels';
import { paneExitEntry } from '../shared/app/log-entry';
import { registerLog } from './app/log-ipc';
import { appRecords } from './records/app-records';
import { registerSnoozes } from './manager/snooze-store';
import { registerWhatsNew } from './app/whats-new-store';
import { registerProjectFiles } from './app/project-files-ipc';
import { syncBoard } from './board/board-sync-git';
import { boardSyncQueue } from './board/board-sync-queue';
import { sessionIndexStore } from './workers/session-index-store';
import { registerDrawer } from './drawer/drawer-ipc';
import { sessionStore } from './app/session-store';
import { mainResume, type PaneConversation } from './workers/claude-resume';
import { workingPanes, WORKING_REPORT_MS } from '../shared/panes/working-panes';
import { keepHostToken } from './remote-host/host-token';
import { configFolder, settingsFilePath, tidySettingsFile, writeSettings } from './settings/settings-store';
import { settingsAtLaunch } from './settings/settings-at-launch';
import { settingsActions } from './actions/settings/settings-actions';
import { registerPages } from './pages/pages-ipc';
import { browserActions } from './actions/browser/browser-actions';
import type { MakeBrowserViews } from './browser/view-ports';
import { runsAProgram, runsAnAgent, type PaneCommand } from '../shared/panes/pane-reading';
import { capMoved, type Settings } from '../shared/settings/settings';
import { oneAtATime } from './ship/ship';
import { usageSweep } from './usage/usage-sweep';
import { WEEKLY_USAGE_FILE } from './usage/weekly-usage-file';
import { readText } from './app/missing-file';
import { withoutPanes } from './ship/worktree-store';
import { cardActions } from './actions/card/card-actions';
import { startAgent } from './actions/card/start';
import { worktreeKeeper } from './ship/worktree-keeper';
import type { Project, WorktreeEntry } from '../shared/app/bridge';
import { unpacked } from './app/unpacked';
import { readLaunchEnvironment } from './app/launch-environment';
import { worktreeRecordAtLaunch } from './ship/worktree-record-at-launch';
import { slotPanes } from './panes/slot-panes';
import { sessionRequestPorts } from './workers/session-request-ports';
import { appAgents } from './runner/app-agents';
import { mainTurns } from './runner/main-turns';
import { pageMains } from './runner/page-mains';
import { appAgentDoor } from './line/app-agent-door';
import { isNewUser, withFirstTheme } from './welcome/new-user';
import { registerWelcome } from './welcome/welcome-channels';

// The app's logic, wired: projects, cards, the queue, messages, limits, settings and records. It imports
// nothing from Electron, itself or through what it imports (app-rule-3), so it starts in plain Node:
// what only a desktop app has is handed over in `ports`. main.ts is the caller that has it.
export type CorePorts = {
  version: string;
  // The installed app, rather than a run from a checkout.
  packaged: boolean;
  paths: {
    home: string; userData: string; temporary: string;
    // The app's own files, `.vite/build` among them, and the folder an install unpacks them in.
    app: string; resources: string;
  };
  // The clock of what is wired here; what is only called from here still reads its own.
  now(): number;
  // Something that failed at a known cost, said on the bar now or once there is one (failure.ts).
  hold(message: string): void;
  // The launch cannot go on: say why, and exit.
  stopLaunch(title: string, detail: string): never;
  // This machine's own window, which may not be open yet or any more: each is then nothing.
  window: { send(channel: string, ...payload: unknown[]): void; raise(): void; recolour(settings: Settings): void };
  notify(title: string, body: string, clicked: () => void): void;
  openLink(url: string): void;
  // Null when the person chose none.
  chooseFolder(): Promise<string | null>;
  browser: { views: MakeBrowserViews; fetchFile(url: string): Promise<Response> };
  updates: { squirrel: Installer; relaunch(): void };
  // The quit that asks its question first, and the one that has its answer.
  quit(): void;
  quitNow(): void;
};

export function startCore(ports: CorePorts) {
  const { version, packaged, paths, now, hold, window } = ports;
  const { home, userData, temporary } = paths;
  // The .env, then the SSH agent every pane and session reaches git over: launch-environment.ts. First, as
  // what it sets can move settings.json. A packaged app cannot ship a per-user .env in its bundle.
  readLaunchEnvironment(packaged ? configFolder(process.env, home) : paths.app, hold);
  const settingsFile = settingsFilePath(process.env, home);
  // Before anything else is read or written: the worktree record is written back below with every pane
  // cleared, and a launch that stops after that has lost which pane each worker left running is in. The
  // window needs them too, before the renderer has run a line: its colour, its opacity, the first shell.
  const isMac = process.platform === 'darwin';
  let settings = settingsAtLaunch(settingsFile, isMac, ports.stopLaunch);
  const table = channels();
  const logStore = registerLog(table, userData, version, sendToRenderer);
  registerFriction(table, userData, sendToRenderer);
  const appWarning = (message: string) => logStore.log({ level: 'warn', kind: 'app', message });
  // Something the person has to know: in the log, and on the bar once there is one.
  const tellPerson = (message: string) => { appWarning(message); hold(message); };
  // Before the records, one of the files it looks for (new-user.ts).
  const isNew = isNewUser({ userData, home, platform: process.platform, environment: process.env });
  // Stops the launch when it cannot open them (records-decision-3), and reads 2.x's files in before
  // anything below reads the state they held.
  const { database: records, recordEvent, messageFailed, kept } = appRecords({ userData, home, platform: process.platform }, { tell: tellPerson, log: logStore.log });
  registerSnoozes(table, kept.value('snoozes'));
  registerWhatsNew(table, userData, kept.value('layout').read() !== undefined);
  const boardLog = boardChanges((draft) => logStore.log(draft), peekBoard, (project, { card, from, to, toType }, by) => {
    recordEvent({ kind: 'card.moved', project, card, detail: { from, to, by } });
    if (toType === 'finished') mail.cardDone(project);
  }, (...renamed) => columnsRenamed(...renamed));
  const boardSync = boardSyncQueue((projectPath) => syncBoard(projectPath), (project, message) => logStore.log({ level: 'warn', kind: 'board', project, message }));

  // Empty at launch: every project comes from the picker, and the recents list remembers them across runs.
  // One per slot, and a slot is what every pane of that project is named by — so a project that is
  // closed empties its place rather than leaving the list: splice it out and every project behind it
  // would be renamed onto ids whose shells are somebody else's. A hole is never filled again either, for
  // the same reason read the other way round: a new project in an old slot inherits the ids that a
  // notification, a worktree record or a board's ship may still be naming.
  const projects: (Project | undefined)[] = [];
  // What a slot starts its shells and session in, the manager's folder included. manager-terminals.ts
  // says what the manager is to main.
  const projectIn = (slot: number): Project | undefined => projectInSlot(projects, slot);
  // The recently opened projects live next to the app's other per-user state.
  const recentsFile = path.join(userData, RECENTS_FILE);
  const worktreesFile = path.join(userData, 'worktrees.json');
  readProjectNames(kept.rows('project-names'));
  // The record as this launch starts it, every pane cleared; worktree-record-at-launch.ts says why, and
  // stops the launch on a record it cannot read.
  const { entries: recordAtLaunch, panes: agentPanesBeforeLaunch } = worktreeRecordAtLaunch(worktreesFile, ports.stopLaunch);
  const shellFor = (chosen: Settings) => pickShell(chosen, process.env, process.platform);
  let shellCommand = shellFor(settings);
  // Which features are on (docs/features). `browser` is made further down: the launch's own write turns none over.
  const refreshFeatures = appFeatureSwitches({
    person: () => settings.features, openProjects: () => projects.flatMap((project) => project?.path ?? []),
    changed: () => { browser.closeTurnedOff(); refreshSkills(); remoteHost?.follow(); }, reread: () => tellSettings(settings, shellCommand),
  });
  const tellSettings = (next: Settings, shell: string): void => window.send('settings:change', { settings: next, shellCommand: shell, projectFeatures: featureSwitches().projects });
  const settingsDoors = settingsActions(table, {
    file: settingsFile, isMac, current: () => settings, warn: (message) => logStore.log({ level: 'warn', kind: 'app', message }),
    writeFile: (next) => writeSettings(settingsFile, next, isMac),
    pickShell: shellFor,
    // A raised cap starts what waits at once, and a new proxy is every project browser's at once; compared
    // first, since the launch's own write runs before workerAnswers and browser exist and changes neither.
    keep(next, shell) {
      const capChanged = capMoved(settings, next);
      const proxyChanged = proxyMoved(settings.browser.proxy, next.browser.proxy);
      settings = next; shellCommand = shell; refreshFeatures();
      // The window's own colour, seen while a resize outruns the page, follows a new theme too.
      window.recolour(next);
      if (capChanged) workerAnswers.pool.drain();
      if (proxyChanged) browser.useProxy(next.browser.proxy);
    },
    tell: tellSettings,
  });
  keepHostToken(settings, settingsDoors.save);
  // A file an older build wrote spelled out every shipped key and colour as if they had been chosen, and
  // nothing strips those lines until the settings screen is next opened. Tidying it once here drops
  // everything that still matches this build, so the next default to move reaches these people. It cannot
  // give back a default that has already moved: a line the old build wrote is identical to one typed on
  // purpose. What the file holds and what survives is tidySettingsFile's to say, not this line's.
  tidySettingsFile(settingsFile, isMac);
  // How big each pane is, last the renderer measured it. Kept for the panes that have no shell right
  // now as much as for the ones that do, since a pty is spawned here and the window it draws into is
  // only visible on the other side of the wire. sizeOfPane is where the rule lives.
  const paneScreens = screens();
  // The command files and the socket every pane is handed: pane-environment.ts. session-socket.ts says
  // why the socket is this run's own.
  const buildFolder = unpacked(path.join(paths.app, '.vite', 'build'));
  const refreshSkills = skillRefresh({ packaged, home, claudeFolder: claudeFolder(process.env, home), userData }, buildFolder, (message) => logStore.log({ level: 'warn', kind: 'app', message }));
  // Its hooks run the guard from ~/.claude, so that is written first (skills-decision-6).
  const beforeClaudeStarts = () => refreshSkills(true);
  const commands = keptCommands(buildFolder, path.join(userData, 'commands'), (message) => logStore.log({ level: 'warn', kind: 'app', message }));
  const sessionSocket = sessionSocketPath(process.platform, socketsFolder(process.platform, userData, temporary), process.pid);
  const paneEnvironment = environmentForPanes(process.env, commands, sessionSocket, userData, packaged ? process.execPath : null);
  // gh, glab and git find what the login shell ($SHELL) finds, not only what the Dock gave the app; read
  // now, so the first of them seldom waits on it (git.ts). A PATH it answered without node is said in
  // the log and on the bar, once a run: the hooks, the MCP server and the commands all need it.
  const shellPathRead = warningWithoutNode(loginShellPathRead, process.platform, isExecutableFile, tellPerson);
  runProgramsOn(reportingFallback(shellPathRead, appWarning));
  // Read at each worker's start, so a change in the settings reaches the next one.
  const workerOffNow = () => workerOff(settings.workers, claudeFolder(process.env, home));
  // Each pane's own ports, one table for every copy of the app on the machine (pane-ports.ts), and its
  // own temporary folder on disk (pane-temporary.ts).
  const leases = paneLeases(panePortLeases(path.join(configFolder(process.env, home), 'pane-ports.json'), userData), temporaryFolders(temporaryRoot(process.platform, process.env, home, userData)));
  // Where every pane's shell runs, so it outlives this process: pane-host-client.ts and panes-decision-1.
  const shellHost = appPaneHost({ userData, home, version, buildFolder, lost: hold, log: (draft) => logStore.log(draft) });
  // The systemd scope each pane's shell starts in, once the check at launch has answered: docs/processes.
  // Every pane waits on it with the host (panesReady), so no pane starts unscoped for being early. An
  // agent's caps are read as its scope starts: settings.json's, under its project's in projects.yaml.
  const scopes = launchScopes((draft) => logStore.log(draft), userData, (projectPath) => agentCapsFor(() => readProjectsFile().text, projectPath, home, realPath, settings.agents));
  const panesReady = Promise.all([shellHost.ready, scopes.ready]);
  // One watcher per open project, on its .dashboard folder. Every decision in it is board-watch.ts's;
  // what main adds is the one thing only it can do, which is tell the renderer.
  const boards = boardWatchers((projectPath) => {
    sendToRenderer('board:change', projectPath);
    boardLog.changed(projectPath);
  });
  // What each terminal id runs and where. Every pane is the same shell and differs only in what it is
  // asked to run: nothing for the five terminals, nvim for the editor. The editor is registered here like
  // any other, which is what lets the renderer start it later through the ordinary restart path.
  // The editor's args are the literal string 'editor' rather than a precomputed array: they depend on the
  // shell in force, and a project can sit open for a long time before its nvim key is ever pressed. Baking
  // editorArguments(shellCommand) in here would freeze it at the shell the project opened with — change
  // the shell afterwards and a project already open would still launch nvim through the old one.
  const terminalCommands = new Map<string, PaneCommand>();
  const handovers = paneHandovers();
  // Everything the app or a session says to a session, written down before it is given (docs/messages).
  const mail = appMail({
    database: records, failed: messageFailed, now, slotOfProject: (projectPath) => slotOfProject(projectPath), projectPath: (slot) => projectIn(slot)?.path,
    openSlots: () => [MANAGER_SLOT, ...projects.keys()], openPanes: (slot) => openPanes(slot), agentIn: (id) => agentIn(id), screenIn: (id) => workerScreens.has(id),
    hand: (key) => chats.hand(key), address: (key) => chats.address(key) ?? mains.address(key) ?? agents.panes.addressOf(key), sessionIn: (id) => agents.panes.sessionIn(id), tellAgent: (...told) => agents.panes.tell(...told), type: (id, text) => typeIntoPane((data) => shells.get(id)?.write(data), text), prompt: (id, text, from) => promptPane(id, text, from), gaveWork: (id, slot) => workerAnswers.gaveWork(id, slot),
    tellPerson: (text) => { appWarning(text); sendToRenderer('status:notice', 'messages', text, true); },
  });
  const tellBuildChange = buildChangeTeller(userData, version, mail.tell);
  const promptPane = panePrompt({ screenPrompt: (id, text, from) => workerScreens.send(id, text, from), terminalPrompt: mail.tellTerminal, stopped: mail.stopped, handoverRefusal: handovers.refusal });
  // Each project's browser tabs, beside the window: browser-actions.ts. Its slotOfProject port is an arrow
  // because slotOfProject is made further down, with the other pane readings.
  const browser = browserActions(table, { ...ports.browser, userData, keys: () => settings.keys, proxy: () => settings.browser.proxy }, { hasCommand: (id) => terminalCommands.has(id), projectPath: (slot) => projectIn(slot)?.path, slotOfProject: (projectPath) => slotOfProject(projectPath) }, { tellMain: mail.tell, tellWorker: promptPane, mainOf: (pane) => workerAnswers.mainOf(pane), idleMinutes: () => settings.browser.idleMinutes }, kept.rows('browser-tabs'), () => remote.current() !== null);
  // Every pane's shell, pane-shells.ts's to spawn and listen to.
  const panes = paneShells({
    host: shellHost, commands: terminalCommands, screens: paneScreens, environment: paneEnvironment, leases,
    temporary, userData, shellCommand: () => shellCommand, scoped: scopes.scoped, projectPath: (slot) => projectIn(slot)?.path,
    send: sendToRenderer, keepsScreens: () => keepsScreenCopies(remoteHost !== null, remote.reachesWindow()),
    ended(id, death) {
      const { slot, index } = paneFromId(id);
      const agent = agentRunsIn(slot, index);
      const projectPath = projectIn(slot)?.path;
      if (!agent) releaseAgentPane(id);
      // Every pane's death is logged by its cause, and every terminal agent's told to its main (dead-agent.ts).
      const endedAt = now();
      void settlePaneDeath(panes.scopeUnits.get(id) ?? null, endedAt, death, {
        log: (cause, clean) => logStore.log(paneExitEntry(projectPath, index, cause, clean, agent, endedAt)),
        agent: agent ? { replaced: () => panes.shells.has(id), ended: (why) => agentEndedAtWork(id, why), release: () => releaseAgentPane(id) } : undefined,
      });
    },
    workerState: (id, state) => { workerAnswers.notify(id, state); }, turnOver: (id) => workerAnswers.turnOver(id),
  });
  const { shells, screenCopies } = panes;

  // Every push goes to the local window and to every remote screen. remoteHost is set once at launch,
  // below, and is null when the settings give no port. tellOthers skips the screen that caused it.
  function sendToRenderer(channel: string, ...payload: unknown[]): void { tellOthers('', channel, ...payload); }
  function tellOthers(screen: string, channel: string, ...payload: unknown[]): void {
    if (windowHears(screen, remote.reachesWindow())) window.send(channel, ...payload);
    remoteHost?.broadcast(channel, payload, screen);
  }

  // What the renderer can see and main cannot: which panes still have an agent working in them. The
  // reports land here; what they add up to is working-panes.ts's, with the floor and the reason for it.
  const agentsAtWork = workingPanes();
  table.on('panes:report', (_screen, ids: string[]) => { agentsAtWork.report(ids, now()); });
  // Which page a project is on, the panes it has open, what each runs and whether an agent works in one:
  // slot-panes.ts.
  const slotReadings = slotPanes({
    now,
    projects, commands: terminalCommands, shells, foregroundOf: panes.foregroundOf, startedWith: panes.startedWith,
    workerScreens: () => workerScreens, agentPanes: () => agents.panes, agentsAtWork, pausedOn: (id, now) => workerAnswers.pausedOn(id, now), names: () => pane.names(),
  });
  const { slotOfProject, openPanes, paneUsesIn, freePaneIn, agentIn, agentRunsIn, agentWorksIn, openProjects } = slotReadings;

  // A pane whose agent has exited. It goes back to being an ordinary pane: a plain shell, still in the
  // worktree, because that is where the work is. Left alone, Enter would start the agent over instead
  // of giving you a prompt, and the pane would stay counted as in use with nothing running in it.
  function releaseAgentPane(id: string): void {
    browser.letGo(id);
    mainsWorkers.delete(id);
    const command = terminalCommands.get(id);
    if (!runsAnAgent(command)) return;
    terminalCommands.set(id, { args: [], directory: command.directory });
    // The record goes on naming the pane: the worktree list's Enter takes you to the pane its card was
    // shipped into, and the pane is still there. The claim ends where the pane is taken, in attachPane.
  }

  // The record after launch: every change to it, the sweep that drops dead ones and a removal.
  // worktree-keeper.ts holds each; what is handed over here is what only this file has.
  const worktrees = worktreeKeeper({
    file: worktreesFile,
    entries: recordAtLaunch,
    commands: terminalCommands,
    shells, closeScreensIn: (worktreePath, real) => { workerScreens.closeIn(worktreePath); agents.panes.closeIn(real); }, letGo: forgetPane,
    announce: (list) => sendToRenderer('worktree:change', list),
  });

  // shell-directory-lookup.ts says what asking a shell where it is means.
  const shellLivesIn = shellLiveness({
    shells, opened: terminalCommands, shellsIn: worktrees.shellsIn, ask: shellDirectories(processTree),
  });

  // A worktree taken away outside the app — `git worktree remove` typed in a pane, an agent tidying up
  // after itself, an rm -rf — is not an event anything here hears. It used to be noticed only when the
  // renderer next asked for the list, which is on arriving at a board: sit on the manager's stack of
  // boards while an agent removes its own worktree and the card goes on reading
  // `shipped · fix-login · terminal 3` until you leave the screen and come back to it.
  //
  // A handful of existsSync every few seconds, and the sweep is silent unless something has actually
  // gone.
  // The same tick asks every in-flight worktree whether its agent has finished. Not awaited and nothing
  // waits on it: one tick's review is still running when the next arrives — git takes seconds — and the
  // sweep guards against starting the same card twice.
  //
  // Two sweeps on one tick and neither needs anything from the other, so they are caught apart. Written
  // as one statement, the worktree half throwing meant the review half never ran — and the same throw
  // lands on every tick, so no review would start again for the rest of the run: a card whose agent has
  // opened its pull request sits on `shipped · fix-login · terminal 3` forever, with nothing on any
  // screen saying why.
  setInterval(whileOn('worktrees-and-reviews', () => {
    // Held, not reported, for the same reason the token sweep above is: this tick starts ticking at
    // launch, before a window has necessarily opened, and a failure here has a known, nameable
    // cost — a worktree list or a review run gone stale — not the unknown one report() is for.
    try {
      worktrees.dropDead();
    } catch (error: unknown) {
      hold(`Worktree list not updated: ${failureText(error)}`);
    }
    // While this app is a screen of another host nothing reports this machine's agents; working-panes.ts
    // says what that means for the sweep, before and after coming home.
    agentsAtWork.away(remote.current() !== null, now());
    void reviews.run().catch((error: unknown) => hold(`Review check failed: ${failureText(error)}`));
  }), WORKING_REPORT_MS).unref();

  // A worker's Claude ended on its own: its main told why when it was at work, and a review's agent
  // restarted once before its loop finishes (review-restart.ts).
  function agentEndedAtWork(id: string, why: string): void {
    if (!workerAnswers.ended(id, why)) return;
    reviews.agentEnded(id, why).catch((error: unknown) => hold(`Review restart failed: ${failureText(error)}`));
  }

  registerPaneOpeners(table, {
    shellCommand: () => shellCommand, editorSocket: panes.editorSocketOf, openLink: ports.openLink, home, temporary,
    paneFolders: (slot, index) => {
      const id = terminalId(slot, index);
      return { pid: shells.get(id)?.pid, startDirectory: terminalCommands.get(id)?.directory, projectPath: projectIn(slot)?.path };
    },
  });

  // A project opens with its main session, plus what each pane had when the app last quit: pane.restore
  // says what each comes back as. Whether the conversation saved for pane 0 is main's to carry on is
  // mainResume's; one that was not main's comes back in a worker after the rest.
  // The editor is registered but not started: opening nine projects should not launch nine editors, each
  // with its own swap files, that you never asked for.
  function spawnProject(project: Project, projectIndex: number): void {
    if (project.missing) return;
    const first = mainResume(claudeSessions.takeResume(project.path, MAIN_INDEX, terminalId(projectIndex, MAIN_INDEX)), project.path, realPath);
    // Main is the Claude screen on the left of the project's page, run through the Agent SDK, not a pane, or
    // an agent of the runner's when the rules name one (page-mains.ts).
    // It starts when first shown, unless a worker it dispatched comes back, here or on another page (chat-start.ts).
    tellBuildChange(projectIndex, project.path, mains.open(projectIndex, first.session));
    restorePanes(projectIndex, project.path, first.worker ?? null);
    terminalCommands.set(terminalId(projectIndex, EDITOR_INDEX), { args: 'editor', directory: project.path });
    startMainsWaitedOn();
  }

  // Every pane is back by the time the call returns; only a resume that failed to start is heard later.
  // The terminal panel's shell is registered here, for the manager's page too, and started as the editor
  // is: when it is first shown.
  function restorePanes(slot: number, projectPath: string, firstPane: PaneConversation | null): void {
    terminalCommands.set(terminalId(slot, PANEL_INDEX), { args: [], directory: projectPath });
    void pane.restore.call({ slot, projectPath, firstPane })
      .then((result) => { if (isRefused(result)) hold(`Panes not restored: ${result.refused}`); else mail.panesBack(slot); })
      .catch((error: unknown) => hold(`Panes not restored: ${failureText(error)}`));
  }

  // Every open page asked whether its main starts now: session.start says yes for one a worker that came
  // back after a restart reports to. Run once a page's own main is open, so the worker opening on X starts
  // the main on A that dispatched it, and A opening after X starts it too.
  function startMainsWaitedOn(): void {
    for (const slot of [MANAGER_SLOT, ...projects.keys()]) session.start.call({ slot, from: 'restart' }).catch(() => undefined);
  }

  // The panes main's worker is in now, which the `session` command may release and the saved layout marks so
  // a restart knows them again. A pane leaves the set when its agent exits, anything else starts in it, or
  // it closes, so release never kills what somebody else put there afterwards. Each names the path of the
  // page whose main dispatched it, the one it reports to.
  const mainsWorkers = new Map<string, string>();

  // Directories that have gone away are dropped rather than offered, so the list only holds openable projects.
  table.handle('recent-projects:read', () => existingProjects(readRecentPaths(recentsFile)));
  // project.open's `place`: a project opened from its path, unless it is open already, and the slot it is
  // in either way. Only project.open calls it, so every way in starts its shells, watches its board and
  // remembers it alike.
  function placeProject(projectPath: string): number {
    const picked = projectFromPath(projectPath);
    const matchIndex = slotOfProject(picked.path);
    const index = matchIndex === -1 ? projects.length : matchIndex;
    if (replacesProject(projects[index], picked)) {
      logStore.log({ level: 'info', kind: 'project', project: picked.path, message: 'opened' });
      projects[index] = picked;
      // Before its shells, which are named after it.
      holdProjectName(picked.path);
      spawnProject(picked, index);
      watchProjectBoard(picked.path);
      refreshFeatures();
    }
    // rememberRecentPath and listOpenedProject swallow their own failures: the shells are already running,
    // so losing the history entry or the projects.yaml one must not fail the open and strand them on a
    // slot the renderer has no page for.
    if (!picked.missing) { rememberRecentPath(recentsFile, picked.path, openProjectPaths()); listOpenedProject(picked.path); }
    sendToRenderer('projects:change', openProjects());
    return index;
  }
  // project.close's `close`, once it has agreed. Its panes and editor are killed and forgotten, and its
  // slot is emptied. The worktree records naming a pane in it give that pane up, for the reason the
  // launch above clears every pane on read: no shell of this project survives the close, so a record
  // still naming pane 2 would put a branch under a pane that is a plain shell of some other project —
  // and would hold its card in flight, unable to be shipped again, with nothing left running to
  // finish it.
  // Every screen takes the page down on the list it is sent.
  function closeProjectSlot(slot: number): void {
    const closing = projects[slot];
    // A slot that holds nothing has already been closed, and there is nothing of it left to kill.
    // Answered first so a slot past the end of the list is not written into it as a hole.
    if (closing === undefined) return;
    projects[slot] = undefined;
    logStore.log({ level: 'info', kind: 'project', project: closing.path, message: 'closed' });
    boards.forget(closing.path);
    void browser.reset.call({ projectPath: closing.path });
    mains.close(slot);
    leases.releaseProject(closing.path);
    mail.projectClosed(closing.path);
    for (const id of [...terminalCommands.keys()]) if (paneFromId(id).slot === slot) dropPane(id);
    // A project that never shipped a card has nothing to give up here, and worktrees.set is the one that
    // knows it: withoutPanes hands back the same records and nothing is written or sent.
    worktrees.set(withoutPanes(worktrees.entries(), closing.path));
    sendToRenderer('projects:change', openProjects());
  }
  const openProjectPaths = (): string[] => projects.flatMap((project) => (project === undefined ? [] : [project.path]));
  // Claude Code's own session logs, read for what each project and each pane has cost. What it reads and
  // when is usage-sweep.ts's; what is handed over here is the four things only main can answer.
  const tokenUsage = usageSweep({
    counts: kept.texts('usage-counts'),
    panePids: () => new Map([...shells].map(([id, terminalProcess]) => [terminalProcess.pid, id])),
    openProjects: openProjectPaths,
    processTree,
    publish: (snapshot) => sendToRenderer('usage:change', snapshot),
    placed: (placement) => [claudeSessions, sessionIndex].forEach((store) => store.placed(placement)),
    // Held, not reported: a sweep that fails before a window has opened must not box and exit the
    // launch over a background job whose cost is already known and named — usage-sweep.ts says what it
    // is, "the numbers simply stop moving" — and failure.ts's own header says report() is not the answer
    // for a failure somebody did catch.
    sweepFailed: (error: unknown) => hold(`Token figures not updated: ${failureText(error)}`),
  });
  tokenUsage.start();

  // One source on the manager's foot line. The place is read from the settings main holds, so a change made on
  // the settings screen reaches the weather on the next read.
  table.handle('markets:read', (_screen, market: unknown) => readMarket(market, settings.weatherPlace));

  // The renderer's first read. Everything after it arrives unasked on usage:change.
  table.handle('usage:read', () => tokenUsage.latest());

  // The manager's status line: the reading `budget` decides by, and the usage limit main holds now.
  table.handle('budget:read', () => ({ reading: readText(WEEKLY_USAGE_FILE), budget: budgetInForce(settings), usageLimit: workerAnswers.limitHold() }));

  // Read once at startup and written back whenever the layout changes or a pane's Claude session does,
  // so a crash loses at most the change you were making, or half a minute of sessions.
  const claudeSessions = sessionStore(table, kept.value('layout'), slotOfProject, (id) => mainsWorkers.get(id), (id) => pane.nameOf(id));
  // Every Claude the app starts, by project, for the drawer to list and resume.
  const sessionIndex = sessionIndexStore(kept.rows('session-index'), (id) => workerScreens.paneRunning(id));
  // The resolved shell travels with the settings, because the renderer needs to know which family of
  // shell will receive a dropped path — PowerShell doubles a quote and a POSIX shell escapes it — and
  // `shellCommand: ""` in the file does not say which.
  table.handle('settings:read', () => ({ settings, shellCommand, projectFeatures: featureSwitches().projects }));
  // The newest release, checked now and every six hours while the settings row allows it (docs/updates).
  const updates = updateActions({
    table, send: window.send, running: version, packaged, userData, resources: paths.resources, ...ports.updates, quit: ports.quit,
    enabled: () => settings.updates.check, preReleases: () => settings.updates.preReleases, log: (draft) => logStore.log(draft),
    terminals: { older: shellHost.runsOlderBuild, replace: shellHost.replace }, quitUnasked,
  });
  // Whether the terminals run another version, said once the pane host has answered and on each change.
  shellHost.watchBuild(updates.pushView);
  registerPaneChannels(table, {
    shells, screens: paneScreens, restart: (id) => { void managerBack.then(() => pane.restart.call({ id })); },
    land: (paneId) => { void project.focus.call(paneFromId(paneId)); },
    raise: window.raise, notify: ports.notify,
  });
  // The Claude screen's sessions. chat-sessions.ts holds what one is; main hands over the way to every
  // screen and which project a slot holds.
  const workerScreens = screenWorkers({
    // The screen host runs their sessions, so they outlive this process too (workers-decision-6).
    kept: kept.value('screen-workers'), changed: () => panesChanged(), newSession: sessionIndex.launched, ranAs: sessionIndex.ranAs, host: workerScreenHost(userData, buildFolder, home),
    tell: mail.tell, owed: mail.owed, sessionLost: mail.sessionLost, forgetMail: mail.forgetPane, stop: (key) => chats.stop(key), start: (key) => { session.start.call({ slot: key, from: 'kept' }).catch(() => undefined); }, notify: (id, state, waiting, told) => workerAnswers.notify(id, state, waiting, told), ended: agentEndedAtWork, turnOver: (id) => workerAnswers.turnOver(id),
  });
  // Agents over ACP, each in the sandbox and in a process that outlives this one (docs/agents).
  const agents = appAgents({
    version, userData, home, buildFolder, command: commands.dashboard, sessionSocket, database: records, gitFolders: kept.rows('git-folders'),
    projects: () => [...openProjectPaths(), ...readRecentPaths(recentsFile)],
    searchPath: async () => (await shellPathRead()).path, scoped: scopes.whenReady, warn: appWarning,
    say: hold, table, panes: kept.value('agent-panes'), line: kept.value('agent-line'), asked: (from, request) => panesReady.then(() => askedByAgent(from, request)), panesChanged: () => panesChanged(), agentUp: mail.agentUp, push: sendToRenderer,
    startAgain: (id) => mains.startAgain(id), turns: mainTurns(() => workerAnswers, mail.personSpoke),
  });
  registerWelcome(table, {
    isDue: isNew, settingsFile, home, searchPath: async () => (await shellPathRead()).path, ask: agents.ask, machineRefusal: agents.machineRefusal, openProjects: openProjectPaths, chooseFolder: ports.chooseFolder, profileWritten: () => { refreshSkills(); mains.follow(); },
  });
  // Every change to a pane, from every door: every agent a pane starts, of every kind (workers-decision-8),
  // a pane opened, closed, typed into, and each one back after a restart.
  const pane = paneActions({
    platform: process.platform, shellCommand: () => shellCommand, userData, workerOff: workerOffNow, newSession: sessionIndex.launched, ranAs: sessionIndex.ranAs,
    startedWith: sessionIndex.choiceOf, defaults: () => settings.workers, forgetAnswers: forgetPane, mainsWorkers,
    commands: terminalCommands, setPaneCommand, shells, spawn: panes.spawn,
    agentStarted: (id) => { beforeClaudeStarts(); agentsAtWork.started(id, now()); }, startScreen: workerScreens.start,
    log: (draft) => logStore.log(draft),
    project: projectIn, agents: agents.panes, openPanes, drop: dropPane, changed: () => panesChanged(), scopeOf: (id) => panes.scopeUnits.get(id), stopScope,
    endClaim: (projectPath, index) => worktrees.takePane(projectPath, index, ''),
    agentIn, screenIn: workerScreens.has, prompt: promptPane, modelsUnder: (key) => session.models(key), configure: (key, change) => session.configure.call({ slot: key, change }),
    programRunsIn: (id) => runsAProgram(panes.foregroundOf(id), panes.startedWith.get(id)),
    kept: shellHost.adopt, ended: shellHost.endedAtLaunch, listenTo: panes.listenTo, screensBack: (slot, projectPath) => [...workerScreens.comeBack(slot, projectPath), ...agents.panes.comeBack(slot, projectPath)],
    unclaimed: shellHost.unclaimed, keep: shellHost.keep, killKept: shellHost.killKept, pruneLeases: () => leases.prune(shellHost.liveKeys()), inSession: (projectPath) => projectPath === MANAGER_FOLDER || claudeSessions.launchedWith(projectPath),
    cameBack: (slot, projectPath, back) => workerAnswers.cameBack(slot, projectPath, back), takeResume: claudeSessions.takeResume, owedResumes: claudeSessions.owedResumes, moveResume: claudeSessions.moveResume,
    worktrees: worktrees.entries, panesBeforeLaunch: agentPanesBeforeLaunch, realPath, givePane: giveCardPane,
  });
  registerDrawer(table, {
    sessions: sessionIndex, open: pane.open, statusOf: (id) => workerAnswers.statusOf(id),
    projectPath: (slot) => projectIn(slot)?.path, openProjects: () => openProjects(), panes: slotReadings, prompt: promptPane,
  });
  const chats = registerChatSessions(table, {
    send: (slot, event) => { sendToRenderer('chat:receive', slot, event); workerScreens.observe(slot, event); },
    projectPath: (slot) => workerScreens.directoryOf(slot) ?? agents.panes.directoryOf(slot) ?? projectIn(slot)?.path, isRunners: (slot) => agents.panes.has(terminalId(slot, MAIN_INDEX)), worker: workerScreens.session, hosted: workerScreens.host.query, kept: workerScreens.host.kept, environment: paneEnvironment, leases, userData, saved: { conversations: kept.rows('main-conversations'), contexts: kept.rows('main-contexts') }, mail, workerAgent: agents.workerAgent, workerOff: workerOffNow, scoped: (request) => { beforeClaudeStarts(); return scopes.whenReady(request); },
    // Said by the box itself: a screen's prompt hook need not name who typed.
    personSpoke: (key) => { mail.personSpoke(key); const id = workerScreens.paneOf(key); if (id !== undefined) cardPool.personTyped(id); },
    conversation: sessionIndex.mainIs, remembered: sessionIndex.mainRemembers, runningInPane: sessionIndex.inPane,
    // Called only once a session runs, by which time the session command's answers are set up below.
    heard: (slot, sender) => { workerAnswers.heard(slot, sender); followPullRequests(slot); },
    mainTurn: (slot, midTurn) => workerAnswers.mainTurn(slot, midTurn),
    signed: (slot, told, waiting) => workerAnswers.mainSigned(slot, told, waiting),
    mainStopped: (slot, asked) => workerAnswers.mainStopped(slot, asked), log: (draft) => logStore.log(draft),
    // Called only once a notice is told, by which time the session actions are set up below.
    delivering: (slot) => { void session.compact.call({ slot, when: 'before-delivering' }); },
  });
  const mains = pageMains({ project: projectIn, openSlots: () => [MANAGER_SLOT, ...projects.keys()], mainAgent: agents.mainAgent, panes: agents.panes, chats, deliver: mail.deliver });
  // One jobs:change per burst of saves: a job ending saves two or three times.
  const jobsChanged = oncePerTick((channel) => sendToRenderer(channel));
  // The machine-wide job queue (docs/jobs): every heavy run an agent of the app's would make, run here a
  // few at a time, in the pane host so it outlives the app, its result typed into the pane that asked.
  const jobs = jobRunner({
    userData, settings: () => settings.jobs, machine: readMachine, host: shellHost, scoped: scopes.whenReady, sandboxed: (job, file) => agents.sandboxedJob(job, file), temporary: leases.temporary,
    stopJobScope: (unit, action) => void stopOrWarn({ stopScope, log: (draft) => logStore.log(draft) }, unit, action, {}),
    slotOfProject: (projectPath) => slotOfProject(projectPath), workerAlive: (pane) => agentIn(pane) && (workerScreens.has(pane) || shells.has(pane)),
    promptWorker: promptPane, tellMain: mail.tell, tellProject: mail.tellProject, changed: () => jobsChanged('jobs:change'),
  });
  // The manager's queues screen: the jobs as `job list` reads them, the end of one's log, and your cancel.
  table.handle('jobs:read', () => jobs.listed());
  table.handle('jobs:log', (_screen, id: string) => jobs.logTail(id));
  registerActions(table, [jobs.cancel]);
  // What each open project's pane and session scopes hold, every few seconds, for the manager's rows and
  // the status bar (docs/processes), and a kill at an agent's cap told to its main. The handler is the
  // window's first read; everything after it arrives unasked on memory:change.
  table.handle('memory:read', memorySweep({
    root: userServiceCgroup(process.getuid?.() ?? 0),
    units: async () => recordedUnits(panes.scopeUnits, await chats.units(), workerScreens.paneOf, (slot) => projectIn(slot) !== undefined),
    publish: (snapshot) => sendToRenderer('memory:change', snapshot), killed: (id, text) => {
      mail.tell(paneFromId(id).slot, text);
      recordFriction(userData, { kind: 'memory-kill', text, pane: id, project: projectIn(paneFromId(id).slot)?.path, folder: terminalCommands.get(id)?.directory });
    }, sweepFailed: (error: unknown) => hold(`Memory figures not updated: ${failureText(error)}`),
  }));
  // Every change to a session, from every door (session-actions.ts).
  const session = sessionActions({
    chat: mains.actionPorts, sessions: sessionIndex, projectAt: projectIn, dispatchers: () => mainsWorkers.values(), owed: mail.owed,
    threshold: () => settings.main.idleCompactionTokens, now,
  });
  registerSessionChannels(table, session);
  // Every page's main asked each minute whether it has sat idle long enough to be compacted (chat-decision-18).
  setInterval(() => {
    for (const slot of [MANAGER_SLOT, ...projects.keys()]) void session.compact.call({ slot, when: 'now' });
  }, 60_000).unref();
  const managerBack = Promise.all([panesReady, workerScreens.host.ready]);

  // Each card's pull request glyph, from the answers card.follow gets: a glyph that changes is a
  // board:change, so the board on screen reads it again.
  const FORGE_ANSWER_TIMEOUT_MS = 20_000;
  const knownPullRequestStatuses = pullRequestStatuses(now, projectWebAddresses(
    (projectPath) => projectWebAddress(runProgram, projectPath, FORGE_ANSWER_TIMEOUT_MS), (projectPath) => sendToRenderer('board:change', projectPath),
  ));
  const watchProjectBoard = registerProjectFiles(table, boards, boardLog, boardSync, tellOthers, (projectPath) => setImmediate(() => void pullRequests.check(projectPath)), knownPullRequestStatuses.of, (projectPath, board) => runsShown(projectPath, board), (cardId) => personMoved(cardId), () => boardFoldersInUse(openProjectPaths(), worktrees.entries().map((entry) => entry.worktreePath)));
  registerPages(table, sendToRenderer, (message) => logStore.log({ level: 'warn', kind: 'app', message }));

  // Every screen redraws its pages from the list, so a worker opening or closing is the list again.
  const panesChanged = (): void => sendToRenderer('projects:change', openProjects());

  // What a pane runs from now on. A pane is open while it has a command, so one that had none is a worker
  // opening, and every screen is told before its first byte arrives, or the byte has no pane to land in.
  function setPaneCommand(id: string, command: PaneCommand): void {
    const opening = !terminalCommands.has(id);
    terminalCommands.set(id, command);
    if (opening) panesChanged();
  }

  // A pane that stopped being its worker's: what the session command and the browser hold for it. The
  // browser first, while the session command still knows the main the pane reports to.
  function forgetPane(id: string): void {
    browser.letGo(id);
    workerAnswers.forget(id);
    jobs.forget(id);
  }

  // One pane let go of for good. Forgotten before its screen goes, or a finished worker's notice told
  // then finds no agent in the pane and never reaches main (workers-decision-18).
  function dropPane(id: string): void {
    forgetPane(id);
    workerScreens.drop(id); agents.panes.drop(id);
    mainsWorkers.delete(id);
    pane.forget(id);
    panes.drop(id);
    terminalCommands.delete(id);
    paneScreens.drop(id);
    void workerAnswers.dropped(id);
  }

  registerWorkerChannels(table, { ...pane, openProjects });

  // A card's agent given its pane, from every door that starts one (a ship, the review, `pane run
  // --card`, a restore), and the card into Doing with its branch unless it is there or past it.
  function giveCardPane(entry: WorktreeEntry, index: number): WorktreeEntry {
    const given = worktrees.givePane(entry, index);
    void cardStart.call({ projectPath: entry.projectPath, id: entry.cardId, branch: entry.branch, agent: startAgent(entry.reviewing, paneLabel(index)) });
    return given;
  }

  // attach-pane.ts; its own function because it is also the whole of a second ship of a card whose
  // worktree exists but never got one.
  const attachPane = paneAttacher({ openProject: (slot) => projects[slot], freePane: freePaneIn, givePane: giveCardPane, dispatch: pane.dispatch });

  // Ships in one project run one after another, never together; ship.ts says why. A review of a card in
  // that project is queued behind them too: it runs `git worktree` twice in the same repository.
  const shipInProject = oneAtATime();
  // Every worktree made and removed, from every door: a ship, a review, `pane run --worktree`, `pane
  // release` and the worktree dialog, and the leftover sweep (leftover-worktrees.ts).
  const worktree = worktreeActions({ remove: worktrees.remove, queue: shipInProject, log: (draft) => logStore.log(draft) }); worktree.startLeftoverSweep({ records: worktrees.entries, projects: openProjectPaths });

  // A stale /pr-loop install, said on the bar at launch (on load, so the page is listening) and at each review start.
  const sayReviewLoop = (notice: string): void => sendToRenderer('status:notice', 'review-loop', notice, true);

  // A card moved, shipped or reviewed, from the board, the command or the sweep on the tick above: the
  // card actions in actions/card/, bound here to their channels and, below, to the session socket.
  // What is handed over is only what this file knows — the records, the pages, the panes, the setting.
  const { reviews, pullRequests, runsShown, personMoved, columnsRenamed, start: cardStart, actions: cardActionList, pool: cardPool } = cardActions({
    table,
    worktrees: worktrees.entries,
    slotOf: slotOfProject,
    worktreeHeld: (worktree, except) => workerAnswers.worktreeHeld(worktree, except),
    agentWorksIn,
    pausedOn: slotReadings.pausedOn,
    shellLivesIn,
    recordWorktree: worktrees.record,
    makeWorktree: worktree.makeForShip,
    attachPane,
    dropDeadWorktrees: worktrees.dropDead,
    removeWorktree: worktree.removeForReview,
    addWorktree: worktree.makeAgain,
    startReview: (entry, slot, prompt) => attachPane(worktrees.record(entry), slot, prompt), replacing: handovers.begin,
    loopChecked: () => checkReviewLoop(sayReviewLoop), tellMain: mail.tellProject,
    queue: shipInProject,
    boardLog,
    boardSync,
    autoLoop: () => settings.review.autoLoop,
    autoMerge: () => settings.review.autoMerge,
    startWork: (start) => workerAnswers.startCard(start), workerAgent: agents.workerAgent, startAgentOnCard: (...card) => workerAnswers.startAgentOnCard(...card), reviewQueued: (cardId) => workerAnswers.pool.reviewQueued(cardId),
    columns: { kept: kept.value('column-runs'), keptSeen: kept.value('seen-instructions'), keptCounts: kept.value('run-counts'), keptMoves: kept.value('run-moves'), sandboxRefusal: agents.sandboxRefusal, agentIn, makeWorktree: worktree.makeThrowaway, workers: () => workerAnswers, marked: (projectPath) => sendToRenderer('board:change', projectPath) },
    log: (draft) => logStore.log(draft),
    pullRequestOf: async (projectPath, branch) => {
      const pull = await branchPullRequest(runProgram, projectPath, branch, FORGE_ANSWER_TIMEOUT_MS);
      if (knownPullRequestStatuses.record(projectPath, branch, pull === null ? null : { status: pullRequestStatus(pull), url: pull.url, failedChecks: failedCheckNames(pull.statusCheckRollup) })) sendToRenderer('board:change', projectPath);
      return pull;
    },
  });
  // Every open project's cards asked about their pull requests on a slow timer; a report asks for the
  // project of the main it reaches, the manager's for every project, and the board on screen for its own
  // (pull-request-sweep.ts).
  function followPullRequests(slot?: number): void {
    for (const projectPath of projectsToFollow(slot, projects).filter((each) => isTimerOn('pull-requests', each))) void pullRequests.check(projectPath);
  }
  setInterval(whileOn('pull-requests', () => followPullRequests()), FOLLOW_TIMER_MS).unref();
  registerWorktreeChannels(table, { worktrees, remove: worktree.remove });

  // The project actions, and the picker's and the close key's door to them (project-actions.ts).
  const project = projectActions({
    ready: async () => { await Promise.all([panesReady, workerScreens.host.ready]); },
    slotOf: slotOfProject,
    missingIn: (slot) => projects[slot]?.missing === true,
    folderExists: (folder) => !projectFromPath(folder).missing,
    place: placeProject,
    startMain: session.startedMain,
    isOpen: (slot) => projects[slot] !== undefined,
    panesOf: paneUsesIn,
    close: closeProjectSlot, scopesOf: panes.scopesIn, stopScope, log: (draft) => logStore.log(draft),
    land: (paneId) => landOnPane(window, paneId),
  });
  registerProjectChannels(table, project, {
    chooseFolder: ports.chooseFolder, openProjects,
  });
  // The `session` command, on ports made of the panes and the git that only main holds
  // (session-request-ports.ts). `dashboard project open`, `close` and `focus` come in on the same socket;
  // project-requests.ts tells them from the session command's and hands them to the project actions.
  const workerAnswers = sessionRequests(sessionRequestPorts({
    projects, readings: slotReadings, mainsWorkers, agents: agents.panes, workerAgent: agents.workerAgent,
    openProject: project.openForClaim, pane, worktrees, reviews, giveCardPane, sendToRenderer, prompt: promptPane, browser, chats, mail, worktree,
    hasKeyboard: claudeSessions.hasKeyboard, screenIn: workerScreens.has, reviewQueued: (cardId): boolean => workerAnswers.pool.reviewQueued(cardId), boardLog, log: (draft) => logStore.log(draft), pool: poolPorts(kept.value('pane-queue'), userData, () => settings, cardPool, () => sendToRenderer('workers:queue-change'), (text, stays) => sendToRenderer('status:notice', 'budget', text, stays), boardLog.hearRenames),
    stallMinutes: () => settings.workers.stallMinutes, jobsWaiting: jobs.waitingFor, reported: session.reported, stopsKept: kept.value('worker-stops'), userData,
    interrupt: paneInterrupt({
      shell: (id) => shells.get(id), isScreen: (id) => workerScreens.has(id),
      interrupt: (key) => chats.interrupt(key), cancelAgent: agents.panes.cancel,
    }),
  }));
  registerWorkerReadings(table, workerAnswers, () => sendToRenderer('workers:change'));
  const answerSession = agents.requests(messageRequests({ slotOfProject, agentIn, addressOfPane: mail.addressOfPane, send: mail.sendMessage }, updates.requests(jobRequests({ slotOfProject, queue: jobs }, browser.requests(projectRequests({ slotOf: slotOfProject, openFolders: openProjectPaths, ...project }, actionRequests(cardActionList, workerAnswers)))))));
  const askedByAgent = appAgentDoor({
    userData, agents, mainsWorkers, queued: () => workerAnswers.pool.entries().entries, worktrees: worktrees.entries, mail, browser, answer: answerSession,
  });
  // Every answer waits for the pane host: a pane the command opens or runs in before it has said what it
  // kept would get a fresh shell over one it already has. They wait on the scope check too (panesReady),
  // so no pane starts unscoped for being early. project.open waits for the screen host as well.
  const sessions = listenForSessions(
    sessionSocket,
    version,
    (request) => panesReady.then(() => answerSession(request)),
    (error) => hold(`The session command cannot reach this app: ${failureText(error)}`),
    // Where a terminal outside the panes finds it: app-address.ts.
    () => announceSocket(userData, sessionSocket, hold),
  );

  // One last reading before the shells die, so a conversation started or cleared since the last sweep is
  // the one the next launch resumes. A reading that fails still quits, on the last sweep's. Then the update
  // Restart armed, if it was what asked to quit. First the browser stops writing its tabs, so the ones the
  // window takes down with it, an update's relaunch included, come back next launch.
  async function quitSteps(): Promise<void> {
    browser.quitting();
    const placement = await tokenUsage.placeNow().catch(() => null);
    if (placement !== null) claudeSessions.placed(placement);
    await updates.beforeQuit();
  }

  // The quit update.rebuilt restarts the app with, once it has asked for the relaunch: the quit's steps,
  // unasked, since the person already said yes to the agent that asked (`dashboard app restart`).
  function quitUnasked(): void {
    void quitSteps().finally(ports.quitNow);
  }

  // This machine's session, as the host serves it to a remote screen and as the local window gets it back
  // on leaving another host.
  const held: HeldByMain = {
    table, screenCopies, shells, screens: paneScreens, version, settings: () => settings, forgetLayout: claudeSessions.forgetScreen,
    projects: openProjects, worktrees: worktrees.list, usage: tokenUsage.latest, log: (draft) => logStore.log(draft), hold,
  };
  // Local window only: a pushed pane of the host this screen joined is not this app's own to rebroadcast.
  const remote = registerRemote(held, {
    send: window.send,
    saveSettings: settingsDoors.save,
  });
  // Once the window has reopened its projects, and after the manager's restore (registered on managerBack
  // first), the pane pool counts the workers that came back and may start what they leave room for, and
  // the kept shells no page took back are ended: pane.reap.
  // The job queue takes back the jobs the pane host kept before pane.reap ends what no page took back.
  table.on('session:restored', () => void managerBack.then(() => { jobs.start(); workerAnswers.pool.ready(); return pane.reap.call({}); })
    .then((result) => { if ('output' in result && result.output !== '') sendToRenderer('pane:released', result.output); })
    // Then the throwaways a restart left on disk: worktree.sweep.
    .then(() => worktree.sweep({ projects: openProjectPaths, hold: workerAnswers.hold }).call({})));
  const launchedAgain = connectAtLaunch(process.argv, () => settings, table, hold, remote.joinedTo);
  const remoteHost = startHost(held);

  // The manager's main, opened at launch the way a project's is when it opens, and started the same way:
  // shown, told something, or a worker it dispatched kept through a restart. Its folder is made first, since
  // a session cannot start in a folder that is not there. Down here, as an agent of the runner's tells every
  // screen of its state while it opens.
  try {
    mkdirSync(MANAGER_FOLDER, { recursive: true });
    tellBuildChange(MANAGER_SLOT, MANAGER_FOLDER, mains.open(MANAGER_SLOT));
    // The manager has no project to open, so its kept shells are taken back once the host has answered.
    void managerBack.then(() => {
      restorePanes(MANAGER_SLOT, MANAGER_FOLDER, null);
      startMainsWaitedOn();
    });
  } catch (error: unknown) {
    hold(`The manager's terminals have no folder: ${failureText(error)}`);
  }

  function stop(): void {
    remoteHost?.close();
    closeSessionSocket(sessions, process.platform, userData, sessionSocket);
    logStore.log({ level: 'info', kind: 'app', message: 'quit' });
    // The pane host's shells stay up for the next launch to take back; only one this process runs itself
    // dies with it.
    for (const shellProcess of shells.values()) if (diesAtQuit(shellProcess)) shellProcess.kill();
    chats.stopAll();
    // What a main ran outside the CLI goes with its scope, here rather than when the close above lands,
    // which a quit does not wait for (processes-decision-6).
    stopMainsNow(scopes.mains());
    // The transcripts this run put in the temp folder go with it, rather than sitting there until
    // something else tidies up.
    dropWrittenFiles();
    // Copies nothing more into the records, which close below.
    agents.leave();
    // Last: what stops above may still move a card.
    records.close();
  }

  logStore.log({ level: 'info', kind: 'app', message: `started v${version}` });
  return {
    table,
    // For a new user, before the window: the app opens as dark or as light as the computer is set. Null for anybody else.
    openAs: isNew ? (isDark: boolean) => settingsDoors.save(withFirstTheme(settings, isDark)) : null,
    // The host this app is a screen of, null while it shows its own session (window-channels.ts).
    remote: remote.current,
    settings: () => settings,
    refreshSkills,
    // The window has loaded and can be sent a message.
    windowLoaded: () => checkReviewLoop(sayReviewLoop),
    beforeQuit: quitSteps, quitCancelled: updates.quitCancelled,
    agentsRunning: agents.running, stopAgents: agents.stopAll,
    shellsDieAtQuit: panes.workDiesAtQuit, editorDiesAtQuit: panes.editorDiesAtQuit,
    // A second launch is read the way this one was, once it has brought the window forward.
    launchedAgain,
    stop,
  };
}
