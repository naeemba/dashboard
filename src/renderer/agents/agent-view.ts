import '../chat/chat.css';
import '../chat/chat-foot.css';
import '../chat/chat-v3.css';
import '../chat/chat-dialogs-v3.css';
import { settingOf, type Content, type Question, type QuestionAnswer, type SessionSetting } from '../../shared/agents/agent-record';
import type { Refused } from '../../shared/app/bridge';
import { screenCommand, type CommandRow, type ScreenCommand } from '../../shared/chat/chat-commands';
import { sentPrompts } from '../../shared/chat/chat-history';
import type { FootState } from '../../shared/chat/chat-status';
import { failureText } from '../../shared/errors/failure';
import { paneFromId } from '../../shared/panes/terminals';
import { confirmOverlay, searchOverlay } from '../app/overlay';
import { createAttachments } from '../chat/chat-attachments';
import { runBoxCommand } from '../chat/chat-box-commands';
import { exportConversation } from '../chat/chat-export-view';
import { createFoot, FOOT_WORKERS, footMeter, footSide, modelName, piece, redrawFoot, stateName } from '../chat/chat-foot-view';
import { showJobLog } from '../chat/chat-job-view';
import { changeTeller } from '../panes/pane-state';
import { createLogView } from '../chat/chat-log-view';
import { createNeedsStrip } from '../chat/chat-needs-strip';
import { openTilePdf } from '../chat/chat-pdf';
import { createChipStrip } from '../drawer/comment-chip-strip';
import { createPromptEditor } from '../chat/chat-prompt-editor';
import { createPromptBox } from '../chat/chat-prompt-view';
import { promptParts, withdrawable } from '../chat/chat-queue';
import { createQueueStrip } from '../chat/chat-queue-view';
import { copyReply, showEdits } from '../chat/chat-screen-commands';
import { followLinks } from '../chat/chat-screen-links';
import type { ChatView, ChatViewOptions } from '../chat/chat-view';
import { createFootWorkers } from '../chat/chat-workers-view';
import { FOOT_EFFORT, footSetting } from '../chat/foot-choices';
import { activityLine } from './agent-activity';
import { createAgentAsk } from './agent-ask-view';
import { agentMenu, continueQuestion, menuItems, modelNamed, namedItem, type MenuChat, type MenuItem } from './agent-menu';
import { agentLacks, agentMeters, choiceRows, currentChoice, imageRefusal, namedChoice, nextChoice, ownCommands } from './agent-offers';
import { callAsked, digitAnswer, questionLines, questionTitle, takesDigit } from './agent-questions';
import { agentReader } from './agent-reader';

// The screen of an agent in the runner, in a worker pane: the Claude screen's conversation, box and keys
// over a session's records (docs/agents/README.md#the-screen). What its agent does not offer is not drawn.

const PLACEHOLDER = 'Ask the agent. Enter sends, Shift+Enter is a new line, / lists the commands, @ the files.';
const WITH_IMAGES = `${PLACEHOLDER} Paste or drop an image to attach it.`;

export function createAgentView(options: ChatViewOptions): ChatView {
  const { bridge, slot, paneId } = options;
  const element = document.createElement('div');
  element.className = 'chat';
  const reader = agentReader();
  let shown = reader.conversation();
  let lastEventAt = 0;
  // What is on its way to an agent that may still have to start, and how much of it is messages.
  let telling = 0;
  let sending = 0;

  const log = createLogView({
    viewKey: `agent-view:${options.projectPath}:${paneFromId(paneId).index}`, screen: element, paint, onNotice: options.onNotice, openTask: () => undefined,
    openPdf: (tile) => openTilePdf(bridge, slot, tile, options.onError), openJobLog: (id, file) => showJobLog(bridge, id, file, options),
  });
  const ask = createAgentAsk(answer);
  const box = createPromptBox({
    commands: () => Promise.resolve(sessionCommands()), screenCommands: () => ownCommands(shown.options), files: () => bridge.chatFiles(slot),
    sent: () => sentPrompts(shown.transcript.entries), withdraw, send, dropAttachment: () => { if (attachments.list().length > 0) attachments.dropLast(); else chips.dropLast(); },
  });
  const prompt = box.element;
  const attachments = createAttachments(element, prompt, bridge, options, () => focus(), () => imageRefusal(shown.abilities));
  const editor = createPromptEditor(bridge, slot, prompt, options);
  const chips = createChipStrip(paneId, () => focus());
  const activity = document.createElement('div');
  activity.className = 'chat-working';
  activity.hidden = true;
  const spinner = piece('chat-spinner', '✻');
  const activityText = document.createElement('span');
  activity.append(spinner, activityText);
  const queue = createQueueStrip(sendNow);
  const foot = createFoot(box.enter);
  const workers = createFootWorkers(options, foot, [prompt, ask.element], () => { drawFoot(); needs.draw(); }, () => focus());
  const needs = createNeedsStrip({ ...options, question: askedTitle, entries: () => shown.transcript.entries, showReply: log.selectEntry, workers }, () => focus());
  element.append(needs.element, log.element, queue.element, activity, ask.element, box.menu, attachments.element, chips.element, prompt, foot);

  const sessionCommands = (): CommandRow[] => shown.commands.map(({ name, description }) => ({ name, description, argumentHint: '' }));
  const question = (): Question | null => shown.questions[0] ?? null;
  const titleOf = (asked: Question): string => questionTitle(asked, callAsked(asked, shown.transcript.entries));
  function askedTitle(): string | null {
    const asked = question();
    return asked && titleOf(asked);
  }
  const turnState = (): FootState => (question() ? 'waiting' : shown.transcript.busy ? 'working' : 'ready');
  const seen = () => document.hasFocus() && log.onShownPage();
  const holdsKeyboard = () => element.contains(document.activeElement);

  // Says a refusal, and what went wrong, of something asked of main. True when it was done.
  function said(asked: Promise<object | null>, failure: string): Promise<boolean> {
    return asked.then((reply) => {
      const refused = reply as Refused | null;
      if (refused?.refused === undefined) return true;
      options.onNotice(refused.refused);
      return false;
    }, (error: unknown) => {
      options.onError(`${failure}: ${failureText(error)}`);
      return false;
    });
  }

  // The same for what starts an agent that is not running.
  function toldAgent(asked: Promise<object | null>, failure: string): Promise<boolean> {
    telling += 1;
    log.render();
    return said(asked, failure).finally(() => {
      telling -= 1;
      log.render();
    });
  }

  const tellTurn = changeTeller(turnState, options.onTurn);
  let drawnFoot = '';
  function drawFoot(): void {
    tellTurn();
    const { options: offered, usage, limits } = shown;
    const [model, effort] = (['model', 'effort'] as const).map((setting) => {
      const option = settingOf(offered, setting);
      return option && (currentChoice(option)?.name ?? option.value);
    });
    const meters = agentMeters({ usage, limits });
    const state = turnState();
    // With no agent there, the way to another one.
    const named = model ?? (reader.refused() === null ? undefined : 'Choose an agent');
    const count = workers.count();
    // Every paint asks, a streamed token included.
    const key = JSON.stringify([named, effort, state, meters, count]);
    if (key === drawnFoot) return;
    drawnFoot = key;
    redrawFoot(foot, [
      footSide(...(named === undefined ? [] : [modelName(named)]), ...(effort === undefined ? [] : [piece(FOOT_EFFORT, effort)]), stateName(state), ...(count ? [piece(FOOT_WORKERS, count)] : [])),
      footSide(...meters.map((each) => footMeter(each))),
    ]);
  }
  foot.addEventListener('click', (event) => {
    const setting = event.target instanceof Element ? footSetting(event.target.classList) : null;
    if (setting === 'model') pickModel('');
    if (setting === 'effort') pickEffort('');
  });

  function drawActivity(): void {
    const { transcript } = shown;
    const line = activityLine({ transcript, isWorking: turnState() === 'working', isOpening: reader.isOpening(), isUp: reader.isUp(), telling, sending, refused: reader.refused() }, Date.now());
    activity.hidden = line === null;
    spinner.hidden = line?.isBusy !== true;
    activityText.textContent = line?.text ?? '';
  }

  function paint(): void {
    log.draw(shown.transcript, turnState() === 'working' ? shown.transcript.started : null);
    drawFoot();
    drawActivity();
    const placeholder = shown.abilities?.images === true ? WITH_IMAGES : PLACEHOLDER;
    if (prompt.placeholder !== placeholder) prompt.placeholder = placeholder;
    needs.draw();
    queue.render(shown.transcript.queued);
    log.keepEnd();
  }

  // The question at once, on screen or not, and the rest at the next paint.
  function update(): void {
    const before = question();
    const { commands } = shown;
    shown = reader.conversation();
    if (shown.commands !== commands) box.setCommands(sessionCommands());
    const asked = question();
    if (asked?.id !== before?.id) {
      // Asked before the panel hides, which drops the keyboard out of the screen.
      const hadKeyboard = holdsKeyboard();
      ask.show(asked, shown.transcript.entries);
      if (hadKeyboard) focus();
      if (asked && !seen()) bridge.notify(options.projectName, `The agent is asking: ${titleOf(asked)}`, paneId);
      options.onWaiting();
    }
    tellTurn();
    log.render();
  }

  function read(): void {
    const before = reader.session();
    reader.reading();
    bridge.agentRead(paneId).then((answer) => {
      if (!('session' in answer)) return options.onNotice(answer.refused);
      if (before !== null && answer.session !== before) {
        log.clear();
        box.forgetRecalled();
      }
      reader.landed(answer);
      update();
      log.paint();
      if (answer.session !== before) log.toEnd();
    }, (error: unknown) => options.onError(`Conversation not read: ${failureText(error)}`));
  }

  function answer(id: string, given: QuestionAnswer): void {
    const session = reader.session();
    if (session !== null) void toldAgent(bridge.agentAnswer(session, id, given), 'Answer not sent');
  }

  function cancel(): void {
    const session = reader.session();
    if (session !== null && shown.transcript.busy) void said(bridge.agentCancel(session), 'Turn not stopped');
  }

  // What waits goes to the agent once the turn it waits for has ended, so ending it is all this does.
  function sendNow(): void {
    if (shown.transcript.queued.length > 0) cancel();
  }

  function send(): void {
    const text = prompt.value.trim();
    const images = attachments.list();
    if (!text && images.length === 0 && chips.count() === 0) return sendNow();
    const own = screenCommand(text);
    if (own && ownCommands(shown.options).some((row) => row.name === own.kind)) {
      box.empty(text);
      return runOwn(own);
    }
    // Whether it has any is not known yet, and as a message the command would only confuse it.
    if (own?.kind === 'effort' && reader.isOpening()) return options.onNotice('The agent is still starting. Try /effort once it has.');
    const going = chips.leave(text);
    const content: Content[] = [
      ...images.map(({ mediaType, data }) => ({ type: 'image' as const, mimeType: mediaType, data })),
      ...(going.text ? [{ type: 'text' as const, text: going.text }] : []),
    ];
    box.empty(text);
    attachments.clear();
    log.forgetSelection();
    log.toEnd();
    sending += 1;
    // The message comes back among the session's lines, which is what draws it.
    void toldAgent(bridge.agentSend(paneId, content), 'Message not sent').then((isSent) => {
      sending -= 1;
      going.settled(isSent);
      if (!isSent) putBack(text, images);
    });
  }

  function putBack(text: string, images: ReturnType<typeof attachments.list>): void {
    prompt.value = [text, prompt.value].filter(Boolean).join('\n');
    attachments.add(images);
  }

  let withdrawing = false;
  function withdraw(): boolean {
    const waiting = withdrawable(shown.transcript.queued, prompt.value, attachments.list().length + chips.count());
    const session = reader.session();
    if (!waiting || session === null || withdrawing) return waiting !== null;
    withdrawing = true;
    void said(bridge.agentWithdraw(session, waiting.id), 'Message not withdrawn').then((isBack) => {
      withdrawing = false;
      const { text, images } = promptParts(waiting.content);
      if (isBack) putBack(chips.back(text), images);
    });
    return true;
  }

  function choose(setting: SessionSetting, value: string): void {
    const session = reader.session();
    if (session !== null) void toldAgent(bridge.agentChoose(session, setting, value), `The ${setting} was not changed`);
  }

  // The models of the pane's agent and of every other, in a sheet or straight to the one named.
  function pickModel(name: string): void {
    const chatNow = (): MenuChat => ({ agent: reader.agent(), models: settingOf(shown.options, 'model') });
    const chat = chatNow();
    const option = chat.models;
    if (name) {
      const own = option && namedItem(menuItems([], chat), name);
      if (own) return picked(own);
      bridge.agentList().then((agents) => {
        // The chat's own agent can have come up meanwhile.
        const found = modelNamed(agents, chatNow(), name, reader.isOpening());
        if (typeof found === 'string') options.onNotice(found);
        else picked(found);
      }, notListed);
      return;
    }
    const menu = agentMenu({
      read: () => bridge.agentList(), chat, on: option && chat.agent !== null ? { agent: chat.agent, model: option.value } : null, failed: notListed,
    });
    void searchOverlay(menu.sheet).then((choice) => {
      const item = menu.item(choice);
      if (item) picked(item);
      if (!item || item.why !== undefined) focus();
    });
  }
  const notListed = (error: unknown): void => options.onError(`Agents not listed: ${failureText(error)}`);

  function picked(item: MenuItem): void {
    if (item.why !== undefined) return options.onNotice(item.why);
    // Asked at the pick: the chat's own agent can have come up while the sheet was open.
    const isUp = settingOf(shown.options, 'model') !== undefined;
    if (isUp && item.agent === reader.agent() && item.model !== null) {
      choose('model', item.model);
      return focus();
    }
    const { agent, model } = item;
    focus();
    void said(bridge.agentPick(paneId, { agent, model }).then(async (answer) => {
      if (answer === null || !('isBegun' in answer)) return answer;
      const isYes = await confirmOverlay(continueQuestion(item), 'Enter opens the new chat beside this one. Escape stays here.');
      const opened = isYes ? await bridge.agentContinue(paneId, { agent, model }) : null;
      if (opened !== null && 'pane' in opened) options.goToPane(opened.pane);
      else focus();
      return opened;
    }), 'Agent not changed');
  }

  // The agent's own efforts in a sheet, or straight to the one named.
  function pickEffort(name: string): void {
    const option = settingOf(shown.options, 'effort');
    if (option === undefined) return;
    if (name) {
      const named = namedChoice(option, name);
      if (named) choose('effort', named.value);
      else options.onNotice(`The agent has no effort named ${name}. /effort lists the ones it has.`);
      return;
    }
    void searchOverlay({
      name: 'chat-effort', placeholder: 'Search efforts', rows: (query) => choiceRows(option, query), empty: 'No effort matches.',
      glyph: () => 'settings', opensOn: currentChoice(option),
    }).then((picked) => {
      if (picked !== undefined) choose('effort', picked.value);
      focus();
    });
  }

  function runOwn(command: ScreenCommand): void {
    const { entries } = shown.transcript;
    if (command.kind === 'model') pickModel(command.rest);
    if (command.kind === 'effort') pickEffort(command.rest);
    if (command.kind === 'diff') showEdits(entries, options);
    if (command.kind === 'copy') void copyReply(entries, command.rest, options);
    if (command.kind === 'export') void exportConversation(bridge, slot, options, entries, command.rest).then(focus);
  }

  followLinks(element, log, options, focus);

  function focus(): void {
    if (question()) ask.focus();
    else prompt.focus();
    editor.takeBack();
  }

  return {
    element,
    box: { text: box.ownText, submit: send },
    turn: turnState,
    open: read,
    shown: () => undefined,
    focus,
    showNeeds: needs.give,
    say: (text) => { void toldAgent(bridge.agentSend(paneId, [{ type: 'text', text }]), 'Message not sent'); },
    receive: () => undefined,
    lacks: () => agentLacks(shown),
    pushed(push) {
      lastEventAt = Date.now();
      if (!(push.kind === 'state' ? reader.stands(push) : reader.take(push.session, push.lines))) return read();
      update();
    },
    question: askedTitle,
    seen,
    questionLines() {
      const asked = question();
      return asked ? questionLines(asked, titleOf(asked)) : [];
    },
    answerKey(key) {
      const asked = question();
      const given = asked && digitAnswer(asked, key);
      if (!asked || !given) return false;
      answer(asked.id, given);
      return true;
    },
    rowKeys() {
      const asked = question();
      return asked && takesDigit(asked) ? 'digit' : 'none';
    },
    lastEventAt: () => lastEventAt,
    runCommand(command) {
      if (runBoxCommand(command, {
        log, box, attachments, chips, editor, notices: options, focus, suggestion: null, isAside: needs.holdsKeyboard,
        interrupt: cancel, earlier: () => bridge.agentPrompts(paneId), own: () => sentPrompts(shown.transcript.entries),
      })) return;
      if (command === 'needs') needs.step();
      if (command === 'needs-fold') needs.fold();
      if (command === 'workers') workers.open();
      if (command === 'model') {
        const option = settingOf(shown.options, 'model');
        const next = option && nextChoice(option);
        if (next) choose('model', next.value);
      }
      if (command === 'new') {
        void said(bridge.agentNew(paneId), 'No new conversation');
        prompt.focus();
      }
    },
  };
}
