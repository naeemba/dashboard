// Whether a full-page picture is too tall to read once the model shrinks it. A picture is priced by
// its pixels after it is scaled down to about 1.15 megapixels, so a 1280 by 16000 page arrives at a
// quarter of its size or less: its text is a grey smear, and the tokens bought nothing.
// Measured in CSS pixels, the size text is laid out at, whatever the screen's pixel density.
// Past four times that area, each side is shrunk below half, and text below half its size is not read.
const SHRUNK_TO_PIXELS = 1_150_000;
const LARGEST_READABLE_AREA = 4 * SHRUNK_TO_PIXELS;
const TALLEST_READABLE_RATIO = 3;

export function unreadableShotNote(width: number, height: number): string | null {
  if (width * height <= LARGEST_READABLE_AREA && height <= TALLEST_READABLE_RATIO * width) return null;
  return `page is ${height}px tall: shrunk to fit, its text will not be readable; use --element <css> or a viewport shot of the part you need`;
}
