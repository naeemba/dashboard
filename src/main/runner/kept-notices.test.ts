import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { keepNotice, takeNotices, type Notice } from './kept-notices';

function taken(folder: string): Notice[] {
  const told: Notice[] = [];
  takeNotices(folder, (notice) => told.push(notice));
  return told;
}

it('a notice is kept until it is told, and told once', () => {
  const folder = temporaryFolder('notices-');
  expect(taken(folder)).toEqual([]);
  const notices = ['one', 'two'].map((title) => ({ title, description: 'Look at it.' }));
  for (const notice of notices) keepNotice(folder, notice);
  writeFileSync(path.join(folder, 'notices/half.json.1.tmp'), '{');
  expect(taken(folder).toSorted((one, other) => one.title.localeCompare(other.title))).toEqual(notices);
  expect(taken(folder)).toEqual([]);
});
