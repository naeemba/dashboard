import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { KnownFolders } from './known-folders';
import { projectNamed } from './project-named';

const FILE = '- name: new-crm\n  aka: [crm]\n  path: ~/Workspace/new-crm\n- name: new-shop\n  path: /shop\n- name: screensaver\n  aka: [mandala]\n  path: /screensaver\n';
const KNOWN: KnownFolders = { open: ['/home/me/dashboard', '/work/api'], recent: ['/home/me/insta', '/old/api'] };
const named = (word: string, text: string | null = FILE, known: KnownFolders = KNOWN) => projectNamed(text, 'projects.yaml', word, '/home/me', () => known);

describe('projectNamed', () => {
  it('finds a project by its exact name or aka, in any case, with ~ expanded', () => {
    expect(named('CRM')).toEqual({ ok: true, name: 'new-crm', path: path.join('/home/me', 'Workspace', 'new-crm') });
    expect(named('screensaver')).toEqual({ ok: true, name: 'screensaver', path: '/screensaver' });
  });

  it('expands a bare ~ to the home folder', () => {
    expect(named('a', '- name: a\n  path: "~"\n')).toEqual({ ok: true, name: 'a', path: '/home/me' });
  });

  it('refuses a path that is neither absolute nor under ~, which main would read against its own folder', () => {
    expect(named('a', '- name: a\n  path: Workspace/a\n')).toEqual({ ok: false, message: "a's path, Workspace/a, must start with / or ~" });
  });

  it('refuses a word that only comes close, naming every project it could be', () => {
    expect(named('new')).toEqual({ ok: false, message: 'no project is called new; it could be new-crm, new-shop' });
  });

  it('refuses a word that names nothing, listing the projects there are', () => {
    expect(named('zzz')).toEqual({ ok: false, message: 'no project is called zzz; projects.yaml has new-crm, new-shop, screensaver' });
  });

  it('says when the file is broken, and never looks among the open and recent folders then', () => {
    expect(named('dashboard', '- name: a\n')).toEqual({ ok: false, message: 'projects.yaml:1: project a has no path' });
  });

  it('with a file, never looks among the open and recent folders', () => {
    expect(named('dashboard', FILE, { open: ['/home/me/dashboard'], recent: [] })).toMatchObject({ ok: false, message: expect.stringContaining('no project is called dashboard') });
  });

  it('with no file, finds an open or recent folder by the name init would give it, in any case', () => {
    expect(named('Dashboard', null)).toEqual({ ok: true, name: 'dashboard', path: '/home/me/dashboard' });
    expect(named('insta', null)).toEqual({ ok: true, name: 'insta', path: '/home/me/insta' });
    expect(named('api-2', null)).toEqual({ ok: true, name: 'api-2', path: '/old/api' });
  });

  it('with no file, refuses a word two folders could be called, listing both and how to name one', () => {
    expect(named('API', null)).toEqual({ ok: false, message: 'API could be more than one open or recent project: /work/api, /old/api; name one by its path, or run "dashboard project init" and name it there' });
    // init calls /old/api api-2, the name /x/api-2's own folder already has.
    expect(named('api-2', null, { open: ['/work/api', '/old/api', '/x/api-2'], recent: [] })).toMatchObject({ ok: false, message: expect.stringContaining('/old/api, /x/api-2;') });
  });

  it('with no file, finds an open or recent folder by its path, ~ and a trailing separator included', () => {
    const dashboard = path.resolve('/home/me/dashboard');
    const api = path.resolve('/work/api');
    const folders = { open: [dashboard, api], recent: [] };
    expect(named('/work/api', null, folders)).toEqual({ ok: true, name: 'api', path: api });
    expect(named('/work/api/', null, folders)).toEqual({ ok: true, name: 'api', path: api });
    expect(named('~/dashboard', null, folders)).toEqual({ ok: true, name: 'dashboard', path: dashboard });
  });

  it('with no file, refuses a name no open or recent folder has, naming init', () => {
    expect(named('crm', null)).toMatchObject({ ok: false, message: expect.stringContaining('does not exist yet; "dashboard project init"') });
    expect(named('crm', null, null)).toMatchObject({ ok: false, message: expect.stringContaining('"dashboard project init"') });
  });
});
