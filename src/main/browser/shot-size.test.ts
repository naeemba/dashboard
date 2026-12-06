import { describe, expect, it } from 'vitest';
import { unreadableShotNote } from './shot-size';

describe('unreadableShotNote', () => {
  it('passes a page shrunk to half its size or more', () => {
    expect(unreadableShotNote(1280, 2400)).toBeNull();
    expect(unreadableShotNote(1280, 5000)).toBeNull();
    expect(unreadableShotNote(2000, 2400)).toBeNull();
    expect(unreadableShotNote(390, 1200)).toBeNull();
  });

  it('warns for a page shrunk below half its size', () => {
    expect(unreadableShotNote(1280, 16_000)).toBe(
      'page is 16000px tall: shrunk to fit, its text will not be readable; use --element <css> or a viewport shot of the part you need',
    );
    expect(unreadableShotNote(390, 6000)).toContain('6000px tall');
  });

  it('warns once the long edge is cut below half', () => {
    expect(unreadableShotNote(390, 5152)).toBeNull();
    expect(unreadableShotNote(390, 5153)).toContain('5153px tall');
  });

  it('warns once the area is cut below half', () => {
    expect(unreadableShotNote(4000, 4000)).toContain('4000px tall');
    expect(unreadableShotNote(3800, 3800)).toBeNull();
  });

  it('names the page height, not the picture cut short of it', () => {
    expect(unreadableShotNote(1280, 16_000, 20_000)).toContain('page is 20000px tall');
  });
});
