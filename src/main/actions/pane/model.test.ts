import type { ModelInfo } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';
import type { ChatPreferences } from '../../../shared/app/bridge';
import { bind } from '../action';
import { NO_PANE } from '../input';
import { paneModel, type PaneModelPorts } from './model';

const MODELS: ModelInfo[] = ['default', 'opus', 'sonnet'].map((value) => ({ value, displayName: value.toUpperCase(), description: '' }));

// Pane 2:1 is a screen with a session running, 2:2 a shell, 2:3 Claude Code in its terminal, 2:4 a
// screen whose session is not running, 2:5 an agent of the runner's.
function panes(overrides: Partial<PaneModelPorts> = {}) {
  const typed: string[] = [];
  const configured: ChatPreferences[] = [];
  const runsOn = new Map<string, string | null>();
  const model = bind(paneModel, {
    screenIn: (id) => id === '2:1' || id === '2:4',
    agentIn: (id) => id !== '2:2',
    chooseModel: async (id, name) => (id !== '2:5' ? undefined : name === 'small' ? { output: '' } : { refused: `no ${name}` }),
    prompt: (id, text) => { typed.push(`${id} ${text}`); return null; },
    screenModels: (id) => (id === '2:1' ? Promise.resolve(MODELS) : undefined),
    mainModels: () => Promise.resolve(MODELS),
    configureScreen: async (_id, change) => { configured.push(change); },
    runsOn: (id, name) => { runsOn.set(id, name); },
    ...overrides,
  });
  return { model, typed, configured, runsOn };
}

describe('pane.model', () => {
  it('moves a screen\'s session the way its own /model does, and pane list shows it', async () => {
    const { model, typed, configured, runsOn } = panes();
    expect(await model.call({ id: '2:1', name: 'Opus' })).toEqual({ output: '2:1 runs on opus now' });
    expect(configured).toEqual([{ model: 'opus' }]);
    expect(runsOn.get('2:1')).toBe('opus');
    expect(typed).toEqual([]);
  });

  it('puts a screen back on the default model', async () => {
    const { model, configured, runsOn } = panes();
    expect(await model.call({ id: '2:1', name: 'default' })).toEqual({ output: '2:1 runs on the default model now' });
    expect(configured).toEqual([{ model: null }]);
    expect(runsOn.get('2:1')).toBeNull();
  });

  it('refuses a model the screen\'s session does not offer, or a screen with no session running', async () => {
    const { model, configured, runsOn } = panes();
    expect(await model.call({ id: '2:1', name: 'opsu' })).toEqual({ refused: 'Claude has no model named opsu: default, opus, sonnet' });
    expect(await model.call({ id: '2:4', name: 'opus' })).toEqual({ refused: '2:4 has no session running to switch: send it its next prompt first' });
    expect(configured).toEqual([]);
    expect(runsOn.size).toBe(0);
  });

  it('types /model on its own line into Claude Code in a terminal, checked against main\'s models, and refuses a shell', async () => {
    const { model, typed, runsOn } = panes();
    expect(await model.call({ id: '2:3', name: 'Opus' })).toEqual({ output: 'typed /model opus into 2:3' });
    expect(runsOn.get('2:3')).toBe('opus');
    expect(await model.call({ id: '2:3', name: 'opsu' })).toEqual({ refused: 'Claude has no model named opsu: default, opus, sonnet' });
    expect(await model.call({ id: '2:3', name: 'default' })).toEqual({ output: 'typed /model default into 2:3' });
    expect(runsOn.get('2:3')).toBeNull();
    expect(typed).toEqual(['2:3 /model opus', '2:3 /model default']);
    expect(await model.call({ id: '2:2', name: 'opus' })).toEqual({ refused: 'no Claude runs in 2:2' });
  });

  it('asks an agent of the runner\'s for the model by its own name, and types nothing', async () => {
    const { model, typed, runsOn } = panes();
    expect(await model.call({ id: '2:5', name: 'small' })).toEqual({ output: '2:5 runs on small now' });
    expect(await model.call({ id: '2:5', name: 'opus' })).toEqual({ refused: 'no opus' });
    expect(runsOn.get('2:5')).toBe('small');
    expect(typed).toEqual([]);
  });

  it('types the name unchecked when main has no session to read models from, and names no model for the pane', async () => {
    const { model, typed, runsOn } = panes({ mainModels: () => undefined });
    expect(await model.call({ id: '2:3', name: 'opsu' })).toEqual({ output: 'typed /model opsu into 2:3' });
    expect(typed).toEqual(['2:3 /model opsu']);
    expect(runsOn.get('2:3')).toBeNull();
  });

  it('refuses a terminal whose session is being replaced, and no name or pane', async () => {
    const { model, runsOn } = panes({ prompt: () => 'nothing typed into 2:3: a review is starting' });
    expect(await model.call({ id: '2:3', name: 'opus' })).toEqual({ refused: 'nothing typed into 2:3: a review is starting' });
    expect(runsOn.size).toBe(0);
    expect(await model.call({ id: '2:3', name: ' ' })).toEqual({ refused: 'pane model needs the model\'s name or alias' });
    expect(await model.call({ id: '', name: 'opus' })).toEqual(NO_PANE);
  });
});
