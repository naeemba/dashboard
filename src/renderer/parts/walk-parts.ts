import { clampIndex } from '../../shared/app/clamp-index';
import { isModified } from '../keys/shortcuts';

// The up and down arrows walk every part in `container` that can be pressed, in the order drawn, and
// stop at either end. With none of them focused, Down lands on the first.
export function walkParts(container: HTMLElement): void {
  container.addEventListener('keydown', (event) => {
    if (isModified(event) || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const parts = [...container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    if (parts.length === 0) return;
    event.preventDefault();
    const at = parts.findIndex((part) => part === document.activeElement);
    parts[clampIndex(at + (event.key === 'ArrowDown' ? 1 : -1), parts.length - 1)].focus();
  });
}
