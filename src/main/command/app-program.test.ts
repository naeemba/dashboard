import { describe, expect, it } from 'vitest';
import { APP_RESTART_REQUEST } from '../workers/app-handshake';
import { appRequestWords } from './app-program';

describe('appRequestWords', () => {
  it('sends the restart request for `app restart` alone, and nothing for any other words', () => {
    expect(appRequestWords(['restart'])).toEqual([APP_RESTART_REQUEST]);
    expect(appRequestWords([])).toBeNull();
    expect(appRequestWords(['restart', 'now'])).toBeNull();
    expect(appRequestWords(['quit'])).toBeNull();
  });
});
