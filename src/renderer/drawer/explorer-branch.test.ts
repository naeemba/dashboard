import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardBridge } from '../../shared/app/bridge';
import type { BranchChanges, BranchPullRequest, ExplorerPlace } from '../../shared/drawer/changes';
import { searchOverlay } from '../app/overlay';

vi.mock('../app/overlay', () => ({ searchOverlay: vi.fn() }));
vi.mock('./comment-store', () => ({ diffComments: { all: () => [], onChange: () => () => undefined } }));

const { explorerBranch } = await import('./explorer-branch');

const PLACES: ExplorerPlace[] = [
  { path: '/p', branch: 'main', checkout: true, panes: [] }, { path: '/w', branch: 'fix', panes: ['0:2'] }, { path: '/x', branch: 'other', panes: [] },
];
const on = (branch: string): BranchChanges => ({ branch, base: 'origin/main', files: [] });
const settled = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

// Main as the test sets it: what each folder is on, and the answers a test holds back.
function explorer() {
  const main = { places: PLACES, changes: { '/p': on('main'), '/w': on('fix'), '/x': on('other') } as Record<string, BranchChanges> };
  const said: string[] = [];
  let moves = 0;
  let reads = 0;
  const bridge = {
    explorerPlaces: vi.fn(async () => main.places),
    readChanges: vi.fn(async (root: string): Promise<BranchChanges | null> => main.changes[root]),
    branchPull: vi.fn(async (_root: string, branch: string): Promise<BranchPullRequest | null> => ({ number: 7, url: branch, status: null })),
    hasCode: async () => false,
  };
  const branch = explorerBranch({
    bridge: bridge as unknown as DashboardBridge, report: (message) => said.push(message), changed: () => undefined, moved: () => { moves += 1; },
    read: () => { reads += 1; },
  });
  return { branch, bridge, main, said, moves: () => moves, reads: () => reads };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('document', { hidden: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('explorerBranch', () => {
  it('goes to the folder a pane stands in, the checkout too, where focusing one there would not', async () => {
    const { branch, main } = explorer();
    main.places = PLACES.map((place) => (place.checkout ? { ...place, panes: ['0:3'] } : place));
    branch.open('/p', '0:2');
    await settled();
    branch.focused('0:3');
    await settled();
    expect([branch.root(), branch.folderOf('0:3'), branch.folderOf('0:9')]).toEqual(['/w', '/p', undefined]);
    branch.goTo('0:3');
    await settled();
    expect(branch.root()).toBe('/p');
    branch.goTo('0:9');
    await settled();
    expect(branch.root()).toBe('/p');
  });

  it('asks git again at once, the answer on its way dropped', async () => {
    const { branch, bridge, main } = explorer();
    branch.open('/p', '0:2');
    await settled();
    let late: (changes: BranchChanges) => void = () => undefined;
    bridge.readChanges.mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }));
    await vi.advanceTimersByTimeAsync(10_000);
    main.changes['/w'] = on('new');
    branch.again();
    await settled();
    late(on('old'));
    await settled();
    expect(branch.view().changes?.branch).toBe('new');
  });

  it('drops an answer about a folder already left', async () => {
    const { branch, bridge } = explorer();
    let answer: (changes: BranchChanges) => void = () => undefined;
    bridge.readChanges.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
    branch.open('/p', '0:0');
    branch.focused('0:2');
    await settled();
    answer(on('main'));
    await settled();
    expect([branch.root(), branch.view().changes?.branch]).toEqual(['/w', 'fix']);
  });

  it('drops the pull request of the branch a folder was switched from before the forge answers', async () => {
    const { branch, bridge, main } = explorer();
    branch.open('/p', '0:2');
    await settled();
    expect(branch.view().pull?.url).toBe('fix');
    bridge.branchPull.mockImplementation(() => new Promise(() => undefined));
    main.changes['/w'] = on('next');
    await vi.advanceTimersByTimeAsync(10_000);
    expect([branch.view().changes?.branch, branch.view().pull]).toEqual(['next', null]);
  });

  it('stands in a folder it is sent to until another pane is focused, and says each answer git gives', async () => {
    const { branch, moves, reads } = explorer();
    branch.choose('/x');
    expect([branch.root(), moves()]).toEqual(['', 0]);
    branch.open('/p', '0:2');
    await settled();
    branch.choose('/x');
    await settled();
    expect([branch.root(), branch.view().changes?.branch, moves()]).toEqual(['/x', 'other', 2]);
    const answered = reads();
    await vi.advanceTimersByTimeAsync(10_000);
    expect([reads(), branch.root()]).toEqual([answered + 1, '/x']);
    branch.focused('0:0');
    branch.focused('0:2');
    await settled();
    expect(branch.root()).toBe('/w');
  });

  it('says a failed read once, not again on every tick', async () => {
    const { branch, bridge, said } = explorer();
    bridge.readChanges.mockRejectedValue(new Error('git is busy'));
    branch.open('/p', '0:0');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(bridge.readChanges.mock.calls.length).toBeGreaterThan(2);
    expect(said).toEqual([expect.stringContaining('git is busy')]);
  });

  it('comes back to the folder last shown, a worker\'s after main took the focus, or one picked', async () => {
    const { branch } = explorer();
    branch.open('/p', '0:2');
    await settled();
    branch.focused('0:0');
    await settled();
    branch.close();
    branch.open('/p', '0:0');
    await settled();
    expect(branch.root()).toBe('/w');
    vi.mocked(searchOverlay).mockResolvedValueOnce('/x');
    await branch.pick();
    branch.close();
    branch.open('/p', '0:0');
    expect(branch.root()).toBe('/x');
    // Another worker focused ends the pick: main focused after it stays on that worker's.
    branch.focused('0:2');
    await settled();
    branch.focused('0:0');
    await settled();
    branch.close();
    branch.open('/p', '0:0');
    expect(branch.root()).toBe('/w');
  });

  it('goes to the checkout once the worktree it shows is removed', async () => {
    const { branch, main, moves } = explorer();
    branch.open('/p', '0:2');
    await settled();
    const before = moves();
    main.places = PLACES.slice(0, 1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect([branch.root(), moves() - before]).toEqual(['/p', 1]);
  });

  it('lists a worktree made since the folders were last read', async () => {
    const { branch, main } = explorer();
    branch.open('/p', '0:0');
    await settled();
    main.places = [...PLACES, { path: '/new', branch: 'new', panes: [] }];
    const listed: number[] = [];
    vi.mocked(searchOverlay).mockImplementationOnce(async ({ rows, watch }) => {
      listed.push(rows('').length);
      const stop = watch?.(() => { listed.push(rows('').length); });
      await settled();
      stop?.();
      return undefined;
    });
    await branch.pick();
    expect(listed).toEqual([3, 4]);
  });
});
