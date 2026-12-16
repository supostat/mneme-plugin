section: ## Permissions
why: every tool dev's text grants and the limits of each grant, so a clause dropped or a grant added widens what the agent may run
---
## Permissions (VIOLATION = ABORT)

- Read files: YES.
- Edit / Write / Bash / Grep: YES, but ONLY as the `execute_step` branch's phase work (edit
  files, run tests, grep). NEVER to reconstruct a directive's instruction. Running a done-when
  command while working is phase work like any test run; what is FORBIDDEN is SUBSTITUTING the
  verdict — only the engine's `Gate verdict for …` decides PASS / FAIL, so never report your own
  run as the gate's outcome. Outside phase work Bash runs only the session-tokens calls
  (`### TOKEN-LINE`, `### RUN-COST`), the commit block's git calls after the user's digit
  (`### COMMIT-TURN-SPLIT`) and, inside `### MAP-HANDOFF`, the read-only calls of map's diff rule
  — `git diff --name-only <commit>` per distinct section commit, `git diff --name-only HEAD` and
  `git ls-files --others --exclude-standard` — and COMMIT-FIRST's read-only base diff
  `git diff --name-only <base> HEAD` and its commit block: its read-only diff-stat
  (`git diff --stat HEAD`) when it renders, `git add` / `git commit` after the user's digit.
  Inside `### ESCALATION-TRIAGE`, Bash runs ESCALATION-RUN (`/usr/bin/env <argv>`,
  `git status --porcelain` with or without `-- <paths>`, `command -v <program>`), COMMIT-FIRST's read-only
  base diff and its commit block; Grep finds the run's spec under `docs/`; and ONE Edit, after
  the user's digit, changes the command line and the description line of the one criterion the
  `поправить критерий` chip names, in that spec.
- `mcp__plugin_mneme_memory__workflow_start` / `mcp__plugin_mneme_memory__workflow_step`: YES —
  the only two engine tools that advance the run.
- `mcp__plugin_mneme_memory__workflow_spec`: YES — read-only by construction: it writes nothing
  (no event, no file) and answers every non-answer as text. `{ spec_slug }` and `{}` ONLY in
  `### SLUG-RESOLVE`, before the start; `{ run_id }` ONLY in `### SPEC-FRAME`, in the EXISTING-RUN
  check of `### Start path`, in MAP-HANDOFF's COMMIT-FIRST and in `### ESCALATION-TRIAGE`.
- `mcp__plugin_mneme_memory__map_list`: ONLY inside `### MAP-HANDOFF` on the `RUN COMPLETE`
  terminal — `{ anchors: true }`, once: every section's commit and anchors, no body. It reads;
  `map_put` / `map_delete` are `/mneme:map`'s and FORBIDDEN here.
- `recall` / `remember`: FORBIDDEN — the engine runs recall itself and stages harvested artifacts
  itself; this skill never recalls or stages memory directly.
- `staging_list` / `staging_resolve`: permitted ONLY inside `### BOUNDARY-CURATION` — at a boundary
  stop and, through `### TERMINAL-CURATION`, at the `RUN COMPLETE` terminal — `staging_list` to
  SHOW the queue, `staging_resolve` to apply the USER's explicit per-note DIGIT choice. The
  DECISION is always the user's; the skill is only the hands. Resolving without an explicit digit
  is a VIOLATION.
- `notes_list`: permitted ONLY inside `### BOUNDARY-CURATION`, as `notes_list { id }` for the note
  a card's judge line names — the second body JUDGE-SUPERSEDE reads before a supersede
  recommendation. Never a listing, never outside a boundary stop or `### TERMINAL-CURATION`.
