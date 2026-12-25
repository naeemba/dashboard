import './chat-ask.css';
import { fieldAbout, fieldChoices, fieldsOf, takes, typedValue } from '../../shared/chat/chat-elicitation';
import { clampIndex } from '../../shared/app/clamp-index';
import { isModified } from '../keys/shortcuts';

// The box over the prompt that holds what a session is waiting on: a title over rows that the arrows
// walk and Enter answers. What is asked and what each row answers are its caller's. Escape is not read
// here: it is the screen's interrupt, which gives up on whatever is asked as it stops the turn.

export type AskRow = { element: HTMLElement; act(): void; input?: HTMLInputElement };

export type AskRows = {
  element: HTMLElement;
  row(label: string, detail: string, act: () => void): AskRow;
  typedRow(label: string, placeholder: string, act: (typed: string) => void, initial?: string): AskRow;
  draw(title: string, detail: HTMLElement[], next: AskRow[], start: number): void;
  hide(): void;
  selected(): number;
  select(index: number): void;
  focus(): void;
};

export const paragraph = (text: string) => Object.assign(document.createElement('p'), { textContent: text });

export function createAskRows(): AskRows {
  const element = document.createElement('div');
  element.className = 'chat-ask';
  element.tabIndex = -1;
  element.hidden = true;
  let rows: AskRow[] = [];
  let selected = 0;

  function mark(index: number): void {
    selected = clampIndex(index, rows.length - 1);
    rows.forEach((row, at) => row.element.classList.toggle('selected', at === selected));
    rows[selected]?.element.scrollIntoView({ block: 'nearest' });
  }

  function focus(): void {
    (rows[selected]?.input ?? element).focus();
  }

  function select(index: number): void {
    mark(index);
    focus();
  }

  function row(label: string, detail: string, act: () => void): AskRow {
    const line = document.createElement('div');
    line.className = 'chat-ask-row';
    const name = document.createElement('b');
    name.textContent = label;
    line.append(name);
    if (detail) {
      const more = document.createElement('span');
      more.textContent = detail;
      line.append(more);
    }
    return { element: line, act };
  }

  // A row with a box to type into, which the arrows land on and Enter answers from.
  function typedRow(label: string, placeholder: string, act: (typed: string) => void, initial = ''): AskRow {
    const input = document.createElement('input');
    input.className = 'chat-ask-other';
    input.placeholder = placeholder;
    input.value = initial;
    input.dir = 'auto';
    const made = row(label, '', () => act(input.value.trim()));
    made.element.append(input);
    return { ...made, input };
  }

  function draw(title: string, detail: HTMLElement[], next: AskRow[], start: number): void {
    const heading = document.createElement('div');
    heading.className = 'chat-ask-title';
    heading.textContent = title;
    rows = next;
    rows.forEach((each, index) => each.element.addEventListener('click', () => {
      select(index);
      if (!each.input) each.act();
    }));
    // Asked before the rows go, as a row with the keyboard drops it. Only a box that had it takes it: a
    // question comes up while the person types somewhere else, and their Enter must not answer it.
    const hadKeyboard = element.contains(document.activeElement);
    element.hidden = false;
    element.replaceChildren(heading, ...detail, ...rows.map((each) => each.element));
    mark(start);
    if (hadKeyboard) focus();
  }

  element.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      select(selected + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      rows[selected]?.act();
    }
  });

  return {
    element, row, typedRow, draw, select, focus,
    hide() {
      element.hidden = true;
      element.replaceChildren();
    },
    selected: () => selected,
  };
}

// A form asked a field at a time, with the rows chat-elicitation.ts says, and accepted after the last.
// Decline is the last row of every step, made fresh each time, since `draw` adds a click listener to
// every row it is handed.
export function askForm({ draw, row, typedRow }: AskRows, form: {
  title: string; about: HTMLElement[]; schema: unknown; accept(values: Record<string, unknown>): void; decline(): void;
}): void {
  const { title, about, accept } = form;
  const decline = () => row('Decline', '', form.decline);
  const fields = fieldsOf(form.schema);
  const content: Record<string, unknown> = {};
  const advance = (at: number) => (at + 1 < fields.length ? field(at + 1) : accept(content));
  function field(at: number, refused: string | null = null): void {
    const asked = fields[at];
    const store = (value: unknown) => {
      content[asked.key] = value;
      advance(at);
    };
    const { choices, start } = fieldChoices(asked);
    const next = choices.map((choice): AskRow => {
      if ('decline' in choice) return decline();
      if ('skip' in choice) return row(choice.label, '', () => advance(at));
      if ('value' in choice) return row(choice.label, '', () => store(choice.value));
      return typedRow(choice.label, choice.typed, (typed) => {
        const value = typedValue(asked, typed);
        if (value === 'skip') advance(at);
        else if (value === 'again') field(at, typed);
        else store(value.value);
      }, refused ?? asked.initial);
    });
    const notice = refused === null ? [] : [paragraph(`${refused ? `"${refused}" is not an answer here` : 'This one needs an answer'}. ${takes(asked)}.`)];
    draw(title, [...about, paragraph(fieldAbout(asked)), ...notice], next, start);
  }
  if (fields.length === 0) draw(title, about, [row('Accept', '', () => accept({})), decline()], 0);
  else field(0);
}
