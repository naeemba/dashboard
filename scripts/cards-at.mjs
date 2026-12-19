import { cardFromFile, isCardPath, newestCards } from '../src/main/board/card-file.mjs';

// The board's cards as they were at a ref, read through `git(...args)`, which returns stdout and throws
// on a non-zero exit. Both formats and both folders, by the code the app reads them with, so a release
// between two layouts compares the same cards (board-decision-11). No tag (the first release) or no
// board folder at the ref is an empty board; any other failure (a tag missing from the clone) throws,
// so a release never lists every Done card.
//
// Its own file because card-file.mjs needs the yaml package, which only the release job that writes the
// notes installs: release-notes.mjs is also run where no package is.
export function cardsAt(ref, boardFolder, git) {
  if (!ref) return [];
  try {
    git('cat-file', '-e', `${ref}:${boardFolder}`);
  } catch {
    git('cat-file', '-e', `${ref}^{commit}`);
    return [];
  }
  const files = git('ls-tree', '-r', '--name-only', `${ref}:${boardFolder}`)
    .split('\n')
    .filter(isCardPath)
    .map((path) => ({ path, card: cardFromFile(path, git('show', `${ref}:${boardFolder}/${path}`)) }));
  return newestCards(files).map((file) => file.card);
}
