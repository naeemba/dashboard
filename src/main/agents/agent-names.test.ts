import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';

// agents-rule-1: the core asks what an agent can do, never which one it is. The rest of the app still
// has today's Claude screen, so this holds the v3 folders only, the screen of any agent among them.
const AGENT_NAMES = /claude|codex|gemini|antigravity|opencode/i;
const files = [...sourceFiles('src/main/agents'), ...sourceFiles('src/shared/agents'), ...sourceFiles('src/renderer/agents')];
const code = files.filter((file) => !file.startsWith('src/main/agents/recipes/')).map((file) => ({ file, text: codeOf(file) }));

describe('the agents folders', () => {
  it('are found, so an empty scan cannot pass', () => {
    expect(code.length).toBeGreaterThan(5);
  });

  it('name no agent outside the recipes', () => {
    expect(code.filter(({ text }) => AGENT_NAMES.test(text)).map(({ file }) => file)).toEqual([]);
  });

  it('import nothing from Electron, as the runner will be a process without it', () => {
    expect(files.filter((file) => /['"]electron['"]/.test(codeOf(file)))).toEqual([]);
  });

  // agents-rule-2: version 2 is a preview, and a bump of its kit must have one place to break.
  it('leave the kit to the connection module, and to the stand-in agent', () => {
    const users = sourceFiles('src').filter((file) => codeOf(file).includes('@agentclientprotocol/sdk'));
    expect(users.filter((file) => !file.startsWith('src/main/agents/acp/'))).toEqual(['src/main/testing/stand-in-agent.ts']);
  });
});
