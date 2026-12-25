import type { AgentRecipe } from './recipe';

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
  writes: ['~/.claude'],
  closed: [
    '~/.claude/settings.json', '~/.claude/settings.local.json', '~/.claude/CLAUDE.md', '~/.claude/keybindings.json',
    '~/.claude/agents', '~/.claude/skills', '~/.claude/commands', '~/.claude/hooks', '~/.claude/plugins',
    // Read by the person's own sessions, outside any sandbox. Not tried in the trial.
    '~/.claude/rules', '~/.claude/workflows', '~/.claude/output-styles',
    // Both can hold MCP servers, which are commands run at every start.
    '~/.claude.json', '.mcp.json',
    '.claude',
  ],
  variables: {
    DISABLE_AUTOUPDATER: '1',
    // Node's fetch ignores the sandbox's proxy without it, and does not get out.
    NODE_USE_ENV_PROXY: '1',
    // The connectors of the signed-in account otherwise start with every session, a worker's too.
    ENABLE_CLAUDEAI_MCP_SERVERS: 'false',
  },
  asks: true,
  // A session otherwise starts in "auto", where Claude answers its own permission questions.
  options: { mode: 'default' },
  innerFenceOff: { claudeCode: { options: { settings: { sandbox: { enabled: false } } } } },
};
