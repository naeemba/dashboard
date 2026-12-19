// A part of a message meant for pasting elsewhere, a ticket field or a QA guide, is a fenced block
// tagged `paste <label>`. The chat draws it as a box headed by the label, its markdown drawn, with its
// own copy buttons (chat-decision-20). One in Persian, Arabic or Hebrew is tagged `rtl <label>`: the
// same box, drawn and copied right to left (chat-decision-21). Shared: main tells every session it
// starts to write them.

export const PASTE_BLOCKS_RULE = 'Write text meant for pasting elsewhere (a ticket field, a QA guide, a message) as'
  + ' a fenced block tagged `paste <label>`, one per destination field (```paste Summary), its content in markdown;'
  + ' open it with four backticks when it holds a code block. The chat draws each as a box with its own copy buttons.'
  + ' Tag one in Persian, Arabic or Hebrew `rtl <label>` instead (```rtl Summary): the same box, right to left.';

export type TextDirection = 'auto' | 'rtl';
export type PasteBlock = { label: string; direction: TextDirection };

// The box a fence's info string asks for, or null when the fence is not a paste block.
export function pasteBlock(info: string | undefined): PasteBlock | null {
  const match = /^(paste|rtl)(?:\s+(.*))?$/.exec(info?.trim() ?? '');
  if (match === null) return null;
  return { label: match[2]?.trim() || 'Paste', direction: match[1] === 'rtl' ? 'rtl' : 'auto' };
}
