import { describe, expect, it } from 'vitest';
import { MANAGER_BROWSER_PATH } from '../../shared/manager/manager';
import { defaultSettings } from '../../shared/settings/settings';
import { leavingKey, type PageKey } from './browser-keys';

const keys = defaultSettings(false).keys;
const press = (code: string, key: string, held: Partial<PageKey> = {}): PageKey => ({
  type: 'keyDown', key, code, shift: false, control: false, alt: false, meta: false, ...held,
});

describe('leavingKey', () => {
  it('hands the window a global key and a browser key', () => {
    expect(leavingKey(press('KeyB', 'b', { control: true }), keys, '/work/api')).toMatchObject({ code: 'KeyB', ctrlKey: true });
    expect(leavingKey(press('KeyL', 'l', { control: true }), keys, '/work/api')).toMatchObject({ code: 'KeyL', ctrlKey: true });
  });

  it('leaves typing and the browser mode key to the page', () => {
    expect(leavingKey(press('KeyA', 'a'), keys, '/work/api')).toBeNull();
    expect(leavingKey(press('KeyB', 'B', { control: true, shift: true }), keys, '/work/api')).toBeNull();
  });

  it("leaves another screen's key to the page", () => {
    // The board's bare D, heard only on the board.
    expect(leavingKey(press('KeyD', 'd'), keys, '/work/api')).toBeNull();
  });

  it('hands over the keys along the manager\'s strip from its own browser alone', () => {
    expect(leavingKey(press('KeyL', 'l', { alt: true }), keys, MANAGER_BROWSER_PATH)).toMatchObject({ code: 'KeyL', altKey: true });
    expect(leavingKey(press('KeyL', 'l', { alt: true }), keys, '/work/api')).toBeNull();
  });

  it('hands over the key going down only', () => {
    expect(leavingKey(press('KeyB', 'b', { control: true, type: 'keyUp' }), keys, '/work/api')).toBeNull();
  });
});

