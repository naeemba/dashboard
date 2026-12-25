import type { AgentConversation } from './agent-conversation';
import type { SessionOption } from '../../shared/agents/agent-record';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import type { CommandRow } from '../../shared/chat/chat-commands';
import { toneOf, type StatusMeter } from '../../shared/chat/chat-status';
import { formatTokens } from '../../shared/usage/usage';
import type { ChatCommand } from '../../shared/keys/actions';

// What the session in an agent's pane offers, read from what its agent said of itself and never from which
// agent it is (agents-rule-1). The screen hides the rest, and the help lists it.

// Keys of the Claude screen that this one has nothing for, whatever the agent: ACP does not say it, or the
// records do not keep it.
const NOT_HERE: readonly ChatCommand[] = [
  'permission-mode', 'fast', 'task-select', 'task-stop', 'task-background', 'agents', 'workflow', 'workers', 'workers-withdraw', 'context', 'usage', 'refresh-usage',
];

export function agentLacks({ abilities, options }: Pick<AgentConversation, 'abilities' | 'options'>): ReadonlySet<ChatCommand> {
  const lacks = new Set(NOT_HERE);
  if (abilities?.images !== true) lacks.add('attachments');
  if (settingOf(options, 'model') === undefined) lacks.add('model');
  return lacks;
}

export type AgentSetting = 'model' | 'effort';
type ChoiceOption = Extract<SessionOption, { type: 'choice' }>;
export type Choice = ChoiceOption['choices'][number];
// ACP's names for them.
const CATEGORIES: Record<AgentSetting, string> = { model: 'model', effort: 'thought_level' };

export function settingOf(options: SessionOption[], setting: AgentSetting): ChoiceOption | undefined {
  return options.find((option): option is ChoiceOption => option.type === 'choice' && option.category === CATEGORIES[setting]);
}

export const currentChoice = ({ choices, value }: ChoiceOption): Choice | undefined => choices.find((choice) => choice.value === value);

export function choiceRows(option: ChoiceOption, query: string): SearchRow<Choice>[] {
  return markedRows(option.choices, currentChoice(option), (choice) => choice.name, query, (choice) => choice.description ?? '');
}

export function namedChoice({ choices }: ChoiceOption, name: string): Choice | undefined {
  const wanted = name.toLowerCase();
  return choices.find((choice) => [choice.value, choice.name].some((each) => each.toLowerCase() === wanted));
}

// What the model key goes to, round to the first again.
export function nextChoice({ choices, value }: ChoiceOption): Choice | undefined {
  return choices.at((choices.findIndex((choice) => choice.value === value) + 1) % choices.length);
}

// The commands the screen answers itself. Every other one is the agent's, and goes to it as it was typed.
export function ownCommands(options: SessionOption[]): CommandRow[] {
  const row = (name: string, description: string): CommandRow => ({ name, description, argumentHint: '' });
  return [
    row('diff', 'Review every change made to a file in this conversation'),
    row('copy', 'Copy the last reply as markdown, or the one that many back named after it'),
    row('export', 'Copy the conversation to the clipboard or save it to a file; a name after it saves to that file'),
    ...(settingOf(options, 'model') ? [row('model', 'Pick the model from a list, or switch straight to the one named after it')] : []),
    ...(settingOf(options, 'effort') ? [row('effort', 'Pick how hard the model thinks from a list, or set the level named after it')] : []),
  ];
}

// The meters on the foot: those whose numbers the agent gave, and none it did not.
export function agentMeters({ usage: { used, size }, limits }: Pick<AgentConversation, 'usage' | 'limits'>): StatusMeter[] {
  const meter = (label: string, percentage: number, detail: string | null): StatusMeter => ({ label, percentage, tone: toneOf(percentage), detail });
  return [
    ...(used !== null && size !== null && size > 0 ? [meter('context', (used / size) * 100, `${formatTokens(used)} / ${formatTokens(size)}`)] : []),
    ...limits.flatMap((limit) => limit.meters.flatMap(({ label, usedPercent }) => (
      usedPercent === undefined ? [] : [meter(label ?? limit.label ?? limit.id, usedPercent, null)]))),
  ];
}
