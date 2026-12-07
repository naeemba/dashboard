import type { DashboardBridge, LoadedSettings } from '../../shared/app/bridge';
import type { UsageSnapshot } from '../../shared/usage/usage';
import { usageSections, type UsageRow } from '../../shared/chat/chat-usage';
import { failureText } from '../../shared/errors/failure';
import { anchoredPopup, type PopupRow } from '../app/anchored-popup';
import { piece } from './chat-foot-view';
import type { Measures } from './chat-context-view';

// The usage popup, over the plan meters in the foot: every window the session reported, the plan, the
// budget and the app's own token counts. Which rows and how each reads is chat-usage.ts's; this reads
// the budget and the token counts once, then draws, again as each new measure lands. The rows are only
// read: the arrows walk them, Escape or a click beside closes it.

function row(each: UsageRow): PopupRow<never> {
  const bar = piece('chat-meter-bar', '');
  if (each.percentage !== null) {
    bar.style.setProperty('--tone', each.tone ? `var(--${each.tone})` : 'var(--line)');
    bar.style.setProperty('--used', `${Math.min(100, each.percentage)}%`);
  } else bar.classList.add('empty');
  const name = piece('chat-usage-name', each.name);
  return { key: each.key, cells: [name, bar, piece('chat-usage-value', each.value), piece('chat-usage-detail', each.detail ?? '')] };
}

export async function showUsage(bridge: DashboardBridge, measures: Measures, anchor: HTMLElement | null, say: (message: string) => void): Promise<void> {
  if (!anchor || !measures.latest()) return say('Nothing measured yet: usage is measured once Claude has answered.');
  let loaded: [LoadedSettings, UsageSnapshot];
  try {
    loaded = await Promise.all([bridge.getSettings(), bridge.readUsage()]);
  } catch (error: unknown) {
    return say(`Usage not shown: ${failureText(error)}`);
  }
  const [{ settings: { budget } }, usage] = loaded;
  // An open popup keeps what it showed through a new conversation, until the next measure lands.
  let shown = measures.latest();
  const current = () => (shown = measures.latest() ?? shown);
  await anchoredPopup<never>({
    name: 'chat-usage', anchor, heading: () => 'Usage · Escape closes',
    sections: () => {
      const measure = current();
      return measure ? usageSections(measure, budget, usage, Date.now()).map((section) => ({ title: section.title, rows: section.rows.map(row) })) : [];
    },
    watch: measures.watch,
  });
}
