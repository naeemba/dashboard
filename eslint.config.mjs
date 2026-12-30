import { builtinModules } from 'node:module';

import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// `@xterm/addon-serialize` is Node-only here on purpose: main runs it over `@xterm/headless`.
const nodeOnly = [
  'node:*', 'electron', 'node-pty', 'ws', '@xterm/headless', '@xterm/addon-serialize',
  '@anthropic-ai/claude-agent-sdk', '@anthropic-ai/sandbox-runtime', 'electron-squirrel-startup',
];
const domOnly = ['@xterm/xterm', '@xterm/addon-fit', 'lucide', 'marked', 'highlight.js', '@fontsource/*'];
// Builtins written without `node:` (`'fs'`, `'fs/promises'`). Matched as whole names, so `'util'`
// never catches `../shared/util/x` the way a glob would.
const unprefixedBuiltins = builtinModules.filter((name) => !name.startsWith('node:'));

// The same names as one regex, for the selectors below. A selector's regex may not contain a `/`,
// so it is written `\x2F`.
const slash = String.raw`\x2F`;
const packageRegex = (globs, exact = []) => {
  const alternatives = [
    ...globs.map((glob) => glob.replaceAll('.', '\\.').replaceAll('*', `[^${slash}]*`).replaceAll('/', slash) + `(${slash}|$)`),
    ...exact.map((name) => name.replaceAll('/', slash) + '$'),
  ];
  return `^(${alternatives.join('|')})`;
};
const folderRegex = (folders) => `(^|${slash})(${folders.join('|')})${slash}`;

// One process's side of the line: the folders it never imports, even for a type, and the packages
// it never value-imports. `no-restricted-imports` sees only static imports, so `import()` and an
// `import('...')` type get the same lines through `no-restricted-syntax`.
//
// The same rule refuses `String(error)` and `${error}` (errors-rule-1, which says why). It is a name
// match: only a value named `error` or `thrown` is caught. A later block's `no-restricted-syntax` replaces this one's, so the two failure files
// that format errors themselves take `side` again with `formatsErrors`, keeping their boundaries.
const errorName = '/^(error|thrown)$/';
const stringError = [
  {
    selector: `CallExpression[callee.name='String'][arguments.length=1][arguments.0.name=${errorName}]`,
    message: 'Print an error with failureText from src/shared/errors/failure.ts, not String(error).',
  },
  {
    selector: `TemplateLiteral > Identifier.expressions[name=${errorName}]`,
    message: 'Print an error with failureText from src/shared/errors/failure.ts, not ${error}.',
  },
];
// A test waits for what it waits on, never a fixed sleep (workflow-decision-15). Test files take their
// side again with `tests`, for the same reason the failure files do.
const sleepMessage = 'A test waits with until(condition) from src/shared/testing/until.ts, not a sleep. neverWithin() there is for what must not happen; nextTurn() only for promises already settled, never a timer or a socket.';
const sleepInTest = {
  // `setTimeout(resolve)` or `setTimeout(() => resolve())`; an arrow that passes a value or calls a method is not a wait.
  selector: "NewExpression[callee.name='Promise'] CallExpression[callee.name='setTimeout']:matches([arguments.0.type='Identifier'], [arguments.0.type='ArrowFunctionExpression'][arguments.0.body.type='CallExpression'][arguments.0.body.callee.type='Identifier'][arguments.0.body.arguments.length=0])",
  message: sleepMessage,
};
// A main test skips Windows through a named export from windows-skips.ts, never a bare call on
// process.platform (workflow-rule-6). The allowed Windows twin, `it.runIf(process.platform === 'win32')`,
// matches neither; windows-skips.ts itself is no test file, so it never takes them.
const windowsSkipMessage = 'Skip Windows through a named export from src/main/testing/windows-skips.ts (workflow-rule-6).';
const bareWindowsSkips = [
  { selector: "CallExpression[callee.property.name='skipIf'] > BinaryExpression.arguments[operator=/^===?$/][left.object.name='process'][left.property.name='platform'][right.value='win32']", message: windowsSkipMessage },
  { selector: "CallExpression[callee.property.name='runIf'] > BinaryExpression.arguments[operator=/^!==?$/][left.object.name='process'][left.property.name='platform'][right.value='win32']", message: windowsSkipMessage },
];
const side = ({ folders, folderMessage, packages, packageMessage: message, builtins = [], formatsErrors = false, tests = false, testSelectors = [], patterns = [], selectors = [] }) => ({
  '@typescript-eslint/no-restricted-imports': ['error', {
    patterns: [
      { group: folders.map((folder) => `**/${folder}/**`), message: folderMessage },
      { group: packages, message, allowTypeImports: true },
      ...patterns,
    ],
    paths: builtins.map((name) => ({ name, message, allowTypeImports: true })),
  }],
  'no-restricted-syntax': ['error',
    { selector: `:matches(ImportExpression, TSImportType)[source.value=/${folderRegex(folders)}/]`, message: folderMessage },
    { selector: `ImportExpression[source.value=/${packageRegex(packages, builtins)}/]`, message },
    ...selectors,
    ...(formatsErrors ? [] : stringError),
    ...(tests ? [sleepInTest, ...testSelectors] : []),
  ],
});

const rendererSide = {
  folders: ['main', 'preload'], folderMessage: 'The renderer reaches main through the bridge; shared types live in src/shared.',
  packages: nodeOnly, builtins: unprefixedBuiltins, packageMessage: 'Node-only module in the renderer.',
};
const mainSide = {
  folders: ['renderer', 'preload'], folderMessage: 'Main never imports the renderer or the preload; move the type to src/shared.',
  packages: domOnly, packageMessage: 'DOM-only module in main.', testSelectors: bareWindowsSkips,
};
// Main's own line (app-rule-3): only main.ts and src/main/electron/ reach Electron, for a type too. The rest,
// core, starts in plain Node and is handed what it needs of a desktop app (CorePorts in core-ports.ts).
const electronOnly = ['electron', 'electron-squirrel-startup'];
const coreMessage = 'Core imports nothing from Electron: take it through CorePorts in src/main/core-ports.ts, or move the file to src/main/electron/.';
const coreSide = {
  ...mainSide,
  // A name with no slash matches any part of a path, so `electron` is the folder's files too.
  patterns: [{ group: electronOnly, message: coreMessage }],
  selectors: [
    { selector: `:matches(ImportExpression, TSImportType)[source.value=/${packageRegex(electronOnly)}|${folderRegex(['electron'])}/]`, message: coreMessage },
    { selector: ":matches(TSQualifiedName[left.name='Electron'], MemberExpression[object.name='Electron'])", message: coreMessage },
  ],
};
// The preload runs in the window with `electron` and nothing else of Node's.
const preloadSide = {
  folders: ['main', 'renderer'], folderMessage: 'The preload imports only src/shared.',
  packages: [...nodeOnly.filter((name) => name !== 'electron'), ...domOnly], builtins: unprefixedBuiltins,
  packageMessage: 'Only electron in the preload.',
};
const sharedSide = {
  folders: ['main', 'renderer', 'preload'], folderMessage: 'Shared code imports only shared code.',
  packages: [...nodeOnly, ...domOnly], builtins: unprefixedBuiltins, packageMessage: 'Shared code runs in both processes.',
};

export default defineConfig(
  { ignores: ['.vite/', 'dist/', 'out/'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  // Every shape in src/ is a `type`, and the two are not interchangeable in the small ways that bite
  // later: an `interface` is open to declaration merging, a `type` is not. Taste a machine can hold.
  { rules: { '@typescript-eslint/consistent-type-definitions': ['error', 'type'] } },
  // One blank line apart at most; a stray second one is noise a diff then carries.
  { rules: { 'no-multiple-empty-lines': ['error', { max: 1 }] } },
  // 600 code lines a file (conventions-rule-4). Comments and blank lines do not count, so a file is
  // never split by deleting its explanation. An exception is a `files` override with its reason
  // (docs/conventions/hard-rules.md).
  { rules: { 'max-lines': ['error', { max: 600, skipComments: true, skipBlankLines: true }] } },
  // Process boundaries (app-rule-2). The folder a file sits in says which process runs it, and an
  // import across that line either drags Node into the renderer or the DOM into main. A type
  // import of a package is erased, so it passes; any import of another process's file fails, a
  // type one included, because the type belongs in src/shared. `eslint.config.test.ts` pins it.
  { files: ['src/renderer/**'], rules: side(rendererSide) },
  { files: ['src/main/**'], rules: side(coreSide) },
  { files: ['src/main/main.ts', 'src/main/electron/**'], rules: side(mainSide) },
  // `failureLine` is the command line's own formatter and prints a stack on purpose.
  { files: ['src/main/command/failure-line.ts'], rules: side({ ...coreSide, formatsErrors: true }) },
  { files: ['src/preload/**'], rules: side(preloadSide) },
  { files: ['src/shared/**'], rules: side(sharedSide) },
  { files: ['src/shared/errors/failure.ts'], rules: side({ ...sharedSide, formatsErrors: true }) },
  ...Object.entries({ renderer: rendererSide, main: coreSide, 'main/electron': mainSide, preload: preloadSide, shared: sharedSide })
    .map(([folder, sideOptions]) => ({ files: [`src/${folder}/**/*.test.ts`, `src/${folder}/**/*-fixture.ts`], rules: side({ ...sideOptions, tests: true }) })),
  // A test's folder comes from temporaryFolder() (workflow-rule-4). The core rule, not the typescript one
  // above, so this adds to the process boundaries instead of replacing them for test files.
  // Node's promised setTimeout is the same sleep as the one `sleepInTest` refuses.
  { files: ['src/**/*.test.ts', 'src/**/*-fixture.ts'], rules: { 'no-restricted-imports': ['error', {
    paths: [
      ...['node:fs', 'fs', 'node:fs/promises', 'fs/promises'].map((name) => ({
        name, importNames: ['mkdtemp', 'mkdtempSync'],
        message: 'Take a test folder from temporaryFolder() in src/main/testing/temporary-folder.ts; it removes it after the file.',
      })),
      ...['node:timers/promises', 'timers/promises'].map((name) => ({ name, importNames: ['setTimeout'], message: sleepMessage })),
    ],
  }] } },
  // The root and script tests sit on no process side, so the sleep rules are all they take.
  { files: ['*.test.ts', 'scripts/**/*.test.mjs'], rules: {
    'no-restricted-syntax': ['error', sleepInTest],
    'no-restricted-imports': ['error', { paths: ['node:timers/promises', 'timers/promises']
      .map((name) => ({ name, importNames: ['setTimeout'], message: sleepMessage })) }],
  } },
);
