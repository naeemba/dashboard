import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import { framedTabKey, leavingKey, type PageKey } from './browser-keys';

const keys = defaultSettings(false).keys;
const press = (code: string, key: string, held: Partial<PageKey> = {}): PageKey => ({
  type: 'keyDown', key, code, shift: false, control: false, alt: false, meta: false, ...held,
});

describe('leavingKey', () => {
  it('hands the window a global key and a browser key', () => {
    expect(leavingKey(press('KeyB', 'b', { control: true }), keys)).toMatchObject({ code: 'KeyB', ctrlKey: true });
    expect(leavingKey(press('KeyL', 'l', { control: true }), keys)).toMatchObject({ code: 'KeyL', ctrlKey: true });
  });

  it('leaves typing and the browser mode key to the page', () => {
    expect(leavingKey(press('KeyA', 'a'), keys)).toBeNull();
    expect(leavingKey(press('KeyB', 'B', { control: true, shift: true }), keys)).toBeNull();
  });

  it("leaves another screen's key to the page", () => {
    // The board's bare D, heard only on the board.
    expect(leavingKey(press('KeyD', 'd'), keys)).toBeNull();
  });

  it('hands over the key going down only', () => {
    expect(leavingKey(press('KeyB', 'b', { control: true, type: 'keyUp' }), keys)).toBeNull();
  });
});

describe('framedTabKey', () => {
  it('hands the window the Files tab keys', () => {
    expect(framedTabKey(press('Tab', 'Tab', { control: true }), keys)).toMatchObject({ code: 'Tab', ctrlKey: true });
    expect(framedTabKey(press('Tab', 'Tab', { control: true, shift: true }), keys)).toMatchObject({ shiftKey: true });
    expect(framedTabKey(press('KeyW', 'w', { control: true }), keys)).toMatchObject({ code: 'KeyW' });
  });

  it("leaves the PDF viewer its own keys, a global key and the key coming up", () => {
    expect(framedTabKey(press('KeyF', 'f', { control: true }), keys)).toBeNull();
    expect(framedTabKey(press('KeyB', 'b', { control: true }), keys)).toBeNull();
    expect(framedTabKey({ ...press('Tab', 'Tab', { control: true }), type: 'keyUp' }, keys)).toBeNull();
  });
});
