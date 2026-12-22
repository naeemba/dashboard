import type { ColumnCount } from './fleet-row';
import type { ManagerRow } from '../../shared/manager/manager';
import type { Dirtiness } from './manager-reads';
import { formatTokens } from '../../shared/usage/usage';
import { dirtySummary } from '../../shared/ship/worktree-rows';
import { budgetLine, type BudgetReading } from '../../shared/manager/budget-line';

// The status line along the top of the manager's general screen. It takes no keyboard — there is
// nothing on it to press — so it is drawn from what it is handed and holds no selection of its own.
// Out of manager-view.ts, which is the list and its keys.

// A column's name as a small pill with its count in front. The name goes on the element too, so the
// stylesheet can colour the columns that mean something — Review waiting on someone, Doing in hand.
function columnChip(name: string, count: number): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'manager-chip';
  chip.dataset.column = name.toLowerCase();
  chip.classList.toggle('manager-chip-empty', count === 0);
  const figure = document.createElement('b');
  figure.textContent = `${count}`;
  chip.append(figure, ` ${name}`);
  return chip;
}

export function countChips(counts: readonly ColumnCount[]): HTMLElement {
  const chips = document.createElement('span');
  chips.className = 'manager-chips';
  chips.append(...counts.map((count) => columnChip(count.name, count.count)));
  return chips;
}

export type Overview = {
  element: HTMLElement;
  // `worktreePaths` is every worktree under the open projects, recorded or found through git. `holds`
  // is what is stuck (hold-line.ts), drawn after the week.
  draw(
    rows: readonly ManagerRow[], dirtiness: Dirtiness, worktreePaths: readonly string[], budget: BudgetReading | undefined,
    holds: readonly string[],
  ): void;
};

function part(className: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  return span;
}

// One line across the top, led by the week against the budget's cap because that is the figure the
// fleet is steered by (budget-line.ts decides its bar, mark, colour and words), then what holds the
// fleet while anything does (hold-line.ts), then the last five hours' tokens over every open project,
// then the worktrees out and what they hold uncommitted.
export function createOverview(): Overview {
  const element = document.createElement('div');
  element.className = 'manager-overview';
  const bar = part('manager-budget-bar');
  const week = part('manager-budget');
  const held = part('manager-overview-part attention');
  const fiveHours = part('manager-overview-part');
  const worktrees = part('manager-overview-part');
  element.append(bar, week, held, fiveHours, worktrees);

  return {
    element,
    draw(rows, { checked, dirty, unreadable }, paths, budget, holds) {
      const line = budgetLine(budget, Date.now());
      element.dataset.budget = line.state;
      bar.hidden = line.used === null;
      bar.style.setProperty('--used', `${Math.min(100, line.used ?? 0)}%`);
      bar.style.setProperty('--cap', `${line.cap ?? 0}%`);
      bar.classList.toggle('capped', line.cap !== null);
      week.textContent = line.text;
      held.hidden = holds.length === 0;
      held.textContent = holds.join(' · ');
      fiveHours.textContent = `${formatTokens(rows.reduce((total, row) => total + row.tokens.fiveHours, 0))} tokens in 5h`;
      const summary = dirtySummary(paths, checked, dirty, unreadable);
      worktrees.textContent = `${paths.length} ${paths.length === 1 ? 'worktree' : 'worktrees'} · ${summary.text}`;
      worktrees.classList.toggle('attention', summary.attention);
    },
  };
}
