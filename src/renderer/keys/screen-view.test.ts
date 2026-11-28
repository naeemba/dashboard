import { describe, expect, it } from 'vitest';
import { MANAGER_MODES } from '../../shared/keys/modes';
import { screenView } from './screen-view';

describe('screenView', () => {
  it('sends a screen mode\'s keys to the view of the same name', () => {
    for (const mode of [...MANAGER_MODES, 'board'] as const) expect(screenView(mode)).toBe(mode);
  });

  it('leaves a project mode to the board, the one screen view a project has', () => {
    expect(screenView('terminals')).toBe('board');
  });
});
