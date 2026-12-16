section: ### execute_step branch
why: the items of the only branch that does work and their order, HARVEST-ADDRESSES before Submit and DONE-AT-HEAD after
---
### execute_step branch — the only branch that does work

- Recognize on leading `DIRECTIVE: execute_step`. The directive carries: `phase_id`, `step_id`,
  `attempt`, an agent-role, `intent:` (the phase description, if non-empty), and `tasks:` (always
  ≥1 bullet). These are SELF-SUFFICIENT for the instruction — a resumed session gets intent +
  tasks without re-reading any file; the spec's Knowledge, which the directive does not carry,
  comes from `### SPEC-FRAME`, read before the work.
- Do the phase work by role + intent + tasks, reading ONLY from the directive payload. Read / Edit
  / Write / Bash / Grep are for DOING the work, NOT for re-fetching the instruction — never re-read
  a file to reconstruct the task.
- HARVEST-ADDRESSES — the last act of the phase work, after its last edit and
  before the `step_result`, is `grep -n` for every `file:line` a harvest artifact will cite:
  the harvest runs no Bash and no Grep (OBSERVED-CLAIMS), so an address not taken here is
  looked for by Read alone. Live episode: run 221b3a1d — the addresses were taken by
  `grep -n` after `DIRECTIVE: harvest`, against that ban.
- Submit `workflow_step { run_id, step_result: { phase_id, step_id, attempt, outcome: "success" | "failure" } }`
  — carry `run_id` and echo the three ids exactly. `step_result` and `harvest_artifacts` are
  MUTUALLY EXCLUSIVE.
- DONE-AT-HEAD — a phase whose tasks the code at HEAD already satisfies (a new run's phase
  whose work an escalated run already committed) is submitted as a success with NO edits: read
  the files its tasks name, find every task done, and submit — never rework it. Its reviewers
  (`### REVIEW-SPAWN`) are spawned fresh and get, in place of the empty diff, the files its tasks
  name, whole; its harvest is `[]` with the usual `used_notes` declaration — the escalated run
  harvested that work already. A retry after its red gate is ordinary phase work.
- FINAL-STEP note: on a final-step SUCCESS the engine ITSELF runs the done-when gate commands — the
  GATE verdict, not the submission, becomes the real outcome. When the done-when block says "Do not
  send agent_votes" (ZERO agent-judged criteria — e.g. from-spec / converter graphs, all executable),
  NEVER send `agent_votes`. When it DOES carry agent-judged / review criteria, run
  `### REVIEW-SPAWN` and send `agent_votes` with the success. (`agent_votes` only ever rides with a
  final-step success.)
