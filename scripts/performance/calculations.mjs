// The parts of the measurements that decide something: which process belongs to the demo, which ports it
// listens on, what a chord sends, where a median falls, whose bytes a stretch of the bundle is. Pure, so
// calculations.test.mjs pins them; demo-instance.mjs and measure.mjs feed them /proc, DevTools and the build.

// Whether one process is the demo's, given its process group and the NUL-separated contents of its
// /proc cmdline and environ. Whole entries are compared, never substrings: an unrelated shell whose
// PWD or OLDPWD sits under the demo folder must not match HOME=<demo>/home.
export function isDemoProcess({ processGroup, commandLine, environment }, { group, home, userData }) {
  if (processGroup === group) return true;
  return commandLine.split('\0').includes(`--user-data-dir=${userData}`) || environment.split('\0').includes(`HOME=${home}`);
}

// The DevTools ports the demo's Electron chose itself, from its stderr so far: launch-demo.sh passes port
// 0 for both, so two demos started at once never meet on one port. Node's inspector names main's,
// Chromium's DevTools the renderer's; each is undefined until its line has arrived.
export function debuggerPorts(stderr) {
  const port = (who) => Number(stderr.match(new RegExp(`${who} listening on ws://[^/]+:(\\d+)/`))?.[1]) || undefined;
  return { main: port('Debugger'), renderer: port('DevTools') };
}

const KEY_CODES = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Backspace: 8 };

// One chord, `Ctrl+Shift+T`, `Alt+2`, `ArrowDown`, `x`, as the DevTools Input.dispatchKeyEvent fields a
// keyboard would produce. `text` is set only for a key that types something: a modified chord with
// text would type its character into the focused pane as well as run the shortcut.
export function keyEvent(chord) {
  const parts = chord.split('+');
  const key = parts.pop();
  const modifiers = (parts.includes('Alt') ? 1 : 0) | (parts.includes('Ctrl') ? 2 : 0) | (parts.includes('Meta') ? 4 : 0) | (parts.includes('Shift') ? 8 : 0);
  const single = key.length === 1;
  const shown = single && parts.includes('Shift') ? key.toUpperCase() : single ? key.toLowerCase() : key;
  const code = single ? (/\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`) : key;
  const keyCode = single ? key.toUpperCase().charCodeAt(0) : KEY_CODES[key] ?? 0;
  const text = single && !(modifiers & 7) ? shown : key === 'Enter' && !modifiers ? '\r' : undefined;
  return { base: { modifiers, key: shown, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode }, text };
}

// Median, p90 and max by nearest rank, the figures every latency line in history.md gives.
export function spread(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (quantile) => sorted[Math.min(sorted.length - 1, Math.floor(quantile * sorted.length))];
  return { samples: sorted.length, median: at(0.5), p90: at(0.9), max: sorted.at(-1) };
}

// One process of the demo by the name its figures go under: main, Electron's own type of process, the script
// node runs, else the program.
function programName({ isMain, words }) {
  // Chromium writes a child's command line back as one string with spaces in it, not NUL-separated words.
  const type = /\s--type=(\S+)/.exec(words.join(' '))?.[1];
  const script = words.find((word) => /-entry\.m?js$|\.mjs$/.test(word));
  return isMain ? 'main' : type ?? (script ?? words[0] ?? '').split('/').pop();
}

// Processes added up by program. Rounded once, after the sum: many small ones would each round away.
export function programTotals(processes) {
  const totals = {};
  for (const process of processes) {
    const total = totals[programName(process)] ??= { count: 0, privateMB: 0, cpuPercent: 0 };
    total.count++; total.privateMB += process.privateMB; total.cpuPercent += process.cpuPercent;
  }
  return Object.fromEntries(Object.entries(totals).map(([name, total]) => [name, { count: total.count, privateMB: Math.round(total.privateMB), cpuPercent: +total.cpuPercent.toFixed(1) }]));
}

// What an arrival's page saw, counted from the press, whose time only its Event Timing entry has (the app
// stops a key it takes). With no entry nothing can be counted from it, and `paint` is null rather than a 0
// that would read as the fastest press of all.
export function landing({ entry, changed, late }) {
  if (!entry) return { paint: null, handler: null };
  const since = (at) => Math.round(at - entry.start);
  return { paint: Math.round(entry.paint), handler: Math.round(entry.handler), settled: changed ? since(changed) : 0, late: late.map(([at, lasted]) => [since(at), Math.round(lasted)]) };
}

// The ten calls that cost main the most, as [name, count, milliseconds]: the same work goes under one name
// whichever project, card or session it was for. `projects` is the folder the demo's projects are in.
export function callTotals(calls, projects) {
  const shared = (text) => text.replaceAll(projects, '*').replace(/\*\/[a-z]+/g, '*').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').replace(/cards\/.*|archive\/.*/, 'board cards').slice(0, 100);
  const sums = new Map();
  for (const [name, count, ms] of calls) { const sum = sums.get(shared(name)) ?? [0, 0]; sums.set(shared(name), [sum[0] + count, sum[1] + ms]); }
  return Object.fromEntries([...sums].sort((one, other) => other[1][1] - one[1][1]).slice(0, 10).map(([name, [count, ms]]) => [name, `${count}x ${Math.round(ms)}ms`]));
}

const textOf = (message) => (typeof message.content === 'string' ? message.content : (message.content ?? []).map((block) => block.text ?? '').join(' '));

// What the stand-in model does with a Messages API request: `read` is the tool it reads files with and `file`
// the name of that tool's path, or null for a request that gets a short answer. Only a prompt holding
// "work on" gets the endless work, and only when there is a tool to do it with.
export function endlessWork({ tools = [], messages = [] }) {
  // Claude's Read(file_path) or OpenCode's read(filePath).
  const read = tools.find((tool) => tool.name.toLowerCase() === 'read');
  if (!read || !messages.some((message) => message.role === 'user' && /\bwork on\b/.test(textOf(message)))) return null;
  return { read: read.name, file: Object.keys(read.input_schema?.properties ?? {}).find((name) => /^file_?path$/i.test(name)) ?? 'file_path' };
}

// A source path as the package (or src/ folder) it belongs to.
export function ownerOf(source) {
  const packagePath = source.includes('node_modules/') ? source.split('node_modules/').pop() : null;
  if (packagePath) return packagePath.split('/').slice(0, packagePath.startsWith('@') ? 2 : 1).join('/');
  return 'src/' + (source.split('src/')[1] ?? source).split('/').slice(0, 2).join('/');
}

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// One base64 VLQ segment of a source map as its signed values.
export function decodeSegment(segment) {
  const values = [];
  let shift = 0, value = 0;
  for (const character of segment) {
    const digit = DIGITS.indexOf(character);
    value += (digit & 31) << shift;
    if (digit & 32) shift += 5;
    else { values.push(value & 1 ? -(value >> 1) : value >> 1); value = 0; shift = 0; }
  }
  return values;
}

// Generated bytes per source index from a v3 `mappings` string and the generated lines' lengths. Per
// segment the column and the source index are running totals. A segment with only a column maps to no
// source, and its bytes go to -1 rather than to whichever source came before it.
export function bytesPerSource(mappings, lineLengths) {
  const bytes = new Map();
  let source = 0;
  mappings.split(';').forEach((line, row) => {
    let column = 0;
    const segments = [];
    for (const segment of line.split(',')) {
      if (!segment) continue;
      const values = decodeSegment(segment);
      column += values[0];
      if (values.length > 1) source += values[1];
      segments.push([column, values.length > 1 ? source : -1]);
    }
    segments.forEach(([start, index], position) => {
      const end = position + 1 < segments.length ? segments[position + 1][0] : lineLengths[row];
      bytes.set(index, (bytes.get(index) ?? 0) + end - start);
    });
  });
  return bytes;
}

// A V8 heap snapshot's self sizes summed per kind, in MB, biggest first: an object by its constructor,
// a native or hidden node (an ArrayBuffer's backing store is `system / JSArrayBufferData`) by its name,
// and anything whose name is its contents (strings, code, numbers) by its type alone.
export function heapKinds(snapshot, count = 12) {
  const { node_fields: fields, node_types: [types] } = snapshot.snapshot.meta;
  const [typeAt, nameAt, sizeAt] = ['type', 'name', 'self_size'].map((field) => fields.indexOf(field));
  const byTypeAlone = types.map((type) => /string|code|number|regexp/.test(type) && `(${type})`);
  const bySize = new Map();
  let total = 0;
  for (let at = 0; at < snapshot.nodes.length; at += fields.length) {
    const size = snapshot.nodes[at + sizeAt];
    const kind = byTypeAlone[snapshot.nodes[at + typeAt]] || snapshot.strings[snapshot.nodes[at + nameAt]];
    bySize.set(kind, (bySize.get(kind) ?? 0) + size);
    total += size;
  }
  const mb = (bytes) => +(bytes / 1048576).toFixed(1);
  return {
    totalMB: mb(total),
    kindsMB: Object.fromEntries([...bySize].sort((a, b) => b[1] - a[1]).slice(0, count).map(([kind, bytes]) => [kind, mb(bytes)])),
  };
}
