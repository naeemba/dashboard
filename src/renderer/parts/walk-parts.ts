import { clampIndex } from '../../shared/app/clamp-index';
import { isModified } from '../keys/shortcuts';

const STEPS = new Map([['ArrowDown', 1], ['ArrowUp', -1]]);

// The up and down arrows walk every part in `container` that is shown and can be pressed, in the order drawn, and
// stop at either end. With none of them focused, Down lands on the first.
export function walkParts(container: HTMLElement): void {
  container.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const step = STEPS.get(event.key);
    if (step === undefined) return;
    const parts = [...container.querySelectorAll<HTMLElement>('button:not(:disabled), .base-row[tabindex="0"]')].filter((part) => part.checkVisibility());
    if (parts.length === 0) return;
    event.preventDefault();
    const at = parts.findIndex((part) => part === document.activeElement);
    parts[clampIndex(at + step, parts.length - 1)].focus();
  });
}
