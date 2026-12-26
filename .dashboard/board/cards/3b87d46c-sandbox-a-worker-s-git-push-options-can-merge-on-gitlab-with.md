---
id: 3b87d46c-d722-47de-be06-6c171b874a3b
title: "Sandbox: a worker's git push options can merge on GitLab with workerMerging closed"
column: Backlog
order: 83
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T23:11:36.536Z
updatedAt: 2026-12-25T23:11:36.537Z
---

Left open by #801, in the sandbox README's known gaps. On GitLab, 'git push -o merge_request.create -o merge_request.merge_when_pipeline_succeeds' opens a merge request and merges it, so a worker's code can land with the workerMerging switch closed. Found by reading, not tried.

Done when: with workerMerging closed, a worker's push carrying a merge option is refused with the reason, and an ordinary push still goes through. Try it first, to know that it is real.
