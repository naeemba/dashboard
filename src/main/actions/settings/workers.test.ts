import { describe, expect, it } from 'vitest';
import type { Settings } from '../../../shared/settings/settings';
import { bind } from '../action';
import { settingsWorkers } from './workers';

describe('settings.workers', () => {
  it('writes every-model as typed, trimmed, clears it on none, and refuses no name writing nothing', async () => {
    const fields: Partial<Settings['workers']>[] = [];
    const workers = bind(settingsWorkers, { writeFile: (next) => { fields.push(next); } });
    expect(await workers.call({ everyModel: ' fable ' })).toEqual({ output: expect.stringContaining('runs on fable from the next start, no restart needed') });
    expect(await workers.call({ everyModel: 'none' })).toEqual({ output: expect.stringContaining('each worker, review round and subagent runs on its own default') });
    expect(await workers.call({ everyModel: ' None ' })).toEqual({ output: expect.stringContaining('resumes on it') });
    expect(await workers.call({ everyModel: ' ' })).toEqual({ refused: '--every-model needs a model\'s name or alias, such as fable, or none' });
    expect(fields).toEqual([{ everyModel: 'fable' }, { everyModel: null }, { everyModel: null }]);
  });

  it('writes only the defaults given, clears either on none, and refuses any bad one writing nothing', async () => {
    const fields: Partial<Settings['workers']>[] = [];
    const workers = bind(settingsWorkers, { writeFile: (next) => { fields.push(next); } });
    expect(await workers.call({ model: ' fable ', effort: 'High' })).toEqual({ output: expect.stringContaining('workers model fable, effort high: each worker started from now on with none of its own') });
    expect(await workers.call({ effort: 'none' })).toEqual({ output: expect.stringContaining('no restart needed') });
    expect(await workers.call({ model: 'None', everyModel: 'opus' })).toEqual({ output: expect.stringMatching(/model cleared.*\nevery worker.*opus/s) });
    expect(await workers.call({ model: ' ' })).toEqual({ refused: '--model needs a model\'s name or alias, such as fable, or none' });
    expect(await workers.call({ model: 'opus', effort: 'huge' })).toEqual({ refused: 'huge is not an effort: one of low, medium, high, xhigh, max, or none' });
    expect(await workers.call({ model: 'opus', everyModel: ' ' })).toEqual({ refused: '--every-model needs a model\'s name or alias, such as fable, or none' });
    expect(fields).toEqual([{ model: 'fable', effort: 'high' }, { effort: null }, { model: null, everyModel: 'opus' }]);
  });
});
