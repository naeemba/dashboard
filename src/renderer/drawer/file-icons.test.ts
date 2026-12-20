import { describe, expect, it } from 'vitest';
import { fileLook } from './file-icons';

describe('fileLook', () => {
  it('reads the type from the extension, case ignored', () => {
    expect(fileLook('main.ts')).toEqual({ icon: 'fileCode', colour: 'blue' });
    expect(fileLook('package.JSON')).toEqual({ icon: 'fileData', colour: 'yellow' });
    expect(fileLook('README.md')).toEqual({ icon: 'fileText', colour: null });
    expect(fileLook('logo.png').icon).toBe('fileImage');
    expect(fileLook('install.sh').icon).toBe('fileTerminal');
  });

  it('gives a name with no extension the plain file, uncoloured', () => {
    expect(fileLook('bin')).toEqual({ icon: 'file', colour: null });
    expect(fileLook('archive.unknown')).toEqual({ icon: 'file', colour: null });
    expect(fileLook('constructor')).toEqual({ icon: 'file', colour: null });
    expect(fileLook('x.__proto__')).toEqual({ icon: 'file', colour: null });
  });

  it('reads a dotfile with no extension as configuration, and .env as a secret', () => {
    expect(fileLook('.gitignore').icon).toBe('fileConfig');
    expect(fileLook('.env').icon).toBe('fileKey');
    expect(fileLook('.env.local').icon).toBe('fileKey');
    expect(fileLook('.eslintrc.json').icon).toBe('fileData');
  });

  it('knows Makefile and Dockerfile by name', () => {
    expect(fileLook('Makefile').icon).toBe('fileConfig');
    expect(fileLook('Dockerfile').icon).toBe('fileConfig');
  });

  it('reads a lock file by its name before its extension, and a test before its language', () => {
    expect(fileLook('pnpm-lock.yaml').icon).toBe('fileLock');
    expect(fileLook('Cargo.lock').icon).toBe('fileLock');
    expect(fileLook('tree-order.test.ts')).toEqual({ icon: 'fileTest', colour: 'green' });
  });
});
