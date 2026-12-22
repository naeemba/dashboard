import { describe, expect, it } from 'vitest';
import { COMMAND_SHOWN, shownCommand } from './listed-job';

describe('shownCommand', () => {
  it('drops the cd to the folder, quoted or not', () => {
    expect(shownCommand('cd /home/sharp/x && node tsc --noEmit')).toBe('node tsc --noEmit');
    expect(shownCommand('cd "/a b" && cd sub&&pnpm test')).toBe('pnpm test');
    expect(shownCommand('pnpm lint && cd x')).toBe('pnpm lint && cd x');
  });

  it('cuts a long chain with an ellipsis', () => {
    const shown = shownCommand(Array.from({ length: 12 }, (_, at) => `pnpm step${at}`).join(' && '));
    expect(shown).toHaveLength(COMMAND_SHOWN);
    expect(shown.endsWith('…')).toBe(true);
  });
});
