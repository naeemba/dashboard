// The text of the dashboard-pages skill, which install-skills.ts writes to
// ~/.claude/skills/dashboard-pages/SKILL.md: what the manager's agent reads to build a page.
import { pageGuide } from '../pages/page-guide';

export const DASHBOARD_PAGES_SKILL = `---
name: dashboard-pages
description: Read before writing or fixing a manager page, a Markdoc file in ~/.dashboard/pages that the Dashboard app draws as a tab of the manager (a plan, a report, a milestone's progress, a checklist, a chart)
---

${pageGuide('`dashboard page check <name>.md` (the `page_check` tool)')}`;
