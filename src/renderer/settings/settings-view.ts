import './settings.css';
import { actionByName } from '../../shared/keys/actions';
import { formatBinding, keystrokeOf } from '../../shared/keys/binding';
import { keycaps } from '../keys/keycaps';
import type { EverydayRead, WelcomeBridge } from '../../shared/welcome/welcome';
import { agentMenu } from '../agents/agent-menu';
import { newChatNote, newChatValue } from './new-chat';
import { confirmOverlay, openOverlay, searchOverlay } from '../app/overlay';
import { markedRows } from '../../shared/app/fuzzy';
import { themeChoices, type ThemeChoice } from '../../shared/settings/theme-choice';
import { failureText } from '../../shared/errors/failure';
import { preloadFont } from '../app/font-preload';
import type { TriedLook } from '../app/painted-theme';
import { fontRows, installedMonospaceFonts } from './font-choice';
import { bindKey, BUDGET_LIMITS, DEFAULT_FONT, holdersOfBinding, resetAll, type BudgetLimit, type Settings } from '../../shared/settings/settings';
import { canReset, editedSettings, resetRow, settingKey, shownValue, toggled, type EditableRow, type SettingsRow } from './settings-rows';
import {
  keysLine, keyStep, onRow, openSection, putAway, rowsShown, searched, sectionAt, sectionsShown, stepRow, stepSection, titlesShown, type Place, type Zone,
} from './settings-place';
import { changedFrom, LIMIT_NAMES, resetSection, settingsSections, shippedValues, type SettingsGroup } from './settings-sections';
import { openPartsDemo } from '../parts/parts-demo';
import { caselessKey, isModified } from '../keys/shortcuts';
import { rebindNotice } from './rebind-notice';

// Modifier keys pressed on their own are not a binding — you are still on your way to one. Without
// this, arming a row and reaching for Ctrl+Shift+K binds Ctrl the moment your finger lands.
const MODIFIER_CODES = /^(Control|Shift|Alt|Meta)(Left|Right)$/;

// `welcome`: closed by the row that opens the welcome screen in its place.
export type SettingsExit = 'closed' | 'welcome';

export function openSettings(
  // The window's live copy, which a change to settings.json made while the screen is open replaces.
  current: () => Settings,
  // The app's platform: the Mac's keys and defaults, and whether an agent's caps apply (settingsSections).
  platform: string,
  // Answers the save's refusal, shown on the screen, or null once it is saved.
  onChange: (next: Settings) => Promise<string | null>,
  // Paints the app in this theme or font without saving it, until an empty look puts the live one back.
  preview: (look: TriedLook) => void,
  // The agent of a new chat, read and written in the profiles.
  profiles: Pick<WelcomeBridge, 'readEveryday' | 'readWelcome' | 'saveProfile'>,
): Promise<SettingsExit> {
  const isMac = platform === 'darwin';
  return new Promise<SettingsExit>((resolve) => {
    let settings = current();
    // Every change starts from the live copy, so saving here never puts back lines the file has moved
    // past since the screen opened (`dashboard budget --cap`, an edit by hand).
    function refresh(): void {
      adopt(current());
    }
    function adopt(next: Settings): void {
      settings = next;
      const row = selectedRow();
      sections = settingsSections(settings, platform, newChatValue(newChats));
      shipped = shippedValues(settings, platform);
      place = onRow(sections, place, row);
    }
    let newChats: EverydayRead | null = null;
    let sections = settingsSections(settings, platform);
    let shipped = shippedValues(settings, platform);
    let place: Place = { query: '', section: 'Appearance', row: 0 };
    // Whether the side list has the keyboard rather than the rows. The box has it when it has the focus.
    let onSections = false;
    const selectedRow = (): SettingsRow | undefined => rowsShown(sections, place)[place.row];
    // The row waiting for a keystroke, or null. While a row is armed this screen reads modified keys,
    // which every other dialog refuses to do — reading them is the whole job. keys-rule-1 in docs/keys/hard-rules.md names it.
    let armed: string | null = null;
    let message = '';
    let editor: HTMLInputElement | null = null;
    // Ends the open text box as Save would, false when what was typed is refused; null while none is open.
    let endEdit: (() => boolean) | null = null;

    function close(exit: SettingsExit = 'closed'): void {
      remove();
      resolve(exit);
    }

    const { dialog, head, frame, keys: footer, remove } = openOverlay('settings', () => close(), { size: 'large', title: ['settings', 'Settings'] });
    const box = document.createElement('input');
    box.className = 'search-input';
    box.dir = 'auto';
    box.placeholder = 'Search settings';
    head.append(box);
    const side = document.createElement('nav');
    side.className = 'settings-side';
    const pane = document.createElement('div');
    pane.className = 'settings-pane';
    dialog.classList.add('settings-split');
    dialog.append(side, pane);
    // The selected row as last drawn, where a box opens.
    const selectedItem = (): Element | null => pane.querySelector('.settings-row.selected');
    const zone = (): Zone => (document.activeElement === box ? 'box' : onSections ? 'sections' : 'rows');

    function commit(next: Settings): void {
      // Taken by the window first: a feature turned off here takes its rows with it (isRowOn).
      const saved = onChange(next);
      adopt(next);
      void saved.then((refusal) => { if (refusal !== null) say(refusal); });
      render();
    }

    function say(text: string): void {
      message = text;
      render();
    }

    // The key you pressed, written the way the file writes it. Null for a key with no written form —
    // a media key, a keyboard's own extra button — which is refused rather than stored as something
    // nobody could read back or type again.
    async function capture(event: KeyboardEvent): Promise<void> {
      if (MODIFIER_CODES.test(event.code)) return;
      // Bare Escape backs out of an armed row rather than becoming its key, the way it does in every
      // other dialog here. The cost is that bare Escape cannot be bound to anything; Ctrl+Escape and
      // friends still can, so only the lone key is spoken for.
      if (event.code === 'Escape' && !isModified(event)) {
        armed = null;
        return say('');
      }
      const name = armed!;
      armed = null;
      const binding = formatBinding(keystrokeOf(event));
      if (binding === null) return say('That key has no written form, so it cannot be bound.');
      return bind(name, binding);
    }

    async function confirmed(question: string, keys: string): Promise<boolean> {
      const yes = await confirmOverlay(question, keys);
      // The confirmation had the keyboard; the settings screen needs it back either way.
      dialog.focus();
      // The file may have moved while the confirmation waited.
      refresh();
      if (!yes) say('');
      return yes;
    }

    // Asked first when the key is another action's, whether it was pressed or is the row's own default.
    async function bind(name: string, binding: string): Promise<void> {
      const taken = holdersOfBinding(settings, name, binding);
      if (taken.length > 0) {
        const labels = taken.map((holder) => `"${actionByName(holder)?.description ?? holder}"`).join(' and ');
        if (!await confirmed(`${binding} is already ${labels}.`, `Enter takes the key and leaves ${taken.length === 1 ? 'that one' : 'those'} unbound. Escape cancels.`)) return;
      }
      const bound = bindKey(settings, name, binding);
      commit(bound);
      say(rebindNotice(name, binding, bound.keys));
    }

    // Asked first: nothing undoes it, and the file is saved at once.
    async function resetMany(row: Extract<SettingsRow, { kind: 'reset-section' | 'reset-all' }>): Promise<void> {
      if (!await confirmed(`${row.label}? ${row.about}`, 'Enter resets. Escape cancels.')) return;
      commit(row.kind === 'reset-all' ? resetAll(settings, isMac) : resetSection(settings, row.section, platform));
    }

    function valueElement(row: SettingsRow, waiting: boolean): HTMLElement {
      const value = document.createElement('span');
      value.className = 'settings-value';
      if (row.kind === 'color') {
        const swatch = document.createElement('span');
        swatch.className = 'settings-swatch';
        swatch.style.background = row.value;
        value.append(swatch);
      }
      if (waiting) value.append('press a key…');
      else if (row.kind === 'key' && row.binding !== null) value.append(keycaps(row.binding));
      else value.append(shownValue(row));
      if (row.kind === 'key' && row.binding === null) value.classList.add('unbound');
      const usual = changedFrom(row, shipped);
      if (usual !== null) value.append(textElement('span', 'settings-default', `default ${usual}`));
      return value;
    }

    function rowElement(row: SettingsRow, index: number): HTMLElement {
      const item = document.createElement('li');
      item.className = 'settings-row';
      const label = textElement('span', 'settings-label', row.label);
      if (row.about !== undefined) label.append(textElement('span', 'settings-about', row.about));
      const selected = index === place.row;
      item.classList.toggle('selected', selected);
      item.append(label, valueElement(row, selected && armed !== null));
      item.addEventListener('click', (event) => {
        // In this row's own box or around its buttons, or beside one whose refusal is on screen to be read.
        if (editor?.closest('.settings-value')?.contains(event.target as Node) || endEdit?.() === false) return;
        refresh();
        go(onRow(sections, place, row), 'rows');
        // As it is now: the file may have moved since this was drawn, and taken the row with it.
        const live = selectedRow();
        if (live?.kind === row.kind && settingKey(live) === settingKey(row)) activate(live);
      });
      return item;
    }

    // `start` is the place of its first row among all those shown.
    function groupElement(group: SettingsGroup, title: string, start: number): HTMLElement {
      const element = document.createElement('section');
      element.className = 'settings-group';
      // A section of one group carries its name already.
      if (group.title !== title) element.append(textElement('h3', 'settings-heading', group.title));
      if (group.note !== undefined) element.append(textElement('p', 'settings-note', group.note));
      const list = document.createElement('ul');
      list.append(...group.rows.map((row, index) => rowElement(row, start + index)));
      element.append(list);
      return element;
    }

    function render(): void {
      const at = zone();
      const current = sectionAt(sections, place);
      const titles = document.createElement('ul');
      titles.append(...titlesShown(sections, place).map((title) => {
        const item = textElement('li', 'settings-section', title);
        item.classList.toggle('selected', title === current);
        item.addEventListener('click', () => {
          if (endEdit?.() !== false) go(openSection(sections, place, title), 'rows');
        });
        return item;
      }));
      side.replaceChildren(titles);

      let start = 0;
      const drawn = sectionsShown(sections, place).map(({ title, groups }) => {
        const section = document.createElement('section');
        section.append(textElement('h2', 'settings-title', title));
        for (const group of groups) {
          section.append(groupElement(group, title, start));
          start += group.rows.length;
        }
        return section;
      });
      pane.replaceChildren(...drawn);
      if (drawn.length === 0) pane.append(textElement('p', 'settings-note', 'No setting matches that search.'));

      dialog.dataset.zone = at;
      footer.textContent = message !== '' ? message
        : armed !== null ? 'Press the key for this row. Escape backs out.' : keysLine(at, selectedRow(), shipped);
      footer.classList.toggle('settings-message', message !== '');
      // The first row under a heading brings the heading back into sight, and the top row the title too.
      if (place.row === 0) pane.scrollTop = 0;
      const item = selectedItem();
      if (item?.previousElementSibling === null) item.closest('.settings-group')?.firstElementChild?.scrollIntoView({ block: 'nearest' });
      item?.scrollIntoView({ block: 'nearest' });
    }

    // Every move of the selection or the keyboard, which puts away what the last change said and a row
    // waiting for a key.
    function go(next: Place, to: Zone): void {
      place = next;
      armed = null;
      message = '';
      onSections = to === 'sections';
      (to === 'box' ? box : dialog).focus();
      render();
    }

    // Enter opens a box in the row with Save and Cancel under it, each named by its key: Enter keeps what
    // was typed, Escape puts the old value back (settings-decision-4). Leaving the box keeps it too.
    function startEditing(row: EditableRow): void {
      const input = document.createElement('input');
      input.className = 'settings-edit';
      input.value = row.value;
      // A shell or a place with a Persian name in it turns the box round as you type.
      input.dir = 'auto';
      editor = input;
      const actions = document.createElement('span');
      actions.className = 'settings-edit-actions';
      actions.append(editButton('Enter', 'Save', () => finish()), editButton('Escape', 'Cancel', cancel));
      // In place, because drawing the rows again would take the box away.
      selectedItem()?.querySelector('.settings-value')?.replaceChildren(input, actions);
      footer.textContent = 'Type a value. Enter saves it, Escape puts the old one back.';
      input.focus();
      input.select();
      // Save and Cancel make the row taller, past the pane's edge when it is the last in sight.
      selectedItem()?.scrollIntoView({ block: 'nearest' });

      // Setting editor to null first, and moving the focus change to the very end, is what keeps this
      // safe to call twice: dialog.focus() fires this same input's blur synchronously, and the blur
      // listener below only re-enters finish while editor still points at the input it belongs to.
      function finish(next: HTMLElement = dialog): boolean {
        refresh();
        editor = null;
        endEdit = null;
        const answer = editedSettings(settings, row, input.value);
        if ('refused' in answer) say(answer.refused);
        else commit(answer.settings);
        next.focus();
        return !('refused' in answer);
      }
      function cancel(): void {
        editor = null;
        endEdit = null;
        refresh();
        render();
        dialog.focus();
      }
      endEdit = () => finish();

      input.addEventListener('keydown', (event) => {
        // A dialog has focus, so no pane can hear this anyway, and Cmd+Enter is not a commit.
        if (isModified(event)) return;
        const end = event.key === 'Enter' ? finish : event.key === 'Escape' ? cancel : null;
        if (end === null) return;
        event.preventDefault();
        event.stopPropagation();
        end();
      });
      // Guarded the same way the board guards its own editors: dialog.focus() inside finish moves focus
      // off this input, which fires this listener before finish has returned. Without the check that
      // re-entry runs the whole commit a second time for one keystroke.
      input.addEventListener('blur', (event) => {
        // A click on the search box gets it; anything else leaves the keyboard on the rows.
        if (editor === input) finish(event.relatedTarget === box ? box : dialog);
      });
    }

    // A row with a known set of values lists them. However the list closes, the live copy is painted back:
    // the look before, unless the file moved meanwhile.
    async function chosenFrom<Choice>(list: Parameters<typeof searchOverlay<Choice>>[0]): Promise<Choice | undefined> {
      const chosen = await searchOverlay(list);
      // The list had the keyboard; the settings screen needs it back either way.
      dialog.focus();
      refresh();
      preview({});
      if (chosen === undefined) render();
      return chosen;
    }

    async function pickTheme(): Promise<void> {
      const { on, choices } = themeChoices(current().theme);
      const chosen = await chosenFrom<ThemeChoice>({
        name: 'theme-picker',
        placeholder: 'Find a theme',
        rows: (query) => markedRows([...choices], on, (theme) => theme.name, query),
        empty: 'No theme by that name',
        glyph: () => 'sun',
        opensOn: on,
        highlights: (theme) => preview(theme ? { theme: theme.colours } : {}),
      });
      if (chosen !== undefined) commit({ ...settings, theme: { ...chosen.colours } });
    }

    // Opens at once on the default and the font on now; the installed ones join when Chromium has them.
    async function pickFont(): Promise<void> {
      const on = current().font.name;
      let installed: string[] | null = null;
      let problem = '';
      const chosen = await chosenFrom<string>({
        name: 'font-picker',
        placeholder: 'Find a font, or type the name of one not listed',
        rows: (query) => fontRows(installed, on, query),
        empty: 'Reading the installed fonts…',
        glyph: () => 'terminal',
        opensOn: on,
        preview: true,
        highlights: (name = on) => {
          // The sample beside the list, for a page with no terminal in sight.
          document.documentElement.style.setProperty('--tried-font', JSON.stringify(name));
          preview({ font: { ...current().font, name } });
        },
        watch: (changed) => {
          let isOpen = true;
          installedMonospaceFonts().then((fonts) => { installed = fonts; }, (error: unknown) => {
            installed = [];
            problem = `The installed fonts could not be listed: ${failureText(error)}`;
          }).then(() => { if (isOpen) changed(); });
          return () => { isOpen = false; };
        },
      });
      if (chosen !== undefined) commit({ ...settings, font: { ...settings.font, name: chosen } });
      if (problem !== '') say(problem);
    }

    async function pickBudgetLimit(): Promise<void> {
      const on = current().budget.limit;
      const limit = await chosenFrom<BudgetLimit>({
        name: 'limit-picker',
        placeholder: 'Find a limit',
        rows: (query) => markedRows([...BUDGET_LIMITS], on, (each) => LIMIT_NAMES[each], query),
        empty: 'No limit by that name',
        glyph: () => 'settings',
        opensOn: on,
      });
      if (limit !== undefined) commit({ ...settings, budget: { ...settings.budget, limit } });
    }

    const readNewChats = async (): Promise<EverydayRead> => (newChats = await profiles.readEveryday());
    const newChatsFailed = (error: unknown): void => say(`The agents could not be listed: ${failureText(error)}`);

    async function pickNewChat(): Promise<void> {
      const { profile } = await readNewChats();
      const menu = agentMenu({ read: async () => (await profiles.readWelcome()).agents, chat: { agent: null, models: undefined }, on: profile, failed: newChatsFailed });
      const item = menu.item(await chosenFrom(menu.sheet));
      if (item === undefined) return;
      if (item.why !== undefined) return say(item.why);
      const saved = await profiles.saveProfile({ agent: item.agent, ...(item.model !== null && { model: item.model }) })
        .catch((error: unknown) => ({ refused: `The agent was not saved: ${failureText(error)}` }));
      if ('refused' in saved) return say(saved.refused);
      const { ruled } = await readNewChats();
      refresh();
      say(newChatNote(ruled));
    }

    function activate(row: SettingsRow): void {
      if (row.kind === 'new-chat') return void pickNewChat().catch(newChatsFailed);
      if (row.kind === 'theme') return void pickTheme();
      if (row.kind === 'font-name') return void pickFont();
      if (row.kind === 'budget-limit') return void pickBudgetLimit();
      if (row.kind === 'base-parts') return openPartsDemo(() => dialog.focus());
      if (row.kind === 'welcome') return close('welcome');
      if (row.kind === 'key') {
        armed = row.name;
        return say('');
      }
      if (row.kind === 'reset-section' || row.kind === 'reset-all') return void resetMany(row);
      // On or off, so Enter turns it over rather than opening a box.
      if (row.kind === 'toggle') return row.fixed === undefined ? commit(toggled(settings, row.name)) : say(row.fixed);
      if (row.kind === 'host-token') {
        void navigator.clipboard.writeText(row.value);
        return say('Token copied');
      }
      startEditing(row);
    }

    function putBack(row: SettingsRow): void {
      if (!canReset(settings, row)) return say(row.kind === 'color' ? 'This colour is the theme\'s own. Reset the Theme row instead.' : 'This row has no default to go back to.');
      const reset = resetRow(settings, row, isMac);
      const binding = row.kind === 'key' ? reset.keys[row.name] : null;
      if (row.kind === 'key' && binding !== null) return void bind(row.name, binding);
      commit(reset);
    }

    // On the frame, not the body: the box in the title row is walked out of with the same keys.
    frame.addEventListener('keydown', (event) => {
      refresh();
      // The one deliberate exception to "check isModified first". A row waiting for a key has to read
      // Ctrl, Cmd, Alt and Shift, or those are the only keys you could never bind.
      if (armed !== null) {
        event.preventDefault();
        event.stopPropagation();
        void capture(event);
        return;
      }
      // The text box owns every key while a colour or the shell is being typed; its own handler ends it.
      if (editor !== null) return;
      if (isModified(event)) return;
      // Nothing else here takes the focus, so Tab would only leave the box for the body.
      const key = caselessKey(event.key);
      if (key === 'Tab') return event.preventDefault();
      const at = zone();
      const titles = titlesShown(sections, place);
      const row = selectedRow();
      const first = at === 'sections' ? titles.indexOf(sectionAt(sections, place)) <= 0 : place.row === 0;
      const step = keyStep(key, at, { query: place.query, first, empty: row === undefined });
      if (step === null) return;
      event.preventDefault();
      if (step === 'close') return close();
      if (step === 'clear') return search(putAway(sections, place));
      if (typeof step === 'object') {
        if ('to' in step) return go(place, step.to);
        return at === 'sections' ? go(stepSection(sections, place, step.step), at) : go(stepRow(sections, place, step.step), at);
      }
      if (row === undefined) return;
      message = '';
      if (step === 'reset') return putBack(row);
      if (step === 'unbind') return row.kind === 'key' ? commit(bindKey(settings, row.name, null)) : undefined;
      // The file may have added or taken a row since the last drawing, and a box opens in the item drawn.
      render();
      activate(row);
    });

    function search(next: Place): void {
      place = next;
      if (box.value !== place.query) box.value = place.query;
      message = '';
      render();
    }
    box.addEventListener('input', () => search(searched(place, box.value)));
    box.addEventListener('focus', () => {
      armed = null;
      onSections = false;
      render();
    });
    // A press on the lists takes the focus from neither box: blank space does nothing, and a row or a
    // section answers its click, which a redraw on blur would have taken from under the pointer.
    dialog.addEventListener('mousedown', (event) => {
      if (event.target !== editor) event.preventDefault();
    });

    void readNewChats().then(() => {
      refresh();
      // Drawn again, a box somebody types in would go.
      if (editor === null) render();
    }, newChatsFailed);

    // The one font the page loads itself, ready before the list or a reset draws the terminals in it.
    void preloadFont({ ...settings.font, name: DEFAULT_FONT.name });

    // The box has the keyboard from the start, which also takes it off the page behind, so the window
    // listener never sees a keystroke meant for this screen.
    go(place, 'box');
  });
}

// A key and what it does, clicked for the same. A click never reaches the row under it, and Tab stays out
// of it, since leaving the box saves.
function editButton(key: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'settings-edit-action';
  button.tabIndex = -1;
  button.append(keycaps(key), label);
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

function textElement(tag: 'span' | 'h2' | 'h3' | 'p' | 'li', className: string, text: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
