import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { bindingName } from '../../shared/settings/settings';
import { ranked } from '../../shared/app/fuzzy';
import { icon } from '../app/icons';
import { baseButton } from '../parts/button';
import { part } from '../parts/part';
import { choiceRow, groupBox, plainRow } from '../parts/rows';
import { chosenAgent, commandOf, currentAgent, detailOf, isFound, modelOf, wayOn, type AgentCommand } from './agent-choice';
import { alertNote, caption, note, type Step, type StepContext, type StepRow } from './welcome-step';

// The agent that everything else runs on, and the model of one that needs it named.

const status = (text: string, kind = '', glyph: 'copied' | 'warn' | null = null): HTMLElement =>
  part('span', `welcome-status ${kind}`, glyph === null ? null : icon(glyph), text);

function statusOf({ state, isSignedIn }: WelcomeAgent): HTMLElement {
  switch (state) {
    case 'looking': return status('Looking...');
    case 'ready': return isSignedIn ? status('Signed in', 'good', 'copied') : status('Installed');
    case 'signed-out': return status('Not signed in', 'warn', 'warn');
    case 'cannot-start': return status('Cannot start', 'warn', 'warn');
    case 'missing': return status('Not installed');
  }
}

const tagOf = ({ isUntried }: WelcomeAgent): string | undefined => (isUntried ? 'Not tried yet' : undefined);

function commandBox({ words, command }: AgentCommand, { state, redraw }: StepContext): HTMLElement {
  const copy = baseButton({ text: state.copied === command ? 'Copied' : 'Copy', glyph: 'copy', kind: 'bare', onPress: () => { copyCommand(command, state, redraw); } });
  return part('div', 'welcome-command', part('p', '', words), part('div', 'welcome-command-line', part('code', '', command), copy));
}

function copyCommand(command: string, state: StepContext['state'], redraw: () => void): void {
  void navigator.clipboard.writeText(command).then(() => {
    state.copied = command;
    redraw();
  }, () => undefined);
}

export function agentStep(context: StepContext): Step {
  const { state, ports, goOn, goInside, keepProfile } = context;
  const { read } = state;
  if (read === null) return { title: 'Your agent', text: 'Looking for the coding agents on this machine.', body: [], rows: [], next: 'Go on without one', hints: [] };
  const chosen = chosenAgent(read.agents, state.agent, read.profile);
  if (state.isInside && chosen !== null) return modelStep(chosen, context);
  const current = currentAgent(read, state.agent, state.lookedAt);
  const command = current === null ? null : commandOf(current);
  const below = (agent: WelcomeAgent): HTMLElement | null => (agent === current && command !== null ? commandBox(command, context) : null);
  const found = read.agents.filter(isFound);
  const missing = read.agents.filter((agent) => !isFound(agent));
  const foundRows = found.map((agent): StepRow => ({
    arrive: () => { Object.assign(state, { agent: agent.id, lookedAt: null, model: agent === chosen ? state.model : null }); },
    element: choiceRow({ name: agent.name, tag: tagOf(agent), detail: detailOf(agent, modelOf(agent, state.model, read.profile)), isOn: agent === chosen, end: statusOf(agent), below: below(agent) }),
  }));
  const missingRows = missing.map((agent): StepRow => ({
    arrive: () => { state.lookedAt = agent.id; },
    element: plainRow({ name: agent.name, tag: tagOf(agent), end: statusOf(agent), below: below(agent), isShort: true }),
  }));
  const { way, text } = wayOn(chosen);
  return {
    title: 'Your agent',
    text: found.length === 0
      ? 'None of the coding agents Dashboard works with was found on this machine. Install one of these, and this page shows it as soon as it is there.'
      : 'Dashboard works with the coding agents you already have, and with your own accounts. It never asks for a password.',
    body: [
      found.length === 0 ? null : groupBox({ role: 'radiogroup', label: 'Agents on this machine' }, ...foundRows.map(({ element }) => element)),
      found.length === 0 || missing.length === 0 ? null : caption('You can add these'),
      missing.length === 0 ? null : groupBox({ label: 'Agents you can add' }, ...missingRows.map(({ element }) => element)),
      note(reach(way === 'go-on' ? null : chosen, bindingName(ports.settings(), 'terminal-add-agent'), ports.bridge.platform)),
      read.ruled.length === 0 ? null : note(`Your settings have rules of their own for ${read.ruled.join(', ')}, which this leaves as they are.`),
    ],
    rows: [...foundRows, ...missingRows],
    at: [...found, ...missing].findIndex((agent) => agent === current),
    next: text,
    go: () => {
      if (way === 'go-on' || chosen === null) return goOn();
      if (way === 'models') {
        // Chosen from here on: another agent that answers while the list is open would take its place.
        state.agent = chosen.id;
        return goInside();
      }
      return keepProfile({ agent: chosen.id });
    },
    hints: [['↑↓', 'choose'], ...(command === null ? [] : [['C', 'copy'] as [string, string]])],
    ...(command === null ? {} : { copy: () => copyCommand(command.command, state, context.redraw) }),
  };
}

// What runs on the choice (agents-decision-18). Null for one that going on does not keep.
function reach(chosen: WelcomeAgent | null, newAgent: string, platform: string): string {
  const agent = chosen === null ? 'the agent you choose here' : chosen.name;
  return platform === 'win32'
    ? `New Agent (${newAgent}) opens ${agent}. On Windows the main screen of a project, the workers it starts and the manager still run Claude, whichever you choose.`
    : `The main screen of each project, the workers it starts and the manager run on ${agent}, and so do New Agent (${newAgent}) and its workers.`;
}

function modelStep(agent: WelcomeAgent, context: StepContext): Step {
  const { state, redraw, keepProfile } = context;
  const shown = ranked(agent.models, ({ id }) => id, state.filter.value);
  // One that is no longer there is no choice.
  const wanted = modelOf(agent, state.model, state.read?.profile ?? null);
  const model = agent.models.some(({ id }) => id === wanted) ? wanted : null;
  const rows = shown.map(({ id, goesTo }): StepRow => ({
    arrive: () => { Object.assign(state, { model: id, isModelMissing: false }); },
    element: choiceRow({ name: id, isOn: id === model, end: status(goesTo), isShort: true }),
  }));
  const none = agent.models.length > 0 ? 'No model has that in its name.'
    : agent.state === 'looking' ? 'Looking for its models...' : `${agent.name} has no model yet. Go back, sign in with its command, and they are listed here.`;
  return {
    title: `A model for ${agent.name}`,
    text: `${agent.name} can use many models, and your code goes to whoever runs the one it uses. So this choice is yours.`,
    body: [
      state.filter,
      state.isModelMissing ? alertNote('Choose a model first: press ↓, or click one.') : null,
      shown.length === 0 ? note(none) : groupBox({ role: 'radiogroup', label: 'Models' }, ...rows.map(({ element }) => element)),
    ],
    rows, at: shown.findIndex(({ id }) => id === model), box: state.filter,
    next: model === null ? 'Choose a model' : 'Continue with this model',
    go: () => {
      if (model === null) {
        state.isModelMissing = true;
        return redraw();
      }
      return keepProfile({ agent: agent.id, model });
    },
    hints: [['↑↓', 'choose']],
  };
}

export function filterBox(changed: () => void): HTMLInputElement {
  const box = document.createElement('input');
  box.className = 'base-text-box welcome-filter';
  box.placeholder = 'Type to filter';
  box.dir = 'auto';
  box.setAttribute('aria-label', 'Filter the models');
  box.addEventListener('input', (event) => { if (!(event as InputEvent).isComposing) changed(); });
  box.addEventListener('compositionend', changed);
  return box;
}
