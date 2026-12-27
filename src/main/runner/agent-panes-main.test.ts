import { expect, it } from 'vitest';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { NOT_FOR_IT } from './agent-panes';
import { settled, wired } from './agent-panes-fixture';

const API = '/work/api';
const other = { agent: 'other', model: 'a' };
const main = { projectPath: API, index: 0, directory: API, session: 'old', ruled: other };
const message = { order: 1, time: '', kind: 'event' as const, session: 'theirs', record: { kind: 'message' as const, id: '1', who: 'person' as const, content: [{ type: 'text' as const, text: 'Hi' }] } };

it('starts a page\'s main in the project\'s folder, under the page\'s slot', async () => {
  const { panes, told, kept } = wired();
  panes.openMain(2, API, other);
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
  panes.openMain(2, API, other);
  await settled();
  expect(panes.sessionIn('2:0')).toBe('old');
  expect(told).toEqual([]);
  expect(heard).toContain('2:0 at rest');
});

it('starts anew the main whom the rules name another agent or model for by now, and stops the one it was', async () => {
  for (const ruled of [{ ...other, agent: 'mine' }, { ...other, model: 'b' }]) {
    const { panes, rules, told, kept, lines } = wired({ kept: [main], sessions: { old: { state: 'running', agentSession: 'theirs' } } });
    rules.main = ruled;
    lines.push(message);
    panes.openMain(2, API, ruled);
    await settled();
    expect(told).toEqual(['stop old', 'open s1']);
    expect(kept()).toMatchObject([{ session: 's1', ruled }]);
    expect(kept()).toHaveLength(1);
  }
  // One the person picked an agent for is theirs.
  const picked = wired({ kept: [{ ...main, pick: { agent: 'mine', model: null } }], sessions: { old: { state: 'idle', agentSession: 'theirs' } } });
  picked.panes.openMain(2, API, { ...other, model: 'b' });
  expect(picked.panes.sessionIn('2:0')).toBe('old');
  expect(picked.panes.isMainUnused(2)).toBe(false);
});

it('stops a kept main still at work when its page opens on a Claude screen, and has it back later', async () => {
  const { panes, told, kept, lines } = wired({ kept: [{ ...main, isAtWork: true }, { ...main, index: 3, session: 'worker' }], sessions: { old: { state: 'running', agentSession: 'theirs' } } });
  lines.push(message);
  panes.stopKeptMain(API);
  await settled();
  expect(told).toEqual(['stop old']);
  expect(kept()).toMatchObject([{ session: 'old', isAtWork: false }, { session: 'worker' }]);
  panes.openMain(2, API, other);
  expect(panes.sessionIn('2:0')).toBe('old');
});

it('goes by whom the rules named as its last conversation began', async () => {
  const { panes, rules, lines } = wired();
  const later = { ...other, model: 'b' };
  panes.openMain(2, API, other);
  await settled();
  rules.main = later;
  panes.startAgain('2:0');
  await settled();
  lines.push(message);
  panes.leaveMain(2);
  panes.openMain(2, API, later);
  expect(panes.sessionIn('2:0')).toBe('s2');
});

it('keeps the conversation a message began on the model that its refused start asked for', async () => {
  const unnamed = { ...other, model: null };
  const refusals = ['name a model'];
  const { panes, rules, lines } = wired({ open: async () => { const refused = refusals.pop(); return refused === undefined ? { output: '' } : { refused }; } });
  rules.main = unnamed;
  panes.openMain(2, API, unnamed);
  await settled();
  rules.main = other;
  await panes.send('2:0', []);
  lines.push(message);
  expect(panes.sessionIn('2:0')).toBe('s2');
  panes.leaveMain(2);
  panes.openMain(2, API, other);
  expect(panes.sessionIn('2:0')).toBe('s2');
});

it('stops the main its page closes, and has it back when the page opens again', async () => {
  const { panes, told, heard, lines, kept } = wired();
  panes.openMain(2, API, other);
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
  panes.openMain(5, API, other);
  expect(panes.sessionIn('5:0')).toBe('s1');
  // A page with a main of another kind has none to stop.
  const before = told.length;
  panes.leaveMain(9);
  expect(told).toHaveLength(before);
});

it('has no conversation to go back to after a new one was asked for', async () => {
  const { panes, told, lines } = wired();
  panes.openMain(2, API, other);
  await settled();
  lines.push(message);
  panes.leaveMain(2, true);
  panes.openMain(2, API, other);
  expect(panes.sessionIn('2:0')).not.toBe('s1');
  panes.leaveMain(2);
  panes.openMain(2, API, other, true);
  await settled();
  expect(told.at(-1)).toBe('open s3');
});

it('starts nothing when what the rules say has a mistake, says it, and starts once it is corrected', async () => {
  const mistake = { refused: 'there is no agent nobody' };
  const { panes, rules, told, heard } = wired();
  rules.main = mistake;
  panes.openMain(2, API, mistake);
  await settled();
  expect(await panes.read('2:0')).toMatchObject({ refused: mistake.refused, isOpening: false, lines: [] });
  expect(await panes.send('2:0', [])).toEqual(mistake);
  expect(panes.tell('2:0', 'worker 3 is done')).toBeInstanceOf(Promise);
  await settled();
  expect(heard.at(-1)).toBe('2:0 ended: there is no agent nobody');
  expect(told).toEqual([]);
  expect(panes.isMainUnused(2)).toBe(true);
  rules.main = other;
  expect(await panes.send('2:0', [])).toBeNull();
  expect(told).toHaveLength(2);
});

it('starts no agent nobody chose once the corrected rules leave main to its Claude screen', async () => {
  const mistake = { refused: 'there is no agent nobody' };
  const { panes, rules, told } = wired();
  rules.main = mistake;
  panes.openMain(2, API, mistake);
  await settled();
  rules.main = null;
  expect(await panes.send('2:0', [])).toEqual({ refused: expect.stringContaining('/new') as string });
  expect(await panes.tell('2:0', 'worker 3 is done')).toHaveProperty('refused');
  expect(told).toEqual([]);
});

it('starts the agent the person picked in place of a main that a mistake holds', async () => {
  const mistake = { refused: 'there is no agent nobody' };
  const { panes, rules, told, lines } = wired();
  rules.main = mistake;
  panes.openMain(2, API, mistake);
  await settled();
  expect(panes.pickAgent('2:0', { agent: 'third', model: null })).toBeNull();
  await settled();
  expect(told.at(-1)).toMatch(/^open /);
  expect(await panes.read('2:0')).toMatchObject({ refused: null });
  expect(panes.isMainUnused(2)).toBe(false);
  expect(panes.isMainBegun(2)).toBe(false);
  lines.push(message);
  expect(panes.isMainBegun(2)).toBe(true);
});

it('has the conversation back that a mistake in the rules found there, with the mistake over its box', async () => {
  const mistake = { refused: 'there is no agent nobody' };
  const { panes, rules, told, lines } = wired({ kept: [main], sessions: { old: { state: 'idle', agentSession: 'theirs' } } });
  lines.push(message);
  rules.main = mistake;
  panes.openMain(2, API, mistake);
  await settled();
  expect(await panes.read('2:0')).toMatchObject({ session: 'old', refused: mistake.refused });
  expect(await panes.send('2:0', [])).toBeNull();
  expect(await panes.read('2:0')).toMatchObject({ refused: null });
  expect(told).toEqual(['send old']);
});

it('gives no text that was let through to one session to another that may do more', async () => {
  const session = (switches: object, level = 'go-ahead') => ({ state: 'idle' as const, agentSession: 'theirs', role: 'main', level, switches: { ...FIRST_SWITCHES, ...switches } });
  const { panes, told, heard, known } = wired({ sessions: { old: session({ pushing: false }), same: session({ pushing: false }), readOnly: session({}, 'read-only') } });
  panes.openMain(2, API, other);
  await settled();
  known.set('s1', session({}) as never);
  told.length = 0;
  expect(await panes.tell('2:0', 'push it', 'old')).toEqual(NOT_FOR_IT);
  expect(await panes.tell('2:0', 'push it', 'readOnly')).toEqual(NOT_FOR_IT);
  // Nobody is told of a turn that never was, and nothing is over its box.
  expect(heard.at(-1)).toBe('2:0 over');
  expect(await panes.read('2:0')).toMatchObject({ refused: null });
  expect(told).toEqual([]);
  known.set('s1', session({ pushing: false }) as never);
  expect(await panes.tell('2:0', 'push it', 'same')).toBeNull();
  // A worker that never came up has no records, and the next one there is held to the same asker.
  expect(await panes.tell('2:0', 'go on', 'never came up')).toBeNull();
  known.set('s1', session({}) as never);
  expect(await panes.tell('2:0', 'push it', 's1')).toBeNull();
});
