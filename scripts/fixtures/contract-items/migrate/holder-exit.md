section: ### Step 2
item: - HOLDER-EXIT —
why: the way out of a refused re-migration, finishing or abandoning the holding run on the user's digit; plan and fix carry it byte for byte under check (ad)
---
- HOLDER-EXIT — the dry-run ends on `apply would REFUSE`: unfinished runs hold the spec, and the
  replacement waits for them. STOP before the apply, show the block
  `Unfinished runs holding this spec:` verbatim and close with a DECISION over the FIRST run of
  the block, one run per menu.
  `1 — довести прогон <id> (ветка <b>): выдать команду` prints `git checkout <b>`, `/mneme:dev`
  and `/mneme:migrate <путь>` as one fenced block, the last to run after that run's terminal,
  and stops.
  `2 — отменить прогон <id>` calls
  `workflow_abandon { run_id: <id>, reason: "re-migration of <spec-slug>" }` only on that digit
  and only for that run, relays its answer verbatim, then the dry-run again.
  `3 — отказаться от миграции` writes nothing more.
  The block `Orphaned runs (branch gone, not holding):` is information: it never stops the pass
  and gets no chip. An apply refused for holders (`refusing to replace …`) or for a folder that
  changed since the dry-run (`plan again`) goes back to the dry-run once. No menu payload rides
  this choice: `workflow_abandon` carries none.
