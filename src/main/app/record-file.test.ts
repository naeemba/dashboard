import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readRecord } from './record-file';
import { temporaryFolder } from '../testing/temporary-folder';

describe('readRecord', () => {
  const folder = temporaryFolder('record-file-');
  const file = (name: string, text: string): string => {
    const at = path.join(folder, name);
    writeFileSync(at, text);
    return at;
  };

  it('reads the object as it is', () => {
    expect(readRecord(file('good.json', '{"/a": "id-1", "/b": 3}'))).toEqual({ '/a': 'id-1', '/b': 3 });
  });

  it('reads a missing or broken file, or a list, as empty', () => {
    expect(readRecord(path.join(folder, 'missing.json'))).toEqual({});
    expect(readRecord(file('broken.json', '{'))).toEqual({});
    expect(readRecord(file('list.json', '["id"]'))).toEqual({});
  });
});
