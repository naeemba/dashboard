import { runProgram } from '../app/git';
import { isNewer } from '../update/release';

// Whether the node of the login shell can run the runner. An older one gets as far as saying what an agent
// has, so without this look the welcome screen calls the agent ready and the first start of it fails.

// What the sandbox's library asks for. Claude's program asks for 22, and runs on the same node.
export const OLDEST_NODE = '22.12';
const VERSION_WAIT_MS = 5000;

// Null too for an answer that names no version: a start then says itself what is wrong with that node.
export function nodeRefusal(version: string): string | null {
  if (!isNewer(`${OLDEST_NODE}.0`, version)) return null;
  // The app reads that shell's PATH once, so a version manager's new choice counts from the next launch.
  return `Agents need Node ${OLDEST_NODE} or later, and your login shell runs ${version}. Make a newer one its default, then start Dashboard again.`;
}

export const nodeRefusalHere = async (home: string): Promise<string | null> =>
  nodeRefusal(await runProgram('node', ['--version'], home, { timeout: VERSION_WAIT_MS }).catch(() => ''));
