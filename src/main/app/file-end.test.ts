import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { fileEnd } from './file-end';

describe('fileEnd', () => {
  it('is the whole of a file under the size', () => {
    const file = join(temporaryFolder('file-end-'), 'short.jsonl');
    writeFileSync(file, 'one\ntwo\n');
    expect(fileEnd(file, 64 * 1024)).toBe('one\ntwo\n');
  });

  it('is the end of a file over it, from the first whole line', () => {
    const file = join(temporaryFolder('file-end-'), 'long.jsonl');
    writeFileSync(file, `${'x'.repeat(70 * 1024)}\n{"last":true}\n`);
    expect(fileEnd(file, 64 * 1024)).toBe('{"last":true}\n');
  });

  it('keeps a lone cut line without the character it cut', () => {
    const file = join(temporaryFolder('file-end-'), 'cut.txt');
    writeFileSync(file, 'ééé');
    expect(fileEnd(file, 3)).toBe('é');
  });

  it('is empty for a file it cannot read', () => {
    expect(fileEnd(join(temporaryFolder('file-end-'), 'missing'), 10)).toBe('');
  });
});
