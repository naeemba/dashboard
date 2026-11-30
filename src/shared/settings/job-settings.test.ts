import { describe, expect, it } from 'vitest';
import { DEFAULT_JOB_SETTINGS, jobSetting, parseJobSettings } from './job-settings';
import { parseSettings } from './settings';

describe('the job settings', () => {
  it('default to two slots, under one load per core and 6G available', () => {
    expect(parseSettings({}, false).jobs).toEqual({ slots: 2, loadPerCore: 1, memoryGigabytes: 6 });
    expect(parseSettings({ jobs: { slots: 3, loadPerCore: 0.75, memoryGigabytes: 8 } }, false).jobs).toEqual({ slots: 3, loadPerCore: 0.75, memoryGigabytes: 8 });
  });

  it('read a figure out of range as the default, field by field', () => {
    expect(parseJobSettings({ slots: 1.5, loadPerCore: 0, memoryGigabytes: '6' })).toEqual(DEFAULT_JOB_SETTINGS);
    expect(jobSetting('slots', 1)).toBe(1);
    expect(jobSetting('loadPerCore', 0.5)).toBe(0.5);
    expect(jobSetting('memoryGigabytes', Number.NaN)).toBeUndefined();
  });
});
