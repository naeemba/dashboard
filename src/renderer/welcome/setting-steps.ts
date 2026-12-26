import type { Settings } from '../../shared/settings/settings';
import { DEFAULT_FONT, isOn } from '../../shared/settings/settings';
import { themeChoices } from '../../shared/settings/theme-choice';
import { chime } from '../app/needs-notice-view';
import { selectControl } from '../parts/button';
import { part } from '../parts/part';
import { groupBox, plainRow, switchRow } from '../parts/rows';
import { chooseOption, type SelectOption } from '../parts/select';
import { installedMonospaceFonts } from '../settings/font-choice';
import { toggled } from '../settings/settings-rows';
import { limits, seats, seatsText } from './worker-seats';
import { caption, type Step, type StepContext, type StepRow } from './welcome-step';

// The two steps whose rows are settings: each is taken the moment it is chosen. Every change starts from the
// live settings, not those the step was drawn with: the file may have changed since.

function selectRow<Value>(name: string, detail: string, options: readonly SelectOption<Value>[], current: Value, set: (value: Value) => void, redraw: () => void): StepRow {
  const at = options.findIndex(({ value }) => value === current);
  const open = async (): Promise<void> => {
    const chosen = await chooseOption(control, { heading: `Change ${name.toLowerCase()}...`, options, current });
    if (chosen !== undefined) set(chosen.value);
    redraw();
  };
  const control = selectControl({ label: name, value: options[at]?.name ?? '', onPress: () => { void open(); } });
  control.tabIndex = -1;
  return {
    element: plainRow({ name, detail, end: control }),
    change: (step) => { if (options[at + step] !== undefined) set(options[at + step].value); },
    press: () => { void open(); },
  };
}

export function workersStep({ ports, keepSettings, redraw }: StepContext): Step {
  const { cap, totalCap } = ports.settings().workers;
  const set = (changed: Partial<Settings['workers']>): void => {
    const live = ports.settings();
    keepSettings({ ...live, workers: { ...live.workers, ...changed } });
  };
  const rows = [
    selectRow('In one project', 'Any more wait their turn', limits([1, 2, 3, 4, 5, 6, 8], cap), cap, (value) => set({ cap: value }), redraw),
    selectRow('In all projects together', 'What your machine and your plan can carry', limits([2, 4, 6, 8, 10, 12, 16], totalCap), totalCap, (value) => set({ totalCap: value }), redraw),
  ];
  const busy = seats(cap, totalCap).map((project) => part('div', 'seats',
    part('div', 'seats-name', project.name),
    part('div', 'seats-row', ...Array.from({ length: project.tasks }, (_, index) => part('span', `seat${index < project.running ? ' on' : ''}`))),
    part('div', 'seats-count', seatsText(project))));
  return {
    title: 'How many workers at once',
    text: 'A worker is an agent with one task and its own copy of the project. More at once is faster, and uses up your plan sooner.',
    body: [groupBox({ label: 'Limits' }, ...rows.map(({ element }) => element)), caption('With three busy projects'), part('div', 'seats-all', ...busy)],
    rows, next: 'Continue', hints: [['↑↓', 'walk'], ['←→', 'change'], ['Space', 'list']],
  };
}

const SIZES = [11, 12, 13, 14, 15, 16, 18];

export function lookStep({ state, ports, keepSettings, redraw }: StepContext): Step {
  const settings = ports.settings();
  if (state.fonts.length === 0) {
    state.fonts = [DEFAULT_FONT.name];
    void installedMonospaceFonts().then((fonts) => {
      state.fonts = [...new Set([DEFAULT_FONT.name, ...fonts])];
      redraw();
    }, () => undefined);
  }
  const { on: theme, choices } = themeChoices(settings.theme);
  const { font } = settings;
  const setFont = (changed: Partial<Settings['font']>): void => {
    const live = ports.settings();
    keepSettings({ ...live, font: { ...live.font, ...changed } });
  };
  const sizes = [...new Set([...SIZES, font.size])].sort((one, other) => one - other);
  const rows: StepRow[] = [
    selectRow('Theme', 'The colours of the whole app', choices.map(({ name }) => ({ name, value: name })), theme.name,
      (name) => keepSettings({ ...ports.settings(), theme: { ...choices.find((each) => each.name === name)?.colours } }), redraw),
    selectRow('Font', 'For terminals and code', [...new Set([...state.fonts, font.name])].map((name) => ({ name, value: name })), font.name, (name) => setFont({ name }), redraw),
    selectRow('Text size', 'For terminals and code, in pixels', sizes.map((size) => ({ name: String(size), value: size })), font.size, (size) => setFont({ size }), redraw),
    {
      element: switchRow({ name: 'Sound', detail: 'A short sound when an agent needs you', isOn: isOn(settings, 'sound') }),
      press: () => {
        const next = toggled(ports.settings(), 'sound');
        keepSettings(next);
        // Heard as it will be. A machine with no sound device has nothing to say about it.
        if (isOn(next, 'sound')) try { chime(); } catch { /* no audio device */ }
        redraw();
      },
    },
    {
      element: switchRow({ name: 'Desktop notifications for errors', detail: 'When something fails while you are in another window', isOn: isOn(settings, 'errors') }),
      press: () => {
        keepSettings(toggled(ports.settings(), 'errors'));
        redraw();
      },
    },
  ];
  return {
    title: 'Look', text: 'Whatever you change here, you see at once.',
    body: [groupBox({ label: 'Look' }, ...rows.map(({ element }) => element)), sample(font)],
    rows, next: 'Continue', hints: [['↑↓', 'walk'], ...(rows[state.row]?.change === undefined ? [] : [['←→', 'change'] as [string, string]]), ['Space', rows[state.row]?.change === undefined ? 'switch' : 'list']],
  };
}

function sample({ name, size }: Settings['font']): HTMLElement {
  const paint = (colour: string, text: string): HTMLElement => {
    const painted = part('span', '', text);
    painted.style.color = `var(--${colour})`;
    return painted;
  };
  const box = part('div', 'sample',
    part('div', 'sample-line', paint('green', '~/acme-shop'), ' ', paint('blue', 'git diff'), ' cart.ts'),
    part('div', 'sample-line', paint('red', '- const items = [];')),
    part('div', 'sample-line', paint('green', '+ const items = await savedItems(customer);')),
    part('div', 'sample-line', paint('yellow', '3 tests passed'), ' in 0.8 s'));
  box.style.font = `${size}px/1.6 ${JSON.stringify(name)}, monospace`;
  box.setAttribute('aria-label', 'Preview');
  return box;
}
