// How a sandbox switch reads on the screen and in the command.
export function switchText(value: boolean | 'open' | string[]): string {
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  return value === 'open' ? value : value.join(' ') || 'no site';
}
