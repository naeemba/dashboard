import { paneFromId } from '../../shared/panes/terminals';
import type { SessionCommand, SessionRequest } from './session-cli';

// The open project the command's folder is in, else the one of the pane it runs in
// (DASHBOARD_PANE_PROJECT): `cd /tmp && … pane queue` in main's pane was refused for /tmp. -1 from a
// folder outside every project in a plain terminal.
export function sessionSlot(slotOf: (path: string) => number, { directory, paneProject }: SessionRequest): number {
  const slot = slotOf(directory);
  return slot !== -1 || paneProject === undefined ? slot : slotOf(paneProject);
}

// Who is asking: the project sessionSlot found, or, from a plain terminal outside every project, the
// project of the pane the words name, since the id says which. A command naming no pane stays -1, and
// is refused unless its words name the target some other way.
export function askingSlot(command: SessionCommand, folderSlot: number): number {
  if (folderSlot !== -1) return folderSlot;
  return 'id' in command ? paneFromId(command.id).slot : -1;
}
