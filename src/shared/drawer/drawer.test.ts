import { describe, expect, it } from 'vitest';
import { fileLanguage } from './drawer';

describe('fileLanguage', () => {
  it('names a file by its extension, any case, and one with none by its whole name', () => {
    expect(['a/README.md', 'p.YAML', 'p.yml', '.claude/settings.json', 'src/main.ts', 'Makefile', '.gitignore', 'a.md/x'].map(fileLanguage))
      .toEqual(['markdown', 'yaml', 'yaml', 'json', 'ts', 'makefile', 'gitignore', 'x']);
  });
});
