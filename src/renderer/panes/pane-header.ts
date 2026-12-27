import { icon, type IconName } from '../app/icons';
import { paneState, type PaneReading } from './pane-state';

// The band along the top of a worker's card and of main's (index.css's .pane-name): the state dot, the
// name, then the worker's buttons. The dot is no span, so the name is the band's one span child.

// `focus` puts the keyboard in the pane, which a click on the band does as a click on a row does.
export function paneHeader(label: string, controls: HTMLElement | undefined, focus: () => void): HTMLElement {
  const header = document.createElement('div');
  header.className = 'pane-name';
  const dot = document.createElement('i');
  dot.setAttribute('role', 'img');
  const name = document.createElement('span');
  name.textContent = label;
  header.append(dot, name, ...(controls ? [controls] : []));
  // Held from blurring the pane it is on, which would drop the keyboard until the click.
  header.addEventListener('mousedown', (event) => event.preventDefault());
  header.addEventListener('click', focus);
  return header;
}

export function setHeaderLabel(header: Element | null | undefined, label: string): void {
  const name = header?.querySelector(':scope > span');
  if (name) name.textContent = label;
}

export function drawHeaderDot(header: Element | null | undefined, reading: PaneReading): void {
  const dot = header?.querySelector<HTMLElement>(':scope > i');
  if (!dot) return;
  const { dot: colour, word } = paneState(reading);
  // On the card too, whose border says the pane waiting on you (index.css).
  if (header?.parentElement) header.parentElement.dataset.state = colour;
  if (dot.title === word) return;
  dot.className = `session-dot ${colour}`;
  dot.title = word;
  dot.setAttribute('aria-label', word);
}

// A button in the band. It takes no keyboard, and its click is not the band's.
export function headerButton(glyph: IconName, title: string, act: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.title = title;
  button.append(icon(glyph));
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    act();
  });
  return button;
}

// The branch's changes beside the worker. Hidden where Files is off, by diff-panel.ts as that changes.
export function changesButton(act: () => void): HTMLButtonElement {
  const button = headerButton('branch', 'Changes beside it', act);
  button.classList.add('pane-changes');
  return button;
}
