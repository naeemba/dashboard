import { describe, expect, it } from 'vitest';
import { safeImage } from './safe-image';

describe('safeImage', () => {
  it('takes an inline png', () => expect(safeImage('data:image/png;base64,iVBORw0=')).not.toBeNull());
  it('refuses inline svg, which can carry script', () => {
    expect(safeImage('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
  });
  it('refuses a plain http image', () => expect(safeImage('http://example.com/a.png')).toBeNull());
  it('refuses a web image, which would be fetched unasked', () => {
    expect(safeImage('https://example.com/a.png?d=secret')).toBeNull();
  });
  it('refuses the disk', () => expect(safeImage('file:///Users/me/a.png')).toBeNull());
});
