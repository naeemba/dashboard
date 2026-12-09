// A part of a message meant for pasting elsewhere, a ticket field or a QA guide, is a fenced block
// tagged `paste <label>`. The chat draws it as a box headed by the label, its markdown drawn, with its
// own copy buttons (chat-decision-20). Shared: main tells every session it starts to write them.

export const PASTE_BLOCKS_RULE = 'Write text meant for pasting elsewhere (a ticket field, a QA guide, a message) as'
  + ' a fenced block tagged `paste <label>`, one per destination field (```paste Summary), its content in markdown;'
  + ' open it with four backticks when it holds a code block. The chat draws each as a box with its own copy buttons.';

// The box's label from a fence's info string, or null when the fence is not a paste block.
export function pasteLabel(info: string | undefined): string | null {
  const match = /^paste(?:\s+(.*))?$/.exec(info?.trim() ?? '');
  if (match === null) return null;
  return match[1]?.trim() || 'Paste';
}
