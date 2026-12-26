import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isNodeTooOld, OLDEST_NODE } from './runner-node';

describe('isNodeTooOld', () => {
  it.each(['v20.19.5', 'v22.11.0', 'v18.0.0'])('refuses %s', (version) => expect(isNodeTooOld(version)).toBe(true));

  it.each(['v22.12.0', 'v22.21.1', 'v24.0.0', 'v100.1.0'])('lets %s run', (version) => expect(isNodeTooOld(version)).toBe(false));

  it('asks for what the sandbox library asks for', () => {
    const library = path.resolve(import.meta.dirname, '../../../node_modules/@anthropic-ai/sandbox-runtime/package.json');
    expect((JSON.parse(readFileSync(library, 'utf8')) as { engines: { node: string } }).engines.node).toBe(`>=${OLDEST_NODE}.0`);
  });
});
