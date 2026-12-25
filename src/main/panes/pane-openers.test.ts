import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { channels } from '../app/channels';
import { temporaryFolder } from '../testing/temporary-folder';
import { registerPaneOpeners } from './pane-openers';

const openFileInEditor = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
vi.mock('../nvim/nvim-remote', async (original) => ({ ...await original<typeof import('../nvim/nvim-remote')>(), openFileInEditor }));

it('answers where a printed path is to a window with nvim off, and hands it to nvim otherwise', async () => {
  const project = temporaryFolder('pane-openers-');
  writeFileSync(path.join(project, 'a.ts'), '');
  const table = channels();
  registerPaneOpeners(table, {
    shellCommand: () => '', editorSocket: () => '', openLink: () => undefined, home: project, temporary: project,
    paneFolders: () => ({ pid: undefined, startDirectory: project, projectPath: project }),
  });
  const open = (inEditor: boolean) => table.invoke('', 'file:open', [0, 0, { start: 0, end: 4, path: 'a.ts' }, inEditor]);
  expect(await open(true)).toEqual({ ok: true });
  expect(await open(false)).toEqual({ view: path.join(project, 'a.ts') });
  expect(openFileInEditor).toHaveBeenCalledOnce();
});
