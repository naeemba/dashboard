// Whether the reader is at the bottom of a scrolled box, near enough that new lines should keep the
// end in view. The main log and the agent and output sheets all follow by this one distance.
export function nearBottom(box: HTMLElement): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight < 40;
}

// Whether a box follows its end after a scroll from `lastTop`. A reader who left the end takes it up again by
// scrolling down to it: a box that got shorter is moved up to its new end by the browser, as when the reply
// they are reading is finished and drawn again as an entry.
export function followsEnd(wasFollowing: boolean, box: HTMLElement, lastTop: number): boolean {
  return nearBottom(box) && (wasFollowing || box.scrollTop >= lastTop);
}

type Size = Pick<HTMLElement, 'clientWidth' | 'clientHeight' | 'scrollHeight'>;

// Whether a box that shows its end now may do so because it was given another size, by a taller window or a
// zoomed pane, which sends no scroll down. Text that got shorter at the same width is no such thing, even as
// the box grows with it: a turn's end takes a line off the foot under it. Nor is a hidden box, which has no size.
export function wasResized(box: Size, last: Size): boolean {
  if (box.clientHeight === 0) return false;
  return box.clientWidth !== last.clientWidth || (box.clientHeight !== last.clientHeight && box.scrollHeight >= last.scrollHeight);
}

// Whether the reader is near the top of what is drawn, so what comes before it is read and drawn by the
// time they are there. A box with nothing to scroll is at its top.
export function nearTop(box: Pick<HTMLElement, 'scrollTop'>): boolean {
  return box.scrollTop < 600;
}

type FillEntry = Pick<IntersectionObserverEntry, 'isIntersecting' | 'boundingClientRect'>;

// Whether entries the near-screen observer just filled can push the log's end down: only a fill in
// or below the visible log can. One up in the margin re-pinning would snap a reader's first small
// scroll up back to the bottom.
export function fillReachesEnd(entries: readonly FillEntry[], top: number): boolean {
  return entries.some((each) => each.isIntersecting && each.boundingClientRect.bottom > top);
}
