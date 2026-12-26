import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';
import { nodeRefusal, nodeRefusalHere, OLDEST_NODE } from './runner-node';

describe('nodeRefusal', () => {
  it.each(['v20.19.5', 'v22.11.0', 'v18.0.0'])('names the version needed and the one found for %s', (version) => {
    expect(nodeRefusal(version)).toContain(`need Node ${OLDEST_NODE} or later`);
    expect(nodeRefusal(version)).toContain(version);
  });

  it.each(['v22.12.0', 'v22.21.1', 'v24.0.0', 'v100.1.0'])('lets %s run', (version) => expect(nodeRefusal(version)).toBeNull());

  it('leaves an answer that names no version to the start itself', () => expect(nodeRefusal('')).toBeNull());

  it('asks for what the sandbox library asks for', () => {
    const library = path.resolve(import.meta.dirname, '../../../node_modules/@anthropic-ai/sandbox-runtime/package.json');
    expect((JSON.parse(readFileSync(library, 'utf8')) as { engines: { node: string } }).engines.node).toBe(`>=${OLDEST_NODE}.0`);
  });
});

describe('nodeRefusalHere', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  posixCommandsOnly('asks the node on the PATH', async () => {
    const folder = temporaryFolder('runner-node-');
    writeFileSync(path.join(folder, 'node'), '#!/bin/sh\necho v20.19.5\n', { mode: 0o755 });
    vi.stubEnv('PATH', folder);
    expect(await nodeRefusalHere(folder)).toContain('v20.19.5');
  });

  it('leaves a PATH with no node on it to the start itself', async () => {
    const folder = temporaryFolder('runner-node-');
    vi.stubEnv('PATH', folder);
    expect(await nodeRefusalHere(folder)).toBeNull();
  });
});
