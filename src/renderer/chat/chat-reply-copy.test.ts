import { describe, expect, it } from 'vitest';
import { copiedNotice, replyClipboard, replyToCopy } from './chat-reply-copy';
import type { ChatEntry } from '../../shared/chat/chat-transcript';

const reply = '## Steps\n\n- open **the board**\n- press `Enter`';

describe('replyClipboard', () => {
  it('puts the HTML on the clipboard as rich text, with the markdown as the plain-text fallback', () => {
    const copied = replyClipboard(reply, 'copy-rich');
    expect(copied['text/html']).toContain('<h2>Steps</h2>');
    expect(copied['text/html']).toContain('<strong>the board</strong>');
    expect(copied['text/html']).toContain('<code>Enter</code>');
    expect(copied['text/plain']).toBe(reply);
  });

  it('puts the markdown alone on the clipboard as markdown', () => {
    expect(replyClipboard(reply, 'copy-markdown')).toEqual({ 'text/plain': reply });
  });
});

describe('copiedNotice', () => {
  it('names the form the message was copied in', () => {
    expect(copiedNotice('copy-rich')).toBe('Copied Claude\'s message as rich text.');
    expect(copiedNotice('copy-markdown')).toBe('Copied Claude\'s message as markdown.');
  });
});

describe('replyToCopy', () => {
  const entries: ChatEntry[] = [
    { kind: 'user', text: 'write the ticket', images: [] },
    { kind: 'text', text: 'Looking.' },
    { kind: 'tool', id: '1', name: 'Read', input: {}, result: null },
    { kind: 'text', text: reply },
    { kind: 'notice', text: 'Stopped.' },
  ];

  it('takes the selected message of Claude', () => {
    expect(replyToCopy(entries, 1)).toEqual({ text: 'Looking.' });
  });

  it('takes nothing when the selection is not a message of Claude', () => {
    expect(replyToCopy(entries, 2)).toEqual({ refused: 'Select a message of Claude\'s to copy it whole.' });
    expect(replyToCopy(entries, 0)).toEqual({ refused: 'Select a message of Claude\'s to copy it whole.' });
  });

  it('takes the last message of Claude when nothing is selected', () => {
    expect(replyToCopy(entries, null)).toEqual({ text: reply });
  });

  it('takes nothing when Claude has not written yet', () => {
    expect(replyToCopy(entries.slice(0, 1), null)).toEqual({ refused: 'Claude has not replied yet.' });
  });
});
