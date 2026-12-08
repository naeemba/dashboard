import { EFFORTS, everyModelOf, isEffort, modelOf, type WorkerChoice } from '../../../shared/workers/worker-choice';
import type { Settings } from '../../../shared/settings/settings';
import { action } from '../action';

// `dashboard workers --every-model`: workers.everyModel set in settings.json, with no app needed. A
// running app takes the change when the file does (settings.adopt) and reads it at each start, so the
// next worker, review round or resume starts on it without a restart. Only the field named changes;
// the port (writeSettingsSection, settings-store.ts) writes every other line back as it was.

type SettingsWorkersPorts = {
  writeFile(fields: Partial<Settings['workers']>): void;
};

// "none" clears it, so each stage starts on its own default again.
export const settingsEveryModel = action<SettingsWorkersPorts, { model: WorkerChoice['model'] }, { output: string }>('settings.every-model', {
  words: [],
  input: ({ model }) => {
    if (modelOf(model) === null) return { refused: '--every-model needs a model\'s name or alias, such as fable, or none' };
    return { model: everyModelOf(model) };
  },
  async run(ports, { model }) {
    ports.writeFile({ everyModel: model });
    return {
      output: model === null
        ? 'every model cleared: from the next start each worker, review round and subagent runs on its own default; one started under it resumes on it, and pane model switches one'
        : `every worker, review round and subagent runs on ${model} from the next start, no restart needed; one running keeps its model`,
    };
  },
});

// `dashboard workers --model` and `--effort`: workers.model and workers.effort, what a start that names
// none runs on, read at each start as everyModel is, so the next one takes it with no restart. "none"
// clears either, back to Claude Code's own. Each left out stays as it is.
type WorkerDefaults = Partial<Pick<Settings['workers'], 'model' | 'effort'>>;

export const settingsWorkerDefaults = action<SettingsWorkersPorts, { fields: WorkerDefaults }, { output: string }>('settings.worker-defaults', {
  words: [],
  input: ({ model, effort }) => {
    const fields: WorkerDefaults = {};
    if (model !== undefined) {
      if (modelOf(model) === null) return { refused: '--model needs a model\'s name or alias, such as fable, or none' };
      fields.model = everyModelOf(model);
    }
    if (effort !== undefined) {
      const typed = String(effort).trim().toLowerCase();
      if (typed === 'none') fields.effort = null;
      else if (isEffort(typed)) fields.effort = typed;
      else return { refused: `${String(effort)} is not an effort: one of ${EFFORTS.join(', ')}, or none` };
    }
    return { fields };
  },
  async run(ports, { fields }) {
    ports.writeFile(fields);
    const said = Object.entries(fields).map(([name, value]) => `${name} ${value ?? 'cleared, Claude Code\'s own'}`);
    return { output: `workers ${said.join(', ')}: each worker started from now on with no --${Object.keys(fields).join(' or --')} of its own takes it, no restart needed; one running keeps its own` };
  },
});
