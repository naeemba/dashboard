import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { addressWord, evalRequest, parseBrowserCommand, wholeFiles } from './browser-cli';

const command = (...words: string[]) => {
  const parsed = parseBrowserCommand(words);
  return parsed.ok ? parsed.command : parsed.message;
};

describe('parseBrowserCommand', () => {
  it('reads open and tabs, with a project or without', () => {
    expect(command('open', 'localhost:5173')).toEqual({ verb: 'open', url: 'localhost:5173', project: null, read: null });
    expect(command('open', 'example.com', '--project', 'web')).toEqual({ verb: 'open', url: 'example.com', project: 'web', read: null });
    expect(command('tabs')).toEqual({ verb: 'tabs', project: null });
  });

  it('reads the page with open and go when --read or any read flag is given', () => {
    const read = { maxTokens: null, selector: null, scroll: false, find: null };
    expect(command('open', 'example.com', '--read')).toEqual({ verb: 'open', url: 'example.com', project: null, read });
    expect(command('open', 'example.com', '--find', 'salary')).toEqual({ verb: 'open', url: 'example.com', project: null, read: { ...read, find: 'salary' } });
    expect(command('go', '3', 'example.com', '--max-tokens', '500')).toEqual({ verb: 'go', tab: 3, url: 'example.com', read: { ...read, maxTokens: 500 } });
    expect(command('go', '3', 'example.com', '--max-tokens', '0')).toBe('--max-tokens takes a whole number above 0');
  });

  it('takes the line open prints where a tab is, and echoes a word that names none', () => {
    expect(command('close', 'opened tab 8')).toEqual({ verb: 'close', tab: 8 });
    expect(command('read', 'tab 8')).toEqual({ verb: 'read', tab: 8, maxTokens: null, selector: null, scroll: false, find: null });
    expect(command('eval', 'tab 8 to example.com', '--code', '1'))
      .toBe('browser eval needs a tab id, the one `browser open` or `browser tabs` prints; "tab 8 to example.com" is none');
  });

  it('reads the verbs that take only a tab', () => {
    for (const verb of ['claim', 'release', 'close', 'back', 'forward', 'reload', 'reset', 'console', 'network']) {
      expect(command(verb, '3')).toEqual({ verb, tab: 3 });
    }
  });

  it('reads each verb\'s words and flags', () => {
    expect(command('go', '3', 'example.com')).toEqual({ verb: 'go', tab: 3, url: 'example.com', read: null });
    expect(command('resize', '3', '390x844')).toEqual({ verb: 'resize', tab: 3, width: 390, height: 844 });
    expect(command('read', '3', '--max-tokens', '800', '--selector', '#main')).toEqual({ verb: 'read', tab: 3, maxTokens: 800, selector: '#main', scroll: false, find: null });
    expect(command('read', '3')).toEqual({ verb: 'read', tab: 3, maxTokens: null, selector: null, scroll: false, find: null });
    expect(command('read', '3', '--scroll')).toEqual({ verb: 'read', tab: 3, maxTokens: null, selector: null, scroll: true, find: null });
    expect(command('read', '3', '--find', '/salary|pay/', '--selector', 'main'))
      .toEqual({ verb: 'read', tab: 3, maxTokens: null, selector: 'main', scroll: false, find: '/salary|pay/' });
    expect(command('screenshot', '3', '--full')).toEqual({ verb: 'screenshot', tab: 3, full: true, element: null });
    expect(command('screenshot', '3', '--element', '.card')).toEqual({ verb: 'screenshot', tab: 3, full: false, element: '.card' });
    expect(command('snapshot', '3')).toEqual({ verb: 'snapshot', tab: 3, selector: null, near: null });
    expect(command('snapshot', '3', '--selector', 'form#apply')).toEqual({ verb: 'snapshot', tab: 3, selector: 'form#apply', near: null });
    expect(command('snapshot', '3', '--near', 'e12')).toEqual({ verb: 'snapshot', tab: 3, selector: null, near: 'e12' });
    expect(command('click', '3', 'e4')).toEqual({ verb: 'click', tab: 3, ref: 'e4' });
    expect(command('type', '3', 'e4', 'hello there')).toEqual({ verb: 'type', tab: 3, ref: 'e4', text: 'hello there' });
    expect(command('type', '3', 'Expenses:')).toEqual({ verb: 'type', tab: 3, ref: null, text: 'Expenses:' });
    expect(command('type', '3', '--text', 'e4')).toEqual({ verb: 'type', tab: 3, ref: null, text: 'e4' });
    expect(command('type', '3', 'e2', '--text', 'e4')).toEqual({ verb: 'type', tab: 3, ref: 'e2', text: 'e4' });
    expect(command('press', '3', 'Enter')).toEqual({ verb: 'press', tab: 3, key: 'Enter', ref: null });
    expect(command('press', '3', 'Enter', 'e4')).toEqual({ verb: 'press', tab: 3, key: 'Enter', ref: 'e4' });
    expect(command('upload', '3', 'e4', 'cv.pdf', '/home/me/letter.pdf'))
      .toEqual({ verb: 'upload', tab: 3, ref: 'e4', files: ['cv.pdf', '/home/me/letter.pdf'] });
    expect(command('eval', '3', 'jobs.js', '--wait-for', '.job'))
      .toEqual({ verb: 'eval', tab: 3, source: { file: 'jobs.js' }, waitFor: '.job', until: null, timeout: null, out: null, frame: null });
    expect(command('eval', '3', '--code', 'document.title', '--until', 'window.ready', '--timeout', '30', '--out', 'title.txt', '--frame', 'f2'))
      .toEqual({ verb: 'eval', tab: 3, source: { code: 'document.title' }, waitFor: null, until: 'window.ready', timeout: 30, out: 'title.txt', frame: 'f2' });
  });

  it('refuses what it cannot read, before the app is asked', () => {
    expect(command('claim')).toBe('browser claim needs a tab id, the one `browser open` or `browser tabs` prints; none was given');
    expect(command('claim', '3', 'extra')).toBe('browser claim takes only a tab id');
    expect(command('resize', '3', 'phone')).toBe('browser resize takes a tab id and a size, like 390x844');
    expect(command('type', '3', 'e4')).toBe('text missing: browser type <tab> <ref> "<text>"; to type e4 itself, --text e4');
    expect(command('type', '3')).toBe('browser type takes a tab id, maybe a ref, and the text');
    expect(command('type', '3', 'e4', 'a', 'b')).toBe('browser type takes a tab id, maybe a ref, and the text');
    expect(command('read', '3', '--max-tokens', '0')).toBe('--max-tokens takes a whole number above 0');
    expect(command('read', '3', '--max-tokens')).toBe('--max-tokens needs a value');
    expect(command('read', '3', '--find', '')).toBe('--find takes the text or /regex/ to look for');
    expect(command('screenshot', '3', '--full', '--element', 'a')).toBe('a screenshot is of the full page or of one element, not both');
    expect(command('snapshot', '3', '--selector', 'form', '--near', 'e2')).toBe('a snapshot is of the page, inside a selector or near a ref, one of them');
    expect(command('click', '3', 'e1', '--full')).toBe('no --full here; this command takes no flags');
    expect(command('read', '3', '--max-tokens=800')).toEqual({ verb: 'read', tab: 3, maxTokens: 800, selector: null, scroll: false, find: null });
    expect(command('open')).toBe('browser open takes one address');
    expect(command('eval', '3')).toBe('browser eval takes a tab id and a script file, or a tab id and --code');
    expect(command('eval', '3', 'jobs.js', '--code', '1')).toBe('browser eval takes a tab id and a script file, or a tab id and --code');
    expect(command('eval', '3', 'jobs.js', '--timeout', 'soon')).toBe('--timeout takes a whole number of seconds');
    expect(command('upload', '3', 'e4')).toBe('browser upload takes a tab id, a ref and one file or more');
    expect(command('fly', '3')).toMatch(/^no such verb: browser fly/);
  });
});

describe('wholeFiles', () => {
  it('reads a file from home, whole, or from the folder the command runs in', () => {
    const api = path.resolve('/work/api');
    expect(wholeFiles(['~/cv.pdf', '/tmp/a.pdf', 'docs/b.pdf'], '/home/me', api))
      .toEqual([path.join('/home/me', 'cv.pdf'), '/tmp/a.pdf', path.join(api, 'docs', 'b.pdf')]);
  });
});

describe('addressWord', () => {
  it('makes a path from the folder the command runs in whole, and leaves the rest to the app', () => {
    const qa = path.resolve('/tmp/qa190');
    const there = (file: string): boolean => [path.join(qa, 'gallery.html'), path.join(qa, 'shots')].includes(file);
    expect(addressWord('./gallery.html', qa, there)).toBe(path.join(qa, 'gallery.html'));
    expect(addressWord('../shots', qa, there)).toBe(path.resolve(qa, '..', 'shots'));
    expect(addressWord('.', qa, there)).toBe(qa);
    expect(addressWord('', qa, there)).toBe('');
    expect(addressWord('gallery.html', qa, there)).toBe(path.join(qa, 'gallery.html'));
    expect(addressWord('shots', qa, there)).toBe(path.join(qa, 'shots'));
    for (const word of ['/tmp/a.png', '~/a.png', 'file:///tmp/a.png', 'localhost:5173', 'example.com', '.env.example.com']) {
      expect(addressWord(word, qa, there)).toBe(word);
    }
  });
});

describe('evalRequest', () => {
  const evaluate = { verb: 'eval', tab: 3, source: { file: 'jobs.js' }, waitFor: '.job', until: null, timeout: 20, out: '/work/out.json', frame: 'f1' } as const;

  it('sends the script the file holds, in place of its path', () => {
    expect(evalRequest(evaluate, 'document.title')).toEqual({
      ok: true, request: { verb: 'eval', tab: 3, waitFor: '.job', until: null, timeout: 20, out: '/work/out.json', frame: 'f1', script: 'document.title' },
    });
  });

  it('refuses with the read\'s failure when the file cannot be read', () => {
    expect(evalRequest(evaluate, { failed: 'ENOENT: no such file' }))
      .toEqual({ ok: false, message: 'the script file could not be read: ENOENT: no such file' });
  });
});
