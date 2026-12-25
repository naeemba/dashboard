import type { ModelInfo } from '@anthropic-ai/claude-agent-sdk';
import type { ChatPreferences, Refused } from '../../../shared/app/bridge';
import { namedModel, pickedModel } from '../../../shared/chat/chat-commands';
import { isPaneId } from '../../../shared/panes/terminals';
import { action, isRefused } from '../action';
import { NO_PANE, trimmedTextOrNull } from '../input';

// `pane model <id> <name>`: a running worker moved onto another model without losing its conversation.
// A Claude screen is moved the way its own /model moves it: the name read against the models its session
// offers, then session.configure. Claude Code in a terminal is typed `/model <name>` on a line of its
// own, which it reads as its command. Its models cannot be read, so the name is read against the ones
// the project's main session offers; a main in a terminal has none to read, and then the name is typed
// unchecked and pane list names no model for the pane, since only Claude Code knows whether it took.
// An agent of the runner's is asked for it by the name it has for it, as its screen's menu asks.

export type PaneModelPorts = {
  screenIn(id: string): boolean;
  // The agent of the runner's in the pane put on the model; undefined when none is in it.
  chooseModel(id: string, name: string): Promise<{ output: string } | Refused | undefined>;
  // Whether Claude Code runs in the pane's terminal, or a screen over it.
  agentIn(id: string): boolean;
  // The text typed into the pane's shell with Enter after it (panePrompt); why not, else null.
  prompt(id: string, text: string): string | null;
  // The models the screen's running session offers; undefined when no session runs under it.
  screenModels(id: string): Promise<ModelInfo[]> | undefined;
  // The models the session of the main whose page the pane is on offers; undefined when none runs.
  mainModels(id: string): Promise<ModelInfo[]> | undefined;
  // session.configure on the screen's session.
  configureScreen(id: string, change: ChatPreferences): Promise<unknown>;
  // What `pane list` shows the pane on from now: null for Claude Code's default.
  runsOn(id: string, model: string | null): void;
};

// The model `name` picks among those offered, or why there is none.
function picked(models: ModelInfo[], name: string): { model: string | null } | { refused: string } {
  const named = namedModel(models, name);
  return named === null ? { refused: `Claude has no model named ${name}: ${models.map((model) => model.value).join(', ')}` } : { model: pickedModel(named) };
}

export const paneModel = action<PaneModelPorts, { id: string; name: string }, { output: string }>('pane.model', {
  words: [],
  input({ id, name }) {
    if (!isPaneId(id)) return NO_PANE;
    const trimmed = trimmedTextOrNull(name);
    return trimmed === null ? { refused: 'pane model needs the model\'s name or alias' } : { id, name: trimmed };
  },
  async run(ports, { id, name }) {
    if (ports.screenIn(id)) {
      const models = await ports.screenModels(id);
      if (models === undefined) return { refused: `${id} has no session running to switch: send it its next prompt first` };
      const choice = picked(models, name);
      if ('refused' in choice) return choice;
      await ports.configureScreen(id, choice);
      ports.runsOn(id, choice.model);
      return { output: `${id} runs on ${choice.model ?? 'the default model'} now` };
    }
    const chosen = await ports.chooseModel(id, name);
    if (chosen !== undefined) {
      if (isRefused(chosen)) return chosen;
      ports.runsOn(id, name);
      return { output: `${id} runs on ${name} now` };
    }
    if (!ports.agentIn(id)) return { refused: `no Claude runs in ${id}` };
    const models = await ports.mainModels(id);
    const choice = models === undefined ? null : picked(models, name);
    if (choice !== null && 'refused' in choice) return choice;
    const typed = choice === null ? name : (choice.model ?? 'default');
    const refused = ports.prompt(id, `/model ${typed}`);
    if (refused !== null) return { refused };
    ports.runsOn(id, choice?.model ?? null);
    return { output: `typed /model ${typed} into ${id}` };
  },
});
