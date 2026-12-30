import type { PermissionMode } from '@anthropic-ai/claude-agent-sdk';
import type { DashboardBridge, ChatPreferences } from '../../shared/app/bridge';
import { askAside } from './chat-btw-view';
import { EFFORTS } from '../../shared/workers/worker-choice';
import { effortRows, namedEffort, namedFast, pickedModel, planSends, type ChosenEffort, type ScreenCommand } from '../../shared/chat/chat-commands';
import { exportConversation } from './chat-export-view';
import { manageMcp } from './chat-mcp-view';
import { rewind } from './chat-rewind-view';
import { branch, chooseModel, copyReply, renameConversation, resume, showEdits } from './chat-screen-commands';
import type { SearchRow } from '../../shared/app/fuzzy';
import { footModeRows, type FootSetting } from './foot-choices';
import type { ChatEntry, Transcript } from '../../shared/chat/chat-transcript';
import type { ChatViewOptions } from './chat-view';
import { searchOverlay } from '../app/overlay';

// Where `send` in chat-view.ts hands a command typed into the box that is one of the screen's own
// (screenCommand): each runs here, against what the view tells it of itself, instead of going to the
// session.

export type CommandScreen = {
  bridge: DashboardBridge;
  slot: number;
  options: ChatViewOptions;
  prompt: HTMLTextAreaElement;
  transcript(): Transcript;
  // Reads the part not scrolled back to yet into the transcript, false when it could not, which is then
  // said, or when the conversation was left meanwhile.
  whole(): Promise<boolean>;
  model(): string | null;
  mode(): PermissionMode;
  effort(): ChosenEffort;
  fast(): boolean;
  imageCount(): number;
  configure(change: ChatPreferences): void;
  focus(): void;
  showContext(): void;
};

// The text `send` goes on to send to the session: what follows /plan, when there is something to send.
// Null when the command was all of it.
export function runScreenCommand(command: ScreenCommand, screen: CommandScreen): string | null {
  const { bridge, slot, options, focus } = screen;
  switch (command.kind) {
    case 'resume': showResume(screen); break;
    case 'context': screen.showContext(); break;
    case 'diff': void withWhole(screen, (entries) => showEdits(entries, options)); break;
    case 'rewind': showRewind(screen); break;
    case 'mcp': void manageMcp(bridge, slot, options).then(focus); break;
    case 'model': showModels(screen, command.rest); break;
    case 'branch': showBranch(screen, command.rest); break;
    case 'effort': showEfforts(screen, command.rest); break;
    // Replies are counted from the end, so one that is found is the right one with the start missing too.
    case 'copy': void screen.whole().then(() => copyReply(screen.transcript().entries, command.rest, options)); break;
    case 'fast': {
      const named = namedFast(command.rest, screen.fast());
      if (named === undefined) options.onNotice(`Fast mode has no ${command.rest}. Try on or off.`);
      else screen.configure({ fast: named });
      break;
    }
    case 'export': void withWhole(screen, (entries) => exportConversation(bridge, slot, options, entries, command.rest)).then(focus); break;
    case 'rename': renameConversation(bridge, slot, command.rest, options); break;
    case 'btw': showAside(screen, command.rest); break;
    case 'plan':
      screen.configure({ permissionMode: 'plan' });
      return planSends(command.rest, screen.imageCount()) ? command.rest : null;
  }
  return null;
}

// Nothing is made of a conversation with a part missing: it would read as all of it.
async function withWhole(screen: CommandScreen, use: (entries: ChatEntry[]) => void | Promise<void>): Promise<void> {
  if (await screen.whole()) await use(screen.transcript().entries);
}

// Main refuses all four changes of conversation under a running turn, /resume and /rewind before
// their sheet opens (chat-sessions.ts).
function showResume(screen: CommandScreen): void {
  void resume(screen.bridge, screen.slot, screen.options).then(screen.focus);
}

function showBranch(screen: CommandScreen, title: string): void {
  void branch(screen.bridge, screen.slot, title, screen.options).then(screen.focus);
}

// A conversation put back by /rewind holds its prompt in the box again, ready to edit and send,
// unless something was typed there meanwhile.
function showRewind(screen: CommandScreen): void {
  void rewind(screen.bridge, screen.slot, screen.options).then((text) => {
    if (text !== undefined && !screen.prompt.value.trim()) screen.prompt.value = text;
    screen.focus();
  });
}

// Asked beside a running turn too: the answer comes from the conversation so far and stays out of it.
function showAside(screen: CommandScreen, question: string): void {
  if (!question) return screen.options.onNotice('/btw needs a question after it.');
  void askAside(screen.bridge, screen.slot, question, screen.options).then(screen.focus);
}

function showModels(screen: CommandScreen, name: string): void {
  void chooseModel(screen.bridge, screen.slot, name, screen.model() ?? screen.transcript().model, screen.options).then((picked) => {
    if (picked !== undefined) screen.configure({ model: pickedModel(picked) });
    screen.focus();
  });
}

// The effort levels in a search sheet, as Claude Code's /effort offers them, or straight to the one
// named after the command; the next turn runs at it, on every screen.
function showEfforts(screen: CommandScreen, name: string): void {
  if (name) {
    const named = namedEffort(name);
    if (named === undefined) screen.options.onNotice(`Claude has no effort ${name}. Try auto, ${EFFORTS.join(', ')}.`);
    else screen.configure({ effort: named });
    return;
  }
  sheet(screen, 'chat-effort', 'level', (query) => effortRows(screen.effort(), query), screen.effort(), (effort) => ({ effort }));
}

// A click on the model, the mode or the effort in the foot: a sheet of that setting's choices, open on
// the one it is on. The model and effort sheets are /model's and /effort's.
export function showFootSetting(setting: FootSetting, screen: CommandScreen): void {
  if (setting === 'effort') return showEfforts(screen, '');
  if (setting === 'model') return showModels(screen, '');
  sheet(screen, 'chat-mode', 'mode', (query) => footModeRows(screen.mode(), query), screen.mode(), (permissionMode) => ({ permissionMode }));
}

// A sheet of one setting's choices, open on the one it is on; the one taken is the setting's change.
// The noun is one choice's, singular: the placeholder searches its plural, the empty line names it.
function sheet<Choice>(screen: CommandScreen, name: string, noun: string, rows: (query: string) => SearchRow<Choice>[], current: Choice, change: (picked: Choice) => ChatPreferences): void {
  void searchOverlay({ name, placeholder: `Search ${noun}s`, rows, empty: `No ${noun} matches.`, glyph: () => 'claude', opensOn: current }).then((picked) => {
    if (picked !== undefined) screen.configure(change(picked));
    screen.focus();
  });
}
