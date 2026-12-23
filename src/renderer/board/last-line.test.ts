import { describe, expect, it } from 'vitest';
import { readTakesLine, saveClearsLine } from './last-line';

const quietRead = { fresh: false, message: '' };

describe('readTakesLine', () => {
  it('clears the message of the failed read before it', () => {
    expect(readTakesLine('failed read', quietRead)).toBe(true);
  });

  it('leaves a refusal or a failed save said after that read', () => {
    expect(readTakesLine('something else', quietRead)).toBe(false);
    expect(readTakesLine('failed save', quietRead)).toBe(false);
  });

  it('says its own message, and clears the line on arrival', () => {
    expect(readTakesLine('something else', { fresh: false, message: 'Board not opened: EACCES' })).toBe(true);
    expect(readTakesLine('something else', { fresh: true, message: '' })).toBe(true);
  });
});

describe('saveClearsLine', () => {
  it('clears the failure a save that landed answers', () => {
    expect(saveClearsLine('failed save')).toBe(true);
    expect(saveClearsLine('failed read')).toBe(true);
  });

  it('leaves a refusal said while the save was out', () => {
    expect(saveClearsLine('something else')).toBe(false);
  });
});
