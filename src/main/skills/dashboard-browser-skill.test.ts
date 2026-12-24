import { describe, expect, it } from 'vitest';
import { DASHBOARD_TOOLS, serverInstructions, toolNamed } from '../command/mcp-tools';
import { reviewPrompt } from '../ship/review';
import { mainPrompt } from '../workers/dispatch';
import { DASHBOARD_BROWSER_SKILL } from './dashboard-browser-skill';
import { START_TASK_SKILL } from './start-task-skill';

// A tool named by hand: bare (`browser_eval`) or in full (`mcp__dashboard__pane_claim`).
const toolNames = (text: string): string[] =>
  [...text.matchAll(/(?<![a-z])(?:board|browser|pane|project)_[a-z_]+/g)].map((match) => match[0]);
const known = DASHBOARD_TOOLS.map((each) => each.name);
const parametersOf = (name: string): string[] =>
  toolNamed(name)?.parameters.map((parameter) => parameter.name) ?? [];

describe('the dashboard-browser skill', () => {
  it('loads every browser tool by its full name in one ToolSearch call', () => {
    expect(DASHBOARD_BROWSER_SKILL).toMatch(/select:mcp__dashboard__browser_open,.*mcp__dashboard__browser_eval/);
  });

  it('names only tools the server has, in the skill and the server instructions', () => {
    for (const name of toolNames(DASHBOARD_BROWSER_SKILL + serverInstructions(null))) expect(known).toContain(name);
  });

  // A step's backticked words that are not tool names, such as `max-tokens`, are parameters of a
  // tool the same step names.
  it('names only parameters of the tools each step names', () => {
    const steps = DASHBOARD_BROWSER_SKILL.split('## The steps')[1].split('\n## ')[0].split(/^\d+\. /m).slice(1);
    for (const step of steps) {
      const parameters = toolNames(step).flatMap(parametersOf);
      const words = [...step.matchAll(/`([a-z][a-z-]*)`/g)].map((match) => match[1]).filter((each) => !each.startsWith('browser_'));
      for (const each of words) expect(parameters).toContain(each);
    }
  });

  // The other texts that name the server's tools by hand: a renamed tool fails here, not in a worker.
  it('names only tools the server has, in the start-task skill, the review prompt and main\'s prompt', () => {
    const texts = [START_TASK_SKILL, reviewPrompt('card', 1, '/work/api', true, 'github', '/w/pr-loop.js', 'was ready'), reviewPrompt('card', 1, '/work/api', false, 'github', '/w/pr-loop.js', 'was ready'), mainPrompt('/work/api')];
    const named = texts.flatMap(toolNames);
    expect(named).toContain('browser_eval');
    for (const name of named) expect(known).toContain(name);
  });

  it('names the browser mode key it and the server send a sign-in to', () => {
    expect(DASHBOARD_BROWSER_SKILL).toContain('(Ctrl+Shift+B by default)');
    expect(serverInstructions(null)).toContain('(Ctrl+Shift+B by default)');
  });
});
