import { setTypedName, type Page } from '../app/page';
import { focusedPane } from '../app/page-keyboard';
import { promptOverlay } from '../app/overlay';
import { paneName } from '../../shared/panes/terminals';

// Naming the focused pane. What you type wins over the title the program in it sets, and an empty box
// clears it back to following the title — the overlay's two answers, kept apart here: null is a cancel
// and changes nothing.
//
// The grid's five only, and nothing here enforces that: the action's scope does. `terminals` names the
// one view the editor is not on, so the key cannot be pressed while the editor has the keyboard.
//
// `done` gives the keyboard back to the pane whichever way the dialog went: the sheet that held it has
// been removed, so without it the keystrokes land on <body> and typing in the pane does nothing. The
// renderer's showPage redraws the status on its way through, and that redraw writes the session file,
// which is what makes the name last a restart.
export function namePane(page: Page, done: () => void): void {
  const pane = focusedPane(page);
  if (!pane) return;
  // The placeholder is what the pane is called with no name of yours, so you can see what you are
  // overriding — and, on a pane already saying something useful, that there is nothing worth typing.
  void promptOverlay(
    'Name this pane',
    pane.typedName ?? '',
    paneName({ taskName: pane.taskName, title: pane.title }) ?? 'unnamed',
    'Enter names it. An empty box goes back to the name main gave it, else the title. Escape keeps what it has.',
  ).then((answer) => {
    // Stored as typed and trimmed on the way out, by paneName, which is where every name arrives.
    if (answer !== null) setTypedName(pane, answer);
    done();
  });
}
