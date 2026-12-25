import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { appRecords } from './app-records';

it('has read 2.x\'s files in by the time the state is read, and logs a write that failed', () => {
  const userData = temporaryFolder('app-records-');
  writeFileSync(path.join(userData, 'project-names.json'), JSON.stringify({ '/work/api': 'api' }));
  const hear = { tell: vi.fn(), log: vi.fn() };
  const { database, kept, recordEvent } = appRecords({ userData, home: userData, platform: 'linux' }, hear);
  expect(kept.rows('project-names').read()).toEqual({ '/work/api': 'api' });
  expect(hear.tell).not.toHaveBeenCalled();
  database.close();
  recordEvent({ kind: 'card.moved', project: '/work/api', card: 'a', detail: { from: 'todo', to: 'doing', by: 'app' } });
  expect(hear.log).toHaveBeenLastCalledWith(expect.objectContaining({ level: 'error', message: expect.stringContaining('Event not recorded') as string }));
});
