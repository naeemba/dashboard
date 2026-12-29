// Longer than an Enter that was on its way when the text came up, shorter than reading a line of it.
export const SETTLE_MS = 500;

// A pixel of slack, as a zoomed window scrolls by fractions of one.
export const hasMoreBelow = ({ scrollHeight, scrollTop, clientHeight }: Pick<HTMLElement, 'scrollHeight' | 'scrollTop' | 'clientHeight'>): boolean =>
  scrollHeight - scrollTop - clientHeight > 1;

// What Enter does on an instruction (board-decision-24): it agrees only to a text whose end is on the screen,
// and has been there for a moment. `shownFor` is how long what is on the screen has been there.
export function enterDoes(isMoreBelow: boolean, shownFor: number): 'nothing' | 'shows more' | 'agrees' {
  if (shownFor < SETTLE_MS) return 'nothing';
  return isMoreBelow ? 'shows more' : 'agrees';
}

export const instructionKeys = (isMoreBelow: boolean): string => (isMoreBelow
  ? 'There is more below: Enter shows it, and can let it run only at the end. Escape starts nothing.'
  : 'Enter lets it run on this computer from now on. Escape starts nothing.');
