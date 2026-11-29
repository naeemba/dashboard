import { describe, expect, it } from 'vitest';
import type { Handover } from '../../shared/app/bridge';
import { sayHandover } from './handover';

const said = (answer: Handover): string[] => {
  const lines: string[] = [];
  sayHandover(answer, { onNotice: (message) => lines.push(`notice ${message}`), onError: (message) => lines.push(`error ${message}`) });
  return lines;
};

describe('sayHandover', () => {
  it('says a refusal as a notice, never an error', () => {
    expect(said({ refused: 'the manager has no nvim' })).toEqual(['notice the manager has no nvim']);
  });

  it('says a failure as an error', () => {
    expect(said({ failed: 'nvim did not start' })).toEqual(['error nvim did not start']);
  });

  it('clears the last message once the file is open', () => {
    expect(said({ ok: true })).toEqual(['error ']);
  });
});
