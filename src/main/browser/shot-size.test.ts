import { describe, expect, it } from 'vitest';
import { unreadableShotNote } from './shot-size';

describe('unreadableShotNote', () => {
  it('passes a page a few screens tall', () => {
    expect(unreadableShotNote(1280, 2400)).toBeNull();
    expect(unreadableShotNote(1280, 3584)).toBeNull();
  });

  it('warns for a page shrunk below half its size', () => {
    expect(unreadableShotNote(1280, 16_000)).toBe(
      'page is 16000px tall: shrunk to fit, its text will not be readable; use --element <css> or a viewport shot of the part you need',
    );
    expect(unreadableShotNote(2000, 2400)).toContain('2400px tall');
  });

  it('warns for a narrow page more than three times as tall as it is wide', () => {
    expect(unreadableShotNote(390, 1171)).toContain('1171px tall');
    expect(unreadableShotNote(390, 1170)).toBeNull();
  });
});
