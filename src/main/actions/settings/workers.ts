import { EFFORTS, isEffort, modelOf, storedModelOf } from '../../../shared/workers/worker-choice';
import type { Settings } from '../../../shared/settings/settings';
import { action } from '../action';

// `dashboard workers --model`, `--effort` and `--every-model`: workers.model, workers.effort and
// workers.everyModel set in settings.json, with no app needed. A running app takes the change when the
// file does (settings.adopt) and reads them at each start, so the next worker, review round or resume
// starts on them without a restart. All given are checked before one write, so a refusal writes none;
// only the fields named change, and the port (writeSettingsSection, settings-store.ts) writes every
// other line back as it was. "none" clears any of them.

type SettingsWorkersPorts = {
  writeFile(fields: Partial<Settings['workers']>): void;
};

type WorkersFields = Partial<Pick<Settings['workers'], 'model' | 'effort' | 'everyModel'>>;

const needsModel = (flag: string) => `--${flag} needs a model's name or alias, such as fable, or none`;

function said({ model, effort, everyModel }: WorkersFields): string[] {
  const defaults = [
    ...(model === undefined ? [] : [`model ${model ?? 'cleared, Claude Code\'s own'}`]),
    ...(effort === undefined ? [] : [`effort ${effort ?? 'cleared, Claude Code\'s own'}`]),
  ];
  return [
    ...(defaults.length === 0 ? [] : [`workers ${defaults.join(', ')}: each worker started from now on with none of its own takes it, no restart needed; one running keeps its own`]),
    ...(everyModel === undefined ? [] : [everyModel === null
      ? 'every model cleared: from the next start each worker, review round and subagent runs on its own default; one started under it resumes on it, and pane model switches one'
      : `every worker, review round and subagent runs on ${everyModel} from the next start, no restart needed; one running keeps its model`]),
  ];
}

export const settingsWorkers = action<SettingsWorkersPorts, { fields: WorkersFields }, { output: string }>('settings.workers', {
  words: [],
  input: ({ model, effort, everyModel }) => {
    const fields: WorkersFields = {};
    if (model !== undefined) {
      if (modelOf(model) === null) return { refused: needsModel('model') };
      fields.model = storedModelOf(model);
    }
    if (effort !== undefined) {
      const typed = String(effort).trim().toLowerCase();
      if (typed === 'none') fields.effort = null;
      else if (isEffort(typed)) fields.effort = typed;
      else return { refused: `${String(effort)} is not an effort: one of ${EFFORTS.join(', ')}, or none` };
    }
    if (everyModel !== undefined) {
      if (modelOf(everyModel) === null) return { refused: needsModel('every-model') };
      fields.everyModel = storedModelOf(everyModel);
    }
    return { fields };
  },
  async run(ports, { fields }) {
    ports.writeFile(fields);
    return { output: said(fields).join('\n') };
  },
});
