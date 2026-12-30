import { describe, expect, it } from 'vitest';
import {
  bytesPerSource, callTotals, debuggerPorts, decodeSegment, endlessWork, heapKinds, isDemoProcess, keyEvent, landing, ownerOf, programTotals, spread,
} from './calculations.mjs';

describe('isDemoProcess', () => {
  const demo = { group: 500, home: '/tmp/perf/home', userData: '/tmp/perf/userdata' };
  const process = (overrides) => ({ processGroup: 1, commandLine: 'zsh\0', environment: 'HOME=/home/me\0', ...overrides });

  it('takes the instance process group', () => {
    expect(isDemoProcess(process({ processGroup: 500 }), demo)).toBe(true);
  });

  it('takes a process carrying the demo user data or HOME', () => {
    expect(isDemoProcess(process({ commandLine: 'electron\0--user-data-dir=/tmp/perf/userdata\0' }), demo)).toBe(true);
    expect(isDemoProcess(process({ environment: 'PATH=/bin\0HOME=/tmp/perf/home\0' }), demo)).toBe(true);
  });

  it('leaves a shell that only sits under the demo folder', () => {
    expect(isDemoProcess(process({ environment: 'HOME=/home/me\0PWD=/tmp/perf/home\0OLDPWD=/tmp/perf/home/projects\0' }), demo)).toBe(false);
    expect(isDemoProcess(process({ environment: 'HOME=/tmp/perf/home2\0' }), demo)).toBe(false);
  });
});

describe('debuggerPorts', () => {
  it('reads the ports Electron chose for main and the renderer', () => {
    const stderr = 'Debugger listening on ws://127.0.0.1:45839/f9e3\nFor help, see: https://nodejs.org\n\nDevTools listening on ws://127.0.0.1:38231/devtools/browser/cf48\n';
    expect(debuggerPorts(stderr)).toEqual({ main: 45839, renderer: 38231 });
  });

  it('leaves a port out until its line has arrived', () => {
    expect(debuggerPorts('Debugger listening on ws://127.0.0.1:45839/f9e3\n')).toEqual({ main: 45839, renderer: undefined });
    expect(debuggerPorts('staged /tmp/dashboard-shot-1; running the demo\n')).toEqual({ main: undefined, renderer: undefined });
  });
});

describe('keyEvent', () => {
  it('sends Ctrl+digit as a shortcut that types nothing', () => {
    expect(keyEvent('Ctrl+2')).toEqual({ base: { modifiers: 2, key: '2', code: 'Digit2', windowsVirtualKeyCode: 50, nativeVirtualKeyCode: 50 }, text: undefined });
  });

  it('sets every modifier bit', () => {
    expect(keyEvent('Alt+Ctrl+Meta+Shift+t').base).toMatchObject({ modifiers: 15, key: 'T', code: 'KeyT' });
  });

  it('types a bare letter, and Shift alone still types', () => {
    expect(keyEvent('x').text).toBe('x');
    expect(keyEvent('Shift+t').text).toBe('T');
  });

  it('types a carriage return for a bare Enter only', () => {
    expect(keyEvent('Enter')).toMatchObject({ base: { code: 'Enter', windowsVirtualKeyCode: 13 }, text: '\r' });
    expect(keyEvent('Shift+Enter').text).toBeUndefined();
    expect(keyEvent('ArrowDown')).toMatchObject({ base: { windowsVirtualKeyCode: 40 }, text: undefined });
  });
});

describe('spread', () => {
  it('takes nearest-rank median and p90', () => {
    expect(spread([10, 1, 9, 2, 8, 3, 7, 4, 6, 5])).toEqual({ samples: 10, median: 6, p90: 10, max: 10 });
    expect(spread([4])).toEqual({ samples: 1, median: 4, p90: 4, max: 4 });
  });
});

describe('programTotals', () => {
  const process = (words, privateMB = 1, cpuPercent = 0, isMain = false) => ({ isMain, words, privateMB, cpuPercent });

  it('keeps what many small processes add up to', () => {
    const shells = Array.from({ length: 9 }, () => process(['/usr/bin/zsh'], 0.4, 0.125));
    expect(programTotals(shells)).toEqual({ zsh: { count: 9, privateMB: 4, cpuPercent: 1.1 } });
  });

  it('names main, a process of Electron by its type, a script node runs, and any other program', () => {
    const named = programTotals([
      process(['electron', '.'], 1, 0, true), process(['/opt/electron --type=renderer --app-path=/repo --lang=en', '']),
      process(['/usr/bin/node', '/app/pane-host-entry.js', '/tmp/socket']), process(['/usr/bin/git', 'status']),
    ]);
    expect(Object.keys(named)).toEqual(['main', 'renderer', 'pane-host-entry.js', 'git']);
  });
});

describe('landing', () => {
  it('counts from the press', () => {
    const entry = { start: 41000, paint: 48, handler: 3.6 };
    expect(landing({ entry, changed: 41320.4, late: [[41010, 61.7]] })).toEqual({ paint: 48, handler: 4, settled: 320, late: [[10, 62]] });
    expect(landing({ entry, changed: 0, late: [] }).settled).toBe(0);
  });

  it('gives no figure for a press the browser reported nothing of', () => {
    expect(landing({ entry: null, changed: 41873, late: [[41010, 60]] })).toEqual({ paint: null, handler: null });
  });
});

describe('callTotals', () => {
  it('puts the same work of two projects under one name', () => {
    expect(callTotals([
      ['readFileSync /demo/projects/alpha/.dashboard/board/cards/one.md', 2, 3], ['readFileSync /demo/projects/beta/.dashboard/board/cards/two.md', 1, 4],
    ], '/demo/projects')).toEqual({ 'readFileSync */.dashboard/board/board cards': '3x 7ms' });
  });

  it('keeps the ten that cost most, dearest first', () => {
    const totals = callTotals(Array.from({ length: 12 }, (_, index) => [`call ${index}`, 1, index]), '/demo/projects');
    expect(Object.keys(totals)).toHaveLength(10);
    expect(Object.entries(totals)[0]).toEqual(['call 11', '1x 11ms']);
  });
});

describe('endlessWork', () => {
  const claude = { name: 'Read', input_schema: { properties: { file_path: {}, limit: {} } } };
  const openCode = { name: 'read', input_schema: { properties: { filePath: {} } } };
  const asked = (content, tools) => ({ tools, messages: [{ role: 'user', content }] });

  it('works on a prompt that says so, through whichever read tool the agent has', () => {
    expect(endlessWork(asked('work on part 1', [claude]))).toEqual({ read: 'Read', file: 'file_path' });
    expect(endlessWork(asked([{ type: 'text', text: 'work on part 1' }], [openCode]))).toEqual({ read: 'read', file: 'filePath' });
  });

  it('answers shortly any other prompt, and one with no tool to read with', () => {
    expect(endlessWork(asked('how does this work?', [claude]))).toBeNull();
    expect(endlessWork(asked('work on part 1', undefined))).toBeNull();
  });
});

describe('ownerOf', () => {
  it('names the package, scoped or not, or the src folder', () => {
    expect(ownerOf('../../node_modules/@xterm/xterm/lib/xterm.js')).toBe('@xterm/xterm');
    expect(ownerOf('../../node_modules/a/node_modules/marked/lib/marked.esm.js')).toBe('marked');
    expect(ownerOf('../../src/renderer/board/board-view.ts')).toBe('src/renderer/board');
  });
});

describe('source maps', () => {
  it('decodes signed and multi-digit values', () => {
    expect(decodeSegment('AAgBC')).toEqual([0, 0, 16, 1]);
    expect(decodeSegment('D')).toEqual([-1]);
  });

  it('splits each line between sources, and gives a column-only segment to no source', () => {
    // Line 0: source 0 from column 0, unmapped from 4, source 1 from 6, to the end at 10.
    // Line 1: source 1 again (the index runs on) from 0 to 3.
    const bytes = bytesPerSource('AAAA,I,ECAA;AAAA', [10, 3]);
    expect(Object.fromEntries(bytes)).toEqual({ 0: 4, '-1': 2, 1: 7 });
  });
});

describe('heapKinds', () => {
  // Fields: type, name, self_size. Types: 0 object, 1 string, 2 native.
  const snapshot = {
    snapshot: { meta: { node_fields: ['type', 'name', 'self_size'], node_types: [['object', 'string', 'native']] } },
    strings: ['BufferLine', 'some text', 'system / JSArrayBufferData', 'other text'],
    nodes: [0, 0, 1048576, 1, 1, 524288, 2, 2, 3145728, 0, 0, 1048576, 1, 3, 524288],
  };

  it('sums objects by constructor and strings by type alone, biggest first', () => {
    expect(heapKinds(snapshot)).toEqual({
      totalMB: 6,
      kindsMB: { 'system / JSArrayBufferData': 3, BufferLine: 2, '(string)': 1 },
    });
  });

  it('keeps only the biggest kinds asked for', () => {
    expect(Object.keys(heapKinds(snapshot, 1).kindsMB)).toEqual(['system / JSArrayBufferData']);
  });
});
