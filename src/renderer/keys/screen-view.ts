import { MANAGER_MODES, type Mode } from '../../shared/keys/modes';

// The page view that answers a key the renderer leaves to the screen you are on. Named by the mode
// alone, because `hears` fires a board, manager, command or log key only on the mode of the same name:
// every command key reaches the command view, whichever one it is. A hand list of kinds in its place
// is what left Ctrl+Enter on the command screen going to the board.
type ManagerMode = typeof MANAGER_MODES[number];

export function screenView(mode: Mode): ManagerMode | 'board' {
  return (MANAGER_MODES as readonly Mode[]).includes(mode) ? mode as ManagerMode : 'board';
}
