import { watch } from 'node:fs';
import type { Channels } from '../app/channels';
import { FRICTION_FILE, type FrictionEntry } from '../../shared/friction/friction-entry';
import { TRIAGE_FILE, withHandled, withLink, type CardLink, type Triage } from '../../shared/friction/friction-triage';
import { readFriction } from './friction-log';
import { changeTriage, readTriage } from './friction-triage-store';

// How long a burst of appends is gathered into one change: a hook refusing several calls in a row.
const SETTLE_MS = 250;

// The manager's feedback section's channels: every entry kept, oldest first, its triage, a link or a
// tick written, and `friction:change` whenever either file changes. The hook and the command write
// them from other processes, which tell nobody, so main watches its own data folder for them rather
// than waiting to be told. Watched as the folder, not the file: a rotation renames the log away, and
// the triage file is replaced through a rename on every write.
export function registerFriction(table: Channels, userData: string, send: (channel: string) => void): void {
  table.handle('friction:read', (): FrictionEntry[] => readFriction(userData));
  table.handle('friction:triage', (): Triage => readTriage(userData));
  const changed = (change: Parameters<typeof changeTriage>[1]): Triage => {
    changeTriage(userData, change);
    return readTriage(userData);
  };
  table.handle('friction:link', (_screen, id: string, card: CardLink) => changed((records) => withLink(records, id, card)));
  table.handle('friction:tick', (_screen, id: string, handled: boolean) => (
    changed((records) => withHandled(records, id, handled ? new Date().toISOString() : null))));
  let due: NodeJS.Timeout | null = null;
  try {
    watch(userData, (_event, fileName) => {
      if (fileName === null || ![FRICTION_FILE, TRIAGE_FILE].some((name) => fileName.startsWith(name)) || due !== null) return;
      due = setTimeout(() => { due = null; send('friction:change'); }, SETTLE_MS);
    }).on('error', () => undefined);
  } catch {
    // No watch: the section still reads the file each time it is shown.
  }
}
