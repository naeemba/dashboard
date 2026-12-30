import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import { rpmVersion, squirrelVersion } from './forge.package-versions';
import { version } from './package.json';

const nodePty = '/node_modules/node-pty';
// The chat pane's SDK and the Claude Code binary it drives, for the platform being built on. The binary
// is executed, so it has to sit outside the asar the way node-pty's spawn-helper does.
const agentSdk = '/node_modules/@anthropic-ai/claude-agent-sdk';
const agentBinary = `${agentSdk}-${process.platform}-${process.arch}`;
// build/Release, not prebuilds/: it is the one directory node-pty looks in first, and the copy
// there has spawn-helper's exec bit, without which posix_spawnp fails. scripts/node-pty-built.mjs
// is what puts it there in a checkout the install left with prebuilds/ alone.
const keep = [
  '/.vite',
  '/package.json',
  `${nodePty}/package.json`,
  `${nodePty}/lib`,
  `${nodePty}/build/Release/pty.node`,
  `${nodePty}/build/Release/spawn-helper`,
  // What Windows loads instead of spawn-helper: conpty, with winpty behind pty.node as its fallback.
  // Named one by one rather than keeping build/Release whole, which on Linux holds the compiler's
  // object files too.
  `${nodePty}/build/Release/conpty.node`,
  `${nodePty}/build/Release/conpty_console_list.node`,
  `${nodePty}/build/Release/conpty`,
  `${nodePty}/build/Release/winpty.dll`,
  `${nodePty}/build/Release/winpty-agent.exe`,
  agentSdk,
  agentBinary,
  // pnpm installs this one instead on a musl Linux; a path in `keep` that is not there costs nothing.
  `${agentBinary}-musl`,
];

// What the app runs and does not bring: git, and the three the sandbox is made of. Both makers add these to
// Electron's own list, by the names Debian and Fedora both use; RHEL and its kin have ripgrep only in EPEL.
// Without them a machine that has none runs every agent with the person's full rights.
const programs = ['git', 'bubblewrap', 'socat', 'ripgrep'];

// rpmbuild runs strip on every ELF in the package. The Claude binary is a Bun program with the app
// embedded past what strip keeps, so a stripped copy runs as bare Bun, and some SDK builds make
// strip fail the build outright. So the rpm strips nothing, through the library's own spec with the
// line it already uses for a cross build; the .deb never strips.
// specTemplate is read by electron-installer-redhat but missing from maker-rpm's types, so the
// options go in through a variable rather than an object literal.
const rpmSpec = path.join(__dirname, 'out', 'rpm.spec.ejs');
const rpmOptions = { bin: 'Dashboard', requires: programs, specTemplate: rpmSpec, version: rpmVersion(version) };
async function writeRpmSpec() {
  const upstream = path.join(path.dirname(require.resolve('electron-installer-redhat')), '../resources/spec.ejs');
  await mkdir(path.dirname(rpmSpec), { recursive: true });
  await writeFile(rpmSpec, `%global __strip /bin/true\n${await readFile(upstream, 'utf8')}`);
}

const config: ForgeConfig = {
  packagerConfig: {
    // node-pty runs spawn-helper from app.asar.unpacked, so the whole package must be unpacked.
    // Every *-cli-entry.js (board, session, dashboard), pane-host-entry.js, screen-host-entry.mjs, runner-entry.mjs with its
    // sandbox-runtime-worker.mjs is unpacked for a different reason: they are run by
    // `node`, not by Electron, and node cannot read a file inside an asar. main.ts points agents at the
    // unpacked copies. create-task-cli-entry.js is never run from the bundle: main copies it to
    // ~/.claude, and it is unpacked only because main finds it in the unpacked build folder. Every *-worker.js is unpacked because a worker thread is started from a path on
    // disk; usage-thread.ts points at the unpacked copy.
    asar: { unpack: '{**/node_modules/node-pty/**,**/node_modules/@anthropic-ai/claude-agent-sdk-*/**,**/.vite/build/*-cli-entry.js,**/.vite/build/pane-host-entry.js,**/.vite/build/screen-host-entry.mjs,**/.vite/build/runner-entry.mjs,**/.vite/build/sandbox-runtime-worker.mjs,**/.vite/build/*-worker.js}' },
    // Staged under out/, not the system temp folder. asar matches `unpack` against absolute paths
    // and `**` never crosses a dot folder, so a TMPDIR under ~/.cache (every pane's, since panes got
    // their own temp folder) unpacked nothing: no Claude binary, no spawn-helper, no CLI entries.
    // The same holds for the checkout path itself, so it must hold no dot folder.
    tmpdir: path.join(__dirname, 'out'),
    // The Inter font's licence asks that it travels with the font.
    extraResource: ['licences'],
    // Re-sign the bundle. A packaged app otherwise keeps the prebuilt Electron binary's signature,
    // which still calls itself com.github.Electron while Info.plist says com.electron.dashboard.
    // macOS files an app with Notification Center under the *signing* name, so a Dashboard that
    // disagrees with itself never appears in System Settings > Notifications and every banner it
    // raises is dropped, with no error anywhere to say why.
    // "Dashboard Local" is a self-signed code-signing certificate in the login keychain, not a
    // Developer ID. An ad hoc signature would do for Notification Center, but macOS remembers folder
    // access (Documents, Desktop, ...) against an ad hoc app's exact hash, so every rebuild asked for
    // every folder again. Against a certificate it remembers "this id, signed by this certificate",
    // which survives rebuilds. Delete or recreate the certificate and the prompts return once.
    // README.md's Install section says how to make it.
    // identityValidation off: the certificate is untrusted, so the signer would refuse to find it.
    // hardenedRuntime off: it turns on library validation, and a self-signed certificate has no team
    // identity, so the app binary is refused its own Electron Framework and the app dies at launch
    // with "different Team IDs". Hardened runtime only buys notarization, which this build cannot
    // have anyway. timestamp none: a real certificate makes the signer ask Apple's timestamp server
    // for every file, which buys nothing here and takes half a second each.
    // continueOnError off: the packager otherwise turns any signing failure (certificate missing,
    // keychain locked, two certificates with this name) into one warning line and ships the
    // prebuilt binary's signature, and scripts/rebuild.sh installs it over the working app.
    // DASHBOARD_SIGNING_IDENTITY replaces the certificate's name. The release workflow sets it to `-`,
    // an ad hoc signature: a runner has no Dashboard Local, and Apple silicon runs no app without some
    // signature (workflow-decision-4).
    osxSign: {
      continueOnError: false,
      identity: process.env.DASHBOARD_SIGNING_IDENTITY || 'Dashboard Local',
      identityValidation: false,
      optionsForFile: () => ({ hardenedRuntime: false, timestamp: 'none' }),
    },
    // The Vite plugin's default ignore keeps only .vite/. node-pty is external, so copy what it
    // loads at runtime: package.json, lib/, and the native binary (~400 KB of 63 MB).
    // A directory that is ignored is never entered, so ancestors of kept paths must be kept too.
    ignore: (file) =>
      file !== '' &&
      !keep.some((path) => file.startsWith(path + '/') || (path + '/').startsWith(file + '/')),
  },
  // Windows rebuilds nothing. Rebuilding node-pty there needs Visual Studio's C++ tools, and a failed
  // rebuild deletes build/Release on its way out, leaving no binary at all; the prebuilt one
  // node-pty-built.mjs copies is N-API and loads under Electron as it is. A mac and Linux keep the
  // rebuild they always had — Linux has no prebuilt binary to fall back on.
  rebuildConfig: process.platform === 'win32' ? { onlyModules: [] } : {},
  hooks: { preMake: writeRpmSpec },
  makers: [
    new MakerSquirrel({ version: squirrelVersion(version) }),
    // A zip on Linux too: the release offers one beside the .deb and .rpm.
    new MakerZIP({}, ['darwin', 'linux']),
    // The packaged binary is named for productName, Dashboard; both Linux makers look for the
    // package name, dashboard, unless told.
    new MakerRpm({ options: rpmOptions }),
    new MakerDeb({ options: { bin: 'Dashboard', depends: programs } }),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'src/preload/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
        // The `board` command. Built beside main because it is the same kind of thing — a Node
        // program, not a page — and shipped in the bundle so an agent in any project can run it.
        // `vite.board-cli.config.ts` extends main's config and owns the entry and the file name, so
        // `entry` here is only the label Forge prints while building; move the file there, not here.
        {
          entry: 'src/main/board/board-cli-entry.ts',
          config: 'vite.board-cli.config.ts',
          target: 'main',
        },
        // The `session` command, the main session's way to dispatch into worker panes. Built the same
        // way and for the same reason as `board`.
        {
          entry: 'src/main/workers/session-cli-entry.ts',
          config: 'vite.session-cli.config.ts',
          target: 'main',
        },
        // The `dashboard` command: `board` and `session` behind one entry, as `dashboard board` and
        // `dashboard pane`. The two above stay, because running shells and skills call them by path.
        {
          entry: 'src/main/command/dashboard-cli-entry.ts',
          config: 'vite.dashboard-cli.config.ts',
          target: 'main',
        },
        // The create-task program, which the app copies into ~/.claude/skills/create-task at launch
        // (create-task-install.ts) so /create-task and claude-pr-loop reach it at one fixed path.
        {
          entry: 'src/main/board/create-task-cli-entry.ts',
          config: 'vite.create-task-cli.config.ts',
          target: 'main',
        },
        // The pane host every pane's shell runs in, so the shells outlive the app (panes-decision-1).
        // Run by `node` like the commands above.
        {
          entry: 'src/main/panes/pane-host-entry.ts',
          config: 'vite.pane-host.config.ts',
          target: 'main',
        },
        // The screen host worker screens' sessions run in, so they outlive the app (workers-decision-6).
        {
          entry: 'src/main/workers/screen-host-entry.ts',
          config: 'vite.screen-host.config.ts',
          target: 'main',
        },
        // The runner agents over ACP run in, so a turn outlives the app, and the sandbox's thread it starts
        // for each of them from a file on disk.
        {
          entry: 'src/main/runner/runner-entry.ts',
          config: 'vite.runner.config.ts',
          target: 'main',
        },
        // `git` and `gh` as an agent in the sandbox finds them.
        {
          entry: 'src/main/door/agent-helper-cli-entry.ts',
          config: 'vite.agent-helper.config.ts',
          target: 'main',
        },
        {
          entry: 'src/main/sandbox/sandbox-runtime-worker.mts',
          config: 'vite.sandbox-runtime.config.ts',
          target: 'main',
        },
        // The usage sweep's thread (src/main/usage/usage-worker.ts). Unpacked with the CLI entries, since
        // a worker thread is started from a file on disk.
        {
          entry: 'src/main/usage/usage-worker.ts',
          config: 'vite.usage-worker.config.ts',
          target: 'main',
        },
        // The process main's short programs are started from (src/main/app/program-helper.ts).
        {
          entry: 'src/main/app/program-helper-entry.ts',
          config: 'vite.program-helper.config.ts',
          target: 'main',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
