import type { Channels } from '../app/channels';
import type { KeptValue } from '../records/state';

// The manager's snoozed rows, kept for the window: which rows, and until when, is snooze.ts's.
export function registerSnoozes(table: Channels, kept: KeptValue): void {
  table.handle('snoozes:read', () => kept.read());
  table.on('snoozes:write', (_screen, snoozes: unknown) => { kept.write(snoozes); });
}
