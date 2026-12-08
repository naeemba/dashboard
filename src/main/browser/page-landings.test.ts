import { describe, expect, it } from 'vitest';
import { pageLandings } from './page-landings';
import type { LoadFailure } from './page-loaded';

const REFUSED: LoadFailure = { url: 'http://localhost:5173/app', reason: 'connection refused' };

// A load the test ends when it says.
function pending() {
  let end: (failure: LoadFailure | null) => void = () => undefined;
  const load = new Promise<LoadFailure | null>((resolve) => { end = resolve; });
  return { load, end };
}

describe('pageLandings', () => {
  it('says no failure while the load is on its way, and the failure once it comes', async () => {
    const landings = pageLandings();
    const first = pending();
    landings.land(9, first.load);
    expect(landings.failure(9)).toBeNull();
    first.end(REFUSED);
    await expect(landings.landing(9)).resolves.toEqual(REFUSED);
    expect(landings.failure(9)).toEqual(REFUSED);
  });

  it('records nothing for a landing a newer one replaced before it ended', async () => {
    const landings = pageLandings();
    const older = pending();
    landings.land(9, older.load);
    landings.land(9, Promise.resolve(null));
    await landings.landing(9);
    older.end(REFUSED);
    await older.load;
    await Promise.resolve();
    expect(landings.failure(9)).toBeNull();
  });

  it('records nothing for a forgotten landing, and settles at once with none', async () => {
    const landings = pageLandings();
    const first = pending();
    landings.land(9, first.load);
    landings.forget(9);
    first.end(REFUSED);
    await first.load;
    await Promise.resolve();
    expect(landings.failure(9)).toBeNull();
    await expect(landings.landing(9)).resolves.toBeNull();
  });
});
