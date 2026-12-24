import { actionByName } from '../../shared/keys/actions';
import { formatBinding, keystrokeOf } from '../../shared/keys/binding';
import { keycaps } from '../keys/keycaps';
import { confirmOverlay, openOverlay, searchOverlay } from '../app/overlay';
import { markedRows } from '../../shared/app/fuzzy';
import { themeChoices, type ThemeChoice } from '../../shared/settings/theme-choice';
import {
  bindKey, holderOfBinding, resetAll, resetKeys,
  type Settings,
} from '../../shared/settings/settings';
import { editedSettings, heldSelection, nextBudgetLimit, settingsRows, stepSelection, toggled, type EditableRow, type SettingsRow } from './settings-rows';
import { openPartsDemo } from '../parts/parts-demo';
import { boxKeeps, caselessKey, chatShadowPartner, isModified } from '../keys/shortcuts';

// Modifier keys pressed on their own are not a binding — you are still on your way to one. Without
// this, arming a row and reaching for Ctrl+Shift+K binds Ctrl the moment your finger lands.
const MODIFIER_CODES = /^(Control|Shift|Alt|Meta)(Left|Right)$/;

export function openSettings(
  // The window's live copy, which a change to settings.json made while the screen is open replaces.
  current: () => Settings,
  // The app's platform: the Mac's keys and defaults, and whether an agent's caps apply (settingsRows).
  platform: string,
  // Answers the save's refusal, shown on the screen, or null once it is saved.
  onChange: (next: Settings) => Promise<string | null>,
  // Paints the app in this theme without saving it, until null puts the live one back.
  preview: (theme: Settings['theme'] | null) => void,
): Promise<void> {
  const isMac = platform === 'darwin';
  return new Promise<void>((resolve) => {
    let settings = current();
    // Every change starts from the live copy, so saving here never puts back lines the file has moved
    // past since the screen opened (`dashboard budget --cap`, an edit by hand).
    function refresh(): void {
      adopt(current());
    }
    function adopt(next: Settings): void {
      settings = next;
      const before = rows;
      rows = settingsRows(settings, platform);
      selected = heldSelection(before, selected, rows);
    }
    let rows = settingsRows(settings, platform);
    let selected = stepSelection(rows, 0, 0);
    // The row waiting for a keystroke, or null. While a row is armed this screen reads modified keys,
    // which every other dialog refuses to do — reading them is the whole job. keys-rule-1 in docs/keys/hard-rules.md names it.
    let armed: string | null = null;
    let message = '';
    let editor: HTMLInputElement | null = null;

    function close(): void {
      remove();
      resolve();
    }

    const { dialog, keys: footer, remove } = openOverlay('settings', close, { size: 'medium', title: ['settings', 'Settings'] });

    function commit(next: Settings): void {
      adopt(next);
      void onChange(settings).then((refusal) => { if (refusal !== null) say(refusal); });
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
      const taken = holderOfBinding(settings, name, binding);
      if (taken !== null) {
        const takenLabel = actionByName(taken)?.description ?? taken;
        const yes = await confirmOverlay(
          `${binding} is already "${takenLabel}".`,
          'Enter takes the key and leaves that one unbound. Escape cancels.',
        );
        // The confirmation had the keyboard; the settings screen needs it back either way.
        dialog.focus();
        if (!yes) return say('');
        // The file may have moved while the confirmation waited.
        refresh();
      }
      const bound = bindKey(settings, name, binding);
      commit(bound);
      // Not a clash bindKey settles: the Claude screen's key and a terminals key may share one, and
      // the screen answers it while it has the keyboard. Said, so the key that loses there is no surprise.
      const partner = chatShadowPartner(name, bound.keys);
      const entry = actionByName(name);
      if (partner !== undefined) say(`${binding} is also "${partner.description}". While the Claude screen has the keyboard, the Claude one answers it.`);
      else if (entry !== undefined && boxKeeps(entry, bound.keys)) say(`While you type in a Claude screen's box, ${binding} moves the caret there instead.`);
      else say('');
    }

    function render(): void {
      const list = document.createElement('ul');
      list.className = 'settings-list';
      rows.forEach((row, index) => {
        const item = document.createElement('li');
        item.className = row.kind === 'heading' ? 'settings-heading' : 'settings-row';
        if (index === selected) item.classList.add('selected');
        if (row.kind === 'heading') {
          item.textContent = row.label;
        } else {
          const label = document.createElement('span');
          label.className = 'settings-label';
          label.textContent = row.label;
          const value = document.createElement('span');
          value.className = 'settings-value';
          if (row.kind === 'color') {
            const swatch = document.createElement('span');
            swatch.className = 'settings-swatch';
            swatch.style.background = row.value;
            value.append(swatch, document.createTextNode(row.value));
          } else if (row.kind === 'key') {
            if (index === selected && armed !== null) value.textContent = 'press a key…';
            else value.append(row.binding === null ? 'unbound' : keycaps(row.binding));
            if (row.binding === null) value.classList.add('unbound');
          } else if (row.kind === 'base-parts' || row.kind === 'reset-keys' || row.kind === 'reset-all') {
            value.textContent = 'Enter';
          } else if (row.kind === 'host-port' && row.value === '') {
            value.textContent = 'not listening';
          } else if (row.kind === 'budget-percentage' && row.value === '') {
            value.textContent = row.empty;
          } else if (row.kind === 'worker-cap' && row.value === '') {
            value.textContent = 'no cap';
          } else {
            value.textContent = row.value === '' ? 'from the environment' : row.value;
          }
          item.append(label, value);
        }
        list.append(item);
      });
      footer.textContent = message !== '' ? message
        : 'Enter changes the row. x unbinds a key. Escape closes, or backs out of a row waiting '
          + 'for a key. Kept in ~/.config/dashboard/settings.json.';
      footer.classList.toggle('settings-message', message !== '');
      dialog.replaceChildren(list);
      list.children[selected]?.scrollIntoView({ block: 'nearest' });
    }

    // Enter opens a box in the row, Escape commits — the same gesture `t` makes on a card title.
    // Enter commits too: unlike a card description there is never a newline to type here.
    function startEditing(row: EditableRow): void {
      const input = document.createElement('input');
      input.className = 'settings-edit';
      input.value = row.value;
      // A shell or a font with a Persian name in it turns the box round as you type.
      input.dir = 'auto';
      editor = input;
      // Replaces the value in the row that is already on screen, so nothing moves under your hand.
      const item = dialog.querySelectorAll('.settings-row, .settings-heading')[selected];
      item?.querySelector('.settings-value')?.replaceChildren(input);
      input.focus();
      input.select();

      // Setting editor to null first, and moving the focus change to the very end, is what keeps this
      // safe to call twice: dialog.focus() fires this same input's blur synchronously, and the blur
      // listener below only re-enters finish while editor still points at the input it belongs to.
      function finish(): void {
        refresh();
        editor = null;
        const answer = editedSettings(settings, row, input.value);
        if ('refused' in answer) say(answer.refused);
        else commit(answer.settings);
        dialog.focus();
      }

      input.addEventListener('keydown', (event) => {
        // A dialog has focus, so no pane can hear this anyway, and Cmd+Enter is not a commit.
        if (isModified(event)) return;
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        // Enter and Escape both commit, exactly as the board's title editor does. Two screens that
        // disagreed about what Escape means would be worse than either answer.
        finish();
      });
      // Guarded the same way the board guards its own editors: dialog.focus() inside finish moves focus
      // off this input, which fires this listener before finish has returned. Without the check that
      // re-entry runs the whole commit a second time for one keystroke.
      input.addEventListener('blur', () => {
        if (editor === input) finish();
      });
    }

    // However the list closes without a choice, the live copy is painted back: the theme before, unless
    // the file moved meanwhile.
    async function pickTheme(): Promise<void> {
      const { on, choices } = themeChoices(current().theme);
      const chosen = await searchOverlay<ThemeChoice>({
        name: 'theme-picker',
        placeholder: 'Find a theme',
        rows: (query) => markedRows([...choices], on, (theme) => theme.name, query),
        empty: 'No theme by that name',
        glyph: () => 'sun',
        opensOn: on,
        highlights: (theme) => preview(theme?.colours ?? null),
      });
      // The list had the keyboard; the settings screen needs it back either way.
      dialog.focus();
      refresh();
      preview(null);
      if (chosen === undefined) return render();
      commit({ ...settings, theme: { ...chosen.colours } });
    }

    function activate(row: SettingsRow): void {
      if (row.kind === 'theme') return void pickTheme();
      if (row.kind === 'base-parts') return openPartsDemo(() => dialog.focus());
      if (row.kind === 'key') {
        armed = row.name;
        return say('');
      }
      if (row.kind === 'reset-keys') return commit(resetKeys(settings, isMac));
      if (row.kind === 'reset-all') return commit(resetAll(settings, isMac));
      if (row.kind === 'heading') return;
      // On or off, so Enter turns it over rather than opening a box.
      if (row.kind === 'toggle') return commit(toggled(settings, row.name));
      if (row.kind === 'budget-limit') return commit(nextBudgetLimit(settings));
      if (row.kind === 'host-token') {
        void navigator.clipboard.writeText(row.value);
        return say('Token copied');
      }
      startEditing(row);
    }

    dialog.addEventListener('keydown', (event) => {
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
      const row = rows[selected];
      switch (caselessKey(event.key)) {
        case 'ArrowDown':
          event.preventDefault();
          selected = stepSelection(rows, selected, 1);
          return render();
        case 'ArrowUp':
          event.preventDefault();
          selected = stepSelection(rows, selected, -1);
          return render();
        case 'Escape':
          event.preventDefault();
          return close();
        case 'Enter':
          event.preventDefault();
          // The file may have added or taken a row since the last drawing, and a box opens by position.
          render();
          return activate(row);
        case 'x':
          if (row.kind !== 'key') return;
          event.preventDefault();
          return commit(bindKey(settings, row.name, null));
        default:
          return;
      }
    });

    render();
    // openOverlay already made the dialog focusable; this is what takes the keyboard off the page
    // behind it, so the window listener never sees a keystroke meant for this screen.
    dialog.focus();
  });
}
