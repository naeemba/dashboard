import type { SettingsPath } from '../../sandbox/sandbox-request';
import type { AgentRecipe } from './recipe';

const file = (path: string, text: string): SettingsPath => ({ path, kind: 'file', text });
const folder = (path: string, reads?: string[]): SettingsPath => ({ path, kind: 'folder', reads });

// Folders of settings, the person's own and a project's. The last three are read by the person's own
// sessions, outside any sandbox, and were not tried in the trial.
const FOLDERS = ['agents', 'skills', 'commands', 'hooks', 'plugins', 'rules', 'workflows', 'output-styles'];

// Run in the trial (docs/research/v3-trial.md), and again through this connection
// (docs/agents/README.md#claude).
export const claude: AgentRecipe = {
  id: 'claude',
  name: 'Claude',
  program: 'claude-agent-acp',
  arguments: [],
  package: '@agentclientprotocol/claude-agent-acp',
  tested: { version: '0.119.2', protocol: 2 },
  signIn: { arguments: ['--cli', 'auth', 'login', '--claudeai'] },
  folders: ['~/.claude'],
  closed: [
    file('~/.claude/settings.json', '{}\n'), file('~/.claude/settings.local.json', '{}\n'), file('~/.claude/CLAUDE.md', ''), file('~/.claude/keybindings.json', '{"bindings":[]}\n'),
    ...FOLDERS.map((name) => folder(`~/.claude/${name}`)),
    // Both can hold MCP servers, which are commands run at every start.
    file('~/.claude.json', '{}\n'), file('.mcp.json', '{"mcpServers":{}}\n'),
    // The names are those in the program of Claude Code 2.1.355.
    folder('.claude', ['settings.json', 'settings.local.json', 'scheduled_tasks.json', 'CLAUDE.md', 'AGENTS.md', 'loop.md', ...FOLDERS, 'agent-memory', 'agent-memory-local']),
  ],
  variables: {
    DISABLE_AUTOUPDATER: '1',
    // Node's fetch ignores the sandbox's proxy without it, and does not get out.
    NODE_USE_ENV_PROXY: '1',
    // The connectors of the signed-in account otherwise start with every session, a worker's too.
    ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
  },
  // A sign-in kept in a variable is the person's and stays: without it Claude answers that it is signed out.
  sessionVariables: { marker: 'CLAUDECODE', names: /^(CLAUDECODE$|CLAUDE_PID$|CLAUDE_CODE_(?!OAUTH_TOKEN$|USE_))/ },
  asks: true,
  // A session otherwise starts in "auto", where Claude answers its own permission questions.
  options: { mode: 'default' },
  innerFenceOff: { claudeCode: { options: { settings: { sandbox: { enabled: false } } } } },
};
