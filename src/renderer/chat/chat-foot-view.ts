import type { CacheWarmth } from '../../shared/usage/cache-warmth';
import { baseIconButton } from '../parts/button';
import { FOOT_EFFORT, FOOT_MODE, FOOT_MODEL } from './foot-choices';
import { contextMeter, modelTone, type ChatMeasure, type StatusMeter, type StatusTone, type FootState } from '../../shared/chat/chat-status';

// The row under the Claude screen's box as DOM, one line however narrow the pane: on the left the model,
// the mode, the effort, what Claude is doing and how its workers stand; on the right how full the context
// is. The plan's limits are the account's, not the pane's, so they stand once on the status bar
// (usage-bar.ts). What a meter says is chat-status.ts's; this only builds the elements.

const STATE_LABELS: Record<FootState, string> = { ready: 'ready', working: 'working', waiting: 'waiting on you' };

export function stateName(state: FootState): HTMLSpanElement {
  const name = piece('chat-foot-state', STATE_LABELS[state]);
  name.dataset.state = state;
  return name;
}

export function meterOf(each: StatusMeter): HTMLElement {
  const meter = toned(piece('chat-meter', ''), each.tone);
  meter.style.setProperty('--used', `${Math.min(100, each.percentage)}%`);
  meter.append(
    piece('chat-meter-label', each.label), piece('chat-meter-bar', ''),
    piece('chat-meter-value', `${Math.floor(each.percentage)}%`),
    ...(each.detail ? [piece('chat-meter-detail', each.detail)] : []),
  );
  return meter;
}

// The model with its family's dot, which a click opens the model sheet from.
export const modelName = (model: string): HTMLElement => toned(piece(FOOT_MODEL, model), modelTone(model));

export function footSide(...pieces: HTMLElement[]): HTMLElement {
  const side = document.createElement('div');
  side.className = 'chat-foot-side';
  side.append(...pieces);
  return side;
}

// The v3 look's button at the foot's end, for the pointer: Enter in the box is the key. The old look
// hides it (chat-v3.css). The box keeps the keyboard.
function sendButton(enter: () => void): HTMLElement {
  const button = baseIconButton({ text: 'Send (Enter)', glyph: 'send', onPress: enter });
  button.classList.add('chat-send');
  button.tabIndex = -1;
  button.addEventListener('mousedown', (event) => event.preventDefault());
  return button;
}

export function createFoot(enter: () => void): HTMLElement {
  const foot = document.createElement('div');
  foot.className = 'chat-foot';
  foot.append(sendButton(enter));
  return foot;
}

// The send button stays where it is: taken out and put back under a pressed mouse, it loses the click.
export function redrawFoot(foot: HTMLElement, sides: HTMLElement[]): void {
  for (const side of foot.querySelectorAll('.chat-foot-side')) side.remove();
  foot.prepend(...sides);
}

export function piece(className: string, text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

// A popup row's thin bar, filled to `percentage` in a theme colour, the line's with none; hidden for a
// row with no percentage, so the columns still line up.
export function meterBar(percentage: number | null, tone: string | null): HTMLSpanElement {
  const bar = piece('chat-meter-bar', '');
  bar.style.setProperty('--tone', tone ? `var(--${tone})` : 'var(--line)');
  bar.style.setProperty('--used', `${Math.min(100, percentage ?? 0)}%`);
  bar.classList.toggle('empty', percentage === null);
  return bar;
}

function toned(element: HTMLElement, tone: StatusTone): HTMLElement {
  // Each tone is a theme colour of the same name; plain is the text's own.
  element.style.setProperty('--tone', `var(--${tone === 'plain' ? 'text' : tone})`);
  element.dataset.tone = tone;
  return element;
}

// The workers button, between what the agent is doing and the meters; a click opens the workers popup
// (chat-workers-view.ts). Not drawn while the session has no worker open.
export const FOOT_WORKERS = 'chat-foot-workers';

// The context meter, which a click opens the context popup from (chat-context-view.ts).
export const FOOT_CONTEXT = 'chat-foot-context';

// A part of the foot for its popup to open from, or in a card too short for the foot (chat.css) what is
// drawn instead: the box, or the question in its place.
export function footAnchor(foot: HTMLElement, part: string, stands: HTMLElement[]): HTMLElement | null {
  const found = foot.querySelector<HTMLElement>(`.${part}`);
  return found && ([found, ...stands].find((each) => each.checkVisibility()) ?? found);
}

// A meter as a foot shows it, its detail in the tooltip: the foot is one line, however narrow the pane.
export function footMeter(each: StatusMeter, note = ''): HTMLElement {
  const drawn = meterOf({ ...each, detail: null });
  drawn.title = [each.detail, note].filter(Boolean).join(' · ');
  return drawn;
}

// What the context meter's tooltip and its popup's heading add to its figures: whether the prompt cache
// is warm, then Claude Code's version.
export function contextNote(cache: CacheWarmth | null, version: string | null): string {
  return [cache?.text, version && `v${version}`].filter(Boolean).join(' · ');
}

export function footSides(model: string, mode: string, effort: string, ultrathink: boolean, state: FootState, measured: ChatMeasure | null, note: string, workers: string): HTMLElement[] {
  const effortName = piece(FOOT_EFFORT, effort);
  effortName.classList.toggle('ultrathink', ultrathink);
  const chosen = footSide(modelName(model), piece(FOOT_MODE, mode), effortName, stateName(state));
  if (workers) chosen.append(piece(FOOT_WORKERS, workers));
  if (!measured) return [chosen];
  const context = footMeter(contextMeter(measured.context), note);
  context.classList.add(FOOT_CONTEXT);
  return [chosen, footSide(context)];
}
