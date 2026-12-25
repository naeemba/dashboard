import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { channels } from '../app/channels';
import { temporaryFolder } from '../testing/temporary-folder';
import { off } from '../../shared/testing/features-off';
import { registerPaneOpeners } from './pane-openers';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));
const openFileInEditor = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
vi.mock('../nvim/nvim-remote', async (original) => ({ ...await original<typeof import('../nvim/nvim-remote')>(), openFileInEditor }));

it('answers where a printed path is with nvim turned off, and hands it to nvim otherwise', async () => {
  const project = temporaryFolder('pane-openers-');
  writeFileSync(path.join(project, 'a.ts'), '');
  const table = channels();
  registerPaneOpeners(table, {
    shellCommand: () => '', editorSocket: () => '', projectPath: () => project, openLink: () => undefined, home: project, temporary: project,
    paneFolders: () => ({ pid: undefined, startDirectory: project, projectPath: project }),
  });
  const open = () => table.invoke('', 'file:open', [0, 0, { start: 0, end: 4, path: 'a.ts' }]);
  expect(await open()).toEqual({ ok: true });
  off.add('editor');
  expect(await open()).toEqual({ view: path.join(project, 'a.ts') });
  expect(openFileInEditor).toHaveBeenCalledOnce();
});
