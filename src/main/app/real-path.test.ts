import { mkdirSync, realpathSync, symlinkSync } from 'node:fs';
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

it('takes `..` in a link from where the link before it leads, as the system does', () => {
  const base = realPath(temporaryFolder('real-path-'));
  const at = (...parts: string[]): string => path.join(base, ...parts);
  for (const folder of ['elsewhere/deep', 'elsewhere/two', 'two']) mkdirSync(at(folder), { recursive: true });
  symlinkSync(at('elsewhere/deep'), at('one'), 'junction');
  symlinkSync(['one', '..', 'two'].join(path.sep), at('link'), 'junction');
  // Only the native one asks the system: Node's own takes the `..` from the text.
  expect(realpathSync.native(realPlace(at('link')))).toBe(realpathSync.native(at('link')));
});

it('gives up on a loop', () => {
  const base = realPath(temporaryFolder('real-path-'));
  symlinkSync(path.join(base, 'two'), path.join(base, 'one'), 'junction');
  symlinkSync(path.join(base, 'one'), path.join(base, 'two'), 'junction');
  expect(path.dirname(realPlace(path.join(base, 'one')))).toBe(base);
});
