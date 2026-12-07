import type { ModelInfo } from '@anthropic-ai/claude-agent-sdk';
import type { ChatPreferences } from '../../../shared/app/bridge';
import { namedModel, pickedModel } from '../../../shared/chat/chat-commands';
import { isPaneId } from '../../../shared/panes/terminals';
import { action } from '../action';
import { NO_PANE, trimmedTextOrNull } from '../input';

// `pane model <id> <name>`: a running worker moved onto another model without losing its conversation.
// A Claude screen is moved the way its own /model moves it: the name read against the models its session
// offers, then session.configure. Claude Code in a terminal is typed `/model <name>` on a line of its
// own, which it reads as its command, and refuses there itself if it has no such model.

export type PaneModelPorts = {
  screenIn(id: string): boolean;
  // Whether Claude Code runs in the pane's terminal, or a screen over it.
  agentIn(id: string): boolean;
  // The text typed into the pane's shell with Enter after it (panePrompt); why not, else null.
  prompt(id: string, text: string): string | null;
  // The models the screen's running session offers; undefined when no session runs under it.
  screenModels(id: string): Promise<ModelInfo[]> | undefined;
  // session.configure on the screen's session.
  configureScreen(id: string, change: ChatPreferences): Promise<unknown>;
  // What `pane list` shows the pane on from now: null for Claude Code's default.
  runsOn(id: string, model: string | null): void;
};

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
      const named = namedModel(models, name);
      if (named === null) return { refused: `Claude has no model named ${name}: ${models.map((model) => model.value).join(', ')}` };
      const model = pickedModel(named);
      await ports.configureScreen(id, { model });
      ports.runsOn(id, model);
      return { output: `${id} runs on ${model ?? 'the default model'} now` };
    }
    if (!ports.agentIn(id)) return { refused: `no Claude runs in ${id}` };
    const refused = ports.prompt(id, `/model ${name}`);
    if (refused !== null) return { refused };
    ports.runsOn(id, name);
    return { output: `typed /model ${name} into ${id}` };
  },
});
