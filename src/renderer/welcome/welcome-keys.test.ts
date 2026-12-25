import { expect, it } from 'vitest';
import { welcomeCommand } from './welcome-keys';

const press = (key: string, target: 'button' | 'box' | 'row' = 'row', held: { isRepeat?: boolean; isModified?: boolean; isComposing?: boolean } = {}) =>
  welcomeCommand({ key, isRepeat: false, isModified: false, isComposing: false, ...held }, target);

it('goes on and back, chooses, presses and copies', () => {
  expect(['Enter', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'c', 'C', 'x'].map((key) => press(key)))
    .toEqual(['next', 'back', 'up', 'down', 'left', 'right', 'press', 'copy', 'copy', null]);
});

it('leaves a button its own keys and a box what is typed', () => {
  expect(['Enter', ' ', 'c', 'ArrowDown', 'Escape'].map((key) => press(key, 'button'))).toEqual([null, null, null, 'down', 'back']);
  expect(['Enter', ' ', 'c', 'ArrowLeft', 'ArrowDown'].map((key) => press(key, 'box'))).toEqual(['next', null, null, null, 'down']);
});

it('takes one step for a key held down, and none for a shortcut or a word being composed', () => {
  expect([press('Enter', 'row', { isRepeat: true }), press('Enter', 'button', { isRepeat: true }), press('Escape', 'row', { isRepeat: true })]).toEqual(['none', 'none', 'none']);
  expect([press('Enter', 'row', { isModified: true }), press('Enter', 'box', { isComposing: true })]).toEqual([null, null]);
});
