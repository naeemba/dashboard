import { relativeAge } from '../../shared/app/age';
import { icon } from '../app/icons';
import { part } from '../parts/part';
import { choiceRow, groupBox } from '../parts/rows';
import { openChosen } from './opened-project';
import type { Step, StepContext, StepRow } from './welcome-step';

// The first project: a repository changed lately, any other folder, or none yet.

const OTHER = 'other';
const LATER = 'later';

export function projectStep(context: StepContext): Step {
  const { state, ports, goOn } = context;
  const repositories = state.repositories ?? [];
  const { picked } = state;
  const listed = [
    ...(picked === null ? [] : [{ ...picked, when: 'You picked this' }]),
    ...repositories.filter(({ path }) => path !== picked?.path).map((repository) => ({ ...repository, when: `Changed ${relativeAge(repository.changedAt)}` })),
  ];
  // Somebody back here has their projects: none is chosen for them.
  const chosen = state.folder ?? (ports.isAgain ? LATER : listed[0]?.path ?? LATER);
  const rowOf = (value: string, text: Omit<Parameters<typeof choiceRow>[0], 'isOn'>): StepRow =>
    ({ arrive: () => { state.folder = value; }, element: choiceRow({ ...text, isOn: value === chosen }) });
  const rows = [
    ...listed.map(({ name, path, place, when }) => rowOf(path, { name, detail: place, end: part('span', 'welcome-status', when) })),
    rowOf(OTHER, { name: 'Another folder...', end: part('span', 'welcome-more', icon('folderOpen')), isShort: true }),
    rowOf(LATER, { name: 'Not now', isShort: true }),
  ];
  const project = listed.find(({ path }) => path === chosen);
  return {
    title: ports.isAgain ? 'Add a project' : 'Your first project',
    text: state.repositories === null ? 'A project is a folder with your code. Looking for the git repositories you changed last...'
      : repositories.length > 0 ? 'A project is a folder with your code. These are the git repositories you changed last.'
        : 'A project is a folder with your code, best a git repository, so that each worker can have its own copy.',
    body: [groupBox({ role: 'radiogroup', label: 'Folders' }, ...rows.map(({ element }) => element))],
    rows, at: [...listed.map(({ path }) => path), OTHER, LATER].indexOf(chosen),
    next: chosen === OTHER ? 'Pick a folder' : project !== undefined ? `Continue with ${project.name}` : ports.isAgain ? 'Continue' : 'Continue without a project',
    go: async () => {
      if (chosen === OTHER) return pick(context);
      if (await open(project ?? null, context)) goOn();
    },
    hints: [['↑↓', 'choose']],
  };
}

async function pick({ state, ports, redraw }: StepContext): Promise<void> {
  const folder = await ports.bridge.pickProjectFolder();
  if (folder !== null && 'refused' in folder) state.refusal = folder.refused;
  else if (folder !== null) Object.assign(state, { picked: folder, folder: folder.path });
  redraw();
}

async function open(project: { name: string; path: string } | null, { state, ports, redraw }: StepContext): Promise<boolean> {
  const opened = await openChosen(project, state.opened, ports);
  if (opened !== null && 'refused' in opened) {
    state.refusal = opened.refused;
    redraw();
    return false;
  }
  state.opened = opened;
  return true;
}
