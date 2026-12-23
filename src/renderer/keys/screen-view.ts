import { MANAGER_MODES, type ManagerMode, type Mode } from '../../shared/keys/modes';

// The page view that answers a key the renderer leaves to the screen you are on. Named by the mode
// alone, because `hears` fires a board, manager, log, queues or feedback key only on the mode of the same name:
// every log key reaches the log view, whichever one it is, with no hand list of kinds to fall behind.

export function screenView(mode: Mode): ManagerMode | 'board' {
  return (MANAGER_MODES as readonly Mode[]).includes(mode) ? mode as ManagerMode : 'board';
}
