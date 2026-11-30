import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIRST_PANE_PORT, LAST_PANE_PORT, PORTS_PER_PANE, panePortLeases } from './pane-ports';
import { temporaryFolder } from '../testing/temporary-folder';
import { paneKey } from '../panes/pane-host-protocol';

const tableFile = (): string => path.join(temporaryFolder('pane-ports-'), 'dashboard', 'pane-ports.json');

describe('panePortLeases', () => {
  it('leases each pane the first free range, and the same one again while it holds it', () => {
    const leases = panePortLeases(tableFile(), '/data');
    expect(leases.take('/work/app', 0)).toBe(FIRST_PANE_PORT);
    expect(leases.take('/work/app', 1)).toBe(FIRST_PANE_PORT + PORTS_PER_PANE);
    expect(leases.take('/work/app', 0)).toBe(FIRST_PANE_PORT);
  });

  it('keeps a pane\'s lease through a restart and skips it for a second copy of the app', () => {
    const file = tableFile();
    panePortLeases(file, '/data').take('/work/app', 1);
    expect(panePortLeases(file, '/data').take('/work/app', 1)).toBe(FIRST_PANE_PORT);
    expect(panePortLeases(file, '/other-data').take('/work/app', 1)).toBe(FIRST_PANE_PORT + PORTS_PER_PANE);
  });

  it('frees a closed pane\'s range for the next pane, and a closed project\'s every range', () => {
    const file = tableFile();
    const leases = panePortLeases(file, '/data');
    leases.take('/work/app', 0);
    leases.take('/work/app', 1);
    leases.take('/work/crm', 1);
    panePortLeases(file, '/other-data').take('/work/app', 1);
    leases.release('/work/app', 0);
    expect(leases.take('/work/web', 2)).toBe(FIRST_PANE_PORT);
    leases.releaseProject('/work/app');
    expect(Object.values(JSON.parse(readFileSync(file, 'utf8')) as Record<string, number>).sort())
      .toEqual([FIRST_PANE_PORT, FIRST_PANE_PORT + 2 * PORTS_PER_PANE, FIRST_PANE_PORT + 3 * PORTS_PER_PANE]);
  });

  it('answers no range when every one is held, rather than share one', () => {
    const file = tableFile();
    const leases = panePortLeases(file, '/data');
    leases.take('/work/app', 0);
    const full = JSON.parse(readFileSync(file, 'utf8')) as Record<string, number>;
    for (let first = FIRST_PANE_PORT; first + PORTS_PER_PANE - 1 <= LAST_PANE_PORT; first += PORTS_PER_PANE) full[`held ${first}`] = first;
    writeFileSync(file, JSON.stringify(full));
    expect(leases.take('/work/app', 1)).toBeNull();
    expect(leases.take('/work/app', 0)).toBe(FIRST_PANE_PORT);
  });

  it('starts an empty table when the file is missing or unreadable', () => {
    const file = tableFile();
    expect(panePortLeases(file, '/data').take('/work/app', 0)).toBe(FIRST_PANE_PORT);
    writeFileSync(file, 'not json');
    expect(panePortLeases(file, '/data').take('/work/app', 0)).toBe(FIRST_PANE_PORT);
    writeFileSync(file, 'null');
    expect(panePortLeases(file, '/data').take('/work/app', 0)).toBe(FIRST_PANE_PORT);
  });

  // The file sits beside settings.json: an owner a person wrote there is no copy's, and nothing frees it.
  it('closes a project and prunes over owners it did not write, keeping them', () => {
    const file = tableFile();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ 'held by hand': FIRST_PANE_PORT, '["/data","not a key"]': FIRST_PANE_PORT + PORTS_PER_PANE, broken: 'port' }));
    const leases = panePortLeases(file, '/data');
    expect(leases.take('/work/app', 0)).toBe(FIRST_PANE_PORT + 2 * PORTS_PER_PANE);
    leases.releaseProject('/work/app');
    leases.prune([]);
    expect(Object.values(JSON.parse(readFileSync(file, 'utf8')) as Record<string, number>).sort())
      .toEqual([FIRST_PANE_PORT, FIRST_PANE_PORT + PORTS_PER_PANE]);
  });

  it('leaves the file alone when a release frees nothing', () => {
    const file = tableFile();
    const leases = panePortLeases(file, '/data');
    leases.take('/work/app', 0);
    writeFileSync(file, `${readFileSync(file, 'utf8')} `);
    leases.release('/work/app', 1);
    expect(readFileSync(file, 'utf8').endsWith(' ')).toBe(true);
  });

  it('prunes what a crash left: this copy\'s leases with no live shell and none taken since launch', () => {
    const file = tableFile();
    const before = panePortLeases(file, '/data');
    before.take('/work/app', 0);
    before.take('/work/app', 1);
    before.take('/work/app', 2);
    panePortLeases(file, '/other-data').take('/work/app', 1);
    const relaunched = panePortLeases(file, '/data');
    relaunched.take('/work/app', 0);
    relaunched.prune([paneKey('/work/app', 1)]);
    expect(Object.values(JSON.parse(readFileSync(file, 'utf8')) as Record<string, number>).sort())
      .toEqual([FIRST_PANE_PORT, FIRST_PANE_PORT + PORTS_PER_PANE, FIRST_PANE_PORT + 3 * PORTS_PER_PANE]);
    expect(relaunched.take('/work/web', 1)).toBe(FIRST_PANE_PORT + 2 * PORTS_PER_PANE);
  });
});
