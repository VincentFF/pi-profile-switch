# Spec Delta

## ADDED Requirements

### Requirement: Session record and return on reopen

Every session start (launch, reload, new, resume, fork) SHALL record the active profile for Pi's session id in a session record kept outside the session file. The record MUST NOT add entries to the session or send anything to the model. Failure to read or write the record MUST NOT block the session.

A session is reopened when it starts with a record, at launch without a positional profile name or through Pi's own resume. When a reopened session's recorded profile differs from the active profile, and the session runs in Pi's interactive TUI, the system SHALL return the session to the recorded profile through the in-session switching and rollback contracts. The return SHALL produce no change summary, SHALL leave the saved selection and its overlay unchanged, and SHALL apply the stored overlay only when the saved selection is the recorded profile. Outside the TUI, the system SHALL tell the user which profile the session last ran with and SHALL keep the record unchanged.

A profile named positionally at launch SHALL take precedence over the record and become the session's record.

#### Scenario: New session is recorded

- **WHEN** a new session starts with profile `review`
- **THEN** the session record maps its session id to `review` and nothing is sent to the model

#### Scenario: Reopened session returns to its profile

- **WHEN** a session recorded with `impl` is continued at launch without a profile name in the TUI, and the launcher selected `review`
- **THEN** the session switches to `impl` without a change summary, its history is retained, and the saved selection is unchanged

#### Scenario: Named launch wins

- **WHEN** a session recorded with `impl` is continued with `pi-profile review`
- **THEN** the session stays on `review` and its record becomes `review`

#### Scenario: Pi's resume returns even after a named launch

- **WHEN** a launch named `review` resumes, through Pi's own resume, a session recorded with `impl` in the TUI
- **THEN** the session switches to `impl`

#### Scenario: Non-interactive reopen informs only

- **WHEN** a session recorded with `impl` is opened in print or RPC mode with `review` active
- **THEN** the user is told the session last ran with `impl`, no switch happens, and the record stays `impl`

#### Scenario: Internal restore is not a user subcommand

- **WHEN** a user types `/profile restore impl` without a pending return
- **THEN** it is rejected as an unknown subcommand and no switch happens
