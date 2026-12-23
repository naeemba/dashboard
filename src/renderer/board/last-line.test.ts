import { describe, expect, it } from 'vitest';
import { readTakesLine } from './last-line';

const quietRead = { fresh: false, message: '' };

describe('readTakesLine', () => {
  it('clears the message of the failed read before it', () => {
    expect(readTakesLine('failed read', quietRead)).toBe(true);
  });

  it('leaves a refusal or a failed save said after that read', () => {
    expect(readTakesLine('something else', quietRead)).toBe(false);
  });

  it('says its own message, and clears the line on arrival', () => {
    expect(readTakesLine('something else', { fresh: false, message: 'Board not opened: EACCES' })).toBe(true);
    expect(readTakesLine('something else', { fresh: true, message: '' })).toBe(true);
  });
});
