import type { EffortLevel, PermissionMode } from '@anthropic-ai/claude-agent-sdk';
import type { ChatPreferences } from '../app/bridge';
import { isRecord } from '../app/is-record';

// What main chooses for a worker it starts (`pane start`, `pane run`, `board ship`): the model, the
// effort and the permission mode, each null for the default. The model is passed on as typed, never
// checked against a list, which would go stale with the next model; the effort and the mode are
// Claude Code's own fixed sets, so one outside them is refused here, where it is decided (errors-rule-1).
export type WorkerChoice = { model: string | null; effort: EffortLevel | null; mode: PermissionMode | null };

export const NO_CHOICE: WorkerChoice = { model: null, effort: null, mode: null };

export const EFFORTS: readonly EffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max'];
// The modes a start may choose: none looser than auto, the one main itself runs in. bypassPermissions
// is left out on purpose: a flag would let a session start a worker with every check off, which no
// start should hand out. A read of a saved choice holds to the same set.
export const PERMISSION_MODES: readonly PermissionMode[] = ['auto', 'acceptEdits', 'dontAsk', 'default', 'plan'];

// A worker works unasked unless main chose otherwise.
export const WORKER_MODE: PermissionMode = 'auto';

// A model is any name, trimmed: never checked against a list.
export const modelOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
export const isEffort = (value: unknown): value is EffortLevel => EFFORTS.some((each) => each === value);
const isPermissionMode = (value: unknown): value is PermissionMode => PERMISSION_MODES.some((each) => each === value);

// --model, --effort and --mode as typed, null for one left out, as a choice, or why they are none.
export function typedChoice(model: unknown, effort: unknown, mode: unknown): WorkerChoice | string {
  if (model !== null && modelOf(model) === null) return '--model needs a model\'s name or alias, such as opus';
  if (effort !== null && !isEffort(effort)) return `${String(effort)} is not an effort: one of ${EFFORTS.join(', ')}`;
  if (mode !== null && !isPermissionMode(mode)) return `${String(mode)} is not a permission mode: one of ${PERMISSION_MODES.join(', ')}`;
  return { model: modelOf(model), effort, mode };
}

// A choice as a door, the queue's file or the session index hands it over: missing is none, as a
// file written before choices were is read; anything else that does not read is undefined.
export function workerChoiceOf(stored: unknown): WorkerChoice | undefined {
  if (stored === undefined || stored === null) return NO_CHOICE;
  if (!isRecord(stored)) return undefined;
  const { model = null, effort = null, mode = null } = stored;
  const choice = typedChoice(model, effort, mode);
  return typeof choice === 'string' ? undefined : choice;
}

// What a start left out, filled from settings workers.model and workers.effort.
export function withDefaults(choice: WorkerChoice, defaults: Pick<WorkerChoice, 'model' | 'effort'>): WorkerChoice {
  return { ...choice, model: choice.model ?? defaults.model, effort: choice.effort ?? defaults.effort };
}

// settings workers.everyModel, null for none: the model replaces the one a start chose, a typed --model
// included, since it is the switch for running everything on one model at once and main types --model
// out of habit. Effort and mode stay as chosen.
export function withEveryModel(choice: WorkerChoice, everyModel: string | null): WorkerChoice {
  return everyModel === null ? choice : { ...choice, model: everyModel };
}

// The same model for each subagent the session starts: without FORCE, Claude Code lets an Agent call's
// model and an agent's own frontmatter win over CLAUDE_CODE_SUBAGENT_MODEL (docs/workers).
export function everyModelEnvironment(everyModel: string | null): Record<string, string> | undefined {
  return everyModel === null ? undefined : { CLAUDE_CODE_SUBAGENT_MODEL: everyModel, CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1' };
}

// Claude Code's flags for a terminal worker, the mode always: a worker left in Claude Code's own
// default mode would stop to ask. A Claude of yours resumed passes no fallback mode, so it is not
// switched to auto behind your back.
export function choiceArguments(choice: WorkerChoice, fallbackMode: PermissionMode | null = WORKER_MODE): string[] {
  const mode = choice.mode ?? fallbackMode;
  return [
    ...(mode === null ? [] : ['--permission-mode', mode]),
    ...(choice.model === null ? [] : ['--model', choice.model]),
    ...(choice.effort === null ? [] : ['--effort', choice.effort]),
  ];
}

// The same for a Claude screen, which starts on them and shows them in its foot.
export function choicePreferences(choice: WorkerChoice): ChatPreferences {
  return {
    permissionMode: choice.mode ?? WORKER_MODE,
    ...(choice.model !== null && { model: choice.model }),
    ...(choice.effort !== null && { effort: choice.effort }),
  };
}

export const isNoChoice = (choice: WorkerChoice): boolean => choice.model === null && choice.effort === null && choice.mode === null;
