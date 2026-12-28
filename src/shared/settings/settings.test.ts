import { describe, expect, it } from 'vitest';
import {
  bindingName, bindKey, capMoved, defaultSettings, holderOfBinding, isFontSize, isHexColor, isPort, isSeeThrough, resetAll, parseSettings,
  openWindowBackground, terminalTheme, windowBackground, withoutShipped,
} from './settings';
import { ACTIONS, scopesOverlap } from '../keys/actions';
import { THEME } from '../app/theme';

describe('parseSettings', () => {
  it('starts the review loop on its own unless the file turns it off', () => {
    expect(parseSettings({}, false).review.autoLoop).toBe(true);
    expect(parseSettings({ review: { autoLoop: false } }, false).review.autoLoop).toBe(false);
    expect(parseSettings({ review: { autoLoop: 'no' } }, false).review.autoLoop).toBe(true);
  });

  // #290 merged with nobody's go-ahead: a review lands its pull request only when the file says so.
  it('leaves the merge to the user unless the file turns it on', () => {
    expect(parseSettings({}, false).review).toEqual({ autoLoop: true, autoMerge: false });
    expect(parseSettings({ review: { autoMerge: true } }, false).review).toEqual({ autoLoop: true, autoMerge: true });
    expect(parseSettings({ review: { autoMerge: 'yes' } }, false).review.autoMerge).toBe(false);
  });

  it('sounds a need unless the file turns it off', () => {
    expect(parseSettings({}, false).notices).toEqual({ sound: true });
    expect(parseSettings({ notices: { sound: false } }, false).notices).toEqual({ sound: false });
    expect(parseSettings({ notices: { sound: 'no' } }, false).notices).toEqual({ sound: true });
  });

  it('notifies of errors unless the file turns it off', () => {
    expect(parseSettings({}, false).errors).toEqual({ notify: true });
    expect(parseSettings({ errors: { notify: false } }, false).errors).toEqual({ notify: false });
    expect(parseSettings({ errors: { notify: 'no' } }, false).errors).toEqual({ notify: true });
  });
  it('opens files in nvim unless the file names VS Code', () => {
    expect(parseSettings({}, false).editor).toEqual({ code: false });
    expect(parseSettings({ editor: { code: true } }, false).editor).toEqual({ code: true });
  });

  it('lists ignored and dot files in the Explorer unless the file turns either off', () => {
    expect(parseSettings({}, false).explorer).toEqual({ showIgnored: true, showHidden: true });
    expect(parseSettings({ explorer: { showIgnored: false, showHidden: 'no' } }, false).explorer).toEqual({ showIgnored: false, showHidden: true });
  });
  it('has no weekly cap until the file names a percentage above 0 and at most 100', () => {
    const unset = { limit: 'cap', weeklyCap: null, dailyShare: null };
    expect(parseSettings({}, false).budget).toEqual(unset);
    expect(parseSettings({ budget: { weeklyCap: 74 } }, false).budget).toEqual({ ...unset, weeklyCap: 74 });
    expect(parseSettings({ budget: { weeklyCap: 100 } }, false).budget).toEqual({ ...unset, weeklyCap: 100 });
    for (const rubbish of [0, -5, 101, '74', null]) {
      expect(parseSettings({ budget: { weeklyCap: rubbish, dailyShare: rubbish } }, false).budget).toEqual(unset);
    }
  });

  it('reads the pace and none as limits, and anything else as the cap', () => {
    expect(parseSettings({ budget: { limit: 'pace', dailyShare: 12.5 } }, false).budget)
      .toEqual({ limit: 'pace', weeklyCap: null, dailyShare: 12.5 });
    expect(parseSettings({ budget: { limit: 'none' } }, false).budget.limit).toBe('none');
    expect(parseSettings({ budget: { limit: 'daily' } }, false).budget.limit).toBe('cap');
  });

  it('asks about an agent\'s tab after 30 idle minutes, the minutes the file names, or never for null', () => {
    expect(parseSettings({}, false).browser.idleMinutes).toBe(30);
    expect(parseSettings({ browser: { idleMinutes: 90 } }, false).browser.idleMinutes).toBe(90);
    expect(parseSettings({ browser: { idleMinutes: null } }, false).browser.idleMinutes).toBeNull();
    for (const rubbish of [0, -5, '30']) expect(parseSettings({ browser: { idleMinutes: rubbish } }, false).browser.idleMinutes).toBe(30);
  });

  it('proxies nothing unless the file names a server and its hosts', () => {
    expect(parseSettings({}, false).browser.proxy).toBeNull();
    expect(parseSettings({ browser: { proxy: { server: 'socks5://127.0.0.1:1080', hosts: ['*.instacoins.travel'] } } }, false).browser.proxy)
      .toEqual({ server: 'socks5://127.0.0.1:1080', hosts: ['*.instacoins.travel'] });
  });

  it('caps the workers at 4 a project and 8 in all unless the file names a whole number or none', () => {
    expect(parseSettings({}, false).workers).toMatchObject({ cap: 4, totalCap: 8 });
    expect(parseSettings({ workers: { cap: 6, totalCap: 10 } }, false).workers).toMatchObject({ cap: 6, totalCap: 10 });
    expect(parseSettings({ workers: { cap: 'none', totalCap: 'none' } }, false).workers).toMatchObject({ cap: null, totalCap: null });
    // How a save from the screen writes none back.
    expect(parseSettings({ workers: { cap: null, totalCap: null } }, false).workers).toMatchObject({ cap: null, totalCap: null });
    for (const rubbish of [0, -1, 2.5, '6']) {
      expect(parseSettings({ workers: { cap: rubbish, totalCap: rubbish } }, false).workers).toMatchObject({ cap: 4, totalCap: 8 });
    }
  });

  it('calls a silent worker stalled after 20 minutes unless the file names a number above 0', () => {
    expect(parseSettings({}, false).workers.stallMinutes).toBe(20);
    expect(parseSettings({ workers: { stallMinutes: 45 } }, false).workers.stallMinutes).toBe(45);
    for (const rubbish of [0, -5, '45', null]) expect(parseSettings({ workers: { stallMinutes: rubbish } }, false).workers.stallMinutes).toBe(20);
  });

  it('compacts an idle main over 150k tokens unless the file names another count, 0 for never', () => {
    expect(parseSettings({}, false).main.idleCompactionTokens).toBe(150_000);
    expect(parseSettings({ main: { idleCompactionTokens: 0 } }, false).main.idleCompactionTokens).toBe(0);
    for (const rubbish of [-5, '45', null]) expect(parseSettings({ main: { idleCompactionTokens: rubbish } }, false).main.idleCompactionTokens).toBe(150_000);
  });

  it('starts no language servers in workers unless the file turns them on', () => {
    expect(parseSettings({}, false).workers.languageServers).toBe(false);
    expect(parseSettings({ workers: { languageServers: true } }, false).workers.languageServers).toBe(true);
    expect(parseSettings({ workers: { languageServers: 'yes' } }, false).workers.languageServers).toBe(false);
  });

  it('starts workers without the extras unless the file turns them on', () => {
    expect(parseSettings({}, false).workers.extras).toBe(false);
    expect(parseSettings({ workers: { extras: true } }, false).workers.extras).toBe(true);
  });

  it('checks for updates unless the file turns it off', () => {
    expect(parseSettings({}, false).updates.check).toBe(true);
    expect(parseSettings({ updates: { check: false } }, false).updates.check).toBe(false);
    expect(parseSettings({ updates: { check: 'no' } }, false).updates.check).toBe(true);
  });

  it('updates from stable releases alone unless the file turns pre-releases on', () => {
    expect(parseSettings({}, false).updates.preReleases).toBe(false);
    expect(parseSettings({ updates: { preReleases: true } }, false).updates).toEqual({ check: true, preReleases: true });
    expect(parseSettings({ updates: { preReleases: 'alpha' } }, false).updates.preReleases).toBe(false);
  });

  it('gives the defaults for an empty object, a missing file, or rubbish', () => {
    const defaults = defaultSettings(true);
    expect(parseSettings({}, true)).toEqual(defaults);
    expect(parseSettings(null, true)).toEqual(defaults);
    expect(parseSettings('not an object', true)).toEqual(defaults);
    expect(parseSettings([], true)).toEqual(defaults);
  });

  it('gives every action an entry, so nothing downstream deals with a missing key', () => {
    const settings = parseSettings({ keys: { help: 'Ctrl+J' } }, true);
    for (const entry of ACTIONS) expect(settings.keys).toHaveProperty(entry.name);
    expect(settings.keys.help).toBe('Ctrl+J');
    expect(settings.keys['project-picker']).toBe('Ctrl+S');
  });

  it('keeps a binding written under an action\'s old name', () => {
    expect(parseSettings({ keys: { 'manager-close': 'Cmd+Shift+K' } }, true).keys['project-close'])
      .toBe('Cmd+Shift+K');
  });

  it('lets the new name win over the old one, including when it unbinds the key', () => {
    const both = { 'manager-close': 'Cmd+Shift+K', 'project-close': 'Ctrl+Shift+X' };
    expect(parseSettings({ keys: both }, true).keys['project-close']).toBe('Ctrl+Shift+X');
    const unbound = { 'manager-close': 'Cmd+Shift+K', 'project-close': null };
    expect(parseSettings({ keys: unbound }, true).keys['project-close']).toBeNull();
  });

  it('tells an unbound action apart from a missing one', () => {
    expect(parseSettings({ keys: { help: null } }, true).keys.help).toBeNull();
    expect(parseSettings({ keys: {} }, true).keys.help).toBe('Ctrl+H');
  });

  it('writes a hand-edited binding back in canonical form', () => {
    expect(parseSettings({ keys: { help: 'shift+ctrl+j' } }, true).keys.help).toBe('Ctrl+Shift+J');
  });

  it('costs one setting for one typo, never the whole file', () => {
    const settings = parseSettings({
      keys: { help: 'Hyper+J', 'project-picker': 'Ctrl+G' },
      theme: { red: 'not a colour', green: '#00ff00' },
      font: { name: '', size: 'big' },
      shellCommand: 42,
    }, true);
    expect(settings.keys.help).toBe('Ctrl+H');
    expect(settings.keys['project-picker']).toBe('Ctrl+G');
    expect(settings.theme.red).toBe(THEME.red);
    expect(settings.theme.green).toBe('#00ff00');
    expect(settings.font.name).toBe('JetBrains Mono');
    expect(settings.font.size).toBe(13);
    expect(settings.shellCommand).toBe('');
  });

  it('reads the weather place, and falls back to Tehran for a blank or missing one', () => {
    expect(parseSettings({}, true).weatherPlace).toBe('Tehran');
    expect(parseSettings({ weatherPlace: '  ' }, true).weatherPlace).toBe('Tehran');
    expect(parseSettings({ weatherPlace: 4 }, true).weatherPlace).toBe('Tehran');
    expect(parseSettings({ weatherPlace: 'Shiraz' }, true).weatherPlace).toBe('Shiraz');
  });

  it('ignores a colour the theme does not have and a key no action answers to', () => {
    const settings = parseSettings({ theme: { chartreuse: '#7fff00' }, keys: { 'no-such-action': 'Ctrl+Z' } }, true);
    expect(settings.theme).not.toHaveProperty('chartreuse');
    expect(settings.keys).not.toHaveProperty('no-such-action');
  });

  // The screen cannot make this state — bindKey displaces whoever held the key — but a hand-edited
  // file can, and then one of the two silently never fires while both print their key.
  it('takes a clashing key off whichever action comes second', () => {
    const settings = parseSettings({ keys: { 'board-sort': 'U', 'board-undo': 'U' } }, true);
    expect(settings.keys['board-sort']).toBe('U');
    expect(settings.keys['board-undo']).toBeNull();
  });

  // Otherwise the row order in ACTIONS decides it: `board-sort` is listed first, so the default nobody
  // typed would keep S and the line that was typed would come back unbound with nothing saying why.
  it('lets a written binding take a key off a default, whichever is listed first', () => {
    const undo = parseSettings({ keys: { 'board-undo': 'S' } }, true);
    expect(undo.keys['board-undo']).toBe('S');
    expect(undo.keys['board-sort']).toBeNull();
    const help = parseSettings({ keys: { help: 'Ctrl+B' } }, true);
    expect(help.keys.help).toBe('Ctrl+B');
    expect(help.keys['mode-board']).toBeNull();
  });

  // One typo costs one setting: `help` falls back to Ctrl+H, and that fallback must not then unbind the
  // Ctrl+H the file deliberately gave undo.
  it('does not let a typo fall back onto a key another line asked for', () => {
    const settings = parseSettings({ keys: { help: 'Hyper+J', 'board-undo': 'Ctrl+H' } }, true);
    expect(settings.keys['board-undo']).toBe('Ctrl+H');
    expect(settings.keys.help).toBeNull();
  });

  it('leaves a key shared by two screens that never meet alone', () => {
    const settings = parseSettings({ keys: { 'board-sort': 'U', 'terminal-next': 'U' } }, true);
    expect(settings.keys['board-sort']).toBe('U');
    expect(settings.keys['terminal-next']).toBe('U');
  });

  // The file is written back from this object, so its row order is the order a hand-editor sees next time.
  // Settling a clash reorders the loop, not the result: without the seed, the two lines below come back
  // last and the whole file shuffles under someone who only edited one key.
  it('keeps the rows in table order however the clashes were settled', () => {
    const settings = parseSettings({ keys: { 'board-undo': 'S', help: 'Ctrl+B' } }, true);
    expect(Object.keys(settings.keys)).toEqual(ACTIONS.map((entry) => entry.name));
  });

  it('ships different key defaults per platform', () => {
    expect(defaultSettings(true).keys['project-next']).toBe('Cmd+]');
    expect(defaultSettings(false).keys['project-next']).toBe('Ctrl+]');
    expect(defaultSettings(false).keys['terminal-clear-line']).toBeNull();
  });
});

describe('holderOfBinding', () => {
  const settings = defaultSettings(true);

  it('names the action already holding the key', () => {
    expect(holderOfBinding(settings, 'board-undo', 'Ctrl+S')).toBe('project-picker');
  });

  it('says nothing about the action asking, or about a free key', () => {
    expect(holderOfBinding(settings, 'project-picker', 'Ctrl+S')).toBeNull();
    expect(holderOfBinding(settings, 'help', 'Ctrl+Shift+F9')).toBeNull();
  });

  // A board key and a terminal key never meet: neither fires on the other's screen.
  it('lets two screens hold the same key', () => {
    // Alt+J is terminal-move-down, and a terminal and a board are never on screen at once.
    expect(holderOfBinding(settings, 'board-undo', 'Alt+J')).toBeNull();
  });

  // The manager's board is a board and a manager section at once, so a board key and a strip key
  // really are both live there — the settings screen has to say so before you bind over one.
  it('catches a clash between a board key and the manager strip', () => {
    expect(holderOfBinding(settings, 'board-undo', 'Alt+H')).toBe('section-previous');
  });

  // A global key is heard everywhere, so it clashes with both screens and they with it.
  it('catches a clash with a global key from either side', () => {
    expect(holderOfBinding(settings, 'board-undo', 'Ctrl+H')).toBe('help');
    expect(holderOfBinding(settings, 'help', 'D')).toBe('board-delete');
  });
});

describe('bindKey', () => {
  it('gives the key to the action and takes it from whoever had it', () => {
    const next = bindKey(defaultSettings(true), 'board-undo', 'Ctrl+S');
    expect(next.keys['board-undo']).toBe('Ctrl+S');
    expect(next.keys['project-picker']).toBeNull();
  });

  it('unbinds with null and leaves everyone else alone', () => {
    const next = bindKey(defaultSettings(true), 'help', null);
    expect(next.keys.help).toBeNull();
    expect(next.keys['project-picker']).toBe('Ctrl+S');
  });

  it('does not empty the action it is binding when it already holds the key', () => {
    expect(bindKey(defaultSettings(true), 'help', 'Ctrl+H').keys.help).toBe('Ctrl+H');
  });
});

describe('the two refusals the settings screen prints', () => {
  it('takes a six-digit hex colour and nothing else', () => {
    expect(isHexColor('#cc6666')).toBe(true);
    expect(isHexColor('#CC6666')).toBe(true);
    expect(isHexColor('#ccc')).toBe(false);
    expect(isHexColor('cc6666')).toBe(false);
    expect(isHexColor('red')).toBe(false);
    expect(isHexColor('')).toBe(false);
  });

  // Outside this range you get a window of panes you cannot read and no way to see the screen that
  // would put it back.
  it('takes a font size between 6 and 72', () => {
    expect(isFontSize('13')).toBe(true);
    expect(isFontSize('13.5')).toBe(true);
    expect(isFontSize('5')).toBe(false);
    expect(isFontSize('73')).toBe(false);
    expect(isFontSize('big')).toBe(false);
    expect(isFontSize('')).toBe(false);
  });
});

describe('holderOfBinding, across overlapping scopes', () => {
  it('sees a manager-page key and a board key as holding the same key', () => {
    // They really do collide: the manager's board is board mode on the manager page, so both are
    // heard there at once.
    expect(scopesOverlap('manager-page', 'board')).toBe(true);
    expect(scopesOverlap('board', 'manager-page')).toBe(true);
    // The handwriting page is part of the notes screen, which the manager has not: it is heard beside the
    // notes keys and nothing else's.
    expect(scopesOverlap('ink', 'notes')).toBe(true);
    expect(scopesOverlap('notes', 'ink')).toBe(true);
    expect(scopesOverlap('ink', 'manager-page')).toBe(false);
    expect(scopesOverlap('ink', 'global')).toBe(true);
    expect(scopesOverlap('ink', 'board')).toBe(false);
    expect(scopesOverlap('ink', 'terminals')).toBe(false);
    expect(scopesOverlap('ink', 'manager')).toBe(false);
    expect(scopesOverlap('notes', 'manager-page')).toBe(false);
    // The drawer's width keys are heard beside Explorer's, in the same drawer, and beside no screen's.
    expect(scopesOverlap('drawer', 'explorer')).toBe(true);
    expect(scopesOverlap('explorer', 'drawer')).toBe(true);
    expect(scopesOverlap('drawer', 'terminals')).toBe(false);
    // The terminal panel's height keys are a pane's grow and shrink keys, never heard with them, and so are
    // the diff panel's width keys.
    expect(scopesOverlap('panel', 'terminals')).toBe(false);
    expect(scopesOverlap('diff', 'terminals')).toBe(false);
  });

  it('sees the diff panel\'s keys and the pane numbers it hears as holding the same key', () => {
    const settings = defaultSettings(true);
    expect(holderOfBinding(settings, 'diff-wider', 'Cmd+2')).toBe('terminal-focus-2');
    expect(holderOfBinding(settings, 'terminal-focus-2', 'Alt+H')).not.toBeNull();
    expect(holderOfBinding(settings, 'diff-wider', 'Alt+=')).toBeNull();
  });

  it('sees the terminal panel\'s keys and the shell keys it hears as holding the same key', () => {
    const settings = defaultSettings(false);
    expect(holderOfBinding(settings, 'panel-taller', 'Ctrl+Shift+C')).toBe('terminal-copy');
    expect(holderOfBinding(settings, 'panel-shorter', 'Ctrl+Shift+V')).toBe('terminal-paste');
    // A pane's grow key and the panel's share Alt+= and never meet; the copy key meets both.
    expect(holderOfBinding(settings, 'panel-taller', 'Alt+=')).toBeNull();
    expect(bindKey(settings, 'terminal-copy', 'Alt+=').keys).toMatchObject({ 'terminal-copy': 'Alt+=', 'terminal-grow': null, 'panel-taller': null });
  });

  it('sees two screens that are never on at once as free of each other', () => {
    expect(scopesOverlap('terminals', 'board')).toBe(false);
    expect(scopesOverlap('terminals', 'manager-page')).toBe(false);
  });

  it('has global colliding with everything', () => {
    expect(scopesOverlap('global', 'terminals')).toBe(true);
    expect(scopesOverlap('manager-page', 'global')).toBe(true);
  });
});

describe('host and remote', () => {
  it('defaults to no port, no token and no remote', () => {
    const settings = parseSettings({}, true);
    expect(settings.host).toEqual({ port: null, token: '', bind: '127.0.0.1' });
    expect(settings.remote).toEqual({ address: '', token: '' });
  });

  it('keeps a port in range and drops one outside it', () => {
    expect(parseSettings({ host: { port: 7777 } }, true).host.port).toBe(7777);
    expect(parseSettings({ host: { port: 0 } }, true).host.port).toBeNull();
    expect(parseSettings({ host: { port: 70000 } }, true).host.port).toBeNull();
    expect(parseSettings({ host: { port: '7777' } }, true).host.port).toBeNull();
  });

  it('binds loopback unless the file names an interface', () => {
    expect(parseSettings({ host: { port: 7777 } }, true).host.bind).toBe('127.0.0.1');
    expect(parseSettings({ host: { bind: '  ' } }, true).host.bind).toBe('127.0.0.1');
    expect(parseSettings({ host: { bind: 7 } }, true).host.bind).toBe('127.0.0.1');
    expect(parseSettings({ host: { bind: ' 0.0.0.0 ' } }, true).host.bind).toBe('0.0.0.0');
  });

  it('keeps a token and a remote as written', () => {
    const settings = parseSettings({ host: { token: 'abc' }, remote: { address: '10.0.0.2:7777', token: 'xyz' } }, true);
    expect(settings.host.token).toBe('abc');
    expect(settings.remote).toEqual({ address: '10.0.0.2:7777', token: 'xyz' });
  });
});

describe('the window zoom', () => {
  it('keeps a factor in range and reads anything else as 100%', () => {
    expect(parseSettings({ zoom: 1.2 }, false).zoom).toBe(1.2);
    for (const zoom of [0.5, 3, '1', null, Number.NaN]) {
      expect(parseSettings({ zoom }, false).zoom).toBe(1);
    }
    expect(parseSettings({}, false).zoom).toBe(1);
  });

  it('leaves 100% out of the file and keeps a chosen level', () => {
    expect(withoutShipped({ zoom: 1 }, false)).toEqual({});
    expect(withoutShipped({ zoom: 1.25 }, false)).toEqual({ zoom: 1.25 });
  });
});

describe('the window opacity', () => {
  it('reads a number from 0.2 to 1, and anything else as the shipped 1', () => {
    expect(parseSettings({ opacity: 0.7 }, false).opacity).toBe(0.7);
    expect(parseSettings({ opacity: 0.2 }, false).opacity).toBe(0.2);
    for (const opacity of [0.1, 0, 1.5, -1, '0.7', null, Number.NaN]) {
      expect(parseSettings({ opacity }, false).opacity).toBe(1);
    }
    expect(parseSettings({}, false).opacity).toBe(1);
  });

  it('makes the window see-through below 1 only', () => {
    expect(isSeeThrough(parseSettings({ opacity: 0.7 }, false))).toBe(true);
    expect(isSeeThrough(parseSettings({}, false))).toBe(false);
  });

  it('keeps an out-of-range opacity in the file, though it reads as 1', () => {
    expect(withoutShipped({ opacity: 0.1 }, false)).toEqual({ opacity: 0.1 });
    expect(parseSettings({ opacity: 0.1 }, false).opacity).toBe(1);
  });

  it('opens a see-through window on the background at its opacity, an opaque one on the background', () => {
    expect(windowBackground(parseSettings({ opacity: 0.7, theme: { background: '#282c34' } }, false))).toBe('#b3282c34');
    expect(windowBackground(parseSettings({ theme: { background: '#282c34' } }, false))).toBe('#282c34');
  });

  it('recolours an open window by how it was made, not by the opacity alone', () => {
    const faint = parseSettings({ opacity: 0.7, theme: { background: '#282c34' } }, false);
    const solid = parseSettings({ theme: { background: '#282c34' } }, false);
    expect(openWindowBackground(faint, true)).toBe('#b3282c34');
    expect(openWindowBackground(solid, true)).toBe('#282c34');
    expect(openWindowBackground(faint, false)).toBe('#282c34');
    expect(openWindowBackground(solid, false)).toBe('#282c34');
  });

  it('clears the terminal background only when see-through, so the pane behind paints it', () => {
    const theme = terminalTheme(parseSettings({ opacity: 0.7, theme: { background: '#101010' } }, false));
    expect(theme.background).toBe('#10101000');
    expect(theme.foreground).toBe(THEME.foreground);
    expect(terminalTheme(parseSettings({}, false)).background).toBe(THEME.background);
  });
});

describe('isPort', () => {
  it('accepts 1 to 65535 and nothing else', () => {
    expect(isPort('1')).toBe(true);
    expect(isPort('65535')).toBe(true);
    expect(isPort('0')).toBe(false);
    expect(isPort('65536')).toBe(false);
    expect(isPort('77.5')).toBe(false);
    expect(isPort('')).toBe(false);
    expect(isPort(7777)).toBe(true);
    expect(isPort(77.5)).toBe(false);
  });
});

describe('resetAll', () => {
  it('keeps the token, the remote and the proxy, and resets the port and the bind to loopback', () => {
    const settings = parseSettings({
      host: { port: 7777, token: 'abc', bind: '0.0.0.0' }, remote: { address: '10.0.0.2:7777', token: 'xyz' }, weatherPlace: 'Oslo',
      browser: { proxy: { server: 'socks5://127.0.0.1:1080', hosts: ['*.instacoins.travel'] } },
    }, true);
    const reset = resetAll(settings, true);
    expect(reset.host).toEqual({ port: null, token: 'abc', bind: '127.0.0.1' });
    expect(reset.remote).toEqual(settings.remote);
    expect(reset.browser.proxy).toEqual(settings.browser.proxy);
    expect(reset.weatherPlace).toBe(defaultSettings(true).weatherPlace);
  });

  it('names the key an action is on, and an unbound one as Nothing', () => {
    const settings = defaultSettings(true);
    expect(bindingName(settings, 'project-picker')).toBe(settings.keys['project-picker']);
    expect(bindingName(bindKey(settings, 'project-picker', null), 'project-picker')).toBe('Nothing');
  });
});

describe.each(['model', 'everyModel'] as const)('workers.%s', (field) => {
  it('reads a model trimmed, and none in any case as no model', () => {
    expect(parseSettings({ workers: { [field]: ' fable ' } }, false).workers[field]).toBe('fable');
    expect(parseSettings({ workers: { [field]: 'none' } }, false).workers[field]).toBeNull();
    expect(parseSettings({ workers: { [field]: ' None ' } }, false).workers[field]).toBeNull();
  });
});

describe('capMoved', () => {
  const settings = defaultSettings(true);
  const moved = (field: string, value: unknown) => capMoved(settings, { ...settings, workers: { ...settings.workers, [field]: value } });

  // Every field of workers but these is a cap: a new one this list does not name fails here until
  // capMoved compares it, or it is named as no cap.
  const NOT_CAPS = ['stallMinutes', 'languageServers', 'extras', 'model', 'effort', 'everyModel'];
  it.each(Object.keys(settings.workers).filter((field) => !NOT_CAPS.includes(field)))('says a move of %s, and to no cap', (field) => {
    expect(moved(field, 99)).toBe(true);
    expect(moved(field, null)).toBe(true);
  });

  it('says nothing moved for an unchanged cap or a stall time', () => {
    expect(capMoved(settings, { ...settings, workers: { ...settings.workers } })).toBe(false);
    expect(moved('stallMinutes', 5)).toBe(false);
  });
});

describe('profiles and rules', () => {
  const written = { profiles: { quick: { agent: 'one', level: 'yolo' }, plain: 'x' }, rules: { worker: 'quick' }, projects: { '/crm': 'x' } };

  it('are held as written, mistakes too, so a save loses none', () => {
    const settings = parseSettings(written, false);
    expect(settings).toMatchObject(written);
    expect(withoutShipped(settings, false)).toMatchObject(written);
    expect(parseSettings({}, false)).toMatchObject({ profiles: {}, rules: {}, projects: {} });
  });

  it('stay when everything else is reset', () => {
    expect(resetAll(parseSettings(written, false), false)).toMatchObject(written);
  });
});
