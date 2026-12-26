---
id: f760980f-c525-481e-8269-7ba5f19a7ce7
title: "Sandbox: hide the Google service account key GOOGLE_APPLICATION_CREDENTIALS names"
column: Done
order: 797
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T23:14:11.320Z
updatedAt: 2026-12-25T23:44:37.358Z
finishedAt: 2026-12-25T23:44:37.358Z
---

Left out of #802, which hides the keys eight other variables name. With readableKeys closed, an agent can still read the file GOOGLE_APPLICATION_CREDENTIALS points to.

Done when: that file is hidden by the same list and rule as the variables of #802, with its test and its line in the sandbox README.

<!-- comment 2026-12-25T23:28:02.545Z -->

Being done in #802, before its review.
