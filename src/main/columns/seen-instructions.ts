import { hashed } from '../app/hashed';
import type { KeptValue } from '../records/state';

// The instructions the person at this computer has read and agreed to, each for one project
// (board-decision-24). In the app's records and never in the repository, where whoever writes an instruction
// could write that it was read. As hashes: the text itself is the board's.

const keyOf = (projectPath: string, instruction: string): string => hashed(`${projectPath}\0${instruction}`, 64);

export function seenInstructions(kept: KeptValue) {
  const read = kept.read();
  const seen = new Set<unknown>(Array.isArray(read) ? read : []);
  return {
    has: (projectPath: string, instruction: string): boolean => seen.has(keyOf(projectPath, instruction)),
    add(projectPath: string, instruction: string): void {
      seen.add(keyOf(projectPath, instruction));
      kept.write([...seen]);
    },
  };
}
