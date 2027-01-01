import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import type { PageKey } from '../browser/browser-keys';
import { dismissesViewer, frameNavigation, isPdfViewerFrame, viewerKey, windowMayNavigate } from './window-navigation';

describe('windowMayNavigate', () => {
  it("lets the dev server reload its own page", () => {
    expect(windowMayNavigate('http://127.0.0.1:5173/', 'http://127.0.0.1:5173')).toBe(true);
    expect(windowMayNavigate('http://127.0.0.1:5173/?t=1', 'http://127.0.0.1:5173')).toBe(true);
  });

  it('keeps every other address out under the dev server', () => {
    expect(windowMayNavigate('https://example.com/', 'http://127.0.0.1:5173')).toBe(false);
    expect(windowMayNavigate('http://127.0.0.1:5174/', 'http://127.0.0.1:5173')).toBe(false);
    expect(windowMayNavigate('http://localhost:5173/', 'http://127.0.0.1:5173')).toBe(false);
  });

  it('refuses every navigation in a packaged app', () => {
    expect(windowMayNavigate('file:///C:/Program%20Files/Dashboard/index.html', undefined)).toBe(false);
    expect(windowMayNavigate('https://example.com/', undefined)).toBe(false);
  });
});

describe('frameNavigation', () => {
  const viewerFrame = { isMainFrame: false, isWindowContents: true, isBrowserTab: false, fromUrl: '' };
  const windowFrame = { isMainFrame: true, isWindowContents: true, isBrowserTab: false, fromUrl: '' };

  it('keeps the PDF and the viewer pages in the frame', () => {
    expect(frameNavigation('blob:file:///3f2a-41c0', viewerFrame)).toBe('allow');
    expect(frameNavigation('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html', viewerFrame)).toBe('allow');
  });

  it('sends a page link to the browser', () => {
    expect(frameNavigation('https://vendor.example.com/datasheet', viewerFrame)).toBe('browser');
  });

  it('drops every other scheme', () => {
    expect(frameNavigation('file:///etc/passwd', viewerFrame)).toBe('refuse');
    expect(frameNavigation('javascript:alert(1)', viewerFrame)).toBe('refuse');
  });

  it("leaves the window's main frame to will-navigate", () => {
    expect(frameNavigation('http://127.0.0.1:5173/', windowFrame)).toBe('allow');
    expect(frameNavigation('file:///C:/Program%20Files/Dashboard/index.html', windowFrame)).toBe('allow');
  });

  it("judges a viewer's own main frame like any other", () => {
    const ownContents = { isMainFrame: true, isWindowContents: false, isBrowserTab: false, fromUrl: '' };
    expect(frameNavigation('https://vendor.example.com/datasheet', ownContents)).toBe('browser');
    expect(frameNavigation('blob:file:///3f2a-41c0', ownContents)).toBe('allow');
  });
});

describe("frameNavigation in a browser tab", () => {
  const tabFrame = { isMainFrame: true, isWindowContents: false, isBrowserTab: true, fromUrl: '' };
  const tabSubframe = { ...tabFrame, isMainFrame: false };

  it('keeps a web page, a dev server and an empty frame in the tab', () => {
    expect(frameNavigation('https://github.com/owner/repo/pull/3', tabFrame)).toBe('allow');
    expect(frameNavigation('http://localhost:5173/', tabFrame)).toBe('allow');
    expect(frameNavigation('https://www.youtube.com/embed/x', tabSubframe)).toBe('allow');
    expect(frameNavigation('about:blank', tabSubframe)).toBe('allow');
  });

  it('refuses a mail link, a file and a script', () => {
    expect(frameNavigation('mailto:someone@example.com', tabFrame)).toBe('refuse');
    expect(frameNavigation('file:///etc/passwd', tabFrame)).toBe('refuse');
    expect(frameNavigation('javascript:alert(1)', tabSubframe)).toBe('refuse');
  });

  it("lets a file's page go on inside its own grant, and a web page into none", () => {
    const filePage = { ...tabSubframe, fromUrl: 'dashboard-file://a1/gallery.html' };
    expect(frameNavigation('dashboard-file://a1/x.html', { ...tabSubframe, fromUrl: 'https://ads.example.com/' })).toBe('refuse');
    expect(frameNavigation('dashboard-file://a1/second.html', filePage)).toBe('allow');
    expect(frameNavigation('dashboard-file://a1/second.html', { ...filePage, isMainFrame: true })).toBe('allow');
    expect(frameNavigation('dashboard-file://b2/other.html', filePage)).toBe('refuse');
    expect(frameNavigation('dashboard-file://a1/x.html', { ...tabFrame, fromUrl: 'https://example.com/' })).toBe('refuse');
    expect(frameNavigation('dashboard-file://a1/x.html', { ...filePage, isBrowserTab: false })).toBe('refuse');
  });

  it('never lets a web page into the PDF viewer or a contents that is not a tab', () => {
    expect(frameNavigation('https://example.com/', { ...tabFrame, isBrowserTab: false })).toBe('browser');
  });
});

describe('isPdfViewerFrame', () => {
  const app = 'file:///opt/dashboard/index.html';
  const pdf = 'blob:file:///3f2a-41c0';
  const viewer = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html';

  it("takes the viewer's own frame and the PDF's frame inside it", () => {
    expect(isPdfViewerFrame(viewer, pdf)).toBe(true);
    expect(isPdfViewerFrame(pdf, viewer)).toBe(true);
  });

  it("leaves the iframe holding the viewer and a web page's frames alone", () => {
    expect(isPdfViewerFrame(pdf, app)).toBe(false);
    expect(isPdfViewerFrame('https://example.com/', undefined)).toBe(false);
    expect(isPdfViewerFrame('https://www.youtube.com/embed/x', 'https://example.com/')).toBe(false);
  });
});

describe('dismissesViewer', () => {
  const escape = { type: 'keyDown', key: 'Escape', shift: false, control: false, alt: false, meta: false };

  it('puts the viewer away on a bare Escape', () => {
    expect(dismissesViewer(escape)).toBe(true);
  });

  it('leaves a modified Escape, the key coming up and other keys alone', () => {
    expect(dismissesViewer({ ...escape, shift: true })).toBe(false);
    expect(dismissesViewer({ ...escape, type: 'keyUp' })).toBe(false);
    expect(dismissesViewer({ ...escape, key: 'Enter' })).toBe(false);
  });
});

describe('viewerKey', () => {
  const keys = defaultSettings(false).keys;
  const press = (code: string, key: string, held: Partial<PageKey> = {}): PageKey => ({
    type: 'keyDown', key, code, shift: false, control: false, alt: false, meta: false, ...held,
  });
  const ownContents = { isWindowContents: false, isBrowserTab: false };
  const windowContents = { isWindowContents: true, isBrowserTab: false };

  it('puts the viewer away on Escape from any contents', () => {
    expect(viewerKey(press('Escape', 'Escape'), keys, ownContents)).toBe('dismiss');
    expect(viewerKey(press('Escape', 'Escape'), keys, windowContents)).toBe('dismiss');
  });

  it("cancels a Files tab key in the viewer's own contents and forwards it", () => {
    expect(viewerKey(press('Tab', 'Tab', { control: true }), keys, ownContents))
      .toMatchObject({ forward: { code: 'Tab', ctrlKey: true }, cancel: true });
    expect(viewerKey(press('Tab', 'Tab', { control: true, shift: true }), keys, ownContents))
      .toMatchObject({ forward: { shiftKey: true } });
    expect(viewerKey(press('KeyW', 'w', { control: true }), keys, ownContents)).toMatchObject({ forward: { code: 'KeyW' } });
  });

  it("forwards a Files tab key from the window's contents without cancelling it", () => {
    expect(viewerKey(press('Tab', 'Tab', { control: true }), keys, windowContents)).toMatchObject({ cancel: false });
  });

  it("leaves the viewer its own keys, a global key, the key coming up and a browser tab's keys", () => {
    expect(viewerKey(press('KeyF', 'f', { control: true }), keys, ownContents)).toBeNull();
    expect(viewerKey(press('KeyB', 'b', { control: true }), keys, ownContents)).toBeNull();
    expect(viewerKey({ ...press('Tab', 'Tab', { control: true }), type: 'keyUp' }, keys, ownContents)).toBeNull();
    expect(viewerKey(press('Tab', 'Tab', { control: true }), keys, { isWindowContents: false, isBrowserTab: true })).toBeNull();
  });
});
