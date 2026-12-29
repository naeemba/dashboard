import { expect, it, vi } from 'vitest';
import { answerKeys } from './overlay';

const keydown = (key: string, held: { repeat?: boolean; shiftKey?: boolean } = {}): Event =>
  Object.assign(new Event('keydown', { cancelable: true }), { key, repeat: false, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...held });

it('takes a new press of Enter or Escape as the answer, and not a key held down', () => {
  const dialog = new EventTarget();
  const answer = vi.fn();
  answerKeys(dialog as HTMLElement, answer);

  const heldEnter = keydown('Enter', { repeat: true });
  for (const event of [heldEnter, keydown('Escape', { repeat: true }), keydown('Enter', { shiftKey: true }), keydown('a')]) dialog.dispatchEvent(event);
  expect(answer).not.toHaveBeenCalled();
  expect(heldEnter.defaultPrevented).toBe(true);

  dialog.dispatchEvent(keydown('Enter'));
  dialog.dispatchEvent(keydown('Escape'));
  expect(answer.mock.calls).toEqual([['Enter'], ['Escape']]);
});
