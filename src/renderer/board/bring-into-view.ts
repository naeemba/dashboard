// Scrolls each element into view, outermost first, and once more after the next layout, before it is
// painted. A card off screen has a guessed height (content-visibility in board.css): the scroll brings
// its neighbours on screen, they take their real heights, and the card you are on is pushed past the
// edge of its column. A resize observer hears its first size at that point in the frame, where a
// second animation frame would show the wrong place first.
export function bringIntoView(...elements: readonly Element[]): void {
  const last = elements.at(-1);
  if (!last) return;
  const scroll = (): void => { for (const element of elements) element.scrollIntoView({ block: 'nearest' }); };
  scroll();
  const laidOut = new ResizeObserver(() => {
    laidOut.disconnect();
    scroll();
  });
  laidOut.observe(last);
}

// The column as well as the card: the columns scroll sideways, and an empty one has no card to bring it in.
export function showSelection(board: Element, column: number, selectedCard: string): void {
  const lane = board.querySelectorAll('.board-column')[column];
  bringIntoView(...(lane ? [lane] : []), ...board.querySelectorAll(selectedCard));
}
