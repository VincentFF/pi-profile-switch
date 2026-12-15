# Tasks

Scenario references point to this change's [in-session-switch](specs/in-session-switch/spec.md) and [launcher](specs/launcher/spec.md) deltas. Export signatures defer to [design.md](design.md).

## 1. Session record

- [x] 1.1 Add `src/session-record-store.ts` and `test/session-record-store.test.ts`: per-session-id records, newest-1,000 cap, atomic replacement with mode 0600, a missing or malformed file read as empty, malformed entries ignored. Verification: `npx vitest run test/session-record-store.test.ts`; the cap, privacy and malformed-input cases each assert a concrete state that fails without the store. Covers in-session-switch "New session is recorded" (storage side). Fact sources: file name and cap → `src/session-record-store.ts`.

## 2. Launch marking

- [x] 2.1 Mark a positional selection in the launch plan: `bin/pi-profile.ts`, `src/settings-generator.ts` (`planExtras`), `src/switching/apply-plan.ts` (`LaunchPlanFile.explicitSelection`); add a case to `test/instance-lifecycle.integration.test.ts`, spawned through `runLauncherRpc`. Verification: `npx vitest run test/instance-lifecycle.integration.test.ts`; asserts the named instance's plan is marked, an unnamed launch is not, and the real Pi session id is recorded. Covers launcher "Positional selection is marked explicit". Fact sources: plan file → `src/switching/apply-plan.ts`.

## 3. Restore through the switch path

- [x] 3.1 Add `options.restore` to `switchProfile` in `src/switching/switch-profile.ts`: no change summary, saved selection unchanged, stored overlay only when the saved selection is the restored profile; extend `test/switch-profile.test.ts`. Verification: `npx vitest run test/switch-profile.test.ts`; both new cases fail with the option removed. Covers in-session-switch "Reopened session returns to its profile" (state side).
- [x] 3.2 Record and restore in `extensions/pi-profile/index.ts`: record at every session start, queue `/profile restore <name>` for a reopened TUI session with another recorded profile, inform outside the TUI, gate `restore` to the queued name; extend `test/extension.test.ts` (`fakePi` gains `sendUserMessage`, `fakeCtx` an optional session id). Verification: `npx vitest run test/extension.test.ts`; all nine cases fail with the extension change removed. Covers in-session-switch "New session is recorded", "Reopened session returns to its profile", "Named launch wins", "Pi's resume returns even after a named launch", "Non-interactive reopen informs only", "Internal restore is not a user subcommand".

## 4. Documentation

- [x] 4.1 `CONTEXT.md` (term **Session record**), `docs/architecture/overview.md` (store row and launch-flow step), `docs/adr/0019-session-record-outside-session-file.md`, `README.md` and `README.zh-CN.md` (one paragraph under Launch / 启动). Verification: `git diff --name-only` lists each path; `grep -c "Session record" CONTEXT.md` is 1; both README editions mention `--continue`, `--resume`, `--session` and `/resume`.

## 5. Whole change

- [x] 5.1 Verification: `npm run check` and `npm test` pass; a real Pi TUI run through the launcher (isolated HOME, offline fixture model) returns a continued session to its recorded profile while the saved selection stays unchanged.
