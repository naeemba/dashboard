import './column-form.css';
import type { DashboardBridge } from '../../shared/app/bridge';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';
import { listedColumn, ownProblem, type Board } from '../../shared/board/board';
import { COLUMN_TARGETS, COLUMN_TYPES, type ColumnType } from '../../shared/board/column-type';
import { failureText } from '../../shared/errors/failure';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { isNewLook } from '../app/appearance';
import { confirmOverlay, openOverlay, searchOverlay } from '../app/overlay';
import { caselessKey, isModified } from '../keys/shortcuts';
import { part } from '../parts/part';
import { textEditor } from '../parts/text-editor';
import { classicLook } from '../settings/settings-classic';
import { newLook } from '../settings/settings-v3';
import { keepLooking } from '../welcome/keep-looking';
import { problemLines } from './board-problem';
import {
  agentRows, draftOf, formGroups, formRefusal, isChanged, modelRows, readBySaving, targetRows, withDraft, withField,
  type ColumnDraft, type ColumnTarget, type FormField, type FormRow,
} from './column-form';

export type ColumnFormPorts = {
  projectPath: string;
  isProjectBoard: boolean;
  bridge: Pick<DashboardBridge, 'agentList' | 'agreeToInstruction'>;
  // The board as it is now: another writer can change it while the form is open.
  board(): Board;
  // Takes the board at once and answers whether its write landed.
  save(board: Board): Promise<boolean>;
  focus(): void;
  onNotice(message: string): void;
  onError(message: string): void;
};

const HINT = '↑↓ choose · Enter changes';
const TYPING = 'Enter starts a new line. Escape ends the typing and keeps the text.';

const isTarget = (field: FormField): field is ColumnTarget => COLUMN_TARGETS.some((target) => target === field);

// A column's settings as a form (board-decision-33). Nothing is written until it is saved, and then all of it at
// once: written field by field, a card could enter between two of them and start an agent on half of it.
export function openColumnForm(ports: ColumnFormPorts, index: number): void {
  const refusal = formRefusal(ports.board(), index, ports.isProjectBoard);
  if (refusal !== null) return ports.onNotice(refusal);
  const { name } = ports.board().columns[index];
  const opened = draftOf(ports.board().columns[index]);
  let draft: ColumnDraft = opened;
  let highlighted: FormField = 'type';
  // The row's value as last drawn, where the instruction's box opens.
  let valueDrawn: HTMLElement | undefined;
  let typing: HTMLElement | null = null;
  let message = '';

  const { dialog, frame, keys, remove } = openOverlay('column-form', () => void leave(), { size: 'medium', title: ['settings', `Settings of ${name}`] });
  dialog.dataset.zone = 'rows';
  const look = isNewLook() ? newLook : classicLook;
  const line = part('span', 'column-form-line');
  keys.append(line, look.editButton('S', 'Save', save), look.editButton('Escape', 'Cancel', () => void leave()));
  // Neither takes the keyboard: the rows keep it, and S and Escape do the same.
  for (const button of keys.querySelectorAll('button')) button.tabIndex = -1;

  const rows = (): FormRow[] => formGroups(ports.board(), name, draft).flatMap((group) => group.rows);

  function close(): void {
    remove();
    ports.focus();
  }

  function say(text: string): void {
    message = text;
    draw();
  }

  function rowElement(row: FormRow): HTMLElement {
    const isSelected = row.field === highlighted;
    const drawn = look.row(row.drawing, { isSelected, isArmed: false, usual: null });
    if (isSelected) valueDrawn = drawn.value;
    drawn.element.addEventListener('click', (event) => {
      if (typing !== null && event.target === typing) return;
      endTyping();
      highlighted = row.field;
      message = '';
      draw();
      change(row.field);
    });
    return drawn.element;
  }

  function draw(): void {
    const board = ports.board();
    const next = withDraft(board, name, opened, draft);
    // The mistakes left once this is saved, so one that is mended here goes as it is.
    const problem = 'refused' in next ? next.refused : ownProblem(next, listedColumn(next, name));
    const nameRow = look.row({ label: 'Name', control: 'value', text: name }, { isSelected: false, isArmed: false, usual: null }).element;
    nameRow.classList.add('column-form-name');
    dialog.replaceChildren(...problemLines(problem), ...formGroups(board, name, draft).map(({ title, note, rows: each }, at) => part('section', 'settings-group',
      part('h3', 'settings-heading', title),
      note === undefined ? null : part('p', 'settings-note', note),
      look.list(title, [...(at === 0 ? [nameRow] : []), ...each.map(rowElement)]))));
    line.textContent = message || HINT;
    keys.classList.toggle('settings-message', message !== '');
    // The first row brings the name and the title over it back into sight.
    if (highlighted === rows()[0].field) dialog.scrollTop = 0;
    else dialog.querySelector('.selected, .current')?.scrollIntoView({ block: 'nearest' });
  }

  function set<Field extends FormField>(field: Field, value: ColumnDraft[Field]): void {
    draft = withField(draft, field, value);
    draw();
  }

  // Leaving the box is what keeps its text (textEditor).
  function endTyping(): void {
    typing?.blur();
  }

  function type(): void {
    const box = textEditor({
      className: look.boxClass,
      value: draft.instruction ?? '',
      placeholder: '/skill to run, or the work in plain words',
      multiline: true,
      commit(text) {
        typing = null;
        set('instruction', text);
        dialog.focus();
      },
      isOpen: () => typing === box,
    });
    typing = box;
    // In place: drawing the rows again would take the box away.
    valueDrawn?.replaceChildren(box);
    line.textContent = TYPING;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  }

  // The choices of a field, '' for none. The agents and their models come in while the list is open.
  async function pick(field: Exclude<FormField, 'instruction'>, choices: (agents: readonly WelcomeAgent[], query: string) => SearchRow<string>[], asksAgents = false): Promise<void> {
    let agents: readonly WelcomeAgent[] = [];
    const choice = await searchOverlay<string>({
      name: 'column-form-list',
      placeholder: 'Search',
      rows: (query) => choices(agents, query),
      empty: 'Nothing matches.',
      glyph: () => (field === 'type' || isTarget(field) ? 'board' : 'settings'),
      opensOn: String(draft[field] ?? ''),
      ...(asksAgents && {
        watch(changed) {
          let isOpen = true;
          const ask = (): void => {
            ports.bridge.agentList().then((found) => {
              if (!isOpen || JSON.stringify(found) === JSON.stringify(agents)) return;
              agents = found;
              changed();
            }, (error: unknown) => {
              stop();
              if (isOpen) message = `The agents could not be listed: ${failureText(error)}`;
            });
          };
          const stop = keepLooking(ask);
          ask();
          return () => {
            isOpen = false;
            stop();
          };
        },
      }),
    });
    dialog.focus();
    if (choice === undefined) return draw();
    set(field, (choice === '' ? undefined : choice) as ColumnDraft[typeof field]);
  }

  function change(field: FormField): void {
    if (field === 'instruction') return type();
    if (field === 'type') return void pick(field, (_agents, query) => markedRows<ColumnType>([...COLUMN_TYPES], draft.type, (each) => each, query));
    if (isTarget(field)) return void pick(field, (_agents, query) => targetRows(ports.board(), name, field, draft[field], query));
    if (field === 'agent') return void pick(field, (agents, query) => agentRows(agents, draft.agent, query), true);
    if (field === 'model') {
      const { agent } = draft;
      if (agent === undefined) return say('Choose the agent first: a model is one of that agent\'s.');
      return void pick(field, (agents, query) => modelRows(agents, agent, draft.model, query), true);
    }
    set(field, draft[field] ? undefined : true);
  }

  function save(): void {
    endTyping();
    const next = withDraft(ports.board(), name, opened, draft);
    if ('refused' in next) return say(next.refused);
    const read = readBySaving(opened, draft);
    // Closed first, so that what the board says of the write is not said behind the form.
    close();
    void write(next, read);
  }

  async function write(next: Board, read: ReturnType<typeof readBySaving>): Promise<void> {
    if (!await ports.save(next) || read === null) return;
    try {
      // After the write: main agrees only to the text that is in the file.
      const answer = await ports.bridge.agreeToInstruction({ projectPath: ports.projectPath, column: name, ...read });
      ports.onNotice('refused' in answer ? answer.refused : answer.output);
    } catch (error: unknown) {
      ports.onError(`Instruction not agreed to: ${failureText(error)}`);
    }
  }

  async function leave(): Promise<void> {
    endTyping();
    if (!isChanged(opened, draft)) return close();
    const isLeft = await confirmOverlay(`Leave the settings of ${name} without saving them?`, 'Enter leaves. Escape goes back to them.');
    if (isLeft) return close();
    dialog.focus();
  }

  dialog.addEventListener('keydown', (event) => {
    // The box has every key while the instruction is typed, the Escape that ends it too.
    if (typing !== null || event.defaultPrevented || isModified(event)) return;
    const key = caselessKey(event.key);
    if (key === 'Tab') return event.preventDefault();
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      const fields = rows().map((row) => row.field);
      const to = fields.indexOf(highlighted) + (key === 'ArrowDown' ? 1 : -1);
      highlighted = fields[Math.min(Math.max(to, 0), fields.length - 1)];
      return say('');
    }
    if (!['Enter', ' ', 's', 'Escape'].includes(key)) return;
    event.preventDefault();
    // A key held down answers once, the one that opened the form too.
    if (event.repeat) return;
    if (key === 'Escape') return void leave();
    if (key === 's') return save();
    message = '';
    draw();
    change(highlighted);
  });
  // A press on a row or a button takes no focus: leaving the box would draw the rows again and lose the click.
  frame.addEventListener('mousedown', (event) => { if (event.target !== typing) event.preventDefault(); });

  draw();
  dialog.focus();
}
