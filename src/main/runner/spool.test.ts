import { appendFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { createSpool, isSpoolHeader, readLines, SPOOL_VERSION, type SpoolHeader } from './spool';

const HEADER: SpoolHeader = { version: SPOOL_VERSION, session: 'one', agent: 'stand-in', project: '/work', role: 'main', folder: '/work', level: 'ask', model: null, effort: null, switches: FIRST_SWITCHES };
const newFile = (): string => path.join(temporaryFolder('spool-'), 'spool', 'one.jsonl');

describe('the spool', () => {
  it('goes on from the number the records have', () => {
    const file = newFile();
    const spool = createSpool(file, HEADER, 7);
    spool.append({ kind: 'closed', reason: 'finished' });
    spool.append({ kind: 'closed', reason: 'stopped', detail: 'told to' });
    spool.close();
    const { values, next } = readLines(file, 0);
    expect(values).toMatchObject([HEADER, { order: 8, reason: 'finished' }, { order: 9, detail: 'told to' }]);
    expect(isSpoolHeader(values[0])).toBe(true);
    expect(isSpoolHeader(values[1])).toBe(false);
    expect(readLines(file, next)).toEqual({ values: [], next });
  });

  it('is not written over', () => {
    const file = newFile();
    createSpool(file, HEADER, 0).close();
    expect(() => createSpool(file, HEADER, 0)).toThrow('EEXIST');
  });

  posixModesOnly('is the person\'s alone', () => {
    const file = newFile();
    createSpool(file, HEADER, 0).close();
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(statSync(path.dirname(file)).mode & 0o777).toBe(0o700);
  });

  it('is read to its last whole line, and on from there once the rest came', () => {
    const file = path.join(temporaryFolder('spool-'), 'one.jsonl');
    // More than one byte to a letter: places are counted in bytes.
    writeFileSync(file, '{"say":"één"}\n{"say":"tw');
    const { values, next } = readLines(file, 0);
    expect(values).toEqual([{ say: 'één' }]);
    appendFileSync(file, 'ö"}\n');
    expect(readLines(file, next).values).toEqual([{ say: 'twö' }]);
  });

  it('is read no further than a line a power cut left as nothing', () => {
    const file = path.join(temporaryFolder('spool-'), 'one.jsonl');
    writeFileSync(file, '{"order":1}\n\0\0\0\0\n{"order":3}\n');
    expect(readLines(file, 0)).toEqual({ values: [{ order: 1 }], next: 12 });
  });
});
