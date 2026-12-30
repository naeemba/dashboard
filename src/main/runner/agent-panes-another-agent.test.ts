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

  it('opens a worker on the agent that was named for its work, over a restart too', async () => {
    const opened: unknown[] = [];
    const { panes, kept } = wired({ open: async (input) => { opened.push(input); return { output: '' }; } });
    const pick = { agent: 'other', model: 'large' };
    panes.start('2:3', '/work/api', '/work/api', { prompt: 'Check it', dispatcherPath: '/work/api', taskName: null, pick });
    await settled();
    expect(opened).toEqual([{ folder: '/work/api', session: 's1', isWorker: true, pick }]);
    expect(kept()).toMatchObject([{ index: 3, pick }]);
  });

  it('puts a chat nothing was said in on another agent, and /new back on what the settings say', async () => {
    const opened: unknown[] = [];
    const { panes, lines } = wired({ open: async (input) => { opened.push(input); return { output: '' }; } });
    const pick = { agent: 'other', model: 'large' };
    panes.start('2:3', '/work/api', '/work/api', undefined, { pick: { agent: 'one', model: null }, from: 's0' });
    await settled();
    lines.push({ order: 1, time: '', kind: 'event', session: 'theirs', record: { kind: 'notice', severity: 'info', title: 'This chat goes on' } });
    expect(panes.pickAgent('2:3', pick)).toBeNull();
    await settled();
    expect(opened.at(-1)).toEqual({ folder: '/work/api', session: 's2', pick, from: 's0' });
    expect(panes.startAgain('2:3')).toBeNull();
    await settled();
    expect(opened.at(-1)).toEqual({ folder: '/work/api', session: 's3' });
  });

  it('starts on the agent picked after a restart too, with the chat it goes on from', async () => {
    const pane = { projectPath: '/work/api', index: 3, directory: '/work/api', session: 'old', pick: { agent: 'other', model: 'large' }, from: 's1' };
    const opened: unknown[] = [];
    const { panes } = wired({ kept: [pane], open: async (input) => { opened.push(input); return { output: '' }; } });
    panes.comeBack(2, '/work/api');
    expect(await panes.send('2:3', [])).toBeNull();
    expect(opened).toEqual([{ folder: '/work/api', session: expect.any(String) as string, pick: pane.pick, from: 's1' }]);
    // One whose pick cannot be read is no pane, rather than one on some other agent.
    expect(wired({ kept: [{ ...pane, pick: { agent: 3 } }] }).panes.comeBack(2, '/work/api')).toEqual([]);
    expect(wired({ kept: [{ ...pane, from: 3 }] }).panes.comeBack(2, '/work/api')).toEqual([]);
  });

  it('leaves a chat that has begun as it is, and one at work', async () => {
    const { panes, known, lines, told } = wired();
    const pick = { agent: 'other', model: 'large' };
    panes.start('2:3', '/work/api', '/work/api');
    await settled();
    lines.push({ order: 1, time: '', kind: 'event', session: 'theirs', record: { kind: 'message', id: '1', who: 'person', content: [{ type: 'text', text: 'Hi' }] } });
    expect(panes.pickAgent('2:3', pick)).toEqual({ isBegun: true });
    known.set('s1', { state: 'running', agentSession: 'theirs' });
    expect(panes.pickAgent('2:3', pick)).toHaveProperty('refused');
    expect(panes.pickAgent('2:9', pick)).toHaveProperty('refused');
    expect(told).toEqual(['open s1']);
  });
});
