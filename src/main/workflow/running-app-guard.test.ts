import { describe, expect, it } from 'vitest';
import { runningProcess, stopsRunningApp } from './running-app-guard';

const opt = '/home/me/.local/opt/dashboard';
const running = (pid: number, comm: string, commandLine: string) => runningProcess(pid, comm, commandLine.split(' '));
const processes = [
  running(4242, 'Dashboard', `${opt}/Dashboard`),
  running(4243, 'Dashboard', '/Applications/Dashboard.app/Contents/MacOS/Dashboard'),
  running(4244, 'electron', '/home/me/dashboard/node_modules/electron/dist/electron .vite/build/main.cjs'),
  running(4245, 'MainThread', `node ${opt}/resources/app.asar.unpacked/.vite/build/pane-host-entry.js /home/me/.config/Dashboard/pane-host/panes-1.sock`),
  running(4246, 'MainThread', `node ${opt}/resources/app.asar.unpacked/.vite/build/screen-host-entry.mjs /home/me/.config/Dashboard/screen-host/screens-1.sock`),
  running(4247, 'claude', `${opt}/resources/app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude --name main-dashboard`),
  running(4248, 'Dashboard.exe', String.raw`C:\Users\me\AppData\Local\Programs\Dashboard\Dashboard.exe`),
  running(4249, 'Dashboard.exe', String.raw`C:\Users\me\AppData\Local\Dashboard\app-1.4.0\Dashboard.exe`),
  running(5000, 'vim', '/usr/bin/vim notes.md'),
  running(5001, 'node', '/home/me/dashboard.worktrees/x/node_modules/.bin/vitest run'),
  running(5002, 'electron', '/home/me/other-app/node_modules/electron/dist/electron .'),
];
const onLinux = () => processes;
// The user data folders of the user's app: the session's (appUserDataFolder) and the installed default.
const APP_FOLDERS = ['/home/me/.config/Dashboard'];
const onMac = () => null;

describe('stopsRunningApp', () => {
  it.each([
    'pkill -f Dashboard',
    'pkill electron',
    'killall Dashboard',
    'sudo killall -9 dashboard',
    'killall node',
    'pkill node',
    'pkill -f claude',
    'pkill -f screen-host',
    'pkill -f pane-host',
    'kill $(pgrep -f Dashboard)',
    'kill $(pgrep node)',
    'pgrep electron | xargs kill',
    'pgrep node | xargs kill',
    "pgrep electron | xargs sh -c 'kill $0'",
    'pgrep electron | time xargs -r kill',
    String.raw`find /tmp -maxdepth 0 -exec pkill -f Dashboard \;`,
    String.raw`find /tmp -maxdepth 0 -exec sh -c 'killall electron' \;`,
    'find ~/.local/opt/dashboard -name x -exec rm -rf {} +',
    'kill -9 $(pidof dashboard)',
    'kill 4242',
    'kill -TERM 4243',
    'sleep 1; kill -9 4244',
    'kill 4245',
    '/bin/kill 4242',
    'command kill 4242',
    'kill -9 -1',
    'kill -- -4242',
    'kill -TERM -4242',
    'systemctl --user stop agents.slice',
    `osascript -e 'quit app "Dashboard"'`,
    `osascript -e 'tell application "Dashboard" to quit'`,
    'open -a Dashboard',
    'open -a "Dashboard"',
    "open -a $'Dashboard'",
    "open $'-a' Dashboard",
    String.raw`osascript -e $'\x71uit app "Dashboard"'`,
    "find ~/.local/opt/dashboard $'-delete'",
    "rm -rf ~/.local/opt/dash''board",
    "find ~/.local/opt/$'dashboard' -delete",
    'open /Applications/Dashboard.app',
    'open /applications/dashboard.app',
    'rm -rf ~/.local/opt/dashboard',
    'cp -a out/Dashboard-linux-x64 "$HOME/.local/opt/dashboard"',
    'mv /tmp/build /home/me/.local/opt/dashboard',
    'ditto out/arm64/Dashboard.app /Applications/Dashboard.app',
    'rm -rf /applications/dashboard.app',
    'rsync -a out/Dashboard-linux-x64/ ~/.local/opt/dashboard/',
    'tar -xf b.tar -C ~/.local/opt/dashboard',
    'unzip -o b.zip -d ~/.local/opt/dashboard',
    'install -m755 x ~/.local/opt/dashboard/Dashboard',
    'unlink ~/.local/opt/dashboard/Dashboard',
    `find ~/.local/opt/dashboard -name '*.log' -delete`,
    'echo x > ~/.local/opt/dashboard/resources/app.asar',
    "echo x > ~/.local/opt/dash''board/x",
    "echo x | tee ~/.local/opt/dash''board/x",
    'cat x | tee /Applications/Dashboard.app/Contents/Info.plist',
    'rm -rf /c/Users/me/AppData/Local/Programs/Dashboard',
    'rm -rf "$LOCALAPPDATA/Programs/Dashboard"',
    'rm -rf "$LOCALAPPDATA"/Programs/Dashboard',
    'rm -rf "$(cygpath -u "$LOCALAPPDATA")/Programs/Dashboard"',
    'cp -a out/Dashboard-win32-x64 "${LOCALAPPDATA}/Programs/Dashboard"',
    String.raw`rm -rf C:\Users\me\AppData\Local\Programs\Dashboard`,
    'rm -rf /c/users/me/appdata/local/programs/dashboard',
    'kill 4248',
    'kill 4249',
    'rm -rf "$LOCALAPPDATA/Dashboard"',
    'rm -rf "$LOCALAPPDATA"/Dashboard/app-1.4.0',
    'rm -rf "$(cygpath -u "$LOCALAPPDATA")/dashboard"',
    'rm -rf /c/Users/me/AppData/Local/Dashboard',
    String.raw`rm -rf C:\Users\me\AppData\Local\Dashboard`,
    'mv /tmp/build "${LOCALAPPDATA}/Dashboard"',
    String.raw`powershell -Command "Remove-Item -Recurse -Force $env:LOCALAPPDATA\Dashboard"`,
    String.raw`pwsh -c 'rm -r -fo $env:LOCALAPPDATA\Programs\Dashboard'`,
    String.raw`cmd //c "rd /s /q %LOCALAPPDATA%\Dashboard"`,
    'taskkill /IM Dashboard.exe /F',
    'taskkill /F /T /IM "Dashboard.exe"',
    'taskkill.exe -im node.exe',
    'TASKKILL /IM Dashboard.exe',
    'PowerShell -Command "Stop-Process -Name Dashboard"',
    'taskkill /IM dash*',
    'taskkill /F /FI "IMAGENAME eq claude.exe"',
    'cmd //c "taskkill /IM Dashboard.exe /F"',
    'TASKKILL.EXE /IM Dashboard.exe /F',
    String.raw`C:/Windows/System32/CMD.EXE //c "rd /s /q %LOCALAPPDATA%\Dashboard"`,
    'powershell -Command "Stop-Process -Name Dashboard"',
    'powershell -NoProfile -Command "stop-process -name node,vim -Force"',
    "pwsh -c 'Get-Process Dashboard | Stop-Process -Force'",
    "Stop-Process -Name 'Dashboard','node' -Force",
    'Stop-Process -Name "Dashboard","node"',
    `powershell -Command "Stop-Process -Name 'Dashboard','node'"`,
    'Stop-Process -Name:Dashboard',
    "pwsh -c 'Get-Process | Where-Object Name -eq node | spps'",
    'pkill -f "vitest|node"',
    'kill $(pgrep -f "vitest|node")',
    'kill $(command pgrep -f node)',
    '(pgrep -f Dashboard | xargs kill -9)',
    'kill $(timeout 5 pgrep -f node)',
    'kill $("pgrep" -f node)',
    "killall -r 'vim|node'",
    'pkill -u me node',
    'killall -r Dash',
    'systemctl --user restart panes.slice',
    'timeout 5 pkill node',
    'timeout -s KILL 5 pkill node',
    'timeout --signal=KILL 5 pkill node',
    'nice -n 10 pkill node',
    "# stop the dev server, it's stuck\npkill -f node",
    "# it's stuck\nkill 4242",
    "echo it\\'s; pkill node",
    '(pkill node)',
    'sudo -u me pkill node',
    'env FOO=1 pkill node',
    'bash -c "pkill -f Dashboard"',
    "sh -c 'killall node'",
  ])('refuses %s', (command) => {
    expect(stopsRunningApp(command, onLinux, APP_FOLDERS)).toBe(true);
  });

  it.each([
    'scripts/rebuild.sh',
    'sh scripts/release.sh minor',
    'node "$DASHBOARD_COMMAND" app restart',
    'dashboard app restart',
    'pnpm run package',
    'pnpm exec electron-forge make',
    'rm -rf out .vite',
    'rm -rf ~/.local/opt/.dashboard.rebuild',
    'rm -rf "$LOCALAPPDATA/Programs/.Dashboard.rebuild"',
    'rm "$APPDATA/Microsoft/Windows/Start Menu/Programs/Dashboard (rebuild).lnk"',
    'ls ~/.local/opt/dashboard',
    `find ~/.local/opt/dashboard -name '*.log'`,
    'node "$HOME/.local/opt/dashboard/resources/app.asar.unpacked/.vite/build/board-cli-entry.js" show x > /tmp/card',
    'pkill -f vitest',
    'pkill -f /home/me/dashboard.worktrees/x/node_modules/.bin/vitest',
    'kill 5000',
    'kill 5002',
    'kill 9999',
    'kill %1',
    'kill %1; pgrep -fl electron',
    'pgrep -f Dashboard',
    `osascript -e 'quit app "Safari"'`,
    'open -a Safari',
    'git commit -m "Refuse open -a in the guard"',
    'git commit -m "Refuse rm -rf ~/.local/opt/dashboard in the guard"',
    'gh pr create --title x --body "runs pkill naming Dashboard"',
    'grep -rn killall /home/me/dashboard/src',
    'kill -1 5000',
    'pkill -f "("',
    'killall -u node vim',
    'kill 5000 # pkill node',
    'git commit -m "Refuse kill 4242; pkill node in the guard"',
    'rm -rf ~/Workspace/dashboard/out',
    'rm -rf "$LOCALAPPDATA/Dashboard-updater"',
    'rm -rf "$APPDATA/Dashboard/Cache"',
    'ls "$LOCALAPPDATA/Dashboard"',
    String.raw`powershell -Command "Get-ChildItem $env:LOCALAPPDATA\Dashboard"`,
    'taskkill /IM vitest.exe /F',
    'taskkill /PID 1234 /F',
    'tasklist | grep -i node',
    'powershell -Command "Stop-Process -Id 1234"',
    "pwsh -c 'Get-Process node'",
    'git commit -m "Refuse taskkill /IM Dashboard.exe in the guard"',
  ])('lets %s through', (command) => {
    expect(stopsRunningApp(command, onLinux, APP_FOLDERS)).toBe(false);
  });

  // A worker ending the performance demo it started: refused twice on 2026-12-04.
  it('lets a kill through that hits only a copy started on a user data folder of its own', () => {
    const checkout = '/home/me/dashboard.worktrees/x';
    const withDemo = () => [
      ...processes,
      running(6000, 'electron', `${checkout}/node_modules/electron/dist/electron . --user-data-dir=/tmp/qd/userdata --ozone-platform=wayland`),
      running(6001, 'electron', `${checkout}/node_modules/electron/dist/electron --type=renderer --user-data-dir=/tmp/qd/userdata`),
      running(6002, 'MainThread', `node ${checkout}/.vite/build/pane-host-entry.js /tmp/qd/userdata/pane-host/panes-1.sock`),
      running(6003, 'Dashboard', `${opt}/Dashboard --type=renderer --user-data-dir=/home/me/.config/Dashboard`),
    ];
    expect(stopsRunningApp('pgrep -f "user-data-dir=/tmp/qd" | xargs -r kill', withDemo, APP_FOLDERS)).toBe(false);
    expect(stopsRunningApp('pkill -f /tmp/qd/userdata', withDemo, APP_FOLDERS)).toBe(false);
    expect(stopsRunningApp('kill 6000 6001 6002', withDemo, APP_FOLDERS)).toBe(false);
    // The app's children carry its own folder, and a pattern that hits one of them is refused.
    expect(stopsRunningApp('kill 6003', withDemo, APP_FOLDERS)).toBe(true);
    expect(stopsRunningApp('pkill -f user-data-dir', withDemo, APP_FOLDERS)).toBe(true);
    expect(stopsRunningApp('kill 6000 4242', withDemo, APP_FOLDERS)).toBe(true);
    // A copy is told by its folder, not the folder's name: one named dashboard is still a copy.
    const named = () => [running(6004, 'electron', `${checkout}/node_modules/electron/dist/electron . --user-data-dir=/tmp/dashboard`)];
    expect(stopsRunningApp('kill 6004', named, APP_FOLDERS)).toBe(false);
    expect(stopsRunningApp('kill 6004', named, ['/tmp/dashboard/'])).toBe(true);
    // From a pane of the demo, the session's folder is the demo's, and the installed app is still the user's.
    const fromDemo = ['/tmp/qd/userdata', '/home/me/.config/Dashboard'];
    expect(stopsRunningApp('kill 4245', withDemo, fromDemo)).toBe(true);
    expect(stopsRunningApp('pkill -f user-data-dir=/home/me/.config/Dashboard', withDemo, fromDemo)).toBe(true);
  });

  it('judges a kill by its names where the processes cannot be read', () => {
    expect(stopsRunningApp('pkill -f Dashboard', onMac, APP_FOLDERS)).toBe(true);
    expect(stopsRunningApp('killall node', onMac, APP_FOLDERS)).toBe(true);
    expect(stopsRunningApp('pkill -f vitest', onMac, APP_FOLDERS)).toBe(false);
    expect(stopsRunningApp('kill 4242', onMac, APP_FOLDERS)).toBe(false);
  });

  it('lists the processes once for a line and every command nested in it', () => {
    let reads = 0;
    const counted = () => { reads += 1; return processes; };
    expect(stopsRunningApp(String.raw`pkill -f vitest; find /a /b -exec pkill -f vitest \;`, counted, APP_FOLDERS)).toBe(false);
    expect(reads).toBe(1);
  });
});
