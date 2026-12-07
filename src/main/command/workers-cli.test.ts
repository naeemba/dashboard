import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import { parseWorkersCommand, workersLines } from './workers-cli';

describe('parseWorkersCommand', () => {
  it('reads bare, takes the last --every-model as typed, and refuses anything else with the usage', () => {
    expect(parseWorkersCommand([])).toEqual({ kind: 'read' });
    expect(parseWorkersCommand(['--every-model', 'opus', '--every-model', 'fable'])).toEqual({ kind: 'every-model', model: 'fable' });
    expect(parseWorkersCommand(['--model', 'fable'])).toMatchObject({ kind: 'refused', message: expect.stringContaining('workers --every-model <name>') });
    expect(parseWorkersCommand(['fable'])).toMatchObject({ kind: 'refused', message: expect.stringMatching(/^not a flag: fable/) });
  });
});

describe('workersLines', () => {
  it('names each setting, or what an unset one leaves', () => {
    const workers = defaultSettings(false).workers;
    expect(workersLines({ ...workers, model: 'opus', everyModel: 'fable' })).toBe('model: opus\neffort: none: Claude Code\'s own\nevery model: fable');
    expect(workersLines(workers)).toContain('every model: none: each stage runs on its own default');
  });
});
