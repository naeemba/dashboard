import type { WelcomeAgent, WelcomeRead } from '../../shared/welcome/welcome';
import { bindingName } from '../../shared/settings/settings';
import { ranked } from '../../shared/app/fuzzy';
import { icon } from '../app/icons';
import { baseButton } from '../parts/button';
import { choiceRow, groupBox, plainRow } from '../parts/rows';
import { chosenAgent, isFound, wayOn } from './agent-choice';
import { alertNote, caption, note, part, type Step, type StepContext, type StepRow } from './welcome-step';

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

const HERE = 'Found on this machine';

function detailOf({ state, isSignedIn, needsModel, reason }: WelcomeAgent, model: string | null): string {
  if (state === 'cannot-start') return reason ?? HERE;
  if (state !== 'ready') return HERE;
  if (needsModel) return model === null ? `${HERE}. You choose its model next` : `Uses ${model}`;
  return isSignedIn ? `${HERE}, ready to work` : HERE;
}

const before = (reason: string | null): string => (reason === null ? '' : `${reason} `);
const tagOf = ({ isUntried }: WelcomeAgent): string | undefined => (isUntried ? 'Not tried yet' : undefined);

// The command under the row the keyboard is on, which the person runs themselves (agents-rule-4).
function commandOf({ state, isSignedIn, signIn, signInNote, install, installNote }: WelcomeAgent): { words: string; command: string } | null {
  if (state === 'missing') return { words: `${before(installNote)}Install it with this, then come back.`, command: install };
  if (state === 'signed-out') return { words: `${before(signInNote)}Run this in a terminal to sign in. Then come back.`, command: signIn };
  if (state === 'ready' && !isSignedIn) return { words: `${before(signInNote)}It does not say whether you are signed in. If you are not, run this in a terminal.`, command: signIn };
  return null;
}

function commandBox({ words, command }: { words: string; command: string }, { state, redraw }: StepContext): HTMLElement {
  const copy = baseButton({ text: state.copied === command ? 'Copied' : 'Copy', glyph: 'copy', kind: 'bare', onPress: () => { copyCommand(command, state, redraw); } });
  return part('div', 'welcome-command', part('p', '', words), part('div', 'welcome-command-line', part('code', '', command), copy));
}

function copyCommand(command: string, state: StepContext['state'], redraw: () => void): void {
  void navigator.clipboard.writeText(command).then(() => {
    state.copied = command;
    redraw();
  }, () => undefined);
}

function currentAgent({ state }: StepContext, { agents, profile }: WelcomeRead): WelcomeAgent | null {
  const looked = agents.find((agent) => agent.id === state.lookedAt && !isFound(agent));
  return looked ?? chosenAgent(agents, state.agent, profile) ?? agents[0] ?? null;
}

const modelOf = (agent: WelcomeAgent, { state }: StepContext): string | null =>
  state.model ?? (state.read?.profile?.agent === agent.id ? state.read.profile.model : null);

export function agentStep(context: StepContext): Step {
  const { state, ports, goOn, goInside, keepProfile } = context;
  const { read } = state;
  if (read === null) return { title: 'Your agent', text: 'Looking for the coding agents on this machine.', body: [], rows: [], next: 'Go on without one', hints: [] };
  const chosen = chosenAgent(read.agents, state.agent, read.profile);
  if (state.isInside && chosen !== null) return modelStep(chosen, context);
  const current = currentAgent(context, read);
  const command = current === null ? null : commandOf(current);
  const below = (agent: WelcomeAgent): HTMLElement | null => (agent === current && command !== null ? commandBox(command, context) : null);
  const found = read.agents.filter(isFound);
  const missing = read.agents.filter((agent) => !isFound(agent));
  const foundRows = found.map((agent): StepRow => ({
    arrive: () => { Object.assign(state, { agent: agent.id, lookedAt: null, model: agent === chosen ? state.model : null }); },
    element: choiceRow({ name: agent.name, tag: tagOf(agent), detail: detailOf(agent, modelOf(agent, context)), isOn: agent === chosen, end: statusOf(agent), below: below(agent) }),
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
      note(reach(chosen, bindingName(ports.settings(), 'terminal-add-agent'))),
      read.ruled.length === 0 ? null : note(`Your settings have rules of their own for ${read.ruled.join(', ')}, which this leaves as they are.`),
    ],
    rows: [...foundRows, ...missingRows],
    at: [...found, ...missing].findIndex((agent) => agent === current),
    next: text,
    go: () => {
      if (way === 'models') return goInside();
      if (way === 'go-on' || chosen === null) return goOn();
      return keepProfile({ agent: chosen.id });
    },
    hints: [['↑↓', 'choose'], ...(command === null ? [] : [['C', 'copy'] as [string, string]])],
    ...(command === null ? {} : { copy: () => copyCommand(command.command, state, context.redraw) }),
  };
}

// What the choice does not reach yet (docs/welcome): the app's own Claude screens.
function reach(chosen: WelcomeAgent | null, newAgent: string): string {
  const opened = `New Agent (${newAgent}) opens ${chosen === null ? 'the agent you choose here' : chosen.name}, and its workers are the same.`;
  return `${opened} The main screen of a project, the workers it starts and the manager still run Claude, whichever you choose.`;
}

function modelStep(agent: WelcomeAgent, context: StepContext): Step {
  const { state, redraw, keepProfile } = context;
  const shown = ranked(agent.models, ({ id }) => id, state.filter.value);
  // One that is no longer there is no choice.
  const wanted = modelOf(agent, context);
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
