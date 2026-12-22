import { describe, expect, it } from 'vitest';
import { paneReading, type ScreenReading } from './pane-reading';

const shell = { lastPrintedAt: 100, tail: () => ['$ make'] };

describe('paneReading', () => {
  it('reads a pane with no screen off its terminal', () => {
    const reading = paneReading(undefined, shell);
    expect(reading.answers).toBe('character');
    expect(reading.lastPrintedAt).toBe(100);
    expect(reading.tail()).toEqual(['$ make']);
  });

  it('reads a screen worker off its screen, its age from the last session event', () => {
    const screen: ScreenReading = {
      rowKeys: () => 'digit', questionLines: () => ['Run tests?', '1. Yes'], lastEventAt: () => 500,
    };
    const reading = paneReading(screen, shell);
    expect(reading.answers).toBe('digit');
    expect(reading.lastPrintedAt).toBe(500);
    expect(reading.tail()).toEqual(['Run tests?', '1. Yes']);
  });
});
