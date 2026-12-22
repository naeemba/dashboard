---
id: 54f4abdc-7e9a-4933-aaa1-87d41f69b015
title: "Lint: hold workflow-rule-6's Windows skip spellings with an eslint rule"
column: Doing
order: 2
priority: low
parent: null
branch: lint-hold-workflow-rule-6-s-windows-skip-sp
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T12:47:34.085Z
updatedAt: 2026-12-22T12:49:56.577Z
---

Issue #712, from #710's review. Add a no-restricted-syntax (or local) eslint rule for *.test.ts that refuses a bare it.runIf/it.skipIf/describe.runIf on process.platform === 'win32' and points at the named skips in windows-skips.ts. Fix any existing hits first. Closes #712.
