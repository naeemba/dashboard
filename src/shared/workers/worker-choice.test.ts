import { describe, expect, it } from 'vitest';
import { choiceArguments, choicePreferences, NO_CHOICE, typedChoice, withDefaults, workerChoiceOf } from './worker-choice';

describe('typedChoice', () => {
  it('takes any model name as typed, and an effort and mode from their sets', () => {
    expect(typedChoice(' claude-opus-5-5 ', 'xhigh', 'plan')).toEqual({ model: 'claude-opus-5-5', effort: 'xhigh', mode: 'plan' });
    expect(typedChoice(null, null, null)).toEqual(NO_CHOICE);
  });

  it('refuses an effort or mode outside the set, naming the ones there are', () => {
    expect(typedChoice(null, 'huge', null)).toBe('huge is not an effort: one of low, medium, high, xhigh, max');
    expect(typedChoice(null, null, 'yolo')).toMatch(/^yolo is not a permission mode: one of auto, .*plan$/);
    expect(typedChoice('', null, null)).toMatch(/--model needs/);
  });

  // A flag never starts a worker with every permission check off.
  it('refuses bypassPermissions, typed or read back from a file', () => {
    expect(typedChoice(null, null, 'bypassPermissions')).toMatch(/^bypassPermissions is not a permission mode/);
    expect(workerChoiceOf({ mode: 'bypassPermissions' })).toBeUndefined();
  });
});

describe('workerChoiceOf', () => {
  it('reads a missing choice as none, as a file from before choices', () => {
    expect(workerChoiceOf(undefined)).toEqual(NO_CHOICE);
    expect(workerChoiceOf({ model: 'opus' })).toEqual({ model: 'opus', effort: null, mode: null });
  });

  it('does not read a choice with a value out of its set', () => {
    expect(workerChoiceOf({ effort: 'huge' })).toBeUndefined();
    expect(workerChoiceOf({ model: 3 })).toBeUndefined();
    expect(workerChoiceOf('opus')).toBeUndefined();
  });
});

describe('a choice started', () => {
  it('fills what the start left out from the settings, keeping what it named', () => {
    expect(withDefaults({ model: null, effort: 'low', mode: null }, { model: 'sonnet', effort: 'max' }))
      .toEqual({ model: 'sonnet', effort: 'low', mode: null });
  });

  it('is auto mode alone in a terminal when nothing was chosen, and every flag when all were', () => {
    expect(choiceArguments(NO_CHOICE)).toEqual(['--permission-mode', 'auto']);
    expect(choiceArguments({ model: 'opus', effort: 'high', mode: 'plan' }))
      .toEqual(['--permission-mode', 'plan', '--model', 'opus', '--effort', 'high']);
  });

  it('is what a screen starts on and its foot shows', () => {
    expect(choicePreferences(NO_CHOICE)).toEqual({ permissionMode: 'auto' });
    expect(choicePreferences({ model: 'opus', effort: 'high', mode: null })).toEqual({ permissionMode: 'auto', model: 'opus', effort: 'high' });
  });
});
