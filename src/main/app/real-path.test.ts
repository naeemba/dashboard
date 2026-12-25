import { mkdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { followed, realPath, realPlace } from './real-path';

it('follows every link on the way, to a place that is not there too', () => {
  const base = realPath(temporaryFolder('real-path-'));
  const at = (...parts: string[]): string => path.join(base, ...parts);
  mkdirSync(at('disk'));
  symlinkSync(at('disk'), at('link'), 'junction');
  symlinkSync(at('link/missing'), at('disk/inner'), 'junction');
  expect(followed(at('link/inner/file'))).toEqual({ place: at('disk/missing/file'), links: [at('link'), at('disk/inner'), at('link')] });
  expect(followed(at('disk/none'))).toEqual({ place: at('disk/none'), links: [] });
});

it('gives up on a loop', () => {
  const base = realPath(temporaryFolder('real-path-'));
  symlinkSync(path.join(base, 'two'), path.join(base, 'one'), 'junction');
  symlinkSync(path.join(base, 'one'), path.join(base, 'two'), 'junction');
  expect(path.dirname(realPlace(path.join(base, 'one')))).toBe(base);
});
