import '../chat/chat.css';
import '../chat/chat-foot.css';
import type { Content, Question, QuestionAnswer } from '../../shared/agents/agent-record';
import type { AgentPanePush, Refused } from '../../shared/app/bridge';
import { screenCommand, type CommandRow, type ScreenCommand } from '../../shared/chat/chat-commands';
import { sentPrompts } from '../../shared/chat/chat-history';
import { workingLine, type FootState } from '../../shared/chat/chat-status';
import { turnTokens } from '../../shared/chat/chat-transcript';
import { failureText } from '../../shared/errors/failure';
import { searchOverlay } from '../app/overlay';
import { createAttachments } from '../chat/chat-attachments';
import { exportConversation } from '../chat/chat-export-view';
import { watchFileLinks } from '../chat/chat-file-links';
import { footSide, meterOf, modelName, piece, stateName } from '../chat/chat-foot-view';
import { showPromptHistory } from '../chat/chat-history-view';
import { showJobLog } from '../chat/chat-job-view';
import { createLogView } from '../chat/chat-log-view';
import { openTilePdf } from '../chat/chat-pdf';
import { createPromptEditor } from '../chat/chat-prompt-editor';
import { createPromptBox } from '../chat/chat-prompt-view';
import { promptParts, withdrawable } from '../chat/chat-queue';
import { createQueueStrip } from '../chat/chat-queue-view';
import { screenClick } from '../chat/chat-screen-click';
import { copyReply, showEdits } from '../chat/chat-screen-commands';
import type { ChatView, ChatViewOptions } from '../chat/chat-view';
import { FOOT_EFFORT, footSetting } from '../chat/foot-choices';
import { createAgentAsk } from './agent-ask-view';
import { agentLacks, agentMeters, choiceRows, currentChoice, namedChoice, nextChoice, ownCommands, settingOf, type AgentSetting } from './agent-offers';
import { callAsked, digitAnswer, questionLines, questionTitle, takesDigit } from './agent-questions';
import { agentReader } from './agent-reader';

// The screen of an agent in the runner, in a worker pane: the Claude screen's conversation, box and keys
// over a session's records (docs/agents/README.md#the-screen). What its agent does not offer is not drawn.

export type AgentView = ChatView & { pushed(push: AgentPanePush): void };

const PLACEHOLDER = 'Ask the agent. Enter sends, Shift+Enter is a new line, / lists the commands, @ the files.';
const WITH_IMAGES = `${PLACEHOLDER} Paste or drop an image to attach it.`;

export function createAgentView(options: ChatViewOptions): AgentView {
  const { bridge, slot, paneId } = options;
  const element = document.createElement('div');
  element.className = 'chat';
  const reader = agentReader();
  let shown = reader.conversation();
  let lastEventAt = 0;
  // Messages on their way to an agent that may still have to start.
  let sending = 0;

  const log = createLogView({
    viewKey: `agent-view:${paneId}`, paint, onNotice: options.onNotice, openTask: () => undefined,
    openPdf: (tile) => openTilePdf(bridge, slot, tile, options.onError), openJobLog: (id, file) => showJobLog(bridge, id, file, options),
  });
  const ask = createAgentAsk(answer);
  const box = createPromptBox({
    commands: () => Promise.resolve(sessionCommands()), screenCommands: () => ownCommands(shown.options), files: () => bridge.chatFiles(slot),
    sent: () => sentPrompts(shown.transcript.entries), withdraw, send, dropAttachment: () => attachments.dropLast(),
  });
  const prompt = box.element;
  const attachments = createAttachments(element, prompt, bridge, options, () => focus(), () => shown.abilities?.images === true);
  const editor = createPromptEditor(bridge, slot, prompt, options);
  const activity = document.createElement('div');
  activity.className = 'chat-working';
  activity.hidden = true;
  const spinner = piece('chat-spinner', '✻');
  const activityText = document.createElement('span');
  activity.append(spinner, activityText);
  const queue = createQueueStrip(sendNow);
  const foot = document.createElement('div');
  foot.className = 'chat-foot';
  element.append(log.element, queue.element, activity, ask.element, box.menu, attachments.element, prompt, foot);

  const sessionCommands = (): CommandRow[] => shown.commands.map(({ name, description }) => ({ name, description, argumentHint: '' }));
  const question = (): Question | null => shown.questions[0] ?? null;
  const titleOf = (asked: Question): string => questionTitle(asked, callAsked(asked, shown.transcript.entries));
  const turnState = (): FootState => (question() ? 'waiting' : shown.transcript.busy ? 'working' : 'ready');
  const seen = () => document.hasFocus() && log.onScreen();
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

  let drawnFoot = '';
  function drawFoot(): void {
    const { options: offered, usage, limits } = shown;
    const [model, effort] = (['model', 'effort'] as const).map((setting) => {
      const option = settingOf(offered, setting);
      return option && (currentChoice(option)?.name ?? option.value);
    });
    const meters = agentMeters({ usage, limits });
    const state = turnState();
    // Every paint asks, a streamed token included.
    const key = JSON.stringify([model, effort, state, meters]);
    if (key === drawnFoot) return;
    drawnFoot = key;
    foot.replaceChildren(
      footSide(...(model === undefined ? [] : [modelName(model)]), ...(effort === undefined ? [] : [piece(FOOT_EFFORT, effort)]), stateName(state)),
      footSide(...meters.map(meterOf)),
    );
  }
  foot.addEventListener('click', (event) => {
    const setting = event.target instanceof Element ? footSetting(event.target.classList) : null;
    if (setting === 'model' || setting === 'effort') pickSetting(setting, '');
  });

  // The line over the box: the turn that runs, else why there is no agent or that it starts.
  function drawActivity(): void {
    const { transcript } = shown;
    const isWorking = turnState() === 'working' && transcript.started !== null;
    const line = isWorking ? workingLine(Math.floor((Date.now() - (transcript.started ?? 0)) / 1000), turnTokens(transcript), transcript.thinking)
      : reader.isOpening() ? `Starting the agent…${sending > 0 ? ' Your message goes to it then.' : ''}` : reader.refused();
    activity.hidden = line === null;
    spinner.hidden = !isWorking && !reader.isOpening();
    activityText.textContent = line;
  }

  function paint(): void {
    log.draw(shown.transcript, turnState() === 'working' ? shown.transcript.started : null);
    drawFoot();
    drawActivity();
    const placeholder = shown.abilities?.images === true ? WITH_IMAGES : PLACEHOLDER;
    if (prompt.placeholder !== placeholder) prompt.placeholder = placeholder;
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
    log.render();
  }

  function read(): void {
    const before = reader.session();
    reader.reading();
    bridge.agentRead(paneId).then((answer) => {
      if ('refused' in answer && answer.refused !== null && !('session' in answer)) return options.onNotice(answer.refused);
      if (!('session' in answer)) return;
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
    if (session !== null) void said(bridge.agentAnswer(session, id, given), 'Answer not sent');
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
    if (!text && images.length === 0) return sendNow();
    const own = screenCommand(text);
    if (own && ownCommands(shown.options).some((row) => row.name === own.kind)) {
      box.empty(text);
      return runOwn(own);
    }
    const content: Content[] = [
      ...images.map(({ mediaType, data }) => ({ type: 'image' as const, mimeType: mediaType, data })),
      ...(text ? [{ type: 'text' as const, text }] : []),
    ];
    box.empty(text);
    attachments.clear();
    log.forgetSelection();
    log.toEnd();
    sending += 1;
    // The message comes back among the session's lines, which is what draws it.
    void said(bridge.agentSend(paneId, content), 'Message not sent').then((isSent) => {
      sending -= 1;
      if (!isSent) putBack(text, images);
      log.render();
    });
    log.render();
  }

  function putBack(text: string, images: ReturnType<typeof attachments.list>): void {
    prompt.value = [text, prompt.value].filter(Boolean).join('\n');
    attachments.add(images);
  }

  let withdrawing = false;
  function withdraw(): boolean {
    const waiting = withdrawable(shown.transcript.queued, prompt.value, attachments.list().length);
    const session = reader.session();
    if (!waiting || session === null || withdrawing) return waiting !== null;
    withdrawing = true;
    void said(bridge.agentWithdraw(session, waiting.id), 'Message not withdrawn').then((isBack) => {
      withdrawing = false;
      const { text, images } = promptParts(waiting.content);
      if (isBack) putBack(text, images);
    });
    return true;
  }

  function choose(setting: AgentSetting, value: string): void {
    const session = reader.session();
    if (session !== null) void said(bridge.agentChoose(session, setting, value), `The ${setting} was not changed`);
  }

  // The agent's own choices in a sheet, or straight to the one named.
  function pickSetting(setting: AgentSetting, name: string): void {
    const option = settingOf(shown.options, setting);
    if (option === undefined) return;
    if (name) {
      const named = namedChoice(option, name);
      if (named) choose(setting, named.value);
      else options.onNotice(`The agent has no ${setting} named ${name}. /${setting} lists the ones it has.`);
      return;
    }
    void searchOverlay({
      name: `chat-${setting}`, placeholder: `Search ${setting}s`, rows: (query) => choiceRows(option, query), empty: `No ${setting} matches.`,
      glyph: () => 'settings', opensOn: currentChoice(option),
    }).then((picked) => {
      if (picked !== undefined) choose(setting, picked.value);
      focus();
    });
  }

  function runOwn(command: ScreenCommand): void {
    const { entries } = shown.transcript;
    if (command.kind === 'model' || command.kind === 'effort') pickSetting(command.kind, command.rest);
    if (command.kind === 'diff') showEdits(entries, options);
    if (command.kind === 'copy') void copyReply(entries, command.rest, options);
    if (command.kind === 'export') void exportConversation(bridge, slot, options, entries, command.rest).then(focus);
  }

  element.addEventListener('click', (event) => screenClick(event, {
    openPdf: (tile) => openTilePdf(bridge, slot, tile, options.onError), goToPane: options.goToPane, openExternal: (url) => bridge.openExternal(url),
    openJobLog: (id, file) => showJobLog(bridge, id, file, options), openFile: options.openFile,
  }));
  watchFileLinks(log.element, (paths, folder) => bridge.findChatFiles(slot, paths, folder), log.drawn);

  function focus(): void {
    if (question()) ask.focus();
    else prompt.focus();
    editor.takeBack();
  }

  return {
    element,
    open: read,
    shown: () => undefined,
    focus,
    receive: () => undefined,
    lacks: () => agentLacks(shown),
    pushed(push) {
      lastEventAt = Date.now();
      if (push.kind === 'reread' || !reader.take(push.session, push.lines)) return read();
      update();
    },
    question() {
      const asked = question();
      return asked && titleOf(asked);
    },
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
      if (log.runCommand(command, attachments.element)) return;
      if (command === 'interrupt') {
        if (attachments.selecting()) focus();
        else if (box.menuOpen()) box.closeMenu();
        else cancel();
      }
      if (command === 'attachments' && !attachments.select()) options.onNotice('No image is attached to the prompt.');
      if (command === 'suggestion') box.accept(null);
      if (command === 'editor') editor.open();
      if (command === 'history') showPromptHistory(bridge.agentPrompts(paneId), sentPrompts(shown.transcript.entries), prompt, options, focus);
      if (command === 'stash') {
        box.stash();
        focus();
      }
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
