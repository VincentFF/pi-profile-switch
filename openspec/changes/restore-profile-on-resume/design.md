# Design

## Decisions

### Where the record lives

The record is a workspace file, `pi-profile-sessions.json`, keyed by Pi's session id. It is not an entry in the session file. A custom session entry would travel with the session, but it would change session content, which the PRD's "No changes to Pi defaults" keeps native. It would also be copied into forks and branches. ADR required: session-record-outside-session-file.

The file holds the newest 1,000 sessions and is written atomically (temporary file plus rename, mode 0600). A missing or malformed file reads as empty. Concurrent Pi processes can lose a record to a read-modify-write race; the cost is one session reopening with the launcher's profile, as today.

### How a reopened session returns

`session_start` handlers get no reload; only a command context does. The extension therefore queues its own `/profile restore <name>` with `pi.sendUserMessage(text, { expandPromptTemplates: true })`. Pi dispatches that as an extension command: no message reaches the model, and nothing is written to the session. `restore` is accepted only for the name this extension instance queued, so the documented command family is unchanged and a typed `/profile restore` is rejected as unknown. ADR required: session-record-outside-session-file (same record, same ADR).

Rejected: resolving the session in the launcher. That works for `--session` and `--continue`, but not for `--resume`, whose picker runs inside Pi after launch. It would also duplicate Pi's session lookup.

### Which start counts as a reopen

Pi reports `startup` for a session opened at launch, whether it is new or resumed, and `resume` for `/resume`. A brand-new session has no record, so "has a record" identifies a reopen. A positional profile name is the user's explicit choice and wins at `startup`; Pi's own `resume` always restores. `reload`, `new` and `fork` only record.

### What a restore leaves alone

A restore writes no change summary (from the session's point of view nothing changed). It keeps the launch's persistence intent, so the saved selection is not rewritten. It applies the stored overlay only when the saved selection is the restored profile.

## Export surface

- `src/session-record-store.ts`:
  - `export const SESSION_RECORDS_FILE: "pi-profile-sessions.json"`
  - `export const MAX_SESSION_RECORDS: 1000`
  - `export class SessionRecordStore { constructor(dir: string, options?: { now?: () => number }); get(sessionId: string): Promise<string | undefined>; record(sessionId: string, profile: string): Promise<void> }`

  Unexpected I/O errors propagate; the extension treats every call as best-effort.
- `src/switching/switch-profile.ts`: `switchProfile(name, deps, options)` gains `options.restore?: boolean`.
- `src/switching/apply-plan.ts`: `LaunchPlanFile.explicitSelection?: boolean`.
- `src/settings-generator.ts`: `RuntimeFileOptions.planExtras.explicitSelection?: boolean`, and `GenerateOptions.planExtras` passes through to `writeRuntimeFiles`.
- `bin/pi-profile.ts`: sets `planExtras.explicitSelection` when a positional profile is given.
