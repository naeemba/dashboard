// What a key does on the welcome screen. `none` is a key it takes and does nothing with.
export type WelcomeCommand = 'next' | 'back' | 'up' | 'down' | 'left' | 'right' | 'press' | 'copy' | 'none';

const ARROWS: Partial<Record<string, WelcomeCommand>> = { ArrowUp: 'up', ArrowDown: 'down' };
const ON_A_ROW: Partial<Record<string, WelcomeCommand>> = { 'ArrowLeft': 'left', 'ArrowRight': 'right', ' ': 'press', 'c': 'copy', 'C': 'copy' };

// `target` is what has the keyboard: a button presses itself, and a box takes what is typed.
// Null is a key that is not the screen's.
export function welcomeCommand(
  { key, isRepeat, isModified, isComposing }: { key: string; isRepeat: boolean; isModified: boolean; isComposing: boolean }, target: 'button' | 'box' | 'row',
): WelcomeCommand | null {
  if (isModified || isComposing) return null;
  // A key held down would run through every step and choose for the person.
  if (key === 'Enter') return isRepeat ? 'none' : target === 'button' ? null : 'next';
  if (key === 'Escape') return isRepeat ? 'none' : 'back';
  return ARROWS[key] ?? (target === 'row' ? ON_A_ROW[key] ?? null : null);
}
