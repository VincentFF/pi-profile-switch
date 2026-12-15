# Proposal

## Why

Resuming a session (`pi-profile -- --resume`, `--continue`, `--session`, or `/resume`) starts it with whatever profile the launcher chose: the saved selection or `default`. Nothing connects a session to the profile it ran with. A session built with one profile's tools and instructions then continues under another profile, until the user notices and runs `/profile use`. The picker for `--resume` runs inside Pi after the launcher has already chosen a profile, so the launcher alone cannot fix this.

## What Changes

- Keep a per-session record of the profile each Pi session last activated, outside the session file, keyed by Pi's session id.
- When a session that has a record is reopened, and its active profile differs, return it to the recorded profile through the existing switch path, without a change summary. Reopened means started by the launcher without a positional profile name (Pi's `--resume`, `--continue`, `--session`), or through Pi's own resume. The saved selection and its overlay stay as they are.
- A profile named on the command line still wins over the record, and becomes the session's record.
- In interactive TUI sessions the return happens automatically. In other modes the user is told which profile the session last ran with, and the record is kept.

### Configuration necessity

No configuration field is added. The record is derived from activation; no user input could replace it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `launcher`: a positional profile name is marked on the launch plan so that it takes precedence over a reopened session's record.
- `in-session-switch`: record the active profile per session at every session start, and return a reopened session to its recorded profile.

## Doc Impact

- `docs/prd.md`: none: positioning, goals and non-goals are unchanged; the record changes no Pi default and never writes the session file.
- `docs/architecture/overview.md`: add the session record store to "Materialization and state", and the restore step to "Activation flow".
- `CONTEXT.md`: add the term **Session record**.
- `docs/adr/`: add ADR-0019 (record kept outside the session file; restore dispatched as the extension's own command).
- `README.md`, `README.zh-CN.md`: one usage sentence and example under "Launch" / "启动".

## Impact

- New `src/session-record-store.ts`; changes in `extensions/pi-profile/index.ts`, `src/switching/switch-profile.ts`, `src/switching/apply-plan.ts`, `src/settings-generator.ts`, `bin/pi-profile.ts`.
- New file `pi-profile-sessions.json` in the pi-profile workspace, best-effort, with the newest 1,000 sessions kept.
