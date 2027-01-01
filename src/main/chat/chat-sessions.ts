import type { Options, PermissionResult, Query, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { hidingSkills } from '../skills/hidden-skills';
import { appSessionSettings, mainPrompt, mainSessionName, workerInstructions } from '../workers/dispatch';
import type { WorkerOff } from '../workers/worker-off';
import { takenPrompt, turnUnderWay } from '../../shared/chat/chat-events';
import { withReportsHeard } from './reports-heard';
import { signingHooks } from './main-hooks';
import type { HookTold } from '../workers/session-cli';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import { loginShellSearchPath } from '../app/shell-path';
import { randomUUID, type UUID } from 'node:crypto';
import type { ChatContent, ChatPreferences, Refused } from '../../shared/app/bridge';
import type { Channels } from '../app/channels';
import { conversationChange, reportedPreferences, type ChatEvent } from '../../shared/chat/chat-transcript';
import { chromeArgumentsFor } from './chat-chrome';
import { closedAtQuit } from './chat-start';
import { elicitationAsk, elicitationResult, type PermissionAsk } from '../../shared/chat/chat-elicitation';
import { forkFrom } from '../../shared/chat/chat-rewind';
import { homedir } from 'node:os';
import { failureText } from '../../shared/errors/failure';
import { runningUnits } from '../processes/memory-sweep';
import { settleSessionEnd } from '../panes/dead-agent';
import { paneExitEntry, type LogDraft } from '../../shared/app/log-entry';
import { slotEndings } from './slot-endings';
import { withLastLine } from './task-output-tail';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { leasedPaneEnvironment, type PaneLeases } from '../command/pane-environment';
import { MCP_SERVER_NAME, mcpServerConfiguration } from '../command/mcp-tools';
import { textValues } from '../../shared/app/is-record';
import type { KeptRows } from '../records/state';
import { claudeExecutable, scopedQuery } from './claude-process';
import type { ScopedCommand, ScopeRequest } from '../processes/scope';
import { inputQueue, type InputQueue } from './input-queue';
import type { HostedParams, HostedSession } from '../workers/screen-host-protocol';
import type { ScreenOwner } from '../workers/screen-owner';
import { onScreen, slotConversation, type SlotConversation } from './slot-conversation';
import { midTurns } from './mid-turns';
import { WORKER_MODE } from '../../shared/workers/worker-choice';
import { afterReport, conversationReporter, mainSessionStart, nextConversation, relayed, replayedFlagSettings, runningConversation, shownPreferences } from './chat-preferences';
import { registerChatChannels } from './chat-channels';
import { resumeIsGone } from './resume-failure';
import { NO_PROJECT_FOLDER, pageFolder } from '../projects/page-folder';
import { isRefused } from '../actions/action';
import type { ChatActionPorts } from '../actions/session/session-actions';
import type { Hand, Mailbox } from '../messages/mailbox';
import type { Address } from '../messages/message-store';
import { COMPACTION_INSTRUCTIONS, contextAfter, contextToSave, contextWhileCompacting, savedContext, type MainContext } from './idle-compaction';

// The Claude screen's half in main: one Agent SDK session per project page, the project's main
// session. It is started the first time the page's Claude screen is shown (its measure asks), on the
// first prompt or worker report, at open for a page whose main dispatched a worker that came back (chat-start.ts),
// and again after a new conversation or a /resume. Once started it is
// kept open in streaming input mode, so every prompt goes into the same process and a worker's
// SendMessage has somewhere to arrive. The renderer draws; everything here is the session and the
// questions it is waiting on.
//
// A conversation outlives the app by its id. The app keeps the id the session reports per project
// (ChatHost's `saved`); the next launch resumes that id when the project opens and reads its history
// back for the screen to draw. /resume lists the older ones.

// A worker pane's Claude screen (pane run, the default off Windows), run here under a key of its own beside the pages'
// mains: the conversation the app chose for it, started fresh the first time and resumed after, the
// name main hears it by, and the hooks that report its turns (screen-workers.ts). Nothing here
// remembers its conversation per project. Main's worker keeps that one conversation: /clear, /resume,
// /branch and /rewind are refused on it. One opened by hand is yours, and they carry it on in another
// conversation, or a new one for null, which screen-workers.ts saves for a restart.
// `id` is the pane the screen is and `projectPath` the project it is a pane of, handed to its Claude
// as a terminal's are (leasedPaneEnvironment).
export type ScreenSession = {
  id: string; projectPath: string; session: string; resume: boolean; name: string; hooks: Options['hooks'];
  owner: ScreenOwner; carryOnIn(session: string | null): void;
  // The model, effort and mode main started it on: its choices until one is made on the screen.
  preferences: ChatPreferences;
};

export type ChatHost = {
  send(slot: number, event: ChatEvent): void;
  // The folder the session runs in: the page's project, or a worker screen's own folder.
  projectPath(slot: number): string | undefined;
  // Whether the page's main is an agent of the runner's: no Claude may start beside it.
  isRunners(slot: number): boolean;
  // The worker screen running under this key, or undefined for a page's main.
  worker(slot: number): ScreenSession | undefined;
  // A worker screen's session run in the screen host, so it outlives the app, or null when there is
  // no host and it runs here (screen-host-client.ts).
  hosted(key: string, params: HostedParams): Promise<HostedSession | null>;
  // What the screen host kept of a worker screen's session through a restart, until it is taken back.
  kept(key: string): { busy: boolean } | undefined;
  // The command as it starts inside its systemd scope, or as it is (processes/scope-support.ts), once
  // the launch's check has answered, as a pane waits on it (processes-decision-4). A main's waits on
  // an earlier launch's mains being stopped too, and rejects while one still runs its name
  // (processes-decision-6).
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
  // The scope a worker screen's Claude runs in, for the pane's close to stop.
  screenScope(paneId: string, unit: string): void;
  // The environment every pane gets, so the agent's own shell can find the board command too.
  environment: Record<string, string>;
  leases: PaneLeases;
  userData: string;
  // What the next launch reads back, by project path: each main's conversation, and its context as of
  // its last turn.
  saved: { conversations: KeptRows; contexts: KeptRows };
  // What the app has to say to the sessions here (docs/messages), told what became of each prompt.
  mail: Pick<Mailbox, 'carrying' | 'deliver' | 'taken' | 'withdrawn' | 'dropDraft' | 'ended'>;
  // You sent a prompt from the box of the session in `slot`.
  personSpoke(slot: number): void;
  // The agent of the runner's the project's workers run on, null for a Claude's, refused for none.
  workerAgent(projectPath: string): string | Refused | null;
  // What a worker screen starts with off (worker-off.ts).
  workerOff(): WorkerOff;
  // The conversation the main session is running now, for the app's session index: on every init,
  // a resume of the remembered one included, and undefined once it is cleared or the session ends.
  conversation(projectPath: string, id: string | undefined): void;
  // The conversation the next launch of the project's main session resumes, undefined for none: once
  // per project at registration, and again whenever it changes. Main resumes it without asking anyone:
  // when the session's init comes in after the project opens, and on the next prompt after the
  // session ended (a crash, say) and nothing restarted it.
  remembered(projectPath: string, id: string | undefined): void;
  // The worker pane running a conversation now, as a person names it, or null.
  runningInPane(id: string): string | null;
  // The session in `slot` read a message another session sent it, by that session's name: a worker's report.
  heard(slot: number, sender: string): void;
  // The main session in `slot` began a turn (true) or ended one (false), from its session state.
  mainTurn(slot: number, midTurn: boolean): void;
  // A hook of the main session in `slot` ran, with the tool call it starts or ends (main-hooks.ts).
  signed(slot: number, told: HookTold, waiting?: StopWaiting): void;
  // The main session in `slot` was stopped (`asked`), or ended on its own: what the watchdog kept of it goes.
  mainStopped(slot: number, asked: boolean): void;
  // The app's log, for a session's end.
  log(draft: LogDraft): void;
  // A notice the app writes to the page's main is about to be queued: session.compact's moment to go
  // ahead of it (actions/session/compact.ts).
  delivering(slot: number): void;
};

// `stopped` is a close the app asked for — a project closed, a new conversation — which ends the
// stream like a crash does and must not be reported as one.
type Session = {
  query: Query;
  input: InputQueue<SDKUserMessage>;
  // Kept with what was asked, so a screen that connects while one waits can still answer it.
  asks: Map<string, { ask: PermissionAsk; resolve(result: PermissionResult): void }>;
  stopped: boolean;
  // Run in the screen host, which a quit leaves running.
  hosted: boolean;
  // The scope its Claude runs in, for the memory readout; the host's answer for a hosted one.
  unit: string | null;
};

export function registerChatSessions(
  table: Channels,
  host: ChatHost,
): { open(slot: number, adopt?: string): boolean; actionPorts: ChatActionPorts; forget(slot: number): void; stop(slot: number): void; interrupt(slot: number): void; stopAll(): void; hand(slot: number): Hand; address(slot: number): Address | null; withdraw(slot: number, id: string): Promise<boolean>; units(): Promise<[number, string][]> } {
  // Promises, so a second prompt sent while the SDK is still loading joins the session the first one
  // is starting rather than starting a second process.
  const sessions = new Map<number, Promise<Session>>();
  const preferences = new Map<number, ChatPreferences>();
  // The slot's choices: the ones made, else what a worker screen was started on.
  const chosen = (slot: number): ChatPreferences | undefined => preferences.get(slot) ?? host.worker(slot)?.preferences;
  // Per slot, the fast mode the session last reported, kept apart from the choices so a restart does
  // not replay it. A choice clears it until the next report.
  const reportedFast = new Map<number, boolean>();
  const turns = midTurns();
  const endings = slotEndings();
  // The project whose main each slot is or was. Kept past the page's close, since a slot is never used
  // again: a worker's report for a main whose project closed meanwhile waits for it to open.
  const mains = new Map<number, string>();
  const remembered = textValues(host.saved.conversations.read());
  // Per project, the message a /rewind of the conversation resumes up to, until the next prompt's
  // turn names the forked conversation. Any change of conversation drops it.
  // ponytail: kept in memory, so an app restart before that prompt resumes the whole conversation.
  const rewound = new Map<string, string>();
  const reporters = conversationReporter<Session>();
  // Each page's main context as its last reply left it, for session.compact, and each project's as
  // of its main's last turn, kept for the next launch.
  const contexts = new Map<number, MainContext>();
  const savedContexts = host.saved.contexts.read();
  for (const [projectPath, id] of Object.entries(remembered)) host.remembered(projectPath, id);

  function remember(projectPath: string, id: string | undefined): void {
    rewound.delete(projectPath);
    if (id === undefined) delete remembered[projectPath];
    else remembered[projectPath] = id;
    host.saved.conversations.write(remembered);
    host.remembered(projectPath, id);
  }

  // The slot's conversation as it stands now (slot-conversation.ts), in the folder the caller already
  // has: looked up again after an await, a page closed meanwhile would read as having none.
  function conversation(slot: number, known?: string): SlotConversation {
    const projectPath = known ?? pageFolder(host, slot);
    if (isRefused(projectPath)) return slotConversation(host.worker(slot), undefined, undefined);
    return slotConversation(host.worker(slot), remembered[projectPath], rewound.get(projectPath));
  }

  // Where the slot's session gets its messages, null for a slot that holds none.
  function address(slot: number): Address | null {
    const worker = host.worker(slot);
    if (worker) return { project: worker.projectPath, place: paneFromId(worker.id).index };
    const project = mains.get(slot);
    return project === undefined ? null : { project, place: MAIN_INDEX };
  }
  const withAddress = (slot: number, run: (at: Address) => void): void => {
    const at = address(slot);
    if (at !== null) run(at);
  };

  function ask(slot: number, asks: Session['asks'], asked: Omit<PermissionAsk, 'id'>, signal: AbortSignal): Promise<PermissionResult> {
    const id = randomUUID();
    const pending = { ...asked, id };
    host.send(slot, { kind: 'ask', ask: pending });
    return new Promise((resolve) => {
      asks.set(id, { ask: pending, resolve });
      signal.addEventListener('abort', () => {
        asks.delete(id);
        host.send(slot, { kind: 'ask-gone', id });
        resolve({ behavior: 'deny', message: 'Interrupted.' });
      }, { once: true });
    });
  }

  async function start(slot: number, projectPath: string): Promise<Session> {
    const { query } = await import('@anthropic-ai/claude-agent-sdk');
    // Read while the shell's PATH and the scope are awaited; it never rejects.
    const chrome = chromeArgumentsFor(host.environment, homedir());
    const shellPath = loginShellSearchPath();
    const opened = conversation(slot, projectPath);
    const worker = opened.screen;
    // The pane the session is, as every terminal pane is told: a page's main is its place 0.
    const paneId = worker?.id ?? terminalId(slot, MAIN_INDEX);
    const paneProject = worker?.projectPath ?? projectPath;
    const environment = leasedPaneEnvironment({ ...host.environment, PATH: await shellPath }, paneId, paneProject, host.leases);
    const executable = claudeExecutable();
    // Every session's turns begin and end on its stream: main's, so a worker's stop notice can wait
    // for the end (workers-decision-1), and a screen's, so a change of conversation is refused mid-turn.
    environment.CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS = '1';
    const name = worker?.name ?? mainSessionName(projectPath);
    // Asked here rather than inside the SDK's spawn, so the screen host gets the same answer and the
    // unit is known before the process starts. The SDK's own command takes the executable's place.
    const scope = await host.scoped({ kind: worker ? 'agent' : 'main', id: name, projectPath: worker?.projectPath ?? projectPath, file: executable, args: [], environment });
    const input = inputQueue<SDKUserMessage>();
    const asks: Session['asks'] = new Map();
    const params: HostedParams = {
      prompt: input,
      options: {
        cwd: projectPath,
        ...opened.opening,
        // What /rewind puts the code back from.
        enableFileCheckpointing: true,
        model: chosen(slot)?.model ?? undefined,
        effort: chosen(slot)?.effort ?? undefined,
        // The project's main session, as the terminal one was: the mode open() seeded or the screen
        // chose, the dispatch prompt, and the name its workers SendMessage it by. Thinking is asked
        // for as a summary, the text the pane folds into the conversation; left to the default, a
        // newer model's thinking arrives empty. The flag alone leaves whether to think to the settings.
        // A worker screen runs as a terminal worker does: auto mode, its own name, the board instructions.
        permissionMode: chosen(slot)?.permissionMode ?? (worker ? WORKER_MODE : undefined),
        // Claude in Chrome when the user's config turns it on, which only the interactive CLI reads (chat-chrome.ts).
        extraArgs: { name, 'thinking-display': 'summarized', ...await chrome },
        // Every settings file loads, on main's screen and a worker's, as in the terminal, so the
        // user's allow rules apply before auto mode decides (workers-decision-5).
        settingSources: ['user', 'project', 'local'],
        hooks: withReportsHeard(worker?.hooks ?? signingHooks((told, waiting) => host.signed(slot, told, waiting)), (sender) => host.heard(slot, sender)),
        // The board guard as a command hook, so a hosted worker's session runs it too, the app's
        // commands allowed, and a worker's prompts denied and idle compaction off (appSessionSettings).
        settings: hidingSkills(appSessionSettings(host.userData, worker ? 'worker' : 'main', worker ? host.workerOff() : {}), paneProject),
        env: environment,
        // The dashboard command as tools; its process inherits this environment, so it knows the pane
        // (command-decision-9).
        mcpServers: { [MCP_SERVER_NAME]: mcpServerConfiguration(environment.DASHBOARD_COMMAND) },
        includePartialMessages: true,
        // Every hook's start and answer, not only SessionStart's: the working line names the one
        // running and a failed one goes in the conversation (chat-hooks.ts).
        includeHookEvents: true,
        // A subagent's text as well as its tool calls, so a call that started one can show its steps.
        forwardSubagentText: true,
        // The next prompt Claude Code would offer, after each turn's result. The CLI holds it back on
        // the first turn, in plan mode, after an API error, near the usage limit, and when settings.json
        // has promptSuggestionEnabled: false.
        promptSuggestions: true,
        pathToClaudeCodeExecutable: executable,
        // A worker's `projectPath` here is the folder it works in, a worktree for a card; its project is `worker.projectPath`.
        systemPrompt: { type: 'preset', preset: 'claude_code', append: worker ? workerInstructions(worker.projectPath, projectPath, 'screen') : mainPrompt(projectPath, process.platform, host.workerAgent(projectPath)) },
        canUseTool: (toolName, toolInput, options) => ask(slot, asks, {
          toolName,
          input: toolInput,
          title: options.title,
          description: options.description ?? options.decisionReason,
          suggestions: options.suggestions,
          defaultToNo: options.defaultToNo === true,
          suppressAlwaysAllowRule: options.suppressAlwaysAllowRule === true,
        }, options.signal),
        // An MCP server's form or sign-in link, asked in the same box. A server's dialogs
        // (onUserDialog) are left undeclared, so the CLI never sends one and keeps its own fallback.
        onElicitation: async (request, options) => elicitationResult(request, await ask(slot, asks, elicitationAsk(request), options.signal)),
      },
      scope,
    };
    const hosted = worker ? await host.hosted(worker.session, params) : null;
    const session: Session = {
      input, asks, stopped: false, hosted: hosted !== null, query: hosted?.query ?? scopedQuery(query)(params),
      unit: hosted === null ? scope.unit : hosted.unit,
    };
    if (worker && session.unit !== null) host.screenScope(worker.id, session.unit);
    // Failing, the session stays on the settings file's level and fast mode until the next pick.
    const replayed = replayedFlagSettings(chosen(slot));
    if (Object.keys(replayed).length > 0) session.query.applyFlagSettings(replayed).catch(() => undefined);
    void (async () => {
      let error: string | null = null;
      // Whether a turn ever began. After one, the conversation remembered may have moved on (/clear,
      // then a new init), and a crash is no sign the resume was bad.
      let started = false;
      try {
        for await (const message of session.query) {
          const record = message as unknown as Record<string, unknown>;
          if (message.type === 'system' && message.subtype === 'init') started = true;
          // /clear: the session goes on in a new conversation, which the next turn's init names. Until
          // then the cleared one is not what the next launch should resume.
          const change = conversationChange(record, remembered[projectPath]);
          if (change.remember !== undefined && opened.remembers) remember(projectPath, change.remember ?? undefined);
          if (change.reset) host.send(slot, { kind: 'reset', sessionGoesOn: true });
          const current = runningConversation(record);
          if (current !== undefined && opened.remembers) {
            reporters.report(projectPath, session);
            host.conversation(projectPath, current ?? undefined);
          }
          // What the session reports it is on, so a screen opened later starts from it.
          const reported = reportedPreferences(record);
          if (reported) {
            const after = afterReport(chosen(slot), reported);
            preferences.set(slot, after.chosen);
            if (after.reportedFast !== undefined) reportedFast.set(slot, after.reportedFast);
          }
          if (!worker) {
            const context = contextAfter(record, Date.now(), contexts.get(slot));
            if (context) contexts.set(slot, context);
            else contexts.delete(slot);
          }
          const taken = takenPrompt(record);
          if (taken !== null) host.mail.taken(taken);
          const midTurn = turnUnderWay(record);
          if (record.type === 'result') {
            turns.resulted(slot);
            const saved = worker ? undefined : contextToSave(contexts.get(slot), remembered[projectPath]);
            if (saved) {
              savedContexts[projectPath] = saved;
              host.saved.contexts.write(savedContexts);
            }
          }
          if (midTurn !== undefined) {
            turns.stateChanged(slot, midTurn);
            if (!worker) host.mainTurn(slot, midTurn);
          }
          if (relayed(record)) host.send(slot, { kind: 'message', message: withLastLine(record) });
        }
      } catch (thrown: unknown) {
        error = failureText(thrown);
        // A resume of a conversation that is gone would fail the same way on every prompt after it, so
        // the next one starts a new conversation instead. A launch that failed keeps it (resume-failure.ts).
        if (opened.remembers && opened.live && !started && resumeIsGone(error)) remember(projectPath, undefined);
      }
      if (reporters.ended(projectPath, session)) host.conversation(projectPath, undefined);
      if (!worker) host.mainTurn(slot, false);
      // A stop forgot it already, and a session started since may have signed.
      if (!worker && !session.stopped) host.mainStopped(slot, false);
      turns.ended(slot, session.stopped);
      for (const { resolve } of session.asks.values()) resolve({ behavior: 'deny', message: 'The session ended.' });
      // An end nobody asked for is not restarted here: a session that dies on start would die again
      // in a loop. The screen says it ended, and the next prompt starts it.
      if (session.stopped) return;
      sessions.delete(slot);
      withAddress(slot, host.mail.ended);
      // A Claude the kernel killed at its scope's cap says only that it was killed. Asked once the
      // session is out of the map, so a prompt sent while the journal answers starts a new one, once
      // the screen has been told this one ended. Logged as a terminal agent's death is (dead-agent.ts).
      const said = error;
      const endedAt = Date.now();
      await endings.ending(slot, () => settleSessionEnd(said, session.unit, endedAt, {
        log: (cause, clean) => host.log(paneExitEntry(paneProject, paneFromId(paneId).index, cause, clean, true, endedAt)),
        told: (why) => host.send(slot, { kind: 'ended', error: why }),
      }));
    })();
    return session;
  }

  // This page's session, started if it is not running. One that fails to start is forgotten, so the
  // next prompt tries again.
  function running(slot: number, projectPath: string): Promise<Session> {
    // A window drawn before it was told still has the Claude screen there, which would run in the same folder
    // with the person's own rights.
    if (host.isRunners(slot)) return Promise.reject(new Error('Another agent is this page\'s main'));
    let session = sessions.get(slot);
    if (!session) {
      const worker = host.worker(slot);
      turns.started(slot, worker && host.kept(worker.session));
      session = endings.settled(slot).then(() => start(slot, projectPath));
      sessions.set(slot, session);
      session.catch((error: unknown) => {
        if (sessions.get(slot) === session) {
          sessions.delete(slot);
          turns.ended(slot, false);
          withAddress(slot, host.mail.ended);
        }
        host.send(slot, { kind: 'ended', error: failureText(error) });
      });
      // What waited for a session here, behind the prompt this one is started for: that is pushed once
      // the caller has its session.
      queueMicrotask(() => withAddress(slot, host.mail.deliver));
    }
    return session;
  }

  // A prompt for this page's session, stamped with the uuid the session's queue reports it by. One sent
  // mid-turn waits in that queue (chat-decision-7), so it never cuts into what the session is doing.
  // Whatever information-only notices are held for the slot ride in front of it (mailbox.ts).
  function send(slot: number, content: ChatContent): void {
    const id = randomUUID();
    const at = address(slot);
    queue(slot, id, at === null ? content : host.mail.carrying(at, id, content));
  }
  function queue(slot: number, id: UUID, content: ChatContent): void {
    const projectPath = pageFolder(host, slot);
    if (isRefused(projectPath)) return;
    endings.after(slot, () => {
      host.send(slot, { kind: 'prompt', content, id });
      const session = running(slot, projectPath);
      turns.sent(slot);
      session.then(
        (session) => session.input.push({ type: 'user', message: { role: 'user', content }, parent_tool_use_id: null, uuid: id }),
        () => undefined,
      );
    });
  }
  // The slot's query if a session is running or starting. Its start failing is running()'s to report,
  // so a caller that drops this promise does not raise it again as an unhandled rejection.
  function query(slot: number): Promise<Query> | undefined {
    const query = sessions.get(slot)?.then((session) => session.query);
    query?.catch(() => undefined);
    return query;
  }
  // Escape on the screen, and the watchdog's interrupt of a turn whose request had no answer.
  function interrupt(slot: number): void {
    query(slot)?.then((running) => running.interrupt()).catch(() => undefined);
  }
  registerChatChannels(table, {
    host, withdraw, conversation,
    send(slot, content) {
      host.personSpoke(slot);
      send(slot, content);
    },
    working: turns.has,
    running: (slot, projectPath) => running(slot, projectPath).then((session) => session.query),
    session: query,
    interrupt,
    asks: async (slot) => [...(await sessions.get(slot)?.catch(() => undefined))?.asks.values() ?? []].map((pending) => pending.ask),
    // Every screen is told the question is gone, so the one it was not answered on stops showing it.
    answer(slot, id, result) {
      void sessions.get(slot)?.then((session) => {
        const pending = session.asks.get(id);
        if (!pending) return;
        session.asks.delete(id);
        pending.resolve(result);
        host.send(slot, { kind: 'ask-gone', id });
      }, () => undefined);
    },
    preferences: (slot) => shownPreferences(chosen(slot), reportedFast.get(slot)),
  });

  // A prompt still waiting in the session's queue, or a message not yet given to it, taken back; false
  // once the session has taken it.
  // cancelAsyncMessage is on Query in the pinned SDK but missing from its types.
  async function withdraw(slot: number, id: string): Promise<boolean> {
    if (host.mail.dropDraft(id)) return true;
    const session = await sessions.get(slot)?.catch(() => undefined);
    if (!session) return false;
    const withdrawn = await (session.query as Query & { cancelAsyncMessage(uuid: string): Promise<boolean> }).cancelAsyncMessage(id);
    if (withdrawn) host.mail.withdrawn(id);
    return withdrawn;
  }

  function stop(slot: number): void {
    const session = sessions.get(slot);
    sessions.delete(slot);
    endings.drop(slot);
    turns.stopped(slot);
    contexts.delete(slot);
    withAddress(slot, host.mail.ended);
    if (host.worker(slot) === undefined) host.mainStopped(slot, true);
    void session?.then((running) => {
      running.stopped = true;
      running.input.close();
      running.query.close();
    }, () => undefined);
  }

  // The page, or the screen opened by hand `from` was read for, goes on in another conversation, as
  // nextConversation says. `from` is the one read before any await.
  async function changeConversation(
    slot: number, projectPath: string, from: SlotConversation, next: string | undefined | { cutAt: string },
  ): Promise<null> {
    const change = nextConversation(from, host.worker(slot), next);
    if ('nothing' in change) return null;
    if ('fork' in change) {
      await forkInto(slot, projectPath, from, change.fork, '');
      return null;
    }
    restart(slot, projectPath, () => {
      if ('carryOnIn' in change) from.screen?.carryOnIn(change.carryOnIn);
      else if ('remember' in change) remember(projectPath, change.remember);
      else rewound.set(projectPath, change.cut);
    });
    return null;
  }

  // The session closed, what it starts on next changed, and a fresh one started, which every screen reads back.
  function restart(slot: number, projectPath: string, change: () => void): void {
    stop(slot);
    change();
    host.send(slot, { kind: 'reset' });
    running(slot, projectPath).catch(() => undefined);
  }

  // `from`'s live conversation copied, up to `cutAt` when given, and the page or screen going on in the copy.
  async function forkInto(slot: number, projectPath: string, from: SlotConversation, cutAt: string | undefined, title: string): Promise<void> {
    if (from.live === undefined) return;
    const { forkSession } = await import('@anthropic-ai/claude-agent-sdk');
    const { sessionId } = await forkSession(from.live, forkFrom(projectPath, cutAt, title));
    await changeConversation(slot, projectPath, from, sessionId);
  }

  // session.start's `start`: the page's session started if it is not running, answered with its name
  // once it has initialised.
  async function startMain(slot: number): Promise<string> {
    const projectPath = pageFolder(host, slot);
    if (isRefused(projectPath)) throw new Error(NO_PROJECT_FOLDER);
    await (await running(slot, projectPath)).query.initializationResult();
    return mainSessionName(projectPath);
  }

  return {
    // A project opening sets up what its main session will start on, without starting it: that waits
    // for the screen, a prompt or session.start. `adopt` is the conversation the terminal main left;
    // mainSessionStart says what wins. True when main carries on a conversation rather than starting one.
    open(slot, adopt) {
      const projectPath = pageFolder(host, slot);
      if (isRefused(projectPath)) return false;
      const opening = mainSessionStart(remembered[projectPath], adopt, preferences.get(slot));
      if (opening.resume !== remembered[projectPath]) remember(projectPath, opening.resume);
      preferences.set(slot, opening.preferences);
      // What its last turn left, for a notice to one whose cache went cold while the app was closed.
      const context = savedContext(savedContexts[projectPath], opening.resume);
      if (context) contexts.set(slot, context);
      mains.set(slot, projectPath);
      return opening.resume !== undefined;
    },
    // The project's next session is a new conversation.
    forget(slot) {
      const projectPath = pageFolder(host, slot);
      if (!isRefused(projectPath)) remember(projectPath, undefined);
    },
    // What the session actions ask of the page's session (actions/session/session-actions.ts).
    actionPorts: {
      start: startMain,
      projectPath: host.projectPath,
      conversation,
      working: turns.has,
      stop,
      change: changeConversation,
      newConversationRefusal: () => null,
      runningInPane: host.runningInPane,
      fork: forkInto,
      rewindFiles: async (slot, projectPath, pointId, dryRun) => (
        (await running(slot, projectPath)).query.rewindFiles(pointId, dryRun ? { dryRun } : undefined)
      ),
      onScreen: (slot) => onScreen(conversation(slot)),
      choose(slot, change) {
        preferences.set(slot, { ...chosen(slot), ...change });
        if (change.fast !== undefined) reportedFast.delete(slot);
        host.send(slot, { kind: 'configured', change });
      },
      session: query,
      context: (slot) => contexts.get(slot),
      busy: turns.has,
      compact(slot, notice) {
        const context = contextWhileCompacting(contexts.get(slot));
        if (context) contexts.set(slot, context);
        host.send(slot, { kind: 'notice', text: notice });
        send(slot, [{ type: 'text', text: `/compact ${COMPACTION_INSTRUCTIONS}` }]);
      },
    },
    // A closed project's choices go with it: a project opened later into the same slot starts on
    // the defaults.
    stop: (slot) => { stop(slot); preferences.delete(slot); reportedFast.delete(slot); },
    // A quit: the screen host's sessions stay up for the next launch to take back.
    stopAll: () => {
      for (const [slot, session] of [...sessions]) void session.then((running) => { if (closedAtQuit(running)) stop(slot); }, () => undefined);
    },
    // The scope of every session running now, by slot or screen key.
    units: () => runningUnits(sessions),
    interrupt,
    address,
    // How the mailbox gives the slot's session a prompt, starting the session when none runs: queued
    // behind its turn, or folded into it (chat-decision-7).
    hand: (slot) => (key, content) => {
      host.delivering(slot);
      queue(slot, key as UUID, content);
      return 'queued';
    },
    // A message taken back while it still waits: a worker's report read after its notice.
    withdraw,
  };
}
