import type { Permissions, SwitchName } from '../../shared/welcome/welcome';
import { bindingName } from '../../shared/settings/settings';
import { icon } from '../app/icons';
import { choiceRow, groupBox, switchRow } from '../parts/rows';
import { freedomOf, permissionsFor, switchesOf, writtenText, type Freedom } from './freedom';
import { alertNote, note, part, type Step, type StepContext, type StepRow } from './welcome-step';

// The level and the sandbox's switches of the profile. Each text says what happens today: with no sandbox an
// agent asks, whatever its level (docs/welcome).

type Option = { value: Freedom; name: string; detail: string; example: string };

const PROTECTED: Option[] = [
  { value: 'protected', name: 'Protected', detail: 'Works freely inside the project. Cannot change other files or see your keys.', example: 'For example, an agent that tries to delete a folder outside the project is refused.' },
  { value: 'ask', name: 'Ask me', detail: 'Protected as well, and asks you before it acts.', example: 'For example, an agent wants to install a package. It waits, all night if need be, until you say yes.' },
  { value: 'none', name: 'No protection', detail: 'Can reach everything you can, on this whole machine. It asks you before it acts.', example: 'For example, say yes to a command that deletes the wrong folder in your home, and the folder is gone.' },
  { value: 'own', name: 'Choose myself', detail: 'Protected, with a switch each for pushing, Docker and more.', example: 'For example, with pushing switched off, an agent\'s branch waits on this machine until you push it.' },
];
const UNPROTECTED: Option[] = [
  { value: 'ask', name: 'Ask me', detail: 'An agent asks you before it acts.', example: 'For example, say yes to a command that deletes the wrong folder, and the folder is gone.' },
  { value: 'none', name: 'No questions', detail: 'An agent does what it decides to. Not ready yet: until it is, it asks you here too.', example: 'For example, an agent that deletes the wrong folder would do it without a word to you first.' },
];

const SWITCHES: { name: SwitchName; label: string; detail: string }[] = [
  { name: 'pushing', label: 'Push', detail: 'Push branches and open pull requests' },
  { name: 'localServers', label: 'Local servers', detail: 'Reach a database or a dev server on this machine' },
  { name: 'docker', label: 'Docker', detail: 'A container can reach your whole disk. Off, an agent has no Docker' },
  { name: 'workerMerging', label: 'Workers merge their own pull requests', detail: 'Off, a pull request waits for you or your main agent' },
];

export function freedomStep(context: StepContext): Step {
  const { state, ports, goOn, goInside, keepProfile } = context;
  const { read } = state;
  const before: Permissions | null = read === null || read.profile === null ? null : { level: read.profile.level, sandbox: read.profile.sandbox };
  const isProtected = read === null || read.unprotected === null;
  const options = [...(isProtected ? PROTECTED : UNPROTECTED), ...(before !== null && freedomOf(before, isProtected) === 'written' ? [writtenOption(before)] : [])];
  const freedom = state.freedom ?? freedomOf(before, isProtected);
  const chosen = options.find(({ value }) => value === freedom) ?? options[0];
  const switches = state.switches ?? switchesOf(before);
  const keep = (): void | Promise<void> => {
    const after = permissionsFor(chosen.value, switches, before, isProtected);
    return before !== null && isSame(before, after) ? goOn() : keepProfile({ permissions: after });
  };
  if (state.isInside) {
    const rows = SWITCHES.map(({ name, label, detail }): StepRow => (
      { element: switchRow({ name: label, detail, isOn: switches[name] }), press: () => { state.switches = { ...switches, [name]: !switches[name] }; } }));
    return {
      title: 'What agents may do',
      text: 'Agents stay inside the project and never see your keys. These are the doors you can open or close.',
      body: [groupBox({ label: 'Doors' }, ...rows.map(({ element }) => element))], rows,
      next: 'Continue', go: keep, hints: [['↑↓', 'walk'], ['Space', 'switch']],
    };
  }
  const rows = options.map((option): StepRow => ({
    arrive: () => { state.freedom = option.value; },
    element: choiceRow({
      name: option.name, detail: option.detail, isOn: option === chosen, tag: option === options[0] ? 'Suggested' : undefined,
      end: option.value === 'own' ? part('span', 'welcome-more', icon('expand')) : null,
    }),
  }));
  return {
    title: 'How much freedom agents get',
    text: `This holds in every project, for the agents you open with New Agent (${bindingName(ports.settings(), 'terminal-add-agent')}) and their workers. The main screen of a project and the manager do not follow it yet.`,
    body: [
      isProtected ? null : warning(ports.bridge.platform, read?.unprotected ?? ''),
      groupBox({ role: 'radiogroup', label: 'Freedom' }, ...rows.map(({ element }) => element)),
      isProtected && (chosen.value === 'none' || (chosen.value === 'written' && before?.sandbox.sandbox === false)) ? alertNote(chosen.example) : note(chosen.example),
    ],
    rows, at: options.indexOf(chosen),
    next: chosen.value === 'own' ? 'Choose the switches' : 'Continue',
    go: chosen.value === 'own' ? goInside : keep,
    hints: [['↑↓', 'choose']],
  };
}

const writtenOption = (before: Permissions): Option => ({
  value: 'written', name: 'As it is in settings.json', detail: writtenText(before),
  example: before.sandbox.sandbox === false ? 'With the sandbox off, an agent can reach everything you can.' : 'Going on keeps it. Another choice takes its place.',
});

const isSame = (one: Permissions, other: Permissions): boolean => {
  const written = ({ level, sandbox }: Permissions): string => JSON.stringify([level, Object.entries(sandbox).sort(([first], [second]) => first.localeCompare(second))]);
  return written(one) === written(other);
};

function warning(platform: string, reason: string): HTMLElement {
  const [title, text] = platform === 'win32'
    ? ['There is no protection on Windows.', 'An agent can change any file you can and read your keys. On Linux and Mac, Dashboard can keep it inside the project.']
    : ['There is no protection on this machine.', `${reason} Until it can, an agent can change any file you can and read your keys.`];
  return part('div', 'welcome-warning', icon('warn'), part('div', '', part('strong', '', title), part('p', '', text)));
}
