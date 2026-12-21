import './chat.css';
import './chat-foot.css';
import type { PermissionMode, PermissionResult } from '@anthropic-ai/claude-agent-sdk';
import type { ChatCommand } from '../../shared/keys/actions';
import type { ChatContent, DashboardBridge, ChatPreferences } from '../../shared/app/bridge';
import { createAskPanel } from './chat-ask-view';
import { createAttachments } from './chat-attachments';
import { completion, footEffort, pressNext, screenCommand, tabFill, type ChosenEffort, type CommandRow, type Walked } from '../../shared/chat/chat-commands';
import { foldOf, PASTE_FACES, PDF_TILE, redrawEntries, pdfTileState, type DrawnEntry } from './chat-entries';
import { historyRows, onEdgeLine, promptHistory, recall, sentPrompts, stashDraft, stashedText } from '../../shared/chat/chat-history';
import { createCommandMenu, type MenuRow } from './chat-menu-view';
import { fileRows, mentionAt, pickMention } from './chat-mentions';
import { createLiveBlock } from './chat-live-view';
import { permissionTitle } from './chat-permission';
import { rowAnswer, rowLines, rowTitle, takesDigit } from './chat-row-answers';
import type { PaneAnswers } from '../../shared/manager/manager';
import { revealed } from './chat-reveal';
import type { PasteCopy } from './chat-paste-copy';
import { runScreenCommand, showFootSetting, type CommandScreen } from './chat-screen-dispatch';
import { footSetting, MODE_LABELS, MODELS, MODES } from './foot-choices';
import { FOOT_CONTEXT, FOOT_USAGE, FOOT_WORKERS, footSides, piece } from './chat-foot-view';
import { showUsage } from './chat-usage-view';
import { createMeasures } from './chat-context-view';
import { followWorkers, showWorkers } from './chat-workers-view';
import { createCacheClock } from './chat-cache-clock';
import { screenClick } from './chat-screen-click';
import { watchFileLinks } from './chat-file-links';
import { workingLine, type ChatMeasure, type FootState } from '../../shared/chat/chat-status';
import {
  afterReset, applyEvent, EMPTY_TRANSCRIPT, preferencesOf, turnTokens, withEarlier, type ChatEvent, type ImageType, type Transcript,
} from '../../shared/chat/chat-transcript';
import { promptParts, withdrawable } from './chat-queue';
import { fillReachesEnd, nearBottom } from './chat-scroll';
import { createQueueStrip } from './chat-queue-view';
import { createTaskStrip } from './chat-task-strip';
import { createAgentsView } from './chat-agents-view';
import { createWorkflowView } from './chat-workflow-view';
import { runTaskCommand, stopTask, type TaskScreen } from './chat-task-commands';
import { clampIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { imageOverlay, pdfOverlay, searchOverlay } from '../app/overlay';
import { isModified } from '../keys/shortcuts';
import { sayHandover } from '../nvim/handover';
import type { PermissionAsk } from '../../shared/chat/chat-elicitation';
import type { ChatTask } from '../../shared/chat/chat-tasks';
import { showJobLog } from './chat-job-view';

// The Claude screen: a conversation drawn as HTML over a prompt box, run through the Agent SDK by
// chat-sessions.ts in main. The keys it answers through the window's lookup are rows in actions.ts and
// arrive as runCommand. The prompt box reads Enter and Backspace for itself, Up and Down for the
// prompts sent before, and, while the slash command list is open over it, Up, Down, Tab and Enter
// for that.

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
  // Puts the page's nvim in front, starting it if it is not running: the editor key's last step.
  showEditor(): void;
  // A file link: the file main found, in the viewer, on the link's line when it names one.
  openFile(file: string, line?: number): void;
  // A pane link or a workers popup row: lands on that pane's page and focuses it, or says it is closed.
  goToPane(id: string): void;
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
  runCommand(command: ChatCommand): void;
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
  // When the session last sent this screen anything, 0 before it has: the age on its manager row.
  lastEventAt(): number;
};

const PAINT_MS = 80;

function next<T>(list: readonly T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length];
}

// Swapped for Claude's suggested next prompt while there is one (paint).
const PLACEHOLDER = 'Ask Claude. Enter sends, Shift+Enter is a new line, / lists the commands, @ the files. Paste or drop an image to attach it.';

export function createChatView(options: ChatViewOptions): ChatView {
  const { bridge, slot } = options;
  const element = document.createElement('div');
  element.className = 'chat';
  const log = document.createElement('div');
  log.className = 'chat-log';
  const live = document.createElement('div');
  live.className = 'chat-entry chat-text chat-live';
  log.append(live);
  const drawLive = createLiveBlock(live);
  // The ask box's rows and a digit on a manager row both answer here.
  const answer = (id: string, result: PermissionResult): void => {
    bridge.chatAnswer(slot, id, result);
    dropAsk(id);
  };
  const ask = createAskPanel(answer, bridge.openExternal);
  const prompt = document.createElement('textarea');
  prompt.className = 'chat-prompt';
  prompt.placeholder = PLACEHOLDER;
  prompt.rows = 3;
  prompt.dir = 'auto';
  const attachments = createAttachments(element, prompt, bridge, options, () => focus());
  const menu = createCommandMenu();
  const activity = document.createElement('div');
  activity.className = 'chat-working';
  activity.hidden = true;
  const activityText = document.createElement('span');
  activity.append(piece('chat-spinner', '✻'), activityText);
  const foot = document.createElement('div');
  foot.className = 'chat-foot';
  const stop = (task: ChatTask | 'ended' | null): void => void stopTask(options, slot, task, () => transcript.tasks, () => focus());
  const workflows = createWorkflowView(() => transcript, stop, () => focus());
  const agents = createAgentsView(() => transcript, { ...options, openPdf, openWorkflow: workflows.open }, () => focus());
  const tasks = createTaskStrip({ open: agents.open, stop, stopKey: () => options.binding('claude-task-stop') }, () => focus());
  const queue = createQueueStrip();
  element.append(log, queue.element, tasks.element, activity, ask.element, menu.element, attachments.element, prompt, foot);

  let transcript: Transcript = EMPTY_TRANSCRIPT;
  let lastEventAt = 0;
  let drawn: DrawnEntry[] = [];
  let selected: number | null = null;
  // The block the copy key copied, the paste box each paste key copied and the link the link key
  // followed last, so the next press on the same entry takes the one after it.
  let copied: Walked | null = null;
  let followed: Walked | null = null;
  let pasted: Partial<Record<PasteCopy, Walked | null>> = {};
  let asks: PermissionAsk[] = [];
  let model: string | null = null;
  let effort: ChosenEffort;
  // Off until the session's init or a turn's result says which it is on, the settings file's choice included.
  let fast = false;
  // Main starts in auto mode; chat-sessions.ts seeds it so, and this agrees until the read says.
  let mode: PermissionMode = 'auto';
  const measures = createMeasures(bridge, slot, options.projectPath, drawFoot, options.onNotice, options.onError);
  let earlierRead = false;
  // The session's slash commands, asked for the first time a slash is typed; null until they arrive.
  let commands: CommandRow[] | null = null;
  let commandsAsked = false;
  // The project's files for the @ list, and the @ they were asked for.
  let files: string[] = [];
  let filesFor: number | null = null;
  // Which sent prompt Up has brought back, what was in the box before it did, and the stash key's drafts.
  let recalled: number | null = null;
  let draft = '';
  let stashed: string[] = [];
  // Bumped by a new conversation, so a read of the earlier one that comes back after it is dropped.
  let resets = 0;

  // ponytail: content-visibility skips laying out what is off screen, and markdown is only rendered
  // for an entry once it comes near; every entry still has its box. Recycle boxes if a session long
  // enough to need it turns up.
  const unfilled = new Map<Element, () => void>();
  const nearScreen = new IntersectionObserver((seen) => {
    for (const each of seen) {
      if (!each.isIntersecting) continue;
      nearScreen.unobserve(each.target);
      unfilled.get(each.target)?.();
      unfilled.delete(each.target);
    }
    // A fill lands after the paint that scrolled, so the entry it grew would hang below the end.
    if (fillReachesEnd(seen, log.getBoundingClientRect().top)) keepEnd();
  }, { root: log, rootMargin: '800px 0px' });

  const atBottom = () => nearBottom(log);

  // One row under the box: on the left the model, the mode and what Claude is doing; on the right
  // the meters Claude Code's status line carries, whether the prompt cache is warm, then the
  // version.
  const turnState = (): FootState => (asks.length > 0 ? 'waiting' : transcript.busy ? 'working' : 'ready');
  const cacheClock = createCacheClock(() => foot.checkVisibility(), () => drawFoot());
  let drawnFoot = '';
  let drawnMeasure: ChatMeasure | null = null;
  function drawFoot(): void {
    const measured = measures.latest();
    const cache = cacheClock.read(transcript.cache);
    const shown = `${measured?.model ?? model ?? transcript.model ?? 'default model'}${fast ? ' · fast' : ''}`;
    const state = turnState();
    // Every paint asks, a streamed token included; the foot is only rebuilt when something on it changed.
    const effortShown = footEffort(effort, state, transcript.entries);
    // The measure by reference: each one landed is a new object, and stringifying its breakdown every paint is waste.
    const key = JSON.stringify([shown, transcript.version, mode, effortShown, state, workers, cache?.text, cache?.tone]);
    if (key === drawnFoot && measured === drawnMeasure) return;
    drawnFoot = key;
    drawnMeasure = measured;
    foot.replaceChildren(...footSides(shown, MODE_LABELS[mode], effortShown.label, effortShown.ultrathink, state, measured, cache, transcript.version, workers, measures.button));
  }
  let workers = '';
  followWorkers(bridge, slot, (count) => {
    workers = count;
    drawFoot();
  });
  // The count is drawn only while there is a worker, and the popup opens above it, so with none the
  // key says so instead.
  const openWorkers = (): void => {
    const count = foot.querySelector<HTMLElement>(`.${FOOT_WORKERS}`);
    if (!count) return options.onNotice('No worker of this session is open or queued.');
    void showWorkers({ bridge, slot, anchor: count, withdrawKey: options.withdrawKey, goToPane: options.goToPane, onNotice: options.onNotice })
      .then((landed) => { if (!landed) focus(); });
  };
  const showContext = (): void => void measures.show(() => foot.querySelector<HTMLElement>(`.${FOOT_CONTEXT}`), () => transcript, select).then(focus);
  // Over the plan meters; a session with none, on an API key, opens it over the context meter to say so.
  const openUsage = (): void => {
    const anchor = foot.querySelector<HTMLElement>(`.${FOOT_USAGE}`) ?? foot.querySelector<HTMLElement>(`.${FOOT_CONTEXT}`);
    void showUsage(bridge, measures, anchor, options.onNotice).then(focus);
  };
  foot.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(`.${FOOT_WORKERS}`)) openWorkers();
    if (target?.closest(`.${FOOT_CONTEXT}`)) showContext();
    if (target?.closest(`.${FOOT_USAGE}`)) openUsage();
    const setting = target ? footSetting(target.classList) : null;
    if (setting) showFootSetting(setting, commandScreen);
  });

  // While a turn runs, the line over the box says so and counts, as Claude Code's spinner line does.
  // It ticks once a second on its own, since a long tool call streams nothing to paint by. A question
  // hides it without stopping the turn's clock, which the transcript keeps.
  let ticking = 0;
  function drawWorking(): void {
    const started = transcript.started;
    if (turnState() !== 'working' || started === null) {
      window.clearInterval(ticking);
      ticking = 0;
      activity.hidden = true;
      return;
    }
    if (!ticking) ticking = window.setInterval(drawWorking, 1000);
    activity.hidden = false;
    activityText.textContent = workingLine(Math.floor((Date.now() - started) / 1000), turnTokens(transcript), transcript.thinking, transcript.hook);
  }

  // The entries last drawn. A streamed token leaves them as they were, so the walk below is skipped.
  let drawnEntries: Transcript['entries'] = [];
  let painting = 0;
  let paintedLive = '';
  // Everything a change puts on screen, at most once every PAINT_MS: a token arrives far more often
  // than that, and each paint reads the layout and redraws the streaming block's unsettled tail.
  function render(): void {
    if (!painting) painting = window.setTimeout(paint, PAINT_MS);
  }

  function paint(): void {
    painting = 0;
    if (transcript.entries !== drawnEntries) drawEntries();
    if (transcript.live !== paintedLive && !revealing) reveal();
    drawFoot();
    drawWorking();
    const placeholder = transcript.suggestion ?? PLACEHOLDER;
    if (prompt.placeholder !== placeholder) prompt.placeholder = placeholder;
    tasks.render(transcript.tasks, transcript.finished);
    agents.update();
    workflows.update();
    queue.render(transcript.queued);
    keepEnd();
  }

  // The streaming block catches up with what has arrived a few characters a frame (chat-reveal.ts),
  // so a burst flows in rather than landing at once.
  // Whether the log sits at its end is kept from its scroll events rather than read each frame, which
  // would force a layout right after the last frame's write.
  let revealing = 0;
  let pinned = true;
  log.addEventListener('scroll', () => { pinned = atBottom(); }, { passive: true });
  // A log under a hidden page or view has no layout, so a paint's scroll to the end does nothing there:
  // a reply that lands while the screen is out of sight would sit below the prompt once it is back. Its
  // box going from nothing to a size is the screen coming back, and a pinned log goes to its end then.
  new ResizeObserver(keepEnd).observe(log);
  function keepEnd(): void {
    if (pinned) log.scrollTop = log.scrollHeight;
  }
  function reveal(): void {
    revealing = 0;
    paintedLive = revealed(paintedLive, transcript.live);
    drawLive(paintedLive);
    keepEnd();
    if (paintedLive !== transcript.live) revealing = requestAnimationFrame(reveal);
  }

  function drawEntries(): void {
    drawnEntries = transcript.entries;
    redrawEntries(drawn, transcript.entries, selected, (element) => log.insertBefore(element, live), (fresh) => {
      unfilled.set(fresh.element, fresh.fill);
      nearScreen.observe(fresh.element);
    });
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
  const seen = () => document.hasFocus() && element.closest('[hidden]') === null;
  // Whether main has the keyboard. Only then does a question take it, so a line half-typed into a
  // worker never ends in an Enter that answers main's question for you.
  const holdsKeyboard = () => element.contains(document.activeElement);

  function emptyBox(): void {
    prompt.value = '';
    recalled = null;
    menu.update('', []);
  }

  function send(): void {
    let text = prompt.value.trim();
    if (!text && attachments.list().length === 0) return;
    stashed = stashed.filter((each) => each !== text);
    const own = screenCommand(text);
    if (own) {
      emptyBox();
      const rest = runScreenCommand(own, commandScreen);
      if (rest === null) return;
      text = rest;
    }
    const content: ChatContent = [
      ...attachments.list().map((picture) => ({
        type: 'image' as const,
        source: { type: 'base64' as const, media_type: picture.mediaType as ImageType, data: picture.data },
      })),
      ...(text ? [{ type: 'text' as const, text }] : []),
    ];
    // Main sends the prompt back to every screen, this one included, as a `prompt` event.
    bridge.chatSend(slot, content);
    if (commands === null) commandsAsked = false;
    emptyBox();
    attachments.clear();
    selected = null;
    log.scrollTop = log.scrollHeight;
    render();
  }

  // The list follows what is typed. The first slash asks main for the session's commands, which
  // starts the session; until they arrive the list holds the screen's own. One ask that fails is not
  // made again on every keystroke: the session that failed to start has said why, and the next
  // prompt sent tries again.
  function updateMenu(): void {
    if (prompt.value.startsWith('/') && !commandsAsked) {
      commandsAsked = true;
      bridge.chatCommands(slot).then((list) => {
        commands = list;
        updateMenu();
      }, () => undefined);
    }
    // Each new @ asks for the files again, so one made since the last is in the list.
    const mention = mentionAt(prompt.value, prompt.selectionStart);
    if (mention && mention.start !== filesFor) {
      bridge.chatFiles(slot).then((list) => {
        files = list;
        updateMenu();
      }, () => undefined);
    }
    filesFor = mention?.start ?? null;
    menu.update(prompt.value, commands ?? [], mention ? fileRows(files, mention.query) : undefined);
  }

  function complete(row: MenuRow, enter: boolean): void {
    if (typeof row === 'string') {
      const picked = pickMention(prompt.value, prompt.selectionStart, row);
      prompt.value = picked.text;
      prompt.setSelectionRange(picked.caret, picked.caret);
      updateMenu();
      prompt.focus();
      return;
    }
    const { text, runs } = completion(row, enter);
    prompt.value = text;
    if (runs) send();
    else updateMenu();
    prompt.focus();
  }
  menu.onClick((row) => complete(row, true));

  // Tab. The window's lookup takes it before the box does, so the command list's Tab arrives here too;
  // the box's own Tab branch is for when this key is bound elsewhere. Only the prompt box takes the
  // suggestion, not a question's answer box that has the keyboard.
  function acceptSuggestion(): void {
    const fill = tabFill(menu.open() ? menu.picked() : null, prompt.value, transcript.suggestion);
    if (fill?.kind === 'command') return complete(fill.row, false);
    if (!fill || document.activeElement !== prompt) return;
    prompt.value = fill.text;
    prompt.dispatchEvent(new Event('input'));
  }

  function walkHistory(direction: -1 | 1): boolean {
    if (prompt.selectionStart !== prompt.selectionEnd || !onEdgeLine(prompt.value, prompt.selectionStart, direction)) return false;
    const walked = [...sentPrompts(transcript.entries), ...stashed];
    const moved = recall(walked.length, recalled, direction);
    if (!moved) return false;
    if (recalled === null) draft = prompt.value;
    recalled = moved.at;
    prompt.value = recalled === null ? draft : walked[recalled];
    // Not opened for a recalled command, so the next Up keeps walking the history.
    menu.update('', []);
    return true;
  }

  // The last prompt still queued goes back in the box, its images over it, once main has taken it out
  // of the session's queue; the session's cancelled lifecycle takes it off every screen.
  // One at a time: an Up pressed again before main answers would ask to withdraw the same prompt.
  let withdrawing = false;
  function withdraw(): boolean {
    const waiting = withdrawable(transcript.queued, prompt.value, attachments.list().length);
    if (!waiting || withdrawing) return waiting !== null;
    withdrawing = true;
    bridge.chatWithdraw(slot, waiting.id).finally(() => { withdrawing = false; }).then((withdrawn) => {
      if (!withdrawn) return options.onNotice('Claude has already read that message.');
      const parts = promptParts(waiting.content);
      prompt.value = prompt.value ? `${prompt.value}\n${parts.text}` : parts.text;
      attachments.add(parts.images);
    }, (error: unknown) => options.onError(`Message not withdrawn: ${failureText(error)}`));
    return true;
  }

  prompt.addEventListener('input', () => {
    recalled = null;
    updateMenu();
  });
  // The @ list follows the caret, so moving it without typing redraws the list too: a
  // click, or any key that moved the caret (macOS Ctrl+A, E and F included). A recalled
  // prompt stays closed until it is edited, so the next Up keeps walking the history.
  let caretAtKeydown: number | null = null;
  prompt.addEventListener('click', () => {
    if (recalled === null) updateMenu();
  });
  prompt.addEventListener('keydown', () => {
    caretAtKeydown = prompt.selectionStart;
  });
  prompt.addEventListener('keyup', () => {
    if (recalled === null && prompt.selectionStart !== caretAtKeydown) updateMenu();
  });

  prompt.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const arrow = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    const menuOpen = menu.open();
    if (menuOpen && arrow !== 0) {
      event.preventDefault();
      menu.move(arrow);
    } else if (menuOpen && (event.key === 'Tab' || event.key === 'Enter')) {
      event.preventDefault();
      const row = menu.picked();
      if (row) complete(row, event.key === 'Enter');
    } else if (arrow !== 0) {
      if ((arrow === -1 && withdraw()) || walkHistory(arrow)) event.preventDefault();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      send();
    } else if (event.key === 'Backspace' && prompt.value === '') {
      attachments.dropLast();
    }
  });

  // A link anywhere on the screen, the log or a plan in the ask box, and an image, in the log or
  // attached, or a PDF's tile (chat-screen-click.ts).
  element.addEventListener('click', (event) => screenClick(event, {
    openPdf, goToPane: options.goToPane, openExternal: (url) => bridge.openExternal(url), openJobLog: (id, log) => showJobLog(bridge, id, log, options),
    openFile: options.openFile,
  }));
  watchFileLinks(log, (paths, folder) => bridge.findChatFiles(slot, paths, folder), () => drawn);

  // A click on an entry moves the selection there; a tool call's own summary unfolds it, which is what
  // the unfold key does on a selected one.
  log.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('a')) return;
    const index = drawn.findIndex((entry) => entry.element.contains(target));
    if (index !== -1) select(index);
  });

  // Main reads the file each time, so a PDF written since the tile was drawn opens as it is now. One
  // it will not hand over says why on the tile, which stays, until a later click opens it.
  function openPdf(tile: HTMLElement): void {
    bridge.readPdf(slot, tile.dataset.path ?? '').then((answer) => {
      pdfTileState(tile, 'refused' in answer ? answer.refused : null);
      if (!('refused' in answer)) pdfOverlay(answer.data);
    }, (error: unknown) => options.onError(`PDF not opened: ${failureText(error)}`));
  }

  function select(index: number | null): void {
    // Only a move resets the walks: the copy key's own click bubbles here and selects the same entry,
    // and a link's click never gets here.
    if (index !== selected) [copied, followed, pasted] = [null, null, {}];
    drawn[selected ?? -1]?.element.classList.remove('selected');
    selected = index === null || drawn.length === 0 ? null : clampIndex(index, drawn.length - 1);
    if (selected === null) return;
    const chosen = drawn[selected].element;
    chosen.classList.add('selected');
    chosen.scrollIntoView({ block: 'nearest' });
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

  function readEarlier(): void {
    if (earlierRead) return;
    earlierRead = true;
    const reading = resets;
    bridge.chatRead(slot).then((state) => {
      if (reading !== resets) return;
      transcript = withEarlier(transcript, state.messages);
      choose(state.preferences);
      for (const waiting of state.asks) addAsk(waiting);
      paint();
      log.scrollTop = log.scrollHeight;
    }, (error: unknown) => options.onError(`Earlier conversation not read: ${failureText(error)}`));
  }

  // A question the session is waiting on. One that is already here — told of it while the read was
  // on its way — is not added twice.
  function addAsk(waiting: PermissionAsk): void {
    if (asks.some((each) => each.id === waiting.id)) return;
    asks = [...asks, waiting];
    if (asks.length === 1) {
      showAsk();
      if (holdsKeyboard()) ask.focus();
    }
    if (!seen()) bridge.notify(options.projectName, `Claude is asking: ${permissionTitle(waiting)}`, options.paneId);
  }

  // The project's earlier prompts in a search sheet, as Claude Code's Ctrl+R searches them; the one
  // picked goes in the box to edit or send, over whatever was there. This screen's own conversation
  // comes first, from what it holds rather than read off disk again.
  function showHistory(): void {
    bridge.chatHistory(slot).then(async (earlier) => {
      const prompts = promptHistory([sentPrompts(transcript.entries), ...earlier]);
      if (prompts.length === 0) return options.onNotice('This project has no prompts sent yet.');
      const picked = await searchOverlay({
        name: 'chat-history', placeholder: 'Search prompts', rows: (query) => historyRows(prompts, query),
        empty: 'No prompt matches.', glyph: () => 'claude',
      });
      if (picked !== undefined) {
        prompt.value = picked;
        prompt.dispatchEvent(new Event('input'));
      }
      focus();
    }, (error: unknown) => options.onError(`Earlier prompts not listed: ${failureText(error)}`));
  }

  // A new conversation, started on this screen or another: the old one leaves the screen.
  function clear(event: Extract<ChatEvent, { kind: 'reset' }>): void {
    resets++;
    for (const entry of drawn) entry.element.remove();
    nearScreen.disconnect();
    unfilled.clear();
    transcript = afterReset(transcript, event);
    drawn = [];
    drawnEntries = [];
    selected = null;
    asks = [];
    measures.forget();
    recalled = null;
    draft = '';
    showAsk();
    render();
  }

  // Once the editor key has written the box out, every return here asks for what nvim saved since.
  let edited = false;
  // Main is asked before the editor is shown, as with the scrollback key, so a cold nvim gets the
  // file the moment it listens.
  function editPrompt(): void {
    edited = true;
    bridge.openPrompt(slot, prompt.value).then(
      (answer) => sayHandover(answer, options),
      (error: unknown) => options.onError(`The prompt was not opened: ${failureText(error)}`),
    );
    options.showEditor();
  }

  function focus(): void {
    if (asks.length > 0) ask.focus();
    else prompt.focus();
    if (!edited) return;
    bridge.readPrompt(slot).then((text) => {
      if (text === null) return;
      prompt.value = text;
      prompt.dispatchEvent(new Event('input'));
    }, (error: unknown) => options.onError(`The edited prompt was not read: ${failureText(error)}`));
  }

  const taskScreen: TaskScreen = { options, slot, strip: tasks, agents, workflows, stop };
  const commandScreen: CommandScreen = {
    bridge, slot, options, prompt, configure, focus, showContext,
    transcript: () => transcript,
    model: () => model,
    mode: () => mode,
    effort: () => effort,
    fast: () => fast,
    imageCount: () => attachments.list().length,
  };

  return {
    element,
    question: () => (asks.length > 0 ? rowTitle(asks[0]) : null),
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
    // Reads the conversation in; the page calls it once, when it is built.
    open() {
      readEarlier();
    },
    // The screen on view. Main starts the page's session for its first measure, so a page you never
    // look at runs no CLI.
    shown() {
      measures.shown();
      cacheClock.wake();
      drawFoot();
    },
    focus,
    receive(event) {
      lastEventAt = Date.now();
      if (event.kind === 'ask') return addAsk(event.ask);
      if (event.kind === 'ask-gone') return dropAsk(event.id);
      // A new conversation or one picked in /resume, from any screen: whatever the page is on now is
      // read back, which for a new one is nothing.
      if (event.kind === 'reset') {
        clear(event);
        earlierRead = false;
        return readEarlier();
      }
      if (event.kind === 'message' && event.message.subtype === 'commands_changed' && Array.isArray(event.message.commands)) {
        commands = event.message.commands as CommandRow[];
      }
      const change = preferencesOf(event);
      if (change) choose(change);
      transcript = applyEvent(transcript, event);
      if (event.kind === 'message' && event.message.type === 'result') measures.take();
      render();
    },
    runCommand(command) {
      if (command === 'workers') openWorkers();
      if (command === 'context') showContext();
      if (command === 'usage') openUsage();
      if (command === 'refresh-usage') measures.refresh();
      if (command === 'select-up') select(selected === null ? drawn.length - 1 : selected - 1);
      if (command === 'select-down') select(selected === null ? null : selected + 1);
      if (command === 'unfold') {
        const chosen = drawn[selected ?? -1]?.element;
        const fold = chosen ? foldOf(chosen) : null;
        if (fold) fold.open = !fold.open;
      }
      // Escape closes an open command list first, as in Claude Code. Otherwise always sent: this screen
      // may not know of a turn another one started, and interrupting an idle session does nothing.
      // Escape on a selected thumbnail, or in the task panel, goes back to the screen, the ask first.
      if (command === 'interrupt' && (attachments.selecting() || tasks.holdsKeyboard())) focus();
      else if (command === 'interrupt' && menu.open()) menu.update('', []);
      else if (command === 'interrupt') bridge.chatInterrupt(slot);
      if (command === 'attachments' && !attachments.select()) options.onNotice('No image is attached to the prompt.');
      if (command === 'suggestion') acceptSuggestion();
      if (command === 'editor') editPrompt();
      if (command === 'history') showHistory();
      runTaskCommand(command, taskScreen);
      if (command === 'stash') {
        stashed = stashDraft(stashed, stashedText(prompt.value, draft, recalled));
        emptyBox();
        focus();
      }
      if (command === 'image') {
        // An image first, as before there were tiles, then the first PDF.
        const chosen = selected === null ? attachments.element : drawn[selected].element;
        const image = chosen.querySelector('img');
        const tile = chosen.querySelector<HTMLElement>(`.${PDF_TILE}`);
        if (image) imageOverlay(image.src);
        else if (tile) openPdf(tile);
      }
      // Every walk presses only what you can see: a block, paste box or link inside a folded tool call
      // or message would be copied or opened with nothing on screen saying which. The copy key presses the same
      // button a click on the block does, so the tick shows which block was copied.
      const pressIn = (selector: string, last: Walked | null, none: string) => selected === null ? last
        : pressNext([...drawn[selected].element.querySelectorAll<HTMLElement>(selector)].filter((target) => target.checkVisibility()), selected, last, () => options.onNotice(none));
      if (command === 'copy') copied = pressIn('.chat-copy', copied, 'This entry has no block to copy. A tool call or message shows its blocks once unfolded.');
      // The paste keys walk the selected message's paste boxes the same way, each key on its own button.
      if (command === 'copy-rich' || command === 'copy-markdown') pasted[command] = pressIn(`.${PASTE_FACES[command].className}`, pasted[command] ?? null, 'This entry has no paste box to copy. A tool call or message shows its paste boxes once unfolded.');
      if (command === 'link') followed = pressIn('a', followed, 'This entry has no link to follow. A tool call or message shows its links once unfolded.');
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
