import { describe, expect, it } from 'vitest';
import { settled, wired } from './agent-panes-fixture';

describe('a pane whose chat goes on with another agent', () => {
  it('hands on what a chat on another agent needs, and not in the middle of a turn', async () => {
    const opened: unknown[] = [];
    const { panes, known, told, kept } = wired({ open: async (input) => { opened.push(input); return { output: '' }; } });
    const pick = { agent: 'other', model: 'large' };
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    expect(panes.goOnFrom('2:3')).toEqual({ refused: expect.stringContaining('at work') as string });
    known.set('s1', { state: 'idle', agentSession: 'theirs' });
    expect(panes.goOnFrom('2:3')).toEqual({ projectPath: '/work/api', directory: '/work/api', from: 's1' });
    expect(panes.goOnFrom('2:9')).toHaveProperty('refused');
    panes.start('2:4', '/work/api', '/work/api', undefined, { pick, from: 's1' });
    expect(await panes.read('2:4')).toMatchObject({ agent: 'other' });
    await settled();
    expect(opened.at(-1)).toEqual({ folder: '/work/api', session: 's2', pick, from: 's1' });
    expect(kept()).toMatchObject([{ index: 3 }, { index: 4, pick, from: 's1' }]);
    // The one before was neither stopped nor told anything.
    expect(told).toEqual(['open s1', 'open s2']);
  });

  it('puts a chat nothing was said in on another agent, and /new back on what the settings say', async () => {
    const opened: unknown[] = [];
    const { panes } = wired({ open: async (input) => { opened.push(input); return { output: '' }; } });
    const pick = { agent: 'other', model: 'large' };
    panes.start('2:3', '/work/api', '/work/api', undefined, { pick: { agent: 'one', model: null }, from: 's0' });
    await settled();
    expect(panes.startAgain('2:3', pick)).toBeNull();
    await settled();
    expect(opened.at(-1)).toEqual({ folder: '/work/api', session: 's2', pick, from: 's0' });
    expect(panes.startAgain('2:3')).toBeNull();
    await settled();
    expect(opened.at(-1)).toEqual({ folder: '/work/api', session: 's3' });
  });
});
