import { isNewer } from '../update/release';

// Whether a node can run the runner. An older one gets as far as saying what an agent has, so without this
// look the welcome screen calls the agent ready and the first start of it fails.

// What the sandbox's library asks for. Claude's program asks for less, 22.
export const OLDEST_NODE = '22.12';
export const isNodeTooOld = (version: string): boolean => isNewer(`${OLDEST_NODE}.0`, version);

// The runner's exit code for it. The runner looks at its own node: the one on the app's PATH can be another.
// Clear of Node's own codes, which are low, and of a shell's, which begin at 126.
export const NODE_TOO_OLD_EXIT = 90;
export const NODE_TOO_OLD = `agents need Node ${OLDEST_NODE} or later, and your login shell runs an older one: make a newer one its default`;
