import { isRinging } from '../../shared/panes/waiting';
import type { Pane } from '../panes/pane';

type AskingPage = { project: { path: string }; panes: readonly Pick<Pane, 'index' | 'bell' | 'mark'>[] };

// The panes of a project's page asking you something, by number: none for a project with no page.
export const askingPanes = (page: AskingPage | undefined): ReadonlySet<number> =>
  new Set(page?.panes.filter((pane) => isRinging(pane.bell) || pane.mark === 'blocked').map((pane) => pane.index));

// Answers whether other panes ask than when it was last called. A pane that starts to ask draws the status bar
// and changes nothing main would tell a board of, so its card would go on saying its agent is at work.
export function createAskingChange(): (pages: readonly AskingPage[]) => boolean {
  let last = '';
  return (pages) => {
    const now = pages.flatMap((page) => [...askingPanes(page)].map((index) => `${page.project.path} ${index}`)).join('\n');
    const isChanged = now !== last;
    last = now;
    return isChanged;
  };
}
