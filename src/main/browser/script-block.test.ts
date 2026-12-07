import { Session, type Runtime } from 'node:inspector/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { scriptBlock, unfinishedNote } from './script-block';

// The block as V8 itself runs it: node's inspector takes the same Runtime.evaluate, replMode
// included, that browser-page.ts sends a tab.
describe('scriptBlock', () => {
  const session = new Session();
  beforeAll(() => { session.connect(); });
  afterAll(() => { session.disconnect(); });

  async function run(script: string): Promise<unknown> {
    // node's types do not name replMode, so the answer comes back untyped.
    const { result, exceptionDetails } = await session.post('Runtime.evaluate', { expression: scriptBlock(script), awaitPromise: true, replMode: true, returnByValue: true }) as unknown as Runtime.EvaluateReturnType;
    return exceptionDetails === undefined ? result.value : `threw ${exceptionDetails.exception?.description?.split('\n')[0] ?? exceptionDetails.text}`;
  }

  it('answers the last expression, and lets a second script declare the same const', async () => {
    expect(await run('const blockProbe = 1; blockProbe')).toBe(1);
    expect(await run('const blockProbe = 2; blockProbe')).toBe(2);
    expect(await run('class BlockProbe {}; BlockProbe.name')).toBe('BlockProbe');
    expect(await run('class BlockProbe {}; 3 // a closing comment')).toBe(3);
  });

  it('awaits at the top level', async () => {
    expect(await run('await 1; 5')).toBe(5);
    expect(await run('const five = await Promise.resolve(5); five + 1')).toBe(6);
  });

  it('keeps a leading use strict a directive, under comments too', async () => {
    expect(await run('\'use strict\'; strictProbe = 1; 2')).toBe('threw ReferenceError: strictProbe is not defined');
    expect(await run('// a header\n/* and another */\n"use strict"\nstrictProbe = 1; 2')).toBe('threw ReferenceError: strictProbe is not defined');
    expect(await run('"use strict" // be strict\nstrictProbe = 1; 2')).toBe('threw ReferenceError: strictProbe is not defined');
    expect(await run('/** doc ** */ \'use strict\' /* why */\nstrictProbe = 1; 2')).toBe('threw ReferenceError: strictProbe is not defined');
    expect(await run('\'use strict\'; const strict = await 1; strict')).toBe(1);
    expect(Reflect.has(globalThis, 'strictProbe')).toBe(false);
  });

  it('leaves a string that only starts like the directive alone', async () => {
    expect(await run('\'use strict\'.length')).toBe(10);
    expect(scriptBlock('\'use strict\' / 2')).toBe('{\n\'use strict\' / 2\n}');
    expect(scriptBlock('/* a */x \'use strict\'')).toBe('{\n/* a */x \'use strict\'\n}');
  });

  it('reads past hundreds of leading comments without stalling', () => {
    const started = Date.now();
    expect(scriptBlock(`${'/* note */\n'.repeat(500)}run()`).startsWith('{')).toBe(true);
    expect(scriptBlock(`/*${'*//*'.repeat(500)}`).startsWith('{')).toBe(true);
    expect(scriptBlock(`${'/* note */\n'.repeat(500)}'use strict'`).startsWith('\'use strict\';{')).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('says the braces are why an unfinished script fails on a }', async () => {
    const thrown = String(await run('const list = [1, 2')).replace('threw ', '');
    expect(thrown).toBe('SyntaxError: Unexpected token \'}\'');
    expect(unfinishedNote(thrown)).toBe('; the script runs inside braces, so one that ends unfinished fails on their closing }');
    expect(unfinishedNote('ReferenceError: jobs is not defined')).toBe('');
    expect(unfinishedNote(String(await run('JSON.parse(\'{"a":}\')')).replace('threw ', ''))).toBe('');
  });
});
