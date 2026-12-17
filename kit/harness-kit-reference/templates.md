# Templates (adapt, do not blindly copy)
## AGENTS.md
Purpose; stack; verified setup/check commands; architecture links; scope and safety rules; definition of done; task and handoff location.
## Task contract
ID / Goal / In scope / Out of scope / Acceptance criteria / Verification / Rollback / Status.
## Handoff
Task ID / Harness MCP `session_id` (optional) / Current plan and phase / Branch / Changed paths / Decisions / Checks (command, exit code and observed result for each completed check; mark pending checks as “not run”) / Blockers / Next action.
## Audit finding
Priority / Evidence / Impact / Proposed fix / Acceptance test / Owner.
## Eval record
Task ID / Baseline commit / Model / Harness version / Budget / Verified outcome / Claimed outcome / Retries / Interventions / Cost / Limitations.

## Worked example — resume an approved session after restart

The IDs, branch, paths and check results below illustrate one handoff. Record your own observations when using the template.

### Task contract

- **ID and goal:** RESTORE-01. Verify that restarting the server preserves an approved plan when `HARNESS_SESSION_DIR` is configured.
- **Scope:** Exercise the source and bundled stdio servers with an isolated session directory. Docker deployment is outside this task.
- **Acceptance:** After each restart, `get_session` returns the original stack, plan and `approved` phase for the same ID. `get_implementation_kit` succeeds without a second approval.
- **Verification:** Run the restart test for each entry point. Build the bundle before checking it.
- **Rollback:** The checks use a temporary session directory and clean it up on exit.
- **Status:** Source verified. Bundle check pending.

### Handoff

- **Task and MCP session:** RESTORE-01 · `d0e594dc-ea37-41f0-b420-ff2097978b4e` (illustrative).
- **Plan at handoff:** `approved` — verify session restoration for both source and bundle.
- **Branch and changed path:** `test/session-restore` · `tests/stdio.test.ts`.
- **Decision:** Restart the process with the same session directory so the test exercises recovery from disk.
- **Last verified:** `node --import tsx --test --test-name-pattern="stdio restores sessions after restart.*server[.]ts" tests/stdio.test.ts` exited 0. The restarted source server returned the same approved plan and served the Kit.
- **Pending:** Bundled server check — not run. No known blockers.
- **Next action:** Run `npm run build`, then `node --import tsx --test --test-name-pattern="stdio restores sessions after restart.*server[.]mjs" tests/stdio.test.ts`. Record the exit codes and whether the bundled restart test passed.

