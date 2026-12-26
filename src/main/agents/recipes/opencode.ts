import path from 'node:path';
import { configHome } from '../../app/config-home';
import { file, folder, type AgentRecipe } from './recipe';

const FILES = ['opencode.json', 'opencode.jsonc', 'tui.json', 'tui.jsonc'];
// It takes each of them by both names.
const FOLDERS = ['agent', 'command', 'mode', 'plugin', 'skill', 'tool'].flatMap((name) => [name, `${name}s`]);

const SETTINGS = `${configHome(process.env, '~', path.posix.join)}/opencode`;

// What each line rests on is in docs/agents/README.md#opencode.
export const opencode: AgentRecipe = {
  id: 'opencode',
  name: 'OpenCode',
  program: 'opencode',
  arguments: ['acp'],
  install: 'npm install -g opencode-ai',
  tested: { version: '1.19.6', protocol: 1 },
  signIn: { command: 'opencode auth login' },
  folders: ['~/.local/share/opencode', '~/.local/state/opencode'],
  // The person's own session store, held read-only so an agent cannot plant a console account in it: an
  // active account there has OpenCode fetch its server's config and run a command in an MCP server, at the
  // person's own next start in a terminal (agents-decision-15). The agent writes its own with OPENCODE_DB.
  // The write-ahead log and its companions are closed too, or one crafted beside it is applied at that start.
  held: ['opencode.db', 'opencode.db-wal', 'opencode.db-shm', 'opencode.db-journal'].map((name) => file(`~/.local/share/opencode/${name}`, '')),
  closed: [
    folder(SETTINGS, [...FILES, 'config.json', 'AGENTS.md', ...FOLDERS]), folder('~/.opencode', [...FILES, ...FOLDERS]),
    // Git folders and checkouts of its own. A filter in the settings of one runs the next time the person opens it.
    // `[]`, as none holds settings to watch, and a look at each file of a checkout after every turn is slow.
    ...['snapshot', 'repos', 'worktree'].map((name) => folder(`~/.local/share/opencode/${name}`, [])),
    ...FILES.map((name) => file(name)), folder('.opencode', [...FILES, ...FOLDERS]),
    // OpenCode writes this one where it is missing, and ends when it cannot. The first folder it makes itself, and
    // ends without that too: on a machine it never ran on, there is none.
    ...[SETTINGS, '~/.opencode', '.opencode'].map((name) => (
      { ...file(`${name}/.gitignore`, 'node_modules\npackage.json\npackage-lock.json\nbun.lock\n.gitignore'), needed: name === SETTINGS ? 'always' as const : 'in-folder' as const })),
  ],
  variables: {
    // It otherwise acts without a question. The last rule that matches counts, so the first is for all it does
    // not name, the tools of the person's MCP servers among them.
    OPENCODE_PERMISSION: JSON.stringify({
      '*': 'ask', read: { '*': 'allow', '*.env': 'ask', '*.env.*': 'ask', '*.env.example': 'allow' }, glob: 'allow', grep: 'allow', list: 'allow', skill: 'allow', todowrite: 'allow',
      // It tells nobody of a subagent's question, and the turn then waits for ever.
      task: 'deny',
      question: 'deny', plan_enter: 'deny', plan_exit: 'deny',
    }),
    // With the snapshot folder closed, every message fails unless it takes none.
    OPENCODE_CONFIG_CONTENT: JSON.stringify({ snapshot: false }),
    // A session store of the app's agents' own, beside the person's held one: a name is taken under the
    // data folder. So nothing an agent writes here is read at the person's own next start (agents-decision-15).
    OPENCODE_DB: 'dashboard.db',
  },
  // AGENT is a name others use too, so it goes only where the mark is.
  sessionVariables: { marker: 'OPENCODE', names: /^(AGENT|OPENCODE(_(PID|CLIENT|PERMISSION|CONFIG_CONTENT|DB|CONSOLE_TOKEN|PURE|PRINT_LOGS|LOG_LEVEL))?)$/ },
  asks: true,
  // It takes a free one its makers host, also when the person has a key of their own.
  needsModel: true,
  modelHosts: {
    'anthropic': 'Anthropic', 'azure': 'Microsoft', 'deepseek': 'DeepSeek', 'github-copilot': 'GitHub', 'google': 'Google', 'groq': 'Groq', 'mistral': 'Mistral',
    'openai': 'OpenAI', 'opencode': 'OpenCode', 'openrouter': 'OpenRouter', 'xai': 'xAI',
  },
  // Its mode "plan" is held by a rule that the ones above come after, so it would write there too.
  options: { mode: 'build' },
  innerFenceOff: {},
};
