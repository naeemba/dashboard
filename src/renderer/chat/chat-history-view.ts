import type { DashboardBridge } from '../../shared/app/bridge';
import { historyRows, promptHistory } from '../../shared/chat/chat-history';
import { failureText } from '../../shared/errors/failure';
import { searchOverlay } from '../app/overlay';

type HistoryNotices = {
  onError(message: string): void;
  onNotice(message: string): void;
};

// The project's earlier prompts in a search sheet, as Claude Code's Ctrl+R searches them; the one
// picked goes in the box to edit or send, over whatever was there. `ownPrompts` is this screen's own
// conversation, which comes first, from what the screen holds rather than read off disk again.
export function showPromptHistory(
  bridge: DashboardBridge, slot: number, ownPrompts: string[], prompt: HTMLTextAreaElement, notices: HistoryNotices, focus: () => void,
): void {
  bridge.chatHistory(slot).then(async (earlier) => {
    const prompts = promptHistory([ownPrompts, ...earlier]);
    if (prompts.length === 0) return notices.onNotice('This project has no prompts sent yet.');
    const picked = await searchOverlay({
      name: 'chat-history', placeholder: 'Search prompts', rows: (query) => historyRows(prompts, query),
      empty: 'No prompt matches.', glyph: () => 'claude',
    });
    if (picked !== undefined) {
      prompt.value = picked;
      prompt.dispatchEvent(new Event('input'));
    }
    focus();
  }, (error: unknown) => notices.onError(`Earlier prompts not listed: ${failureText(error)}`));
}
