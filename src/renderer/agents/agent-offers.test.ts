import { describe, expect, it } from 'vitest';
import { settingOf, type AgentAbilities, type SessionOption } from '../../shared/agents/agent-record';
import { agentLacks, agentMeters, choiceRows, imageRefusal, namedChoice, nextChoice, ownCommands } from './agent-offers';

const ABILITIES: AgentAbilities = { resume: true, replay: true, messageDuringTurn: false, close: true, images: true, instructions: true, fork: false, quota: false, signInState: false };
const MODELS: SessionOption = {
  id: 'm', name: 'Model', category: 'model', type: 'choice', value: 'small',
  choices: [{ value: 'large', name: 'Large', description: 'Slow' }, { value: 'small', name: 'Small' }],
};
const EFFORTS: SessionOption = { id: 'e', name: 'Effort', category: 'thought_level', type: 'choice', value: 'gone', choices: [{ value: 'low', name: 'Low' }] };
const MODE: SessionOption = { id: 'x', name: 'Mode', category: 'mode', type: 'choice', value: 'ask', choices: [{ value: 'ask', name: 'Ask' }] };

function model() {
  const option = settingOf([MODE, MODELS], 'model');
  if (option === undefined) throw new Error('No model');
  return option;
}

describe('what an agent offers', () => {
  it('has the images and the model key only when the agent said it has them', () => {
    const all = agentLacks({ abilities: ABILITIES, options: [MODELS] });
    expect(all.has('attachments') || all.has('model')).toBe(false);
    expect(all.has('context')).toBe(true);
    expect(all.has('interrupt')).toBe(false);
    const bare = agentLacks({ abilities: null, options: [MODE] });
    expect(bare.has('attachments') && bare.has('model')).toBe(true);
  });

  it('has the workers popup and its withdraw key whatever the agent said', () => {
    const bare = agentLacks({ abilities: null, options: [] });
    expect(bare.has('workers') || bare.has('workers-withdraw')).toBe(false);
  });

  it('refuses an image for an agent that takes none, and says so when it is not known yet', () => {
    expect(imageRefusal(ABILITIES)).toBeNull();
    expect(imageRefusal({ ...ABILITIES, images: false })).toBe('This agent takes no images.');
    expect(imageRefusal(null)).toContain('once it has started');
  });

  it('lists the commands for the settings there are', () => {
    // The model's goes to another agent too, so it is there for one with no models.
    expect(ownCommands([MODE]).map(({ name }) => name)).toEqual(['diff', 'copy', 'export', 'model']);
    expect(ownCommands([MODELS, EFFORTS]).map(({ name }) => name)).toEqual(['diff', 'copy', 'export', 'model', 'effort']);
  });
});

describe('a setting the agent has choices for', () => {
  it('marks the one it is on, finds one by either name, and walks round', () => {
    expect(choiceRows(model(), '').map(({ name, detail }) => [name, detail])).toEqual([['Large', 'Slow'], ['● Small', '']]);
    expect(namedChoice(model(), 'LARGE')?.value).toBe('large');
    expect(namedChoice(model(), 'medium')).toBeUndefined();
    expect(nextChoice(model())?.value).toBe('large');
    expect(nextChoice({ ...model(), value: 'large' })?.value).toBe('small');
  });
});

describe('the meters', () => {
  it('are those the agent gave numbers for', () => {
    expect(agentMeters({ usage: { used: null, size: null }, limits: [] })).toEqual([]);
    expect(agentMeters({ usage: { used: 10, size: 0 }, limits: [{ id: 'credits', meters: [{ id: 'left', remaining: 3 }] }] })).toEqual([]);
    const meters = agentMeters({ usage: { used: 150_000, size: 200_000 }, limits: [{ id: 'plan', label: 'Plan', meters: [{ id: '5h', label: '5h', usedPercent: 95 }, { id: 'all', usedPercent: 5 }] }] });
    expect(meters.map(({ label, percentage, tone }) => [label, percentage, tone])).toEqual([['context', 75, 'yellow'], ['5h', 95, 'red'], ['Plan', 5, 'green']]);
  });
});
