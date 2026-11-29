import { describe, expect, it } from 'vitest';
import { applyEvent, EMPTY_TRANSCRIPT, type Transcript } from '../../shared/chat/chat-transcript';
import { refusedWhileWorking, type CommandScreen } from './chat-screen-dispatch';

function screen(transcript: Transcript, asks = 0): { screen: CommandScreen; notices: string[] } {
  const notices: string[] = [];
  const onNotice = (text: string): number => notices.push(text);
  return { screen: { transcript: () => transcript, askCount: () => asks, options: { onNotice } } as unknown as CommandScreen, notices };
}

describe('refusedWhileWorking', () => {
  it('lets the command run with no turn and no question', () => {
    const { screen: idle, notices } = screen(EMPTY_TRANSCRIPT);
    expect(refusedWhileWorking(idle, 'rewind')).toBe(false);
    expect(notices).toEqual([]);
  });

  it('refuses while a turn runs, saying what to do then', () => {
    const { screen: busy, notices } = screen(applyEvent(EMPTY_TRANSCRIPT, { kind: 'prompt', content: [{ type: 'text', text: 'hi' }], id: 'hi' }));
    expect(refusedWhileWorking(busy, 'start the new conversation')).toBe(true);
    expect(notices).toEqual(['Claude is still working. Escape stops it; then start the new conversation.']);
  });

  it('refuses while a question waits', () => expect(refusedWhileWorking(screen(EMPTY_TRANSCRIPT, 1).screen, 'branch')).toBe(true));
});
