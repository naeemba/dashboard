// What became of the work each worker was last handed: whether main read its report, and whether that
// work is in. Handing it work again, or letting go of it, starts both over.
export function workHanded(finishedCard: (id: string) => string | null) {
  // The workers main read a report from since it last handed them work: a pause of theirs is not news.
  const reportsRead = new Set<string>();
  // The workers `pane landed` kept with their work in.
  const keptWithWorkIn = new Set<string>();
  return {
    handedWork(id: string): void {
      reportsRead.delete(id);
      keptWithWorkIn.delete(id);
    },
    reportRead(id: string): void { reportsRead.add(id); },
    hasReported: (id: string): boolean => reportsRead.has(id),
    keepWithWorkIn(id: string): void { keptWithWorkIn.add(id); },
    // Its card is finished or cancelled, or `pane landed` kept it after its branch merged:
    // `pane finish` is all that is left for it.
    workIn: (id: string): boolean => keptWithWorkIn.has(id) || finishedCard(id) !== null,
  };
}
