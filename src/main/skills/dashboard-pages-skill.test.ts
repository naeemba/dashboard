import { describe, expect, it } from 'vitest';
import { checkPage, PAGE_TAGS, parsePage } from '../../shared/pages/page-schema';
import { DASHBOARD_PAGES_SKILL } from './dashboard-pages-skill';

describe('the dashboard-pages skill', () => {
  it('shows an example page the check passes', () => {
    const example = /````markdown\n([\s\S]*?)````/.exec(DASHBOARD_PAGES_SKILL)?.[1] ?? '';
    expect(example).toContain('{% live');
    expect(checkPage(parsePage(example))).toEqual([]);
  });

  // Each tag the format lists, written as the skill writes it, is one the check takes.
  it('lists only tags the check takes', () => {
    const snippets = [...DASHBOARD_PAGES_SKILL.matchAll(new RegExp(`\`(\\{% (?:${PAGE_TAGS.join('|')})[^\`]*)\``, 'g'))].map((match) => match[1]);
    for (const tag of PAGE_TAGS) expect(snippets.some((snippet) => snippet.startsWith(`{% ${tag}`)), tag).toBe(true);
    for (const snippet of snippets) {
      const closed = /\/%\}|\{% \//.test(snippet) ? snippet : `${snippet}x{% /${/\{% (\w+)/.exec(snippet)?.[1]} %}`;
      expect(checkPage(parsePage(closed)), snippet).toEqual([]);
    }
  });
});
