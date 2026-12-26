import { file, folder, type AgentRecipe } from './recipe';

// Where each line comes from is in docs/agents/README.md#antigravity. "Run" marks what a run of agy 1.6.4 showed
// with nobody signed in, "page" what only Google's documentation says (agents-decision-16).

// Run: it keeps its sessions, its sign-in, its settings and its built-in plugins in a folder of this name in
// ~/.gemini. The person's own is `antigravity-cli`. One of the app's own is never read at their next start.
const OWN = 'antigravity-dashboard';
const OWN_FOLDER = `~/.gemini/${OWN}`;
const OWN_FLAG = `--app-data-dir=${OWN}`;

// Page: what it reads in ~/.gemini/config and in each of a project's folders.
const READS = [
  'mcp_config.json', 'hooks.json', 'skills.json', 'rules.json', 'agents.json', 'plugins.json', 'workflows.json', 'AGENTS.md', 'GEMINI.md',
  'skills', 'rules', 'agents', 'plugins', 'workflows',
];

export const antigravity: AgentRecipe = {
  id: 'antigravity',
  name: 'Antigravity',
  program: 'agy',
  // Run: without --process-per-session, which starts two more processes. A session here has one of its own already.
  arguments: ['acp', OWN_FLAG],
  // Page.
  install: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
  tested: { version: '1.6.4', protocol: 1 },
  untried: true,
  signIn: {
    // Run: it otherwise asks the system's keyring, which the sandbox hides. With this variable set it looks for
    // the sign-in in its folder.
    command: `SSH_CONNECTION=1 agy acp --login ${OWN_FLAG}`,
    // Page: this way takes no company account.
    note: 'It needs a sign-in for Dashboard alone, with a personal Google Account, also when you are signed in elsewhere: the sandbox closes your keyring to it.',
  },
  folders: [OWN_FOLDER],
  closed: [
    // Page: the settings hold its permission rules, and both change what a later session does or asks.
    file(`${OWN_FOLDER}/settings.json`), folder(`${OWN_FOLDER}/skills`),
    // Run: it leaves what an agent adds to a built-in plugin here, and a plugin can hold hooks (its own guide). Closed
    // and empty it goes on without them. `[]`, as no settings are here to watch.
    folder(`${OWN_FOLDER}/builtin`, []),
    // Run: an MCP server in here is started also with nobody signed in.
    folder('~/.gemini/config', ['config.json', 'projects', 'sidecars', 'global_workflows', ...READS]),
    // Page.
    folder('~/.gemini/skills'), folder('~/.agents/skills'), file('~/.gemini/GEMINI.md', ''), file('~/.gemini/AGENTS.md', ''),
    // Page: it takes the project's folder by any of the four names, and `.gemini/config.json` can name another.
    ...['.agents', '.agent', '_agents', '_agent'].map((name) => folder(name, READS)), folder('.gemini', ['config.json']),
  ],
  // Page.
  variables: { AGY_CLI_DISABLE_AUTO_UPDATE: 'true' },
  // From the names in the program: nobody has seen a session of it set them. ANTIGRAVITY_PYTHON is the person's.
  sessionVariables: { marker: 'ANTIGRAVITY_CONVERSATION_ID', names: /^(AGY_CLI_DISABLE_AUTO_UPDATE|ANTIGRAVITY_((ROOT_)?CONVERSATION_ID|TRAJECTORY_ID|PROJECT_ID|LS_ADDRESS|CSRF_TOKEN|AGENTAPI_EXE))$/ },
  // Page.
  asks: true,
  needsModel: false,
  // Page: it can start in "auto", which answers its own permission questions and turns its own sandbox on.
  options: { mode: 'default' },
  // Page: outside "auto" its sandbox is off unless the settings say so, and those of its folder say nothing.
  innerFenceOff: {},
};
