# Session record outside the session file, restored through the extension's own command

## Context

Pi resumes a session (`--resume`, `--continue`, `--session`, `/resume`) with whatever profile the launcher chose. The `--resume` picker runs inside Pi after the launcher has selected a profile, so the launcher cannot know which session will open. A `session_start` handler sees the session id but has no reload; only a command context can run the switch and rollback path.

## Decision

Keep the session record in the pi-profile workspace (`pi-profile-sessions.json`, keyed by Pi's session id), not in the session file. On a reopened session whose record names another profile, the extension queues its own `/profile restore <name>` with `pi.sendUserMessage(…, { expandPromptTemplates: true })`. Pi dispatches that as an extension command, so nothing reaches the model or the session. The subcommand is accepted only for the name this extension instance queued. The behavior contract is [Session record and return on reopen](../../openspec/specs/in-session-switch/spec.md).

## Rejected alternatives

**A custom entry in the session file.** It would travel with the session, but it changes session content, which stays native ([PRD](../prd.md)), and it would be copied into forks and branches.

**Resolve the session in the launcher.** It works for `--session` and `--continue` but not for `--resume`, whose picker runs after launch, and it would duplicate Pi's session lookup.

**A public `/profile restore` subcommand.** It would add a user-facing command whose only purpose is internal; gating it to the queued name keeps the documented command family unchanged.

## Consequences

- The record is per user and per machine. A session copied to another machine reopens with the launcher's profile.
- Concurrent Pi processes can lose a record to a read-modify-write race; the cost is one session reopening with the launcher's profile.
- Outside the TUI no command can be queued, so the user is told which profile the session last ran with instead.
