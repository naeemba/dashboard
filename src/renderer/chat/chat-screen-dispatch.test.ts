import { describe, expect, it, vi } from 'vitest';
import { runScreenCommand, type CommandScreen } from './chat-screen-dispatch';

// Runs `/export a.md`, resolving with the bridge's stub once the command gives the focus back.
async function exportWith(whole: boolean) {
  const chatExport = vi.fn(async () => ({ path: '/project/a.md' }));
  await new Promise<void>((resolve) => {
    runScreenCommand({ kind: 'export', rest: 'a.md' }, {
      bridge: { chatExport },
      slot: 1,
      options: { onNotice: () => {}, onError: () => {} },
      transcript: () => ({ entries: [{ kind: 'text', text: 'Reading it.' }] }),
      whole: async () => whole,
      focus: resolve,
    } as unknown as CommandScreen);
  });
  return chatExport;
}

describe('/export', () => {
  // The file would read as the whole conversation with its start missing.
  it('writes no file when part of the conversation could not be read', async () => {
    expect(await exportWith(false)).not.toHaveBeenCalled();
  });

  it('writes the file once when all of it was read', async () => {
    expect(await exportWith(true)).toHaveBeenCalledOnce();
  });
});
