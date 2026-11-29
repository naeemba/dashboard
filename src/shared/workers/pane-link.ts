// The reference to a pane that `pane run` and main's worker reports print beside the human line, and
// the Claude screen turns into a link to the pane. A pane id is what isPaneId accepts (terminals.ts);
// the address is spelled out so a bare `2:1` in a reply about times or ratios is never one.
import { PANE_ID_SOURCE } from '../panes/terminals';

export const PANE_LINK_PREFIX = 'dashboard://pane/';
export const PANE_ADDRESS = new RegExp(`${PANE_LINK_PREFIX}(${PANE_ID_SOURCE})`);

export function paneLink(id: string): string {
  return `${PANE_LINK_PREFIX}${id}`;
}

// The text cut at every pane address: the text between them at even places, each address's pane id at
// odd ones. Text with no address in it comes back as itself, alone.
export function splitAtPaneLinks(text: string): string[] {
  return text.split(PANE_ADDRESS);
}
