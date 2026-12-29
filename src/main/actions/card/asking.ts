// The cards a column's run may be asked for now, an entry for each ask: two asks for one card end apart.
export type Asking = Set<{ id: string }>;

export const isAsked = (asking: Asking, id: string): boolean => [...asking].some((ask) => ask.id === id);

export async function whileAsked<Result>(asking: Asking, id: string, work: () => Promise<Result>): Promise<Result> {
  const ask = { id };
  asking.add(ask);
  try {
    return await work();
  } finally {
    asking.delete(ask);
  }
}
