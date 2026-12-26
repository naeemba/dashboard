import type { AgentPick } from '../../shared/agents/agent-pick';
import type { ChoiceOption } from '../../shared/agents/agent-record';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import type { searchOverlay } from '../app/overlay';
import { keepLooking } from '../welcome/keep-looking';

// The menu a model is picked from, grouped by agent: in an agent's message box and in the settings. The agents
// and their models are the welcome screen's list, and so is what it says of where the code goes.

// `why`: it cannot be picked now, and that is said in place of doing it.
export type MenuItem = AgentPick & { agentName: string; name: string; detail: string; why?: string };

// The chat the menu is opened in: its agent, and the models it says it has, with the one it is on.
export type MenuChat = { agent: string | null; models: ChoiceOption | undefined };

const keyOf = ({ agent, model }: AgentPick): string => JSON.stringify([agent, model]);

function itemsOf({ id, name, state, models, needsModel, signIn, reason, isUntried }: WelcomeAgent): MenuItem[] {
  const marked = (detail: string): string => [isUntried ? 'Not tried yet' : '', detail].filter(Boolean).join('. ');
  const without = (detail: string, why?: string): MenuItem[] => [{ agent: id, model: null, agentName: name, name, detail: marked(detail), ...(why !== undefined && { why }) }];
  switch (state) {
    case 'missing': return [];
    case 'looking': return without('Looking for its models…', `${name} has not said yet which models it has.`);
    case 'signed-out': return without(`Not signed in. Run ${signIn} in a terminal`, `${name} is not signed in. Run ${signIn} in a terminal, then pick it again.`);
    case 'cannot-start': return without('Cannot start', reason ?? `${name} cannot start.`);
    case 'ready':
      if (models.length > 0) return models.map((model) => ({ agent: id, model: model.id, agentName: name, name: model.id, detail: marked(model.goesTo) }));
      // Without one it would choose a hosted one by itself.
      return needsModel ? without('No model yet', `${name} has no model to choose from. Sign in with ${signIn} in a terminal, then pick it again.`) : without('On its own model');
  }
}

// The chat's own agent first, with its models as it names them itself.
export function menuItems(agents: readonly WelcomeAgent[], { agent: own, models }: MenuChat): MenuItem[] {
  const isOwn = ({ id }: WelcomeAgent): boolean => id === own;
  const others = agents.filter((agent) => !isOwn(agent)).flatMap(itemsOf);
  const mine = agents.find(isOwn);
  if (models === undefined) return [...(mine === undefined ? [] : itemsOf(mine)), ...others];
  const agentName = mine?.name ?? 'This agent';
  return [...models.choices.map(({ value, name, description = '' }) => ({ agent: own ?? '', model: value, agentName, name, detail: description })), ...others];
}

// One agent needs no heading.
export function menuRows(items: readonly MenuItem[], on: AgentPick | null, query: string): SearchRow<string>[] {
  const groups = [...Map.groupBy(items, ({ agent }) => agent).values()];
  const current = on === null ? undefined : items.find((item) => keyOf(item) === keyOf(on));
  return groups.flatMap((group) => markedRows(group, current, ({ name }) => name, query, ({ detail }) => detail)
    .map((row) => ({ ...row, choice: keyOf(row.choice), ...(groups.length > 1 && { group: row.choice.agentName }) })));
}

// `/model` with a name after it: the chat's own agent first, as its models do.
export function namedItem(items: readonly MenuItem[], name: string): MenuItem | undefined {
  const wanted = name.toLowerCase();
  return items.find((item) => [item.name, item.model ?? item.agent].some((each) => each.toLowerCase() === wanted));
}

// The same over every agent, or what is said when it finds none: that no agent has it is known only once each
// has said which models it has. `isOpening` is of the chat's own.
export function modelNamed(agents: readonly WelcomeAgent[], chat: MenuChat, name: string, isOpening: boolean): MenuItem | string {
  const item = namedItem(menuItems(agents, chat), name);
  if (item !== undefined) return item;
  const isLooking = agents.some(({ id, state }) => state === 'looking' && (id !== chat.agent || chat.models === undefined));
  return isOpening || isLooking
    ? `Not every agent here has said yet which models it has. Try /model ${name} again in a moment.`
    : `No agent here has a model named ${name}. /model lists the ones there are.`;
}

// The menu as a sheet, whose agents come in while it is open, and what was picked in it. `read` asks for them.
export function agentMenu({ read, chat, on, failed }: { read(): Promise<readonly WelcomeAgent[]>; chat: MenuChat; on: AgentPick | null; failed(error: unknown): void }): {
  sheet: Parameters<typeof searchOverlay<string>>[0]; item(choice: string | undefined): MenuItem | undefined;
} {
  // The one row of an agent that has not said its models stands for the model it is on, so the menu opens there
  // and stays there as they come in.
  const standing = (item: MenuItem): MenuItem => (item.why !== undefined && item.agent === on?.agent ? { ...item, model: on.model } : item);
  let items = menuItems([], chat);
  let isLooking = true;
  return {
    sheet: {
      name: 'chat-model', placeholder: 'Search models', rows: (query) => menuRows(items, on, query),
      empty: () => (isLooking ? 'Looking for the agents on this machine…' : 'No model matches.'),
      glyph: () => 'settings', ...(on !== null && { opensOn: keyOf(on) }),
      watch(changed) {
        let isOpen = true;
        const look = (): void => {
          read().then((agents) => {
            if (!isOpen) return;
            isLooking = false;
            const before = JSON.stringify(items);
            items = menuItems(agents, chat).map(standing);
            if (items.length === 0 || JSON.stringify(items) !== before) changed();
          }, (error: unknown) => {
            if (!isOpen) return;
            isLooking = false;
            stop();
            changed();
            failed(error);
          });
        };
        const stop = keepLooking(look);
        look();
        return () => {
          isOpen = false;
          stop();
        };
      },
    },
    item: (choice) => items.find((each) => keyOf(each) === choice),
  };
}

// What is asked before a chat goes on with another agent.
export const continueQuestion = ({ agentName, model, detail }: MenuItem): string =>
  `Continue on ${agentName} in a new chat? It gets a summary and the saved conversation, and this chat stays as it is.${model === null || detail === '' ? '' : ` ${model}: ${detail}.`}`;
