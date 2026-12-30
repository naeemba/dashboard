import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { galleryPage, isLocalTab, localFiles, localPath, sameGrant, tooWideForAPage } from './local-files';

it('tells a tab that shows a file from a page', () => {
  expect(['dashboard-file://a1/page.html', 'https://example.com/dashboard-file:', ''].map(isLocalTab)).toEqual([true, false, false]);
});

// A file's bytes as net.fetch would answer them: here, the path it was asked for.
const fetchFile = async (url: string): Promise<Response> => new Response(fileURLToPath(url));

const root = temporaryFolder('local-files-');
const qa = path.join(root, 'qa190');
mkdirSync(path.join(qa, 'shots'), { recursive: true });
writeFileSync(path.join(qa, 'gallery.html'), '<img src="shots/a.png">');
writeFileSync(path.join(qa, 'shots', 'a.png'), 'a');
writeFileSync(path.join(qa, 'shots', "b & c's.jpg"), 'b');
writeFileSync(path.join(qa, 'shots', 'notes.txt'), 'n');
writeFileSync(path.join(qa, 'shots', '._a.png'), 'm');
mkdirSync(path.join(qa, '.git'));
writeFileSync(path.join(qa, '.git', 'config'), 'c');
writeFileSync(path.join(qa, '.env'), 'e');
writeFileSync(path.join(root, 'secret.txt'), 's');
writeFileSync(path.join(root, 'page.html'), 'p');
writeFileSync(path.join(root, 'home.png'), 'h');
// Windows makes a symbolic link only with a privilege CI's runner may lack: the link is then a plain
// missing file, which is not found all the same.
try {
  symlinkSync(path.join(root, 'secret.txt'), path.join(qa, 'shots', 'link.png'));
} catch {
  // not found below either way
}

const files = localFiles(fetchFile, root);
const served = async (asked: string): Promise<string> => {
  const url = await files.serve(asked);
  if (typeof url !== 'string') throw new Error(url.refused);
  return url;
};
const body = async (url: string): Promise<{ status: number; text: string }> => {
  const answer = await files.respond({ url });
  return { status: answer.status, text: await answer.text() };
};
const real = (file: string): Promise<string> => import('node:fs/promises').then(({ realpath }) => realpath(file));

describe('localPath', () => {
  it('reads a file address and a whole path as a file, and anything else as an address', () => {
    expect(localPath('file:///tmp/qa190/gallery.html')).toBe('/tmp/qa190/gallery.html');
    expect(localPath('file:///tmp/a%20b/x.png')).toBe('/tmp/a b/x.png');
    expect(localPath('file:///C:/shots/x.png')).toBe('C:/shots/x.png');
    expect(localPath('/tmp/qa190')).toBe('/tmp/qa190');
    expect(localPath('~/shots')).toBe('~/shots');
    expect(localPath('C:\\shots')).toBe('C:\\shots');
    for (const address of ['example.com', 'localhost:5173', '//example.com', 'https://example.com/a', 'gallery.html']) {
      expect(localPath(address)).toBeNull();
    }
  });
});

describe('sameGrant', () => {
  it('holds a frame to the grant of its top page', () => {
    expect(sameGrant('dashboard-file://g1/b.html', 'dashboard-file://g1/a.html')).toBe(true);
    expect(sameGrant('dashboard-file://g2/b.html', 'dashboard-file://g1/a.html')).toBe(false);
    expect(sameGrant('dashboard-file://g1/b.html', 'https://g1/a.html')).toBe(false);
    expect(sameGrant('https://g1/b.html', 'https://g1/a.html')).toBe(false);
    expect(sameGrant('dashboard-file://g1/b.html', '')).toBe(false);
  });
});

describe('tooWideForAPage', () => {
  it("holds a disk's root, home and a folder above it, never a folder inside home", () => {
    expect(tooWideForAPage(path.parse(root).root, qa)).toBe(true);
    expect(tooWideForAPage(root, root)).toBe(true);
    expect(tooWideForAPage(root, qa)).toBe(true);
    expect(tooWideForAPage(qa, root)).toBe(false);
  });
});

describe('galleryPage', () => {
  it('escapes a name in the text and encodes it in the address', () => {
    const page = galleryPage('shots', ['b <&>.jpg']);
    expect(page).toContain('src="b%20%3C%26%3E.jpg"');
    expect(page).toContain('<figcaption>b &#60;&#38;&#62;.jpg</figcaption>');
    expect(galleryPage('empty', [])).toContain('No images in this folder.');
  });
});

describe('localFiles', () => {
  it('serves an .html page with the files beside it, under a grant of its folder', async () => {
    const url = await served(path.join(qa, 'gallery.html'));
    expect(url).toMatch(/^dashboard-file:\/\/[0-9a-f-]{36}\/gallery\.html$/);
    expect(await body(url)).toEqual({ status: 200, text: await real(path.join(qa, 'gallery.html')) });
    expect((await body(new URL('shots/a.png', url).href)).text).toBe(await real(path.join(qa, 'shots', 'a.png')));
    expect(await served(path.join(qa, 'gallery.html'))).toBe(url);
  });

  it('answers a file with no referrer and no cache', async () => {
    const answer = await files.respond({ url: await served(path.join(qa, 'gallery.html')) });
    expect(answer.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(answer.headers.get('Cache-Control')).toBe('no-store');
  });

  it('never serves what is above the folder, or a link out of it', async () => {
    const url = await served(path.join(qa, 'gallery.html'));
    const host = new URL(url).host;
    for (const escape of ['.env', '.git/config', 'shots/../.env', '../secret.txt', '..%2Fsecret.txt', 'shots/..%2F..%2Fsecret.txt', 'shots/link.png', '%E0%A4%A', 'missing.png', 'shots']) {
      expect((await body(`dashboard-file://${host}/${escape}`)).status).toBe(404);
    }
    expect((await body('dashboard-file://not-a-grant/gallery.html')).status).toBe(404);
  });

  it("shows a folder's images, and serves only its images", async () => {
    const url = await served(path.join(qa, 'shots'));
    expect((await body(new URL('a.png', url).href)).status).toBe(200);
    expect((await body(new URL('notes.txt', url).href)).status).toBe(404);
    expect((await body((await served(qa)) + 'gallery.html')).status).toBe(404);
    expect(url).toMatch(/^dashboard-file:\/\/[0-9a-f-]{36}\/$/);
    const { text } = await body(url);
    expect(text).toContain('src="a.png"');
    expect(text).toContain(`src="${encodeURIComponent("b & c's.jpg")}"`);
    expect(text).not.toContain('notes.txt');
    expect(text).not.toContain('._a.png');
    expect(text.indexOf('a.png')).toBeLessThan(text.indexOf('b%20'));
  });

  it('shows one image alone, and grants nothing else in its folder', async () => {
    const url = await served(path.join(qa, 'shots', 'a.png'));
    const { text } = await body(url);
    expect(text).toContain('src="a.png"');
    expect(text).not.toContain('b%20');
    expect((await body(new URL('a.png', url).href)).status).toBe(200);
    expect((await body(new URL('notes.txt', url).href)).status).toBe(404);
  });

  it('serves a PDF itself, and grants nothing else in its folder', async () => {
    const paper = path.join(qa, 'shots', 'the paper.pdf');
    writeFileSync(paper, 'd');
    const url = await served(paper);
    expect(await body(url)).toEqual({ status: 200, text: await real(paper) });
    expect((await body(new URL('a.png', url).href)).status).toBe(404);
  });

  it("takes back an address it granted, as a file's tab shows it, and refuses one it did not", async () => {
    const url = await served(path.join(qa, 'gallery.html'));
    expect(await files.serve(new URL('shots/a.png', url).href)).toBe(new URL('shots/a.png', url).href);
    expect(await files.serve('dashboard-file://gone/a.html')).toMatchObject({ refused: expect.stringContaining('open its file again') });
  });

  it('refuses a dotfile named as the page', async () => {
    writeFileSync(path.join(qa, '.preview.html'), 'p');
    expect(await files.serve(path.join(qa, '.preview.html'))).toMatchObject({ refused: expect.stringContaining('dotfile') });
  });

  it('reads ~ as the home folder', async () => {
    expect(await served('~/qa190/gallery.html')).toMatch(/\/gallery\.html$/);
  });

  it('refuses what is not there, and a file that is no page, image or PDF', async () => {
    expect(await files.serve('/nowhere/at/all.html')).toEqual({ refused: 'there is no file or folder at /nowhere/at/all.html' });
    const notes = path.join(qa, 'shots', 'notes.txt');
    expect(await files.serve(notes)).toEqual({ refused: `${notes} is not a web page, an image, a PDF or a folder` });
  });

  it('never grants a page the home folder whole, while an image or a gallery there serves only images', async () => {
    expect(await files.serve(path.join(root, 'page.html'))).toMatchObject({ refused: expect.stringContaining('would share all of') });
    expect(await localFiles(fetchFile, qa).serve(path.join(root, 'page.html'))).toMatchObject({ refused: expect.stringContaining('would share all of') });
    const image = await served(path.join(root, 'home.png'));
    expect((await body(new URL('home.png', image).href)).status).toBe(200);
    expect((await body(new URL('page.html', image).href)).status).toBe(404);
    const gallery = await served('~');
    expect((await body(new URL('home.png', gallery).href)).status).toBe(200);
    expect((await body(new URL('secret.txt', gallery).href)).status).toBe(404);
  });
});
