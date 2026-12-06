// Whether a full-page picture is too tall to read once the model shrinks it. A picture is scaled
// down until its long edge is at most 2576 pixels and it fits 4784 visual tokens of 28 by 28
// pixels (about 3.75 megapixels): the high-resolution tier of the vision docs' "Resolution and
// token cost", which the current models read at. The app does not know which model reads the
// picture; the standard tier (1568 pixels, 1568 tokens) shrinks more, so this note is lenient.
// Measured in CSS pixels, the size text is laid out at, whatever the screen's pixel density.
// Text shrunk below half its size is not read.
const LONGEST_EDGE = 2576;
const LARGEST_AREA = 4784 * 28 * 28;
const SMALLEST_READABLE_SCALE = 0.5;

function shrinkScale(width: number, height: number): number {
  return Math.min(1, LONGEST_EDGE / Math.max(width, height), Math.sqrt(LARGEST_AREA / (width * height)));
}

// `pageHeight` is the page's own length, which the picture may have been cut short of.
export function unreadableShotNote(width: number, height: number, pageHeight = height): string | null {
  if (shrinkScale(width, height) >= SMALLEST_READABLE_SCALE) return null;
  return `page is ${pageHeight}px tall: shrunk to fit, its text will not be readable; use --element <css> or a viewport shot of the part you need`;
}
