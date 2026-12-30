import './chat-link-menu.css';
import { opensInBrowser } from '../../shared/browser/browser';
import { isViewOn } from '../../shared/features/features';
import { failureText } from '../../shared/errors/failure';
import { icon } from '../app/icons';
import { chooseOption, type SelectOption } from '../parts/select';
import type { ChatViewOptions } from './chat-view';

// The small button beside a web link or a file link on a Claude screen, and its menu of where to open
// that one thing.

export const LINK_MENU = 'chat-link-menu';

export type LinkChoice = 'browser' | 'editor' | 'copy';

export type LinkDoors = { isBrowserOn: boolean; hasEditor: boolean; isAway: boolean };

// `isAway` is joined to a host: a file is then on the host's disk, and the browser reads this machine's.
export function linkChoices(file: string | undefined, { isBrowserOn, hasEditor, isAway }: LinkDoors): SelectOption<LinkChoice>[] {
  const browser: SelectOption<LinkChoice>[] = isBrowserOn && (file === undefined || (!isAway && opensInBrowser(file)))
    ? [{ name: 'Open in the project\'s browser', value: 'browser' }] : [];
  const editor: SelectOption<LinkChoice>[] = hasEditor ? [{ name: 'Open in the editor', value: 'editor' }] : [];
  return file === undefined
    ? [...browser, { name: 'Copy the link', value: 'copy' }]
    : [...editor, ...browser, { name: 'Copy the path', value: 'copy' }];
}

// Goes right after its link, which is how the menu finds what it is for.
export function linkMenuButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = LINK_MENU;
  button.title = 'Choose where to open it';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-haspopup', 'menu');
  button.append(icon('collapse'));
  return button;
}

export type LinkMenuPorts = Pick<ChatViewOptions, 'projectPath' | 'openInBrowser' | 'editFile' | 'hasEditor' | 'isAway' | 'onNotice' | 'onError'>;

// `back` gives the keyboard back to the screen, before the choice may take it elsewhere.
export async function openLinkMenu(button: HTMLElement, ports: LinkMenuPorts, back: () => void): Promise<void> {
  const link = button.previousElementSibling;
  if (!(link instanceof HTMLAnchorElement)) return;
  const { file, line } = link.dataset;
  const address = file ?? link.href;
  const options = linkChoices(file, {
    isBrowserOn: isViewOn('browser', ports.projectPath), hasEditor: file !== undefined && await ports.hasEditor(), isAway: ports.isAway(),
  });
  // Its entry was redrawn while main answered.
  if (!button.isConnected) return back();
  const chosen = await chooseOption(button, { heading: link.textContent ?? '', options });
  back();
  if (chosen?.value === 'browser') ports.openInBrowser(address);
  if (chosen?.value === 'editor') ports.editFile(address, Number(line) || undefined);
  if (chosen?.value === 'copy') {
    navigator.clipboard.writeText(address).then(
      () => ports.onNotice(`Copied ${address}`),
      (error: unknown) => ports.onError(`Not copied: ${failureText(error)}`),
    );
  }
}
