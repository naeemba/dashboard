import { watch } from 'node:fs';
import type { Channels } from '../app/channels';
import { FRICTION_FILE, type FrictionEntry } from '../../shared/friction/friction-entry';
import { readFriction } from './friction-log';

// How long a burst of appends is gathered into one change: a hook refusing several calls in a row.
const SETTLE_MS = 250;

// The manager's feedback section's channels: every entry kept, oldest first, and `friction:change`
// whenever the file changes. The hook and the command write it from other processes, which tell
// nobody, so main watches its own data folder for the file rather than waiting to be told. Watched
// as the folder, not the file: a rotation renames the file away.
export function registerFriction(table: Channels, userData: string, send: (channel: string) => void): void {
  table.handle('friction:read', (): FrictionEntry[] => readFriction(userData));
  let due: NodeJS.Timeout | null = null;
  try {
    watch(userData, (_event, fileName) => {
      if (fileName === null || !fileName.startsWith(FRICTION_FILE) || due !== null) return;
      due = setTimeout(() => { due = null; send('friction:change'); }, SETTLE_MS);
    }).on('error', () => undefined);
  } catch {
    // No watch: the section still reads the file each time it is shown.
  }
}
