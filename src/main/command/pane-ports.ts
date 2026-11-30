import { readFileSync } from 'node:fs';
import { replaceFile } from '../app/replace-file';
import { paneKey, paneOfKey } from '../panes/pane-host-protocol';

// Each pane's own ports, so two worktrees' dev servers never meet on 3000 (retro 2.62.0: a worker found
// it taken and nearly killed the other's server). A pane leases the first free range of
// PORTS_PER_PANE from FIRST_PANE_PORT up and holds it for its life: PORT, which most dev servers read,
// is the first, and DASHBOARD_PORTS names the range (withPaneId). All below every platform's ephemeral
// range (32768 on Linux), so an outgoing connection never takes one.
//
// The lease is held by the pane's key, its project and place in it, which is what the pane host keeps
// a shell by: a shell kept through a restart keeps its lease, and a pane that comes back takes the
// same one. The table is one file for every copy of the app (each names its userData), so a second
// copy skips the first's ranges. Full, it answers null rather than share a range.
// A crash closes no pane, so the launch's pane.reap prunes what it left: every lease of this userData
// whose pane has no live shell and took none this run.
// ponytail: read-modify-write with no lock: two copies spawning in the same instant could take one range.
export const FIRST_PANE_PORT = 20_000;
export const PORTS_PER_PANE = 10;
const LAST_PANE_PORT = 32_767;

export type PanePortLeases = {
  // The first port of the pane's range, leased now if it held none, or null when every range is held.
  take(projectPath: string, index: number): number | null;
  release(projectPath: string, index: number): void;
  // Every pane of a project closing, its main among them.
  releaseProject(projectPath: string): void;
  // Drops this copy's leases but those of the pane keys given and those taken since launch.
  prune(liveKeys: Iterable<string>): void;
};

type Table = Record<string, number>;

export function panePortLeases(file: string, userData: string): PanePortLeases {
  const ownerOfKey = (key: string): string => JSON.stringify([userData, key]);
  const ownerOf = (projectPath: string, index: number): string => ownerOfKey(paneKey(projectPath, index));
  // The owners that took a lease since launch: a main or a pane that started before the prune.
  const takenThisRun = new Set<string>();
  const read = (): Table => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Table;
    } catch {
      return {};
    }
  };
  const write = (table: Table): void => replaceFile(file, JSON.stringify(table));
  const without = (keep: (owner: string) => boolean): void => {
    write(Object.fromEntries(Object.entries(read()).filter(([owner]) => keep(owner))));
  };
  return {
    take(projectPath, index) {
      const table = read();
      const owner = ownerOf(projectPath, index);
      takenThisRun.add(owner);
      if (owner in table) return table[owner];
      const held = new Set(Object.values(table));
      for (let first = FIRST_PANE_PORT; first + PORTS_PER_PANE - 1 <= LAST_PANE_PORT; first += PORTS_PER_PANE) {
        if (held.has(first)) continue;
        write({ ...table, [owner]: first });
        return first;
      }
      return null;
    },
    release(projectPath, index) {
      const owner = ownerOf(projectPath, index);
      without((other) => other !== owner);
    },
    prune(liveKeys) {
      const live = new Set([...takenThisRun, ...[...liveKeys].map(ownerOfKey)]);
      without((owner) => live.has(owner) || (JSON.parse(owner) as [string, string])[0] !== userData);
    },
    releaseProject(projectPath) {
      without((owner) => {
        const [ownerUserData, key] = JSON.parse(owner) as [string, string];
        return ownerUserData !== userData || paneOfKey(key).projectPath !== projectPath;
      });
    },
  };
}
