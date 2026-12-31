import './chat.css';
import './chat-foot.css';
import './chat-v3.css';
import './chat-dialogs-v3.css';
import type { PermissionMode, PermissionResult } from '@anthropic-ai/claude-agent-sdk';
import { actionByName, type ChatCommand } from '../../shared/keys/actions';
import { isActionOn } from '../../shared/features/features';
import type { AgentPanePush, ChatContent, DashboardBridge, ChatPreferences } from '../../shared/app/bridge';
import { createAskPanel } from './chat-ask-view';
import { createAttachments } from './chat-attachments';
import { createConversation } from './chat-conversation';
import { createLogView } from './chat-log-view';
import { createChipStrip } from '../drawer/comment-chip-strip';
import { openTilePdf } from './chat-pdf';
import { createPromptEditor } from './chat-prompt-editor';
import { createPromptBox } from './chat-prompt-view';
import { footEffort, screenCommand, type ChosenEffort, type CommandRow } from '../../shared/chat/chat-commands';
import { sentPrompts } from '../../shared/chat/chat-history';
import { runBoxCommand } from './chat-box-commands';
import { permissionTitle } from './chat-permission';
import { rowAnswer, rowLines, rowTitle, takesDigit } from './chat-row-answers';
import type { PaneAnswers } from '../../shared/manager/manager';
import type { Need, NeedLanding } from '../../shared/manager/needs-you';
import { runScreenCommand, showFootSetting, type CommandScreen } from './chat-screen-dispatch';
import { footSetting, MODE_LABELS, MODELS, MODES } from './foot-choices';
import { contextNote, createFoot, FOOT_CONTEXT, FOOT_WORKERS, footSides, piece, redrawFoot } from './chat-foot-view';
import { showUsage } from './chat-usage-view';
import { createMeasures } from './chat-context-view';
import { followWorkers, showWorkers } from './chat-workers-view';
import { createCacheClock } from './chat-cache-clock';
import { followLinks } from './chat-screen-links';
import { workingLine, type ChatMeasure, type FootState } from '../../shared/chat/chat-status';
import {
  afterReset, applyEvent, EMPTY_TRANSCRIPT, preferencesOf, turnTokens, type ChatEvent, type ImageType, type Transcript,
} from '../../shared/chat/chat-transcript';
import { promptParts, withdrawable } from './chat-queue';
import { createQueueStrip } from './chat-queue-view';
import { createNeedsStrip } from './chat-needs-strip';
import { createTaskStrip } from './chat-task-strip';
import { createAgentsView } from './chat-agents-view';
import { createWorkflowView } from './chat-workflow-view';
import { runTaskCommand, stopTask, type TaskScreen } from './chat-task-commands';
import { paneFromId } from '../../shared/panes/terminals';
import { failureText } from '../../shared/errors/failure';
import type { PermissionAsk } from '../../shared/chat/chat-elicitation';
import type { ChatTask } from '../../shared/chat/chat-tasks';
import { showJobLog } from './chat-job-view';
import { changeTeller } from '../panes/pane-state';
import { planUsage, USAGE_BAR_SHOWN } from '../usage/plan-usage';

// The Claude screen: a conversation drawn as HTML over a prompt box, run through the Agent SDK by
// chat-sessions.ts in main. The keys it answers through the window's lookup are rows in actions.ts and
// arrive as runCommand; the prompt box reads its own (chat-prompt-view.ts).

export type ChatViewOptions = {
  bridge: DashboardBridge;
  slot: number;
  projectName: string;
  // Where main reads a memory file from for the context popup (files:read).
  projectPath: string;
  // The id the notification carries back, so a click on it lands on this screen.
  paneId: string;
  onError(message: string): void;
  onNotice(message: string): void;
  // A question arrived or the last one went, so whatever marks a project that wants you redraws.
  onWaiting(): void;
  // The turn started, ended or stopped on a question.
  onTurn(): void;
  // Puts the page's nvim in front, starting it if it is not running: the editor key's last step.
  showEditor(): void;
  // A file link: the file main found, on the link's line when it names one.
  openFile(file: string, line?: number): void;
  // The other two ways a link's menu opens one: a file in the editor Settings picks, and a file or a web
  // address in a tab of the project's browser, which comes on screen.
  editFile(file: string, line?: number): void;
  openInBrowser(address: string): void;
  // Whether there is an editor for the project's files, and whether they are on a joined host's disk.
  hasEditor(): Promise<boolean>;
  isAway(): boolean;
  // A pane link or a workers popup row: lands on that pane's page and focuses it, or says it is closed.
  goToPane(id: string): void;
  // Enter on a Needs you row: lands where it points, or says why it could not.
  goToNeed(need: NeedLanding): void;
  // The workers popup's withdraw key as the settings have it, which the popup matches itself.
  withdrawKey(): string | null;
  // What an action's key is bound to, for a line that names it: null when it is unbound.
  binding(name: string): string | null;
};

export type ChatView = {
  element: HTMLElement;
  open(): void;
  // The screen came into view; the first time, it measures, which starts the page's session.
  shown(): void;
  focus(): void;
  receive(event: ChatEvent): void;
  // A message from elsewhere in the window, past the box: a manager page's Ask button.
  say(text: string): void;
  // The same for an agent's screen, from the runner's side of main.
  pushed?(push: AgentPanePush): void;
  runCommand(command: ChatCommand): void;
  // What of the page's project needs you, for main's strip of it (chat-needs-strip.ts).
  showNeeds(needs: readonly Need[]): void;
  // How its turn stands, as its foot says.
  turn(): FootState;
  // The title of the question the session is waiting on, or null. Having one is main's bell.
  question(): string | null;
  // Whether you are looking at the screen: the window in front and the screen shown. Its banners and
  // the top-right notice both stay quiet for a question asked in front of you.
  seen(): boolean;
  // The question with its numbered answers, as a worker's manager row prints it (chat-row-answers.ts),
  // and the digit there answering it; false for a key that answers nothing.
  questionLines(): string[];
  answerKey(key: string): boolean;
  // What a key on that row answers: a listed digit, or nothing while no question is open or the open
  // one is answered on the screen itself.
  rowKeys(): Exclude<PaneAnswers, 'character'>;
  // The keys an agent's screen does not answer, as its agent offers nothing for them. Left out for the
  // Claude screen, which has every one.
  lacks?(): ReadonlySet<ChatCommand>;
  // Its message box, for another view that sends what is in it: a diff's comments (send-comments.ts).
  box: { text(): string; submit(): void };
  // When the session last sent this screen anything, 0 before it has: the age on its manager row.
  lastEventAt(): number;
};

function next<T>(list: readonly T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length];
}

// Swapped for Claude's suggested next prompt while there is one (paint).
const PLACEHOLDER = 'Ask Claude. Enter sends, Shift+Enter is a new line, / lists the commands, @ the files. Paste or drop an image to attach it.';

export function createChatView(options: ChatViewOptions): ChatView {
  const { bridge, slot } = options;
  const element = document.createElement('div');
  element.className = 'chat';
  const log = createLogView({
    viewKey: `chat-view:${options.projectPath}:${paneFromId(options.paneId).index}`, screen: element, paint, openPdf,
    openJobLog: (id, file) => showJobLog(bridge, id, file, options), openTask: (task) => agents.open(task), onNotice: options.onNotice,
    onView: () => void conversation.open(), onTop: (asker) => void conversation.earlier(asker),
  });
  // The ask box's rows and a digit on a manager row both answer here.
  const answer = (id: string, result: PermissionResult): void => {
    bridge.chatAnswer(slot, id, result);
    dropAsk(id);
  };
  const ask = createAskPanel(answer, bridge.openExternal);
  const box = createPromptBox({
    commands: () => bridge.chatCommands(slot), files: () => bridge.chatFiles(slot), sent: () => sentPrompts(transcript.entries),
    earlier: () => conversation.earlier('reader'),
    withdraw, send, dropAttachment: () => { if (attachments.list().length > 0) attachments.dropLast(); else chips.dropLast(); },
  });
  const prompt = box.element;
  prompt.placeholder = PLACEHOLDER;
  const attachments = createAttachments(element, prompt, bridge, options, () => focus());
  // The comments made on a diff for this session, which go with the next prompt.
  const chips = createChipStrip(options.paneId, () => focus());
  const activity = document.createElement('div');
  activity.className = 'chat-working';
  activity.hidden = true;
  const activityText = document.createElement('span');
  activity.append(piece('chat-spinner', '✻'), activityText);
  const foot = createFoot(box.enter);
  const stop = (task: ChatTask | 'ended' | null): void => void stopTask(options, slot, task, () => transcript.tasks, () => focus());
  const workflows = createWorkflowView(() => transcript, stop, () => focus());
  const agents = createAgentsView(() => transcript, { ...options, openPdf, openWorkflow: workflows.open }, () => focus());
  const tasks = createTaskStrip({ open: agents.open, stop, stopKey: () => options.binding('claude-task-stop'), onNotice: options.onNotice }, () => focus());
  const queue = createQueueStrip();
  const question = (): string | null => (asks.length > 0 ? rowTitle(asks[0]) : null);
  const isWorkersOn = (): boolean => isActionOn(actionByName('claude-workers')!, options.projectPath);
  const needs = createNeedsStrip({
    ...options, question, entries: () => transcript.entries, showReply: log.selectEntry,
    workers: { count: () => (isWorkersOn() ? workers : ''), open: () => openWorkers() },
  }, () => focus());
  const editor = createPromptEditor(bridge, slot, prompt, options);
  element.append(needs.element, log.element, queue.element, tasks.element, activity, ask.element, box.menu, attachments.element, chips.element, prompt, foot);

  let transcript: Transcript = EMPTY_TRANSCRIPT;
  let lastEventAt = 0;
  let asks: PermissionAsk[] = [];
  let model: string | null = null;
  let effort: ChosenEffort;
  // Off until the session's init or a turn's result says which it is on, the settings file's choice included.
  let fast = false;
  // Main starts in auto mode; chat-sessions.ts seeds it so, and this agrees until the read says.
  let mode: PermissionMode = 'auto';
  const measures = createMeasures(bridge, slot, options.projectPath, drawFoot, options.onNotice, options.onError);
  const conversation = createConversation({
    read: (before) => bridge.chatConversation(slot, before),
    transcript: () => transcript,
    show: showRead,
    failed: (error) => options.onError(`Earlier conversation not read: ${failureText(error)}`),
  });
  // Bumped by a new conversation, so a read of the earlier one's state that comes back after it is dropped.
  let resets = 0;

  // One row under the box: on the left the model, the mode and what Claude is doing; on the right the
  // context meter, its tooltip adding whether the prompt cache is warm and the version.
  const turnState = (): FootState => (asks.length > 0 ? 'waiting' : transcript.busy ? 'working' : 'ready');
  const cacheClock = createCacheClock(() => foot.checkVisibility(), () => drawFoot());
  const noteNow = (): string => contextNote(cacheClock.read(transcript.cache), transcript.version);
  const tellTurn = changeTeller(turnState, options.onTurn);
  let drawnFoot = '';
  let drawnMeasure: ChatMeasure | null = null;
  function drawFoot(): void {
    tellTurn();
    const measured = measures.latest();
    const note = noteNow();
    const shown = `${measured?.model ?? model ?? transcript.model ?? 'default model'}${fast ? ' · fast' : ''}`;
    const state = turnState();
    // Every paint asks, a streamed token included; the foot is only rebuilt when something on it changed.
    const effortShown = footEffort(effort, state, transcript.entries);
    // The measure by reference: each one landed is a new object, and stringifying its breakdown every paint is waste.
    const key = JSON.stringify([shown, mode, effortShown, state, workers, note]);
    if (key === drawnFoot && measured === drawnMeasure) return;
    drawnFoot = key;
    drawnMeasure = measured;
    redrawFoot(foot, footSides(shown, MODE_LABELS[mode], effortShown.label, effortShown.ultrathink, state, measured, note, workers));
  }
  // A part of the foot for its popup to open from, or in a card too short for the foot (chat.css) what is
  // drawn instead: the box, or the question in its place.
  const footAnchor = (part: string): HTMLElement | null => {
    const found = foot.querySelector<HTMLElement>(`.${part}`);
    return found && ([found, prompt, ask.element].find((each) => each.checkVisibility()) ?? found);
  };
  let workers = '';
  followWorkers(bridge, slot, (count) => {
    workers = count;
    drawFoot();
    needs.draw();
  });
  // The count is drawn only while there is a worker, and the popup opens above it, so with none the
  // key says so instead.
  const openWorkers = (): void => {
    const count = footAnchor(FOOT_WORKERS);
    if (!count) return options.onNotice('No worker of this session is open or queued.');
    void showWorkers({ bridge, slot, anchor: count, withdrawKey: options.withdrawKey, goToPane: options.goToPane, onNotice: options.onNotice })
      .then((landed) => { if (!landed) focus(); });
  };
  const showContext = (): void => void conversation.whole()
    .then(() => measures.show(() => footAnchor(FOOT_CONTEXT), () => transcript, noteNow, log.selectEntry)).then(focus);
  // Over the status bar's plan meters; with none there, on an API key, over the context meter to say so.
  // It reads what the bar shows, the newest from any screen; its own only while the bar has none.
  const openUsage = (): void => {
    const anchor = document.querySelector<HTMLElement>(USAGE_BAR_SHOWN) ?? footAnchor(FOOT_CONTEXT);
    void showUsage(bridge, planUsage.latest() ? planUsage : measures, anchor, options.onNotice).then(focus);
  };
  foot.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    // A click does what the popup's key does, and nothing while its feature is off, as the key.
    if (target?.closest(`.${FOOT_WORKERS}`) && isWorkersOn()) openWorkers();
    if (target?.closest(`.${FOOT_CONTEXT}`)) showContext();
    const setting = target ? footSetting(target.classList) : null;
    if (setting) showFootSetting(setting, commandScreen);
  });

  // While a turn runs, the line over the box says so and counts, as Claude Code's spinner line does.
  // The live line's tick repaints once a second while the turn runs (chat-live-line-view.ts), since a
  // long tool call streams nothing to paint by, and only on screen. A question hides it without
  // stopping the turn's clock, which the transcript keeps.
  function drawWorking(): void {
    const started = transcript.started;
    if (turnState() !== 'working' || started === null) {
      activity.hidden = true;
      return;
    }
    activity.hidden = false;
    activityText.textContent = workingLine(Math.floor((Date.now() - started) / 1000), turnTokens(transcript), transcript.thinking, transcript.hook);
  }

  function render(): void {
    tellTurn();
    updateSheets();
    log.render();
  }

  // Not part of a paint: a sheet covers the window, so it is in view while the screen that opened it may
  // not be, and that screen's paints are held.
  function updateSheets(): void {
    agents.update();
    workflows.update();
  }

  function paint(): void {
    log.draw(transcript, turnState() === 'working' ? transcript.started : null);
    drawFoot();
    drawWorking();
    const placeholder = transcript.suggestion ?? PLACEHOLDER;
    if (prompt.placeholder !== placeholder) prompt.placeholder = placeholder;
    needs.draw();
    tasks.render(transcript.tasks, transcript.finished);
    queue.render(transcript.queued);
    log.keepEnd();
  }

  function showAsk(): void {
    ask.show(asks[0] ?? null);
    drawFoot();
    // A question hides the working line and its going brings it back, still counting from the turn's start.
    drawWorking();
    options.onWaiting();
  }

  // An ask answered here or given up on in main. Only the first is ever on screen, so only its going
  // changes the box.
  function dropAsk(id: string): void {
    const wasFirst = asks[0]?.id === id;
    asks = asks.filter((each) => each.id !== id);
    if (!wasFirst) return;
    // Asked before the panel hides, which drops the keyboard out of the screen.
    const hadKeyboard = holdsKeyboard();
    showAsk();
    if (asks.length === 0 && hadKeyboard) prompt.focus();
  }

  // On screen and in front: the screen is not under a hidden view or page, and the window has focus.
  // Decides the banner and the top-right notice: main sits beside the workers, so it is seen while a
  // worker has the keyboard.
  const seen = () => document.hasFocus() && log.onShownPage();
  // Whether main has the keyboard. Only then does a question take it, so a line half-typed into a
  // worker never ends in an Enter that answers main's question for you.
  const holdsKeyboard = () => element.contains(document.activeElement);

  function send(): void {
    let text = prompt.value.trim();
    if (!text && attachments.list().length === 0 && chips.count() === 0) return;
    const own = screenCommand(text);
    if (own) {
      box.empty(text);
      const rest = runScreenCommand(own, commandScreen);
      if (rest === null) return;
      text = rest;
    }
    const going = chips.leave(text);
    const content: ChatContent = [
      ...attachments.list().map((picture) => ({
        type: 'image' as const,
        source: { type: 'base64' as const, media_type: picture.mediaType as ImageType, data: picture.data },
      })),
      ...(going.text ? [{ type: 'text' as const, text: going.text }] : []),
    ];
    // Main sends the prompt back to every screen, this one included, as a `prompt` event.
    bridge.chatSend(slot, content);
    box.askAgain();
    box.empty(text);
    going.settled(true);
    attachments.clear();
    log.forgetSelection();
    log.toEnd();
    render();
  }

  // The last prompt still queued goes back in the box, its images over it, once main has taken it out
  // of the session's queue; the session's cancelled lifecycle takes it off every screen.
  // One at a time: an Up pressed again before main answers would ask to withdraw the same prompt.
  let withdrawing = false;
  function withdraw(): boolean {
    const waiting = withdrawable(transcript.queued, prompt.value, attachments.list().length + chips.count());
    if (!waiting || withdrawing) return waiting !== null;
    withdrawing = true;
    bridge.chatWithdraw(slot, waiting.id).finally(() => { withdrawing = false; }).then((withdrawn) => {
      if (!withdrawn) return options.onNotice('Claude has already read that message.');
      const parts = promptParts(waiting.content);
      const text = chips.back(parts.text);
      prompt.value = prompt.value ? `${prompt.value}\n${text}` : text;
      attachments.add(parts.images);
    }, (error: unknown) => options.onError(`Message not withdrawn: ${failureText(error)}`));
    return true;
  }

  // A link anywhere on the screen, the log or a plan in the ask box, and an image, in the log or
  // attached, or a PDF's tile (chat-screen-click.ts).
  followLinks(element, log, options, focus);

  function openPdf(tile: HTMLElement): void {
    openTilePdf(bridge, slot, tile, options.onError);
  }

  function configure(change: ChatPreferences): void {
    choose(change);
    drawFoot();
    // A model picked is measured again, so the status line names it.
    bridge.chatConfigure(slot, change).then(() => {
      if ('model' in change) measures.take();
    }, (error: unknown) => options.onError(`Claude setting not changed: ${failureText(error)}`));
  }

  function choose(change: ChatPreferences): void {
    // A model picked here or on another screen shows over the measured name until the next measure.
    if ('model' in change && (change.model ?? null) !== model) {
      model = change.model ?? null;
      measures.unname();
    }
    if (change.permissionMode) mode = change.permissionMode;
    if ('effort' in change) effort = change.effort ?? null;
    if (change.fast !== undefined) fast = change.fast;
  }

  // The questions waiting and the choices made, which the project's dot and its row in the manager show
  // before anyone looks at the screen.
  function readState(): void {
    const reading = resets;
    bridge.chatRead(slot).then((state) => {
      if (reading !== resets) return;
      choose(state.preferences);
      for (const waiting of state.asks) addAsk(waiting);
      drawFoot();
    }, (error: unknown) => options.onError(`Questions and settings not read: ${failureText(error)}`));
  }

  function showRead(read: Transcript, came: 'end' | 'earlier'): void {
    const known = sentPrompts(transcript.entries).length;
    transcript = read;
    if (came === 'earlier') box.earlierCame(sentPrompts(read.entries).length - known);
    if (came === 'end') log.toEnd();
    tellTurn();
    updateSheets();
    if (log.inView()) log.paint();
    else log.render();
  }

  // A question the session is waiting on. One that is already here — told of it while the read was
  // on its way — is not added twice.
  function addAsk(waiting: PermissionAsk): void {
    if (asks.some((each) => each.id === waiting.id)) return;
    asks = [...asks, waiting];
    if (asks.length === 1) {
      // Asked before the question takes the box's place in a short card, which drops the keyboard.
      const hadKeyboard = holdsKeyboard();
      showAsk();
      if (hadKeyboard) ask.focus();
    }
    if (!seen()) bridge.notify(options.projectName, `Claude is asking: ${permissionTitle(waiting)}`, options.paneId);
  }

  // A new conversation, started on this screen or another: the old one leaves the screen.
  function clear(event: Extract<ChatEvent, { kind: 'reset' }>): void {
    resets++;
    log.clear();
    transcript = afterReset(conversation.forget(), event);
    asks = [];
    measures.forget();
    box.forgetRecalled();
    showAsk();
    render();
  }

  function focus(): void {
    if (asks.length > 0) ask.focus();
    else prompt.focus();
    editor.takeBack();
  }

  const earlierPrompts = async (): Promise<string[][]> => {
    const [others] = await Promise.all([bridge.chatHistory(slot), conversation.whole()]);
    return others;
  };

  const taskScreen: TaskScreen = { options, slot, strip: tasks, agents, workflows, stop };
  const commandScreen: CommandScreen = {
    bridge, slot, options, prompt, configure, focus, showContext,
    transcript: () => transcript,
    whole: () => conversation.whole(),
    model: () => model,
    mode: () => mode,
    effort: () => effort,
    fast: () => fast,
    imageCount: () => attachments.list().length,
  };

  return {
    element,
    box: { text: box.ownText, submit: send },
    turn: turnState,
    question,
    seen,
    questionLines: () => (asks.length > 0 ? rowLines(asks[0]) : []),
    rowKeys: () => (asks.length > 0 && takesDigit(asks[0]) ? 'digit' : 'none'),
    lastEventAt: () => lastEventAt,
    answerKey(key) {
      const first = asks.at(0);
      const result = first ? rowAnswer(first, key) : null;
      if (!first || result === null) return false;
      answer(first.id, result);
      return true;
    },
    // The page calls it once, when it is built. The conversation waits for the screen to be looked at.
    open() {
      readState();
    },
    // The screen on view. Main starts the page's session for its first measure, so a page you never
    // look at runs no CLI.
    shown() {
      measures.shown();
      cacheClock.wake();
      drawFoot();
    },
    focus,
    showNeeds: needs.give,
    say: (text) => bridge.chatSend(slot, [{ type: 'text', text }]),
    receive(event) {
      lastEventAt = Date.now();
      if (event.kind === 'ask') return addAsk(event.ask);
      if (event.kind === 'ask-gone') return dropAsk(event.id);
      // A new conversation or one picked in /resume, from any screen: whatever the page is on now is
      // read back, which for a new one is nothing.
      if (event.kind === 'reset') {
        clear(event);
        readState();
        if (log.inView()) void conversation.open();
        return;
      }
      if (event.kind === 'message' && event.message.subtype === 'commands_changed' && Array.isArray(event.message.commands)) {
        box.setCommands(event.message.commands as CommandRow[]);
      }
      const change = preferencesOf(event);
      if (change) choose(change);
      if (!conversation.holds(event)) transcript = applyEvent(transcript, event);
      if (event.kind === 'message' && event.message.type === 'result') measures.take();
      render();
    },
    runCommand(command) {
      if (runBoxCommand(command, {
        log, box, attachments, chips, editor, notices: options, focus, suggestion: transcript.suggestion, isAside: () => tasks.holdsKeyboard() || needs.holdsKeyboard(),
        // Always sent: this screen may not know of a turn another one started, and interrupting an idle
        // session does nothing.
        interrupt: () => bridge.chatInterrupt(slot), earlier: earlierPrompts, own: () => sentPrompts(transcript.entries),
      })) return;
      if (command === 'needs') needs.step();
      if (command === 'workers') openWorkers();
      if (command === 'context') showContext();
      if (command === 'usage') openUsage();
      if (command === 'refresh-usage') measures.refresh();
      runTaskCommand(command, taskScreen);
      if (command === 'model') configure({ model: next(MODELS, model) });
      if (command === 'permission-mode') configure({ permissionMode: next(MODES, mode) });
      if (command === 'fast') configure({ fast: !fast });
      // Refused under a running turn by main's session.reset, whose answer is the notice. The screen
      // clears when main's reset event comes back, as every other screen does.
      if (command === 'new') {
        bridge.chatReset(slot).then((reply) => {
          if (reply !== null) options.onNotice(reply.refused);
        }, (error: unknown) => options.onError(`No new conversation: ${failureText(error)}`));
        prompt.focus();
      }
    },
  };
}
