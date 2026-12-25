const PAUSE_MS = 1000;

// What the looks after a turn found, said on the status bar. The bar is one line, and each message paints
// over the one before: what comes together, from one look or from every session at a launch, is one message.
export function foundOnBar(say: (message: string) => void): (title: string) => void {
  let titles: string[] = [];
  return (title) => {
    if (titles.length === 0) setTimeout(() => {
      const [first, ...more] = titles;
      titles = [];
      say(`${first}${more.length === 0 ? '' : `, and ${more.length} more`}. The log says more`);
    }, PAUSE_MS).unref();
    titles.push(title);
  };
}
