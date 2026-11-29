import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../../testing/source-files';

// Main's reset, resume, branch and rewind have no busy check: the renderer refuses them under a running
// turn, in refusedWhileWorking (chat-screen-dispatch.ts), and these are the files that call them, each
// only behind it: the new-conversation key in chat-view.ts, and /resume, /branch and /rewind. A new file
// here is a door that skips the refusal; route it through refusedWhileWorking before adding it.
describe('the renderer doors that change a conversation', () => {
  it('are only the ones that ask refusedWhileWorking first', () => {
    const callers = sourceFiles('src/renderer').filter((file) => /\.chat(Reset|Resume|Branch|Rewind)\(/.test(readFileSync(file, 'utf8')));
    expect(callers).toEqual(['src/renderer/chat/chat-rewind-view.ts', 'src/renderer/chat/chat-screen-commands.ts', 'src/renderer/chat/chat-view.ts']);
  });
});
