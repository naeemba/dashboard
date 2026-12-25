import { readFileSync, utimesSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { answered } from '../workers/session-cli';
import { fileHere, sentFiles } from './files-on-line';

const saved = { ...answered('/app/browser-files/tab-1.png\ntoo tall'), file: { path: '/app/browser-files/tab-1.png', content: Buffer.from('the picture').toString('base64') } };

it('writes what the app saved where the command can, and drops what is a day old there', async () => {
  const folder = path.join(temporaryFolder('files-'), 'cache');
  expect(await fileHere(answered('no file'), null, folder)).toEqual(answered('no file'));
  expect(existsSync(folder)).toBe(false);
  const here = path.join(folder, 'tab-1.png');
  expect(await fileHere(saved, null, folder)).toMatchObject({ ok: true, output: `${here}\ntoo tall` });
  expect(readFileSync(here, 'utf8')).toBe('the picture');
  const old = path.join(folder, 'old.png');
  writeFileSync(old, '');
  utimesSync(old, 0, 0);
  const named = path.join(folder, '..', 'price$$.png');
  expect(await fileHere(saved, named, folder)).toMatchObject({ output: `${named}\ntoo tall` });
  expect(existsSync(old)).toBe(true);
  await fileHere(saved, null, folder);
  expect(existsSync(old)).toBe(false);
});

it('says so when a file cannot be written or read', async () => {
  const folder = temporaryFolder('files-');
  expect(await fileHere(saved, path.join(folder, 'none', 'mine.png'), folder)).toMatchObject({ ok: false, output: expect.stringContaining('could not be written') as string });
  expect(sentFiles([path.join(folder, 'none.pdf')])).toHaveProperty('refused');
});
