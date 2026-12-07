import { describe, expect, it } from 'vitest';
import type { Settings } from '../../../shared/settings/settings';
import { bind } from '../action';
import { settingsEveryModel } from './workers';

describe('settings.every-model', () => {
  it('writes a model as typed, trimmed, clears it on none, and refuses no name writing nothing', async () => {
    const fields: Partial<Settings['workers']>[] = [];
    const everyModel = bind(settingsEveryModel, { writeFile: (next) => { fields.push(next); } });
    expect(await everyModel.call({ model: ' fable ' })).toEqual({ output: expect.stringContaining('runs on fable from the next start, no restart needed') });
    expect(await everyModel.call({ model: 'none' })).toEqual({ output: expect.stringContaining('each worker, review round and subagent runs on its own default') });
    expect(await everyModel.call({ model: ' None ' })).toEqual({ output: expect.stringContaining('resumes on it') });
    expect(await everyModel.call({ model: ' ' })).toEqual({ refused: '--every-model needs a model\'s name or alias, such as fable, or none' });
    expect(fields).toEqual([{ everyModel: 'fable' }, { everyModel: null }, { everyModel: null }]);
  });
});
