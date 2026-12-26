import { expect, it, vi } from 'vitest';
import type { DashboardBridge } from '../../shared/app/bridge';
import type { Page } from '../app/page';
import { nextTurn } from '../../shared/testing/until';
import { createFileDoors } from './file-doors';

vi.mock('../app/quick-open', () => ({ quickOpen: vi.fn() }));
vi.mock('./open-in-viewer', () => ({ openInViewer: vi.fn() }));

it('opens a file in VS Code when files go there, and in the Files view when they do not or it cannot', async () => {
  const calls: string[] = [];
  const page = { project: { path: '/w' }, files: { open: (path: string) => calls.push(`files ${path}`) } } as unknown as Page;
  const doors = (wants: boolean, takes: boolean) => createFileDoors({
    bridge: {} as DashboardBridge, inFront: () => true, showFiles: () => calls.push('show'), showPage: () => undefined, report: () => undefined,
    code: { wants: () => wants, open: async (_project, file) => { calls.push(`code ${file}`); return takes; }, hasEditor: async () => true },
  });
  doors(false, true).viewFile(page, '/w/a');
  expect(calls.splice(0)).toEqual(['files /w/a', 'show']);
  doors(true, true).viewFile(page, '/w/a');
  await nextTurn();
  expect(calls.splice(0)).toEqual(['code /w/a']);
  doors(true, false).viewFile(page, '/w/a', undefined, () => calls.push('shown'));
  await nextTurn();
  expect(calls).toEqual(['code /w/a', 'files /w/a', 'show', 'shown']);
});
