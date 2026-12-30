// Whether the reader is at the bottom of a scrolled box, near enough that new lines should keep the
// end in view. The main log and the agent and output sheets all follow by this one distance.
export function nearBottom(box: HTMLElement): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight < 40;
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
