import { existsSync, readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';

// The file a write through `file` replaces: the end of its link chain, not a link in it, so a settings
// file symlinked from a dotfiles repo, even through a second link, stays a link. A chain ending at
// nothing yet is followed hop by hop to the name its last link gives; 40 hops, the kernel's limit,
// stops a loop. A path that is no link is itself.
function linkChainEnd(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    let end = file;
    for (let hop = 0; hop < 40; hop += 1) {
      try {
        end = path.resolve(path.dirname(end), readlinkSync(end));
      } catch {
        break;
      }
    }
    return end;
  }
}

// Where a write through `file` goes, or why it must not. A link whose end's folder is not there
// (dotfiles not cloned yet, or moved) is refused: replaceFile would make that folder, and the clone
// would then find it in the way. An end file not there yet in a folder that is gets made, and a path
// that is no link may have its folder made, as a first launch needs. Every writer of a file a person
// may link into dotfiles (settings.json, ~/.claude/settings.json) asks this, so the rule is one.
export function linkWriteTarget(file: string): { path: string } | { refused: string } {
  const end = linkChainEnd(file);
  if (end !== file && !existsSync(path.dirname(end))) {
    return { refused: `it links to ${end}, whose folder is not there` };
  }
  return { path: end };
}
