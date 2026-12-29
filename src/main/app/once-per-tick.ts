// `tell` called once for each name asked for in one tick, after it. Main says a board changed from every place
// that changed it, and each time every screen reads the whole board again.
export function oncePerTick(tell: (name: string) => void): (name: string) => void {
  const asked = new Set<string>();
  return (name) => {
    if (asked.has(name)) return;
    asked.add(name);
    setImmediate(() => {
      asked.delete(name);
      tell(name);
    });
  };
}
