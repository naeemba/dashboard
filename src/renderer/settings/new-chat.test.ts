import { expect, it } from 'vitest';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { defaultSettings } from '../../shared/settings/settings';
import { newChatNote, newChatValue } from './new-chat';
import { shownValue } from './settings-rows';
import { rowsOf, settingsSections } from './settings-sections';

const PROFILE = { agent: 'two', model: 'host/big', level: 'ask' as const, sandbox: {} };
const agents = [{ id: 'two', name: 'Two' }] as WelcomeAgent[];

it('names the agent and the model of a new chat, or that nothing was chosen', () => {
  expect(newChatValue({ agents, profile: PROFILE })).toBe('Two, host/big');
  expect(newChatValue({ agents: [], profile: { ...PROFILE, model: null } })).toBe('two, its own model');
  const shown = (value: string) => rowsOf(settingsSections(defaultSettings(false), 'linux', value)).filter(({ kind }) => kind === 'new-chat').map(shownValue);
  expect([shown(newChatValue(null)), shown(newChatValue({ agents, profile: PROFILE }))]).toEqual([['the first one that is ready'], ['Two, host/big']]);
});

it('says when a rule for main keeps the choice from counting', () => {
  expect(newChatNote(['main'])).toContain('rule for main');
  expect(newChatNote(['worker'])).toContain('next chat');
});
