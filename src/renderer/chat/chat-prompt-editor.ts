import { failureText } from '../../shared/errors/failure';
import type { DashboardBridge } from '../../shared/app/bridge';
import { sayHandover } from '../nvim/handover';
import type { PromptBox } from './chat-prompt-view';
import type { ChatViewOptions } from './chat-view';

// The editor key: the prompt box written out for nvim, and taken back once something was saved there.

export function createPromptEditor(
  bridge: DashboardBridge, slot: number, box: Pick<PromptBox, 'element' | 'opened' | 'take'>, options: Pick<ChatViewOptions, 'onError' | 'onNotice' | 'showEditor'>,
): { open(): void; takeBack(): void } {
  // Once the editor key has written the box out, every return to the screen asks for what nvim saved since.
  let edited = false;
  return {
    // Main is asked before the editor is shown, as with the scrollback key, so a cold nvim gets the
    // file the moment it listens.
    open() {
      edited = true;
      box.opened();
      bridge.openPrompt(slot, box.element.value).then(
        (answer) => sayHandover(answer, options),
        (error: unknown) => options.onError(`The prompt was not opened: ${failureText(error)}`),
      );
      options.showEditor();
    },
    takeBack() {
      if (!edited) return;
      bridge.readPrompt(slot).then((text) => {
        if (text !== null) box.take(text);
      }, (error: unknown) => options.onError(`The edited prompt was not read: ${failureText(error)}`));
    },
  };
}
