import type { Channels } from '../app/channels';
import type { FrictionEntry } from '../../shared/friction/friction-entry';
import { readFriction } from './friction-log';

// The manager's feedback screen's one channel: every entry kept, oldest first, read again on each arrival.
export function registerFriction(table: Channels, userData: string): void {
  table.handle('friction:read', (): FrictionEntry[] => readFriction(userData));
}
