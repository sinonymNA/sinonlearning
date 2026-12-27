Read ../../docs/autolab/{CURRENT_STATE,NEXT_SESSION,TASK_BACKLOG}. Preserve root instructions.
Keep crank angles in degrees over 720, geometry in mm, +Y up. IDs are persistence keys.
Keep simulation and service rules independent of React and geometry. Use original or licensed assets only.
Run node --test scripts/autolab*.test.mjs, npm run build and node scripts/autolab-e2e.mjs against a running server. Record actual evidence and limits in docs/autolab.

## Persistent checkpoint policy

At the start of each session, read docs/autolab/CURRENT_STATE.md and NEXT_SESSION.md from the repository root. Inspect git status and the latest commits before resuming. Preserve partial work.

At every meaningful milestone, before long or risky operations, when usage is running low, and before ending a session:

1. Save source and new assets to the repository. Do not rely on memory, a running process or temporary files as the only copy.
2. Update CURRENT_STATE.md and append to DEVELOPMENT_LOG.md. Record completed work, partial and unintegrated work, blockers and the verified count with its denominator. Keep release quality separate from feature coverage.
3. Refresh TASK_BACKLOG.md, TEST_RESULTS.md and NEXT_SESSION.md with remaining work, exact next action, affected files, commands, test conditions, failures and unverified items. Keep unfinished work marked honestly.
4. Check staged changes for unrelated files or secrets. Commit the scoped work on the authorized review branch and push when authorized. Verify the remote revision. If push is blocked, preserve a local commit and record the reason. Never merge or deploy simply to checkpoint.
5. Report the saved revision and remaining work to the user. Do not wait for a final usage warning. Abrupt termination can occur without one.
