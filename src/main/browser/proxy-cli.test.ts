import { describe, expect, it } from 'vitest';
import { parseProxyCommand, shownProxy } from './proxy-cli';

describe('parseProxyCommand', () => {
  it('reads show, set and clear, and refuses anything else', () => {
    expect(parseProxyCommand([])).toEqual({ kind: 'show' });
    expect(parseProxyCommand(['clear'])).toEqual({ kind: 'write', proxy: null });
    expect(parseProxyCommand(['set', 'socks5://127.0.0.1:1055', 'a.com', '*.b.com']))
      .toEqual({ kind: 'write', proxy: { server: 'socks5://127.0.0.1:1055', hosts: ['a.com', '*.b.com'] } });
    for (const words of [['clear', 'x'], ['set'], ['set', 'socks5://127.0.0.1:1055'], ['on']]) {
      expect(parseProxyCommand(words).kind, words.join(' ')).toBe('refused');
    }
  });
});

describe('shownProxy', () => {
  const file = '/home/me/.config/dashboard/settings.json';
  it('names the proxy in force, none, or why the block reads as none', () => {
    const proxy = { server: 'socks5://127.0.0.1:1055', hosts: ['*.example.com'] };
    expect(shownProxy(JSON.stringify({ browser: { proxy } }), file)).toBe(`*.example.com through socks5://127.0.0.1:1055, set in ${file}`);
    expect(shownProxy(null, file)).toBe(`every site goes direct: no browser.proxy in ${file}`);
    expect(shownProxy('{"browser":{"proxy":null}}', file)).toBe(`every site goes direct: no browser.proxy in ${file}`);
    expect(shownProxy('{', file)).toBe(`${file} does not read, line 1: the file ends before the { of line 1 is closed: a running app keeps the proxy it had, and no launch starts until it is fixed`);
    for (const text of ['[]', 'null']) {
      expect(shownProxy(text, file)).toBe(`${file} does not hold an object: a running app keeps the proxy it had, and no launch starts until it is fixed`);
    }
    expect(shownProxy(JSON.stringify({ browser: { proxy: { ...proxy, hosts: [] } } }), file))
      .toBe(`browser.proxy in ${file} does not read, so every site goes direct: no host listed: only the hosts a proxy lists go through it, like *.example.com`);
  });
});
