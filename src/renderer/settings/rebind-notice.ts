import { actionByName } from '../../shared/keys/actions';
import type { Settings } from '../../shared/settings/settings';
import { boxKeeps, chatShadowPartner } from '../keys/shortcuts';

// What the settings screen says after a rebind that bindKey did not settle: the key is still bound,
// but somewhere else answers it first. Empty when nothing does. Asked of the same predicates the
// lookup uses (lookup.ts), so the note and the key never disagree.
export function rebindNotice(name: string, binding: string, keys: Settings['keys']): string {
  const partner = chatShadowPartner(name, keys);
  if (partner !== undefined) {
    return `${binding} is also "${partner.description}". While the Claude screen has the keyboard, the Claude one answers it.`;
  }
  const entry = actionByName(name);
  if (entry !== undefined && boxKeeps(entry, keys)) return `While you type in a Claude screen's box, ${binding} moves the caret there instead.`;
  return '';
}
