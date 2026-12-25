import '@fontsource/vazirmatn/arabic-400.css';
import './markets.css';
import type { DashboardBridge } from '../../shared/app/bridge';
import { icon, type IconName } from '../app/icons';
import type { ThemeColour } from '../../shared/app/theme';
import { isTimerOn } from '../../shared/features/features';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import {
  formatChange, settle, type Forecast, type Quote, type Reading, type WeatherWord,
} from '../../shared/markets/markets';
import { createMarketRefresh } from './market-refresh';

// The line along the foot of the manager page: the date, the Persian date, the weather, each price with
// its 24h change, and the build. Ambient, so it takes one line and no keyboard focus: the refresh key
// reads every source again, and the expand key (or a click) opens a second line above it with each
// price's week, month and year and why a source failed. What the numbers mean is markets.ts's, and when
// each source reads again is market-refresh.ts's.

// Often enough for a price you glance at, rare enough to stay far inside every source's free limit.
const REFRESH_MS = 30 * 60_000;

const PERSIAN_DATE = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const GREGORIAN_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const PRICE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

// markets.ts's weather words, each with the icon drawn beside the temperature. Keyed by WeatherWord, so
// a word added there and not here fails to compile.
const WEATHER_ICONS: Record<WeatherWord, IconName> = {
  Clear: 'sun', 'Mostly clear': 'sun', 'Partly cloudy': 'cloudSun', Overcast: 'cloud', Fog: 'fog',
  Drizzle: 'drizzle', Rain: 'rain', Showers: 'rain', Snow: 'snow', 'Snow showers': 'snow', Thunderstorm: 'storm', Unknown: 'cloud',
};

// The Persian date the way it is written in Persian: the weekday, then day, month, year — "سه‌شنبه
// ۱۴ مهر ۱۴۰۵". ICU's fa-IR pattern runs the other way round, year first and the weekday last behind
// a comma, so the parts are put back in order here.
function persianDate(now: Date): string {
  const parts = Object.fromEntries(PERSIAN_DATE.formatToParts(now).map((piece) => [piece.type, piece.value]));
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

export type MarketsView = {
  element: HTMLElement; refresh(): void; toggle(): void;
  // Shown and read, or neither, as its feature is on: asked at launch and at each change of the switches.
  follow(): void;
};

type Child = string | HTMLElement;
// What one source draws: its piece of the foot line, and its piece of the expanded line.
type Drawn = { line: Child[]; more: Child[] };

function part(className: string, ...children: Child[]): HTMLElement {
  const element = document.createElement('span');
  element.className = className;
  element.append(...children);
  return element;
}

// One change, coloured by which way it went.
function change(value: number | null): HTMLElement {
  const figure = part('markets-change', formatChange(value));
  if (value !== null && value !== 0) figure.classList.add(value > 0 ? 'markets-up' : 'markets-down');
  return figure;
}

function quoteParts(glyph: IconName, label: string, unit: string, quote: Quote | null): Drawn {
  const name = [icon(glyph), part('markets-label', label)];
  if (quote === null) return { line: [...name, '—'], more: [] };
  return {
    line: [...name, PRICE.format(quote.price), part('markets-unit', unit), change(quote.day)],
    more: [part('markets-label', label), '1w', change(quote.week), '1m', change(quote.month), '1y', change(quote.year)],
  };
}

function forecastParts(forecast: Forecast | null): Drawn {
  if (forecast === null) return { line: [icon('cloud'), '—'], more: [] };
  const line: Child[] = [
    icon(WEATHER_ICONS[forecast.condition]),
    part('markets-label', `${Math.round(forecast.low)}° – ${Math.round(forecast.high)}°C`),
    part('markets-place', `${forecast.condition} in ${forecast.place}`),
  ];
  if (forecast.rain !== null) line.push(icon('droplet'), `${forecast.rain}%`);
  return { line, more: [] };
}

export function createMarketsView(bridge: DashboardBridge): MarketsView {
  const line = part('markets-line');
  const more = part('markets-more');
  const element = document.createElement('div');
  element.className = 'markets';
  element.append(more, line);
  const toggle = (): void => { element.classList.toggle('markets-open'); };
  // A click leaves the keyboard where it was, so a waiting pane or a half-typed command still gets the
  // next key, and then does what the expand key does.
  element.addEventListener('mousedown', (event) => event.preventDefault());
  element.addEventListener('click', toggle);

  // One source: its piece of each line, and its last good answer, kept on screen through a failed read.
  // A failure marks the piece and says why on the expanded line, named so you know which source it was.
  // The accent names a theme colour, so the icon follows whatever palette settings hold.
  function source<T>(name: string, accent: ThemeColour, parts: (value: T | null) => Drawn) {
    const item = part('markets-item');
    item.style.setProperty('--accent', `var(--${accent})`);
    const detail = part('markets-item');
    line.append(item);
    more.append(detail);
    let last: T | null = null;
    return {
      item,
      draw(reading: Reading<T>): void {
        const settled = settle(last, reading);
        last = settled.value;
        const drawn = parts(last);
        item.replaceChildren(...drawn.line);
        item.classList.toggle('markets-failed', settled.message !== '');
        item.title = settled.message;
        const note = settled.message === '' ? [] : [part('markets-note', `${name}: ${settled.message}`)];
        detail.replaceChildren(...drawn.more, ...note);
      },
    };
  }

  const dates = part('markets-item');
  const persian = part('markets-item markets-persian');
  persian.dir = 'rtl';
  line.append(dates, persian);
  const weather = source<Forecast>('Weather', 'blue', forecastParts);
  weather.item.classList.add('markets-weather');
  const quotes = [
    { market: 'btc' as const, ...source<Quote>('Bitcoin', 'yellow', (quote) => quoteParts('bitcoin', 'BTC', 'USD', quote)) },
    { market: 'usdt' as const, ...source<Quote>('Tether', 'green', (quote) => quoteParts('dollar', 'USDT', 'Toman', quote)) },
    { market: 'gold' as const, ...source<Quote>('Gold', 'brightYellow', (quote) => quoteParts('coins', 'Gold', 'USD/oz', quote)) },
  ];
  // Which build of the app you are looking at, there to be held up against main. vite.build-version.ts
  // says where the number comes from.
  line.append(part('markets-version', `v${__BUILD_VERSION__}`));

  function drawDate(reading: Reading<Forecast>): void {
    const now = new Date();
    dates.textContent = GREGORIAN_DATE.format(now);
    persian.textContent = persianDate(now);
    weather.draw(reading);
  }

  // A source's read, its timer, and its piece dimmed while it reads. The date itself needs no fetch, so
  // it is drawn again with the weather.
  function refresher(item: HTMLElement, read: () => Promise<void>): () => void {
    return createMarketRefresh(read, REFRESH_MS, (busy) => item.classList.toggle('busy', busy)).refresh;
  }

  const refreshes = [
    refresher(weather.item, () => bridge.readMarket('weather').then(drawDate)),
    ...quotes.map(({ market, draw, item }) => refresher(item, () => bridge.readMarket(market).then(draw))),
  ];

  // The dates are there before the first answer, which can take a few seconds: a failed reading with
  // nothing to say draws them, and the weather's `—`, with no mark.
  const refreshAll = (): void => refreshes.forEach((refresh) => refresh());
  drawDate({ ok: false, message: '' });
  // Nothing is read until the settings have said whether it is on.
  element.hidden = true;
  return {
    element, refresh: refreshAll, toggle,
    follow() {
      const isOn = isTimerOn('market-prices', MANAGER_PROJECT.path);
      if (isOn === !element.hidden) return;
      element.hidden = !isOn;
      if (isOn) refreshAll();
    },
  };
}
