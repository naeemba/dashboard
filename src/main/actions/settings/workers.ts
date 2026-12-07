import { modelOf, type WorkerChoice } from '../../../shared/workers/worker-choice';
import type { Settings } from '../../../shared/settings/settings';
import { action } from '../action';

// `dashboard workers --every-model`: workers.everyModel set in settings.json, with no app needed. A
// running app takes the change when the file does (settings.adopt) and reads it at each start, so the
// next worker, review round or resume starts on it without a restart. Only the field named changes;
// the port (writeSettingsSection, settings-store.ts) writes every other line back as it was.

export type SettingsWorkersPorts = {
  writeFile(fields: Partial<Settings['workers']>): void;
};

// "none" clears it, so each stage starts on its own default again.
export const settingsEveryModel = action<SettingsWorkersPorts, { model: WorkerChoice['model'] }, { output: string }>('settings.everyModel', {
  words: [],
  input: ({ model }) => {
    if (model === 'none') return { model: null };
    const named = modelOf(model);
    return named === null ? { refused: '--every-model needs a model\'s name or alias, such as fable, or none' } : { model: named };
  },
  async run(ports, { model }) {
    ports.writeFile({ everyModel: model });
    return {
      output: model === null
        ? 'every model cleared: from the next start each worker, review round and subagent runs on its own default'
        : `every worker, review round and subagent runs on ${model} from the next start, no restart needed; one running keeps its model`,
    };
  },
});
