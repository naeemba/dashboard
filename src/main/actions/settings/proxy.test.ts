import { describe, expect, it } from 'vitest';
import type { BrowserProxy } from '../../../shared/browser/proxy';
import { bind } from '../action';
import { settingsProxy } from './proxy';

describe('settings.proxy', () => {
  it('writes a proxy that reads, clears on null, and refuses one that does not, writing nothing', async () => {
    const written: (BrowserProxy | null)[] = [];
    const proxy = bind(settingsProxy, { writeFile: (next) => { written.push(next); } });
    await expect(proxy.call({ proxy: { server: 'socks5://127.0.0.1:1055', hosts: ['*.Example.com'] } }))
      .resolves.toEqual({ output: '*.example.com through socks5://127.0.0.1:1055' });
    await expect(proxy.call({ proxy: null })).resolves.toEqual({ output: 'every site goes direct' });
    await expect(proxy.call({ proxy: { server: '127.0.0.1:1055', hosts: ['example.com'] } })).resolves.toEqual({
      refused: '"127.0.0.1:1055" is not a proxy server: socks5://, socks4://, http:// or https:// and its host, like socks5://127.0.0.1:1080',
    });
    await expect(proxy.call({ proxy: { server: 'http://proxy:3128', hosts: [] } }))
      .resolves.toEqual({ refused: 'no host listed: only the hosts a proxy lists go through it, like *.example.com' });
    expect(written).toEqual([{ server: 'socks5://127.0.0.1:1055', hosts: ['*.example.com'] }, null]);
  });
});
