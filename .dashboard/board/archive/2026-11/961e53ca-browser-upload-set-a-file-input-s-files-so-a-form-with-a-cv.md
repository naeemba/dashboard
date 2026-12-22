---
id: 961e53ca-c766-4c6a-9b78-5eb479aaf4f6
title: "browser upload: set a file input's files, so a form with a CV upload is filled in a Dashboard tab"
column: Done
order: 16.54228855721393
priority: high
parent: null
branch: browser-upload-set-a-file-input-s-files-so
pullRequest: 370
createdAt: 2026-11-24T23:39:58.399Z
updatedAt: 2026-11-25T00:16:20.410Z
finishedAt: 2026-11-25T00:16:20.410Z
---

2026-11-25: job-search's apply workers open one headed Playwright window each (modes/apply.md, apply-scope.mjs launch-options {headless:false}) because an application needs its CV uploaded and the Dashboard browser cannot set a file input. Add 'browser upload <tab> <ref> <file>...' and the browser_upload MCP tool, through an action in src/main/actions/browser/, using CDP DOM.setFileInputFiles on the node a snapshot ref names (the same ref resolution click and type use). Refuse a ref that is not an <input type=file>, a missing file, and more than one file on an input without 'multiple'. A path is taken as given (absolute, or relative to the session's folder). Name it in the dashboard-browser skill (a form that needs a file: upload, and leave the filled form in its tab for the person to review and submit; never press Submit unless told) and the server instructions; docs/browser; tests for the decisions.

<!-- comment 2026-11-24T23:48:20.339Z -->

Pull request #370 opened: browser upload: set a file input's files, so a form with a CV upload is filled in a Dashboard tab https://github.com/naeemba/dashboard/pull/370

<!-- comment 2026-11-25T00:14:36.438Z -->

Review loop converged in 3 rounds, ready to merge. Round 1 fixed 4: upload paths resolved in a tested wholeFiles function; the snapshot lists every <input type=file> as role file, including hidden ones (dropzones), with the type read untrimmed; an import order fix. Round 2 fixed 1: file inputs are listed past the 300-element snapshot limit. Round 3 was clean. Then CI failed on Windows (wholeFiles test used POSIX paths); it is now skipped on win32, as file-open.test does (55b021bd). CI passed on 55b021bd. Design note: snapshot output changed for every page (file inputs now show as role file, hidden ones too), which upload needs to name a hidden CV input. No conflicts, nothing open.

<!-- comment 2026-11-25T00:16:20.370Z -->

Pull request #370 merged: browser upload: set a file input's files, so a form with a CV upload is filled in a Dashboard tab https://github.com/naeemba/dashboard/pull/370
