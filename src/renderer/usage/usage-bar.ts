import './usage-bar.css';
import type { DashboardBridge } from '../../shared/app/bridge';
import { planMeters } from '../../shared/chat/chat-status';
import { isActionOn } from '../../shared/features/features';
import { actionByName } from '../../shared/keys/actions';
import { iconOnlyButton } from '../app/icons';
import type { Page } from '../app/page';
import { focusedChat } from '../app/page-keyboard';
import { meterOf } from '../chat/chat-foot-view';
import { showUsage } from '../chat/chat-usage-view';
import { planUsage, screenToMeasure } from './plan-usage';

// The plan's five-hour and seven-day meters on the status bar, once for every pane, and the button that
// reads them again. A click on them opens the popup the usage key opens. Nothing is drawn until a
// Claude screen has measured, nor where the usage feature is off.
export function createUsageBar(options: {
  bridge: DashboardBridge; say(message: string): void; page(): Page; closed(): void;
}): { element: HTMLElement; render(): void } {
  const element = document.createElement('div');
  element.className = 'usage-bar';
  element.hidden = true;
  const meters = document.createElement('span');
  meters.className = 'usage-bar-meters';
  meters.title = 'Plan usage';
  meters.addEventListener('click', () => void showUsage(options.bridge, planUsage, element, options.say).then(options.closed));
  // The Claude screen with the keyboard, as the refresh key; else main's, else any on the page.
  const refresh = iconOnlyButton('chat-foot-refresh', 'refresh', 'Refresh the usage meters', () => {
    const page = options.page();
    const screen = screenToMeasure([focusedChat(page), page.chat, ...page.panes.map((pane) => pane.screen)]);
    options.say(screen ? '' : 'No Claude screen on this page to read the usage from.');
    screen?.runCommand('refresh-usage');
  });
  element.append(meters, refresh);
  // A click leaves the keyboard where it was.
  element.addEventListener('mousedown', (event) => event.preventDefault());

  let drawn = '';
  function render(): void {
    const measure = planUsage.latest();
    const usageKey = actionByName('claude-usage')!;
    const isOn = isActionOn(usageKey, options.page().project.path);
    const shown = measure && isOn ? planMeters(measure, Date.now()) : [];
    refresh.classList.toggle('busy', planUsage.isBusy());
    // Asked on every redraw of the status bar, a keystroke on a card included.
    const key = JSON.stringify(shown);
    if (key === drawn) return;
    drawn = key;
    element.hidden = shown.length === 0;
    meters.replaceChildren(...shown.map(meterOf));
  }
  planUsage.watch(render);
  return { element, render };
}
