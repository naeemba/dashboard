import { chmodSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { realPath } from '../app/real-path';
import { temporaryFolder } from '../testing/temporary-folder';
import { outsidePrograms } from './outside-programs';

function place() {
  const base = realPath(temporaryFolder('outside-programs-'));
  const [system, project] = ['system', 'project/bin'].map((name) => path.join(base, name));
  for (const folder of [system, project]) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(path.join(folder, 'bwrap'), '');
    chmodSync(path.join(folder, 'bwrap'), 0o755);
  }
  return { base, system, project, mayWrite: [path.join(base, 'project')] };
}
const joined = (...folders: string[]): string => folders.join(path.delimiter);

describe('the programs that run outside the sandbox', () => {
  it('are never taken from a folder the program may write, under any name, or from a relative one', () => {
    const { base, system, project, mayWrite } = place();
    symlinkSync(project, path.join(base, 'link'), 'junction');
    const found = outsidePrograms(joined('', 'bin', project, path.join(base, 'link'), system), mayWrite);
    expect(found.searchPath).toBe(system);
    expect(found.find('bwrap')).toBe(path.join(system, 'bwrap'));
    expect(outsidePrograms(project, mayWrite).find('bwrap')).toBeUndefined();
  });

  it('are never a link to a file the program may write', () => {
    const { system, project, mayWrite } = place();
    writeFileSync(path.join(project, 'socat'), '');
    chmodSync(path.join(project, 'socat'), 0o755);
    symlinkSync(path.join(project, 'socat'), path.join(system, 'socat'));
    expect(outsidePrograms(system, mayWrite)).toMatchObject({ searchPath: '' });
    expect(outsidePrograms(system, mayWrite).find('socat')).toBeUndefined();
  });
});
