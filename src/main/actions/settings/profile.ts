import { isRecord } from '../../../shared/app/is-record';
import type { ProfileChange } from '../../../shared/welcome/welcome';
import type { Refused } from '../../../shared/app/bridge';
import { readChoices } from '../../agents/profiles/profile';
import { action, isRefused } from '../action';
import { trimmedTextOrNull } from '../input';

// The welcome screen's agent, model and permissions, as the profile every start without a rule of its own
// uses. Only the named fields change; the port writes every other line of settings.json back as it was.

export type SettingsProfilePorts = {
  // The ids an agent may have.
  agents: readonly string[];
  // Those of `agents` that cannot be written without a model.
  needModel: readonly string[];
  writeFile(change: ProfileChange): Refused | undefined;
};

export const settingsProfile = action<SettingsProfilePorts, ProfileChange, { output: string }>('settings.profile', {
  words: [],
  input({ agent, model, permissions }) {
    const change: ProfileChange = {};
    if (agent !== undefined) {
      const id = trimmedTextOrNull(agent);
      if (id === null) return { refused: 'No agent was named' };
      Object.assign(change, { agent: id, model: trimmedTextOrNull(model) });
    }
    if (permissions !== undefined) {
      const read = readPermissions(permissions);
      if (isRefused(read)) return read;
      change.permissions = read;
    }
    return change;
  },
  async run({ agents, needModel, writeFile }, change) {
    const { agent } = change;
    if (agent !== undefined && !agents.includes(agent)) return { refused: `There is no agent ${agent}` };
    if (agent !== undefined && needModel.includes(agent) && !change.model) return { refused: `Choose a model for ${agent}: without one it sends your code to a service you did not choose` };
    return writeFile(change) ?? { output: 'the profile is in settings.json' };
  },
});

// Read by the reader every start has, so the file never gets what it would not take.
function readPermissions(raw: unknown): ProfileChange['permissions'] | Refused {
  if (!isRecord(raw)) return { refused: 'The permissions did not read' };
  const { level, sandbox } = raw;
  const { profiles, mistakes } = readChoices('the choice', { profiles: { chosen: { agent: 'any', level, sandbox } }, rules: {} });
  const read = profiles.get('chosen');
  return read === undefined ? { refused: mistakes.join('\n') } : { level: read.level, sandbox: read.sandbox };
}
