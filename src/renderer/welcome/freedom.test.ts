import { describe, expect, it } from 'vitest';
import type { Permissions } from '../../shared/welcome/welcome';
import { freedomOf, permissionsFor, switchesOf, type Freedom } from './freedom';

const FIRST = switchesOf(null);

describe('how much freedom agents get', () => {
  it('reads back as the choice that wrote it', () => {
    const readBack = (freedom: Freedom, isProtected: boolean) => freedomOf(permissionsFor(freedom, { ...FIRST, docker: true }, null, isProtected), isProtected);
    for (const freedom of ['protected', 'ask', 'none', 'own'] as const) expect(readBack(freedom, true)).toBe(freedom);
    for (const freedom of ['ask', 'none'] as const) expect(readBack(freedom, false)).toBe(freedom);
    expect([freedomOf(null, true), freedomOf(null, false)]).toEqual(['protected', 'ask']);
  });

  it('switches the sandbox off only for no protection, and only where there is one', () => {
    expect(permissionsFor('none', FIRST, null, true)).toEqual({ level: 'go-ahead', sandbox: { sandbox: false } });
    expect(permissionsFor('none', FIRST, null, false)).toEqual({ level: 'go-ahead', sandbox: {} });
    expect(permissionsFor('ask', FIRST, null, true)).toEqual({ level: 'ask', sandbox: {} });
  });

  it('writes the switches that differ, and keeps what the screen does not show', () => {
    const before: Permissions = { level: 'read-only', sandbox: { internet: ['example.com'], docker: true } };
    expect(freedomOf(before, true)).toBe('own');
    expect(switchesOf(before)).toEqual({ ...FIRST, docker: true });
    expect(permissionsFor('own', { ...FIRST, pushing: false }, before, true)).toEqual({ level: 'read-only', sandbox: { internet: ['example.com'], pushing: false } });
    // From no protection to one's own switches is back in the sandbox.
    expect(permissionsFor('own', FIRST, { level: 'go-ahead', sandbox: { sandbox: false } }, true)).toEqual({ level: 'go-ahead', sandbox: {} });
  });
});
