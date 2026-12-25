import { describe, expect, it } from 'vitest';
import type { Permissions } from '../../shared/welcome/welcome';
import { freedomOf, isLeftAlone, permissionsFor, permissionsIn, switchesOf, writtenText, type Freedom } from './freedom';

const FIRST = switchesOf(null);

describe('how much freedom agents get', () => {
  it('reads back as the choice that wrote it', () => {
    const readBack = (freedom: Freedom, isProtected: boolean) => freedomOf(permissionsFor(freedom, { ...FIRST, docker: true }, null, isProtected), isProtected);
    for (const freedom of ['protected', 'ask', 'none', 'own'] as const) expect(readBack(freedom, true)).toBe(freedom);
    for (const freedom of ['ask', 'none'] as const) expect(readBack(freedom, false)).toBe(freedom);
    expect([freedomOf(null, true), freedomOf(null, false)]).toEqual(['protected', 'ask']);
  });

  it('suggests again while the profile has only its agent', () => {
    const agentOnly = { agent: 'claude', model: null, level: 'go-ahead', isLevelLeftOut: true, sandbox: {} } as const;
    expect([permissionsIn(null), permissionsIn(agentOnly)]).toEqual([null, null]);
    expect(permissionsIn({ ...agentOnly, sandbox: { pushing: false } })).toEqual({ level: 'go-ahead', sandbox: { pushing: false } });
    expect(permissionsIn({ agent: 'claude', model: null, level: 'go-ahead', sandbox: {} })).toEqual({ level: 'go-ahead', sandbox: {} });
  });

  it('is left alone only with nothing picked and no profile, not with one that has only its agent', () => {
    expect([isLeftAlone(null, null), isLeftAlone('ask', null), isLeftAlone(null, { agent: 'opencode', model: 'x/y', level: 'go-ahead', isLevelLeftOut: true, sandbox: {} })]).toEqual([true, false, false]);
  });

  it('switches the sandbox off only for no protection, and only where there is one', () => {
    expect(permissionsFor('none', FIRST, null, true)).toEqual({ level: 'go-ahead', sandbox: { sandbox: false } });
    expect(permissionsFor('none', FIRST, null, false)).toEqual({ level: 'go-ahead', sandbox: {} });
    expect(permissionsFor('ask', FIRST, null, true)).toEqual({ level: 'ask', sandbox: {} });
  });

  it('writes the switches that differ, and keeps what the screen does not show', () => {
    const before: Permissions = { level: 'ask', sandbox: { internet: ['example.com'], docker: true } };
    expect(freedomOf(before, true)).toBe('own');
    expect(switchesOf(before)).toEqual({ ...FIRST, docker: true });
    expect(permissionsFor('own', { ...FIRST, pushing: false }, before, true)).toEqual({ level: 'ask', sandbox: { internet: ['example.com'], pushing: false } });
    // From no protection to one's own switches is back in the sandbox.
    expect(permissionsFor('own', FIRST, { level: 'go-ahead', sandbox: { sandbox: false } }, true)).toEqual({ level: 'go-ahead', sandbox: {} });
  });

  it.each<[Permissions, boolean]>([
    [{ level: 'read-only', sandbox: {} }, true],
    [{ level: 'read-only', sandbox: {} }, false],
    [{ level: 'go-ahead', sandbox: { sandbox: false, docker: true } }, true],
    [{ level: 'ask', sandbox: { sandbox: false } }, true],
    [{ level: 'go-ahead', sandbox: { readableKeys: true } }, true],
    [{ level: 'ask', sandbox: { pushing: false } }, false],
  ])('names no choice for %j, and going on keeps it', (before, isProtected) => {
    expect(freedomOf(before, isProtected)).toBe('written');
    expect(permissionsFor('written', FIRST, before, isProtected)).toBe(before);
  });

  it('keeps nothing that lets an agent out when a person then chooses the switches', () => {
    const before: Permissions = { level: 'read-only', sandbox: { sandbox: false, readableKeys: true, gitSettings: true, internet: ['example.com'] } };
    expect(permissionsFor('own', FIRST, before, true)).toEqual({ level: 'ask', sandbox: { internet: ['example.com'] } });
    expect(writtenText(before)).toBe('level read-only, sandbox off, readableKeys on, gitSettings on, internet example.com');
  });

  it('leaves the choice the profile already is as it was written', () => {
    const before: Permissions = { level: 'go-ahead', sandbox: { sandbox: false } };
    expect(permissionsFor('none', FIRST, before, false)).toBe(before);
  });
});
