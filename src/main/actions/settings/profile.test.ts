import { describe, expect, it } from 'vitest';
import type { ProfileChange } from '../../../shared/welcome/welcome';
import { bind } from '../action';
import { settingsProfile } from './profile';

describe('settings.profile', () => {
  it('writes the agent, its model and the permissions, and nothing it could not read', async () => {
    const written: ProfileChange[] = [];
    const profile = bind(settingsProfile, { agents: [{ id: 'one', needsModel: false }, { id: 'two', needsModel: true }], writeFile: (change) => { written.push(change); return undefined; } });
    for (const good of [{ agent: 'one' }, { agent: 'two', model: 'a/b' }, { permissions: { level: 'ask', sandbox: { docker: true } } }]) {
      expect(await profile.call(good)).toEqual({ output: 'the profile is in settings.json' });
    }
    expect(written).toEqual([{ agent: 'one' }, { agent: 'two', model: 'a/b' }, { permissions: { level: 'ask', sandbox: { docker: true } } }]);
    for (const bad of [
      { agent: '' }, { agent: 'three' }, { agent: 'two' }, { permissions: 'all' }, { permissions: { level: 'any', sandbox: {} } }, { permissions: { level: 'ask', sandbox: { windows: true } } },
    ]) expect(await profile.call(bad), JSON.stringify(bad)).toHaveProperty('refused');
    expect(written).toHaveLength(3);
  });

  it('answers the refusal of the file', async () => {
    const profile = bind(settingsProfile, { agents: [{ id: 'one', needsModel: false }], writeFile: () => ({ refused: 'not written' }) });
    expect(await profile.call({ agent: 'one' })).toEqual({ refused: 'not written' });
  });
});
