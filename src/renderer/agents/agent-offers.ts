import type { AgentConversation } from './agent-conversation';
import { settingOf, type ChoiceOption, type SessionOption } from '../../shared/agents/agent-record';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import type { CommandRow } from '../../shared/chat/chat-commands';
import { contextMeter, meter, type StatusMeter } from '../../shared/chat/chat-status';
import type { ChatCommand } from '../../shared/keys/actions';

// What the session in an agent's pane offers, read from what its agent said of itself and never from which
// agent it is (agents-rule-1). The screen hides the rest, and the help lists it.

// Which of the Claude screen's keys this one answers for some agent. The rest it has nothing for, whatever
// the agent: ACP does not say it, or the records do not keep it.
const HERE: Record<ChatCommand, boolean> = {
  'select-up': true, 'select-down': true, unfold: true, summary: true, image: true, copy: true, 'copy-rich': true, 'copy-markdown': true, link: true, 'link-menu': true,
  interrupt: true, model: true, new: true, suggestion: true, needs: true, 'needs-fold': true, workers: true, 'workers-withdraw': true, history: true, editor: true, stash: true, attachments: true,
  'permission-mode': false, fast: false, 'task-select': false, 'task-stop': false, 'task-background': false, agents: false, workflow: false,
  context: false, usage: false, 'refresh-usage': false,
};
const NOT_HERE = (Object.keys(HERE) as ChatCommand[]).filter((command) => !HERE[command]);

export function agentLacks({ abilities, options }: Pick<AgentConversation, 'abilities' | 'options'>): ReadonlySet<ChatCommand> {
  const lacks = new Set(NOT_HERE);
  if (abilities?.images !== true) lacks.add('attachments');
  if (settingOf(options, 'model') === undefined) lacks.add('model');
  return lacks;
}

export function imageRefusal(abilities: AgentConversation['abilities']): string | null {
  if (abilities === null) return 'Whether this agent takes images is known once it has started. Attach it then.';
  return abilities.images ? null : 'This agent takes no images.';
}

type Choice = ChoiceOption['choices'][number];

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

// The commands the screen answers itself, `/model` whatever the agent offers, as it leads to another agent too.
// Any other goes to the agent as typed.
export function ownCommands(options: SessionOption[]): CommandRow[] {
  const row = (name: string, description: string): CommandRow => ({ name, description, argumentHint: '' });
  return [
    row('diff', 'Review every change made to a file in this conversation'),
    row('copy', 'Copy the last reply as markdown, or the one that many back named after it'),
    row('export', 'Copy the conversation to the clipboard or save it to a file; a name after it saves to that file'),
    row('model', 'Pick the agent and its model from a list, or switch straight to the model named after it'),
    ...(settingOf(options, 'effort') ? [row('effort', 'Pick how hard the model thinks from a list, or set the level named after it')] : []),
  ];
}

// The meters on the foot: those whose numbers the agent gave, and none it did not.
export function agentMeters({ usage: { used, size }, limits }: Pick<AgentConversation, 'usage' | 'limits'>): StatusMeter[] {
  return [
    ...(used !== null && size !== null && size > 0 ? [contextMeter({ percentage: (used / size) * 100, used, size })] : []),
    ...limits.flatMap((limit) => limit.meters.flatMap(({ label, usedPercent }) => (
      usedPercent === undefined ? [] : [meter(label ?? limit.label ?? limit.id, usedPercent, null)]))),
  ];
}
