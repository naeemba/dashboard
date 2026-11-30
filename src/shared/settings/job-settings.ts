// The job queue's gate, as settings.json's `jobs` section holds it (docs/jobs, jobs-decision-2): how
// many jobs run at once, and the machine a further one waits for. Read by the queue at each look, so
// a change on the settings screen holds or frees the next start at once.

// slots: jobs running at once on the machine, a heavy run outside the queue counted as one.
// loadPerCore: a further job starts only while the 1-minute load is under this many per core.
// memoryGigabytes: and only while at least this much memory is available (MemAvailable).
// ceilingMinutes: a job still running after this long is stopped, its scope with it.
export type JobSettings = { slots: number; loadPerCore: number; memoryGigabytes: number; ceilingMinutes: number };

// Two: one new-crm tsc held 3.6G at 148% CPU and a whole suite more (2026-11-30), so two leave the
// desktop and the agents room on 16 cores and 31G. The load under one per core, and 6G available,
// leave room for one more tsc beside what runs. An hour: the longest whole suite measured ran
// minutes, so a job past an hour is a hang or a server, holding a slot every other pane waits on.
export const DEFAULT_JOB_SETTINGS: JobSettings = { slots: 2, loadPerCore: 1, memoryGigabytes: 6, ceilingMinutes: 60 };

export type JobSettingField = keyof JobSettings;

// The longest ceiling: a day, far past any real suite. A timer past about 24.8 days fires at once, which
// would stop every job the moment it started.
export const LONGEST_CEILING_MINUTES = 1440;

// A stored value as its field takes it: slots and the ceiling a whole number from 1, the ceiling at
// most LONGEST_CEILING_MINUTES, the load and the memory a number above 0.
// Undefined for anything else, which reads as the default.
export function jobSetting(field: JobSettingField, stored: unknown): number | undefined {
  if (typeof stored !== 'number' || !Number.isFinite(stored) || stored <= 0) return undefined;
  if (field === 'ceilingMinutes' && stored > LONGEST_CEILING_MINUTES) return undefined;
  return (field === 'slots' || field === 'ceilingMinutes') && !Number.isInteger(stored) ? undefined : stored;
}

export function parseJobSettings(stored: Record<string, unknown>): JobSettings {
  const read = (field: JobSettingField) => jobSetting(field, stored[field]) ?? DEFAULT_JOB_SETTINGS[field];
  return { slots: read('slots'), loadPerCore: read('loadPerCore'), memoryGigabytes: read('memoryGigabytes'), ceilingMinutes: read('ceilingMinutes') };
}

// What the settings screen's row says a field takes, for its refusal.
export const JOB_SETTING_TAKES: Record<JobSettingField, string> = {
  slots: 'a whole number from 1',
  loadPerCore: 'a number above 0, such as 1 or 0.75',
  memoryGigabytes: 'a number of gigabytes above 0',
  ceilingMinutes: `a whole number of minutes from 1 to ${LONGEST_CEILING_MINUTES}`,
};
