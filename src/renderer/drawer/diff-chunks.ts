import type { DiffRow, SplitPlace } from './diff-rows';

// A diff cut into the stretches its viewer draws only near what is in sight (drawer-decision-17).
const CHUNK_PLACES = 200;
// About a line's height, for a stretch never drawn yet.
const LINE_HEIGHT = 18;

// Counted in lines and headers, never comments, so writing or deleting one moves no line to another
// stretch and each keeps the height it was drawn at. A comment stays with the line it is under.
export function diffChunks(rows: readonly DiffRow[], places: readonly SplitPlace[], size = CHUNK_PLACES): SplitPlace[][] {
  const chunks: SplitPlace[][] = [[]];
  let counted = 0;
  for (const place of places) {
    if (!('full' in place && rows[place.full].kind === 'comment')) {
      if (counted === size) {
        chunks.push([]);
        counted = 0;
      }
      counted += 1;
    }
    chunks[chunks.length - 1].push(place);
  }
  return chunks;
}

export const placeRows = (place: SplitPlace): number[] =>
  ('full' in place ? [place.full] : [place.left, place.right].filter((index) => index !== null));

export const guessedHeight = (places: readonly SplitPlace[]): number => places.length * LINE_HEIGHT;
