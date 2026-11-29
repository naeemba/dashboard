import { actionByName } from '../../shared/keys/actions';
import { formatBinding, keystrokeOf } from '../../shared/keys/binding';
import { labelled } from '../app/icons';
import { keycaps } from '../keys/keycaps';
import { confirmOverlay, openOverlay } from '../app/overlay';
import {
  bindKey, DEFAULT_WEATHER_PLACE, defaultSettings, holderOfBinding, isFontSize, isHexColor, BUDGET_PERCENTAGE_RANGE, isBudgetPercentage, isPort, resetAll, resetKeys,
  type Settings,
} from '../../shared/settings/settings';
import { nextBudgetLimit, settingsRows, stepSelection, toggled, withBudgetPercentage, withWorkerCap, type SettingsRow } from './settings-rows';
import { chatShadowPartner, isModified } from '../keys/shortcuts';

// Modifier keys pressed on their own are not a binding — you are still on your way to one. Without
// this, arming a row and reaching for Ctrl+Shift+K binds Ctrl the moment your finger lands.
const MODIFIER_CODES = /^(Control|Shift|Alt|Meta)(Left|Right)$/;

export function openSettings(
  // The window's live copy, which a change to settings.json made while the screen is open replaces.
  current: () => Settings,
  isMac: boolean,
  // Answers the save's refusal, shown on the screen, or null once it is saved.
  onChange: (next: Settings) => Promise<string | null>,
): Promise<void> {
  return new Promise<void>((resolve) => {
    let settings = current();
    // Every change starts from the live copy, so saving here never puts back lines the file has moved
    // past since the screen opened (`dashboard budget --cap`, an edit by hand).
    function refresh(): void {
      settings = current();
      rows = settingsRows(settings);
    }
    let rows = settingsRows(settings);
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

    const { dialog, remove } = openOverlay('settings', close);

    function commit(next: Settings): void {
      settings = next;
      void onChange(settings).then((refusal) => { if (refusal !== null) say(refusal); });
      rows = settingsRows(settings);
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
      say(partner === undefined ? '' : `${binding} is also "${partner.description}". While the Claude screen has the keyboard, the Claude one answers it.`);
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
          } else if (row.kind === 'reset-keys' || row.kind === 'reset-all') {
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
      const footer = document.createElement('p');
      footer.className = 'settings-footer';
      footer.textContent = message !== '' ? message
        : 'Enter changes the row. x unbinds a key. Escape closes, or backs out of a row waiting '
          + 'for a key. Kept in ~/.config/dashboard/settings.json.';
      if (message !== '') footer.classList.add('settings-message');
      dialog.replaceChildren(labelled('h2', 'dialog-title', 'settings', 'Settings'), list, footer);
      list.children[selected]?.scrollIntoView({ block: 'nearest' });
    }

    // Enter opens a box in the row, Escape commits — the same gesture the board uses for a card title.
    // Enter commits too: unlike a card description there is never a newline to type here.
    function startEditing(row: SettingsRow): void {
      if (row.kind === 'heading' || row.kind === 'key'
        || row.kind === 'reset-keys' || row.kind === 'reset-all' || row.kind === 'host-token'
        || row.kind === 'toggle' || row.kind === 'budget-limit') return;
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
        const text = input.value.trim();
        if (row.kind === 'color') {
          if (!isHexColor(text)) say(`"${text}" is not a colour. Write it as #cc6666.`);
          else commit({ ...settings, theme: { ...settings.theme, [row.name]: text } });
        } else if (row.kind === 'font-size') {
          if (!isFontSize(text)) say(`"${text}" is not a font size. Anything from 6 to 72.`);
          else commit({ ...settings, font: { ...settings.font, size: Number(text) } });
        } else if (row.kind === 'font-name') {
          // A font the machine does not have is not something this can check: the browser reports no
          // error and xterm falls back to Menlo. An empty name means the one it shipped with.
          const name = text === '' ? defaultSettings(isMac).font.name : text;
          commit({ ...settings, font: { ...settings.font, name } });
        } else if (row.kind === 'weather-place') {
          // Blank is not a place the geocoder can find, so it means the one the app ships with.
          commit({ ...settings, weatherPlace: text === '' ? DEFAULT_WEATHER_PLACE : text });
        } else if (row.kind === 'host-port') {
          // Empty means do not listen. The laptop must also be told not to sleep on lid close; that is
          // the operating system's setting, not this one.
          if (text !== '' && !isPort(text)) say(`"${text}" is not a port. Anything from 1 to 65535, or empty to stop listening.`);
          else commit({ ...settings, host: { ...settings.host, port: text === '' ? null : Number(text) } });
        } else if (row.kind === 'budget-percentage') {
          // Empty means no cap, and `dashboard budget` then says it cannot tell; or, for the pace, a
          // seventh of the week a day, 5/7 of 100 on the fifth day since the reset.
          if (text !== '' && !isBudgetPercentage(text)) say(`"${text}" is not a ${row.noun}: ${BUDGET_PERCENTAGE_RANGE}, or empty for ${row.empty}.`);
          else commit(withBudgetPercentage(settings, row.field, text === '' ? null : Number(text)));
        } else if (row.kind === 'worker-cap') {
          // A lower cap stops nothing running: starts wait until fewer run (workers-decision-11).
          const next = withWorkerCap(settings, row.field, text);
          if (next === null) say(`"${text}" is not a number of workers: a whole number from 1, or empty for no cap.`);
          else commit(next);
        } else {
          // The shell. Empty is the file saying "work it out from the environment", which is a real
          // answer rather than a blank, so there is nothing to refuse.
          commit({ ...settings, shellCommand: text });
        }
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

    function activate(row: SettingsRow): void {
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
      return startEditing(row);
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
      switch (event.key) {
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
          return activate(row);
        // Caps Lock makes event.key "X" with shiftKey false, so the lower-case case alone switches the
        // unbind key off. Every other letter in this app reads event.code for the same reason.
        case 'x':
        case 'X':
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
