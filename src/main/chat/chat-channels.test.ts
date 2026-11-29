import { describe, expect, it } from 'vitest';
import { inProject } from './chat-channels';

describe('inProject', () => {
  const folders = new Map([[1, '/project']]);
  const handler = inProject({ projectPath: (slot) => folders.get(slot) }, 'none', (slot, projectPath, word: string) => `${slot} ${projectPath} ${word}`);

  it('answers with the slot\'s folder and the channel\'s arguments', async () => {
    expect(await handler('screen', 1, 'hello')).toBe('1 /project hello');
  });

  it('answers none for a slot with no folder, without asking', async () => {
    expect(await handler('screen', 2, 'hello')).toBe('none');
  });
});
