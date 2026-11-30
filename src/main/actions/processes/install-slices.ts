import path from 'node:path';
import { action } from '../action';
import { isFilledText } from '../input';
import { configHome } from '../../app/config-home';

// The three slices every scope the app starts goes under (processes/scope.ts), written into the user's
// systemd folder at launch where missing and never over one that is there: the user tunes them with a
// drop-in (agents.slice.d/override.conf), and an edited file is theirs. processes-decision-2 says why
// these numbers.

// Every agent together: a third of the CPU weight a desktop process gets, and memory capped as one
// so a run of test suites is killed among the agents rather than taking the desktop's. No MemoryHigh:
// a slice over its high mark slows every scope in it, and with the scopes' swap off nothing it
// reclaims frees them (processes-decision-11).
const AGENTS_SLICE = `[Unit]
Description=Dashboard agents: each Claude a pane or session runs, in a scope of its own

[Slice]
CPUWeight=30
MemoryMax=20G
`;

// The user's own shells and editor, grouped so systemd-cgtop shows them apart; no caps.
const PANES_SLICE = `[Unit]
Description=Dashboard panes: each shell and editor, in a scope of its own

[Slice]
`;

// The job queue's runs (jobs/), all of them: more CPU weight than the agents, since a job is what an
// agent waits on, and memory capped as one so two whole suites at once cannot take the desktop's.
// No MemoryHigh, as agents.slice.
const JOBS_SLICE = `[Unit]
Description=Dashboard jobs: each heavy run of the job queue, in a scope of its own

[Slice]
CPUWeight=50
MemoryMax=12G
`;

// A slice file written before 2026-12-01 still has MemoryHigh (and agents.slice MemorySwapMax=6G),
// and the file is never written over. This drop-in lifts both; a user's override.conf sorts after it
// and still wins (processes-decision-11).
const LIFT_HIGH_MARK = `[Slice]
MemoryHigh=infinity
MemorySwapMax=infinity
`;

export const SLICE_UNITS: Readonly<Record<string, string>> = {
  'agents.slice': AGENTS_SLICE,
  'panes.slice': PANES_SLICE,
  'jobs.slice': JOBS_SLICE,
  'agents.slice.d/10-dashboard.conf': LIFT_HIGH_MARK,
  'jobs.slice.d/10-dashboard.conf': LIFT_HIGH_MARK,
};

type InstallSlicesPorts = {
  // The file written with `text` when there is none, making its folder; false when one was already
  // there, which is left as it is.
  writeNew(file: string, text: string): boolean;
  // `systemctl --user daemon-reload`, so the manager reads what was written.
  reload(): Promise<void>;
};

const AND_LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' });

export const processesInstallSlices = action<InstallSlicesPorts, { folder: string }, { output: string; written: string[] }>('processes.install-slices', {
  words: [],
  input: ({ folder }) => (isFilledText(folder) ? { folder } : { refused: 'no systemd folder was given' }),
  async run(ports, { folder }) {
    const written = Object.entries(SLICE_UNITS)
      .filter(([name, text]) => ports.writeNew(path.posix.join(folder, name), text))
      .map(([name]) => name);
    if (written.length === 0) return { output: 'the slices were already installed', written };
    await ports.reload();
    return { output: `installed ${AND_LIST.format(written)}`, written };
  },
});

// Where systemd looks for the user's own units. A systemd path is POSIX on every host, so the joins are too.
export function systemdUserFolder(environment: Readonly<Record<string, string | undefined>>, home: string): string {
  return path.posix.join(configHome(environment, home, path.posix.join), 'systemd', 'user');
}
