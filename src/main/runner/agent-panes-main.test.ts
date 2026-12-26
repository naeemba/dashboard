import { expect, it } from 'vitest';
import { settled, wired } from './agent-panes-fixture';

const API = '/work/api';
const main = { projectPath: API, index: 0, directory: API, session: 'old' };
const message = { order: 1, time: '', kind: 'event' as const, session: 'theirs', record: { kind: 'message' as const, id: '1', who: 'person' as const, content: [{ type: 'text' as const, text: 'Hi' }] } };

it('starts a page\'s main in the project\'s folder, under the page\'s slot', async () => {
  const { panes, told, kept } = wired();
  panes.openMain(2, API, 'other');
  await settled();
  expect(told).toEqual(['open s1']);
  expect(kept()).toMatchObject([{ projectPath: API, index: 0, directory: API }]);
  expect(panes.addressOf(2)).toEqual({ project: API, place: 0 });
  expect(panes.directoryOf(2)).toBe(API);
});

it('brings the main back on its session after a restart, apart from the workers', async () => {
  const { panes, told, heard, lines } = wired({ kept: [main, { ...main, index: 3, session: 'worker' }], sessions: { old: { state: 'idle', agentSession: 'theirs' } } });
  lines.push(message);
  expect(panes.comeBack(2, API)).toMatchObject([{ index: 3 }]);
  expect(panes.has('2:0')).toBe(false);
  panes.openMain(2, API, 'another by now');
  await settled();
  expect(panes.sessionIn('2:0')).toBe('old');
  expect(told).toEqual([]);
  expect(heard).toContain('2:0 at rest');
});

it('starts anew the main that nothing was said to, when the rules name another agent for it', async () => {
  const { panes, told, kept } = wired({ kept: [main], sessions: { old: { state: 'idle', agentSession: 'theirs' } } });
  panes.openMain(2, API, 'other');
  await settled();
  expect(told).toEqual(['open s1']);
  expect(kept()).toHaveLength(1);
  // One the person picked an agent for is theirs.
  const picked = wired({ kept: [{ ...main, pick: { agent: 'mine', model: null } }], sessions: { old: { state: 'idle', agentSession: 'theirs' } } });
  picked.panes.openMain(2, API, 'other');
  expect(picked.panes.sessionIn('2:0')).toBe('old');
  expect(picked.panes.isMainUnused(2)).toBe(false);
});

it('stops the main its page closes, and has it back when the page opens again', async () => {
  const { panes, told, heard, lines, kept } = wired();
  panes.openMain(2, API, 'other');
  await settled();
  expect(panes.isMainUnused(2)).toBe(true);
  lines.push(message);
  expect(panes.isMainUnused(2)).toBe(false);
  void panes.send('2:0', []);
  panes.leaveMain(2);
  await settled();
  expect(told).toContain('stop s1');
  expect(heard).toContain('2:0 at rest anew');
  expect(panes.has('2:0')).toBe(false);
  expect(panes.keeps('s1')).toBe(true);
  expect(kept()).toMatchObject([{ session: 's1', isAtWork: false }]);
  panes.openMain(5, API, 'other');
  expect(panes.sessionIn('5:0')).toBe('s1');
  // A page with a main of another kind has none to stop.
  const before = told.length;
  panes.leaveMain(9);
  expect(told).toHaveLength(before);
});

it('has no conversation to go back to after a new one was asked for', async () => {
  const { panes, told, lines } = wired();
  panes.openMain(2, API, 'other');
  await settled();
  lines.push(message);
  panes.leaveMain(2, true);
  panes.openMain(2, API, 'other');
  expect(panes.sessionIn('2:0')).not.toBe('s1');
  panes.leaveMain(2);
  panes.openMain(2, API, 'other', true);
  await settled();
  expect(told.at(-1)).toBe('open s3');
});
