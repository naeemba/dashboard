import { describe, expect, it } from 'vitest';
import { channels } from './channels';
import { PROJECT_MODES } from '../../shared/keys/modes';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { sessionStore } from './session-store';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { testState } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';

const layout = { pages: [{ path: '/code/api', mode: PROJECT_MODES[0], focused: 0, names: [null] }], activeIndex: 0 };

function store() {
  const kept = testState().value('layout');
  const table = channels();
  const sessions = sessionStore(table, kept, (projectPath) => (projectPath === '/code/api' ? 2 : -1), () => undefined, () => undefined);
  return { table, kept, sessions };
}

describe('session:write', () => {
  it("saves nothing for another screen's layout", () => {
    const { table, kept } = store();
    table.dispatch('couch', 'session:write', [layout]);
    expect(kept.read()).toBeUndefined();
  });

  it("saves the host window's layout, which the next launch puts back", async () => {
    const { table, kept } = store();
    table.dispatch(LOCAL_SCREEN, 'session:write', [layout]);
    const next = channels();
    sessionStore(next, kept, () => -1, () => undefined, () => undefined);
    expect(await next.invoke(LOCAL_SCREEN, 'session:read', [])).toMatchObject({ pages: [{ path: '/code/api', focused: 0 }], activeIndex: 0 });
  });
});

// The first sweep places the sessions before the window has sent its layout. An empty one saved then would
// bring a crash in the first seconds back with no projects.
it('leaves the saved layout alone until the window has sent one', () => {
  const kept = testState().value('layout');
  kept.write(layout);
  const sessions = sessionStore(channels(), kept, () => -1, () => undefined, () => undefined);
  sessions.placed({ byPane: new Map(), takenAt: 0 });
  expect(kept.read()).toEqual(layout);
});

describe('session:read', () => {
  it("answers the host window's latest layout, which another screen's never replaces", async () => {
    const { table } = store();
    expect(await table.invoke(LOCAL_SCREEN, 'session:read', [])).toEqual({ pages: [], activeIndex: 0, manager: [] });
    table.dispatch(LOCAL_SCREEN, 'session:write', [layout]);
    table.dispatch('couch', 'session:write', [{ pages: [], activeIndex: 0 }]);
    expect(await table.invoke(LOCAL_SCREEN, 'session:read', [])).toEqual(layout);
  });
});

// The manager's restore asks by its folder, the one its panes run in.
describe('the manager\'s workers', () => {
  it('are owed to the manager\'s folder after a restart', () => {
    const directory = temporaryFolder('session-store-');
    const kept = testState().value('layout');
    const conversation = { session: 'ccaaf965-c864-48db-8044-30bf27d93087', directory, dispatched: true, dispatcher: MANAGER_FOLDER };
    kept.write({ pages: [], activeIndex: 0, manager: [null, conversation] });
    const sessions = sessionStore(channels(), kept, () => -1, () => undefined, () => undefined);
    expect(sessions.owedResumes(MANAGER_FOLDER)).toEqual([1]);
    expect(sessions.takeResume(MANAGER_FOLDER, 1, `${MANAGER_SLOT}:1`)).toEqual(conversation);
  });
});

describe('hasKeyboard', () => {
  it("is the pane each page of every screen's layout has the keyboard on, and none before a layout", () => {
    const { table, sessions } = store();
    expect(sessions.hasKeyboard('2:3')).toBe(false);
    table.dispatch(LOCAL_SCREEN, 'session:write', [{ ...layout, pages: [{ ...layout.pages[0], focused: 3 }] }]);
    expect(sessions.hasKeyboard('2:3')).toBe(true);
    expect(sessions.hasKeyboard('2:1')).toBe(false);
    table.dispatch('couch', 'session:write', [{ ...layout, pages: [{ ...layout.pages[0], focused: 1 }] }]);
    expect(sessions.hasKeyboard('2:1')).toBe(true);
    expect(sessions.hasKeyboard('2:3')).toBe(true);
  });

  it('is no longer the pane of a couch that left', () => {
    const { table, sessions } = store();
    table.dispatch('couch', 'session:write', [{ ...layout, pages: [{ ...layout.pages[0], focused: 1 }] }]);
    sessions.forgetScreen('couch');
    expect(sessions.hasKeyboard('2:1')).toBe(false);
  });

  it('is every manager pane, which no layout names', () => {
    const { sessions } = store();
    expect(sessions.hasKeyboard(`${MANAGER_SLOT}:2`)).toBe(true);
  });
});
