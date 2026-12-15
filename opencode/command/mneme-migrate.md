---
description: "convert an externally-authored spec into runnable workflow phase files and render the graph map with boundary candidates, without running anything"
---

> **OpenCode adapter.** This text is generated from the mneme skill sources by `scripts/build-opencode.mjs` and is never edited by hand: change `plugin/skills` and rebuild. It was written for Claude Code, so read its Claude Code terms this way:
>
> - `disable-model-invocation` marks a command that only the user starts. It exists here as a slash command with no skill of the same name: never start it yourself, print the ready command line for the user.
> - `allowed-tools` is a frontmatter grant this text does not carry: its `## Permissions` section is the whole grant.
> - A subagent, in any wording (the Agent tool, the Task tool, a Task spawn), is the `task` tool.
> - `<instructions-file>` is the instructions file of the project: `AGENTS.md` in the project root when it exists, otherwise `CLAUDE.md`; when neither exists, `AGENTS.md`.
> - `~/.claude/settings.json` and `MNEME_CONTEXT_WINDOW` configure Claude Code and do not apply here.

# /mneme-migrate — Turn an external spec into workflow phase files, end at the map

The door for EXTERNALLY-authored specs. It takes a path to a spec, drives the engine's
`workflow_migrate` tool through validate → apply-if-clean in ONE pass, and ends by rendering the
GRAPH-MAP of the migrated phases — it never runs them.

The split by spec origin: a spec BORN from `/mneme-plan` is migrated by plan's own finale
(fail-fast, hot context); a spec BROUGHT from outside comes through this skill. Both doors drive
the SAME engine tool, `workflow_migrate` — this skill adds no conversion logic of its own.

## Arguments

`/mneme-migrate <path-to-spec>` — the spec file to migrate (e.g. `docs/SPEC-D9-SOMETHING.md`).

No argument → ask for the spec path (one line), never guess one. If the path does not exist or is
not readable, say so and stop.

## Permissions (VIOLATION = ABORT)

- Read: YES — to confirm the spec exists (and quote a line when explaining an error).
- `mneme_workflow_migrate`: YES — the engine tool this skill drives. The TOOL
  writes the phase files and moves a replaced folder; the skill itself writes nothing.
- `mneme_workflow_abandon`: ONLY in HOLDER-EXIT, on the user's digit, for the
  one run its menu names — never on another run of the block, never on an orphan.
- Edit / Write / Bash / Grep: FORBIDDEN — no hand-authored phase files and no directory surgery:
  the engine moves a replaced folder to `workflow-replaced/<slug>/<stamp>/` itself, and a refusal
  is the USER's move, by digit, through HOLDER-EXIT.
  ONE carve-out: Bash ТОЛЬКО for the read-only session-tokens call before rendering a
  DECISION block (the TOKEN-LINE replica in Output format) — any other Bash stays FORBIDDEN.
- `workflow_start` / `workflow_step` / `/mneme-dev`: FORBIDDEN — the skill ENDS at the map;
  running the phases is the user's next move.
- `recall` / `remember` / any memory tool: FORBIDDEN.

## Procedure

### Step 1: validate (dry-run)

Call `workflow_migrate { spec_path }` — dry-run is the tool's default. It parses the spec's
`# Gameplan` into phase files under the project corpus (`<corpusDir>/workflow/<spec-slug>/`) and
lists one action per phase file — `create` (no file yet), `identical` (the file equals the new text
and is skipped), `replace` (the file exists and differs) or `drop` (a phase file the new spec no
longer has) — writing NOTHING. One `replace` or `drop` makes the apply replace the folder WHOLE,
and the dry-run says so in the line `Replacing workflow/<slug>/: …`, shown verbatim: the current
folder moves to `workflow-replaced/<slug>/<stamp>/`, nothing is deleted. The spec's Knowledge is
not in the phase files — the engine keeps it in the spec's archive — so an edit of Knowledge alone
leaves every phase `identical`.

### Step 2: apply-if-clean — same pass, no stop between

- The dry-run does not end on `apply would REFUSE` → immediately call
  `workflow_migrate { spec_path, apply: true }` in the SAME turn. The happy path has NO
  intermediate confirmation, a replacement included: validate → apply is one motion, because the
  dry-run's lines already show every write and every move, and the spec is the user's own. A run
  that holds the spec blocks only a replacement: a write of `create` and `identical` alone goes
  through, since the run keeps its phases and Knowledge in its start event.
- HOLDER-EXIT — the dry-run ends on `apply would REFUSE`: unfinished runs hold the spec, and the
  replacement waits for them. STOP before the apply, show the block
  `Unfinished runs holding this spec:` verbatim and close with a DECISION over the FIRST run of
  the block, one run per menu.
  `1 — довести прогон <id> (ветка <b>): выдать команду` prints `git checkout <b>`, `/mneme-dev`
  and `/mneme-migrate <путь>` as one fenced block, the last to run after that run's terminal,
  and stops.
  `2 — отменить прогон <id>` calls
  `workflow_abandon { run_id: <id>, reason: "re-migration of <spec-slug>" }` only on that digit
  and only for that run, relays its answer verbatim, then the dry-run again.
  `3 — отказаться от миграции` writes nothing more.
  The block `Orphaned runs (branch gone, not holding):` is information: it never stops the pass
  and gets no chip. An apply refused for holders (`refusing to replace …`) or for a folder that
  changed since the dry-run (`plan again`) goes back to the dry-run once. No menu payload rides
  this choice: `workflow_abandon` carries none.
- A tool error (unparseable Gameplan, missing sections) → STOP: relay the error verbatim and close
  with `1 — править спеку и перезапустить /mneme-migrate` and `2 — отказаться от миграции`.

### Step 3: GRAPH-MAP — render the graph, then end

Render the phase graph from the APPLY response (see the GRAPH-MAP section below — the data comes
from the tool's returned graph structure, never from re-parsing the files), CLOSE with the map's
HANDOFF-DECISION menu, and END the turn. Do NOT call `/mneme-dev` (it carries
`disable-model-invocation` — the agent cannot invoke it, ever) and do NOT start a run: a digit
only makes the skill hand over the READY command as a fenced block; running it is the user's move.

## GRAPH-MAP — the graph render convention

This is the SHARED render for a freshly migrated task graph (plan's auto-migrate finale references
this same convention). Built strictly from `workflow_migrate`'s response — it returns the graph
(id, deps, done-when kinds) and, on apply, the written paths and the ready `/mneme-dev` command:

- **Фазы по порядку deps** — each phase id on its own line, `deps` shown, so the execution order
  the reducer will follow is visible at a glance.
- **Вид критериев** per phase — `executable` / `agent-judged` (from the tool's done-when kinds), so
  the user sees where gates run commands and where review verdicts will be needed.
- **Кандидаты границ** (suggested-until, minimal version): the FOUNDATION phases — those with the
  most dependents — and seams of the stack. These are the natural `until` stopping points.
- **WIRE-TERMINAL-MARK** — when the graph ends in a wire/integration terminal (a phase whose deps
  span the code phases and whose gate is the real-module e2e of the main path — what plan's
  WIRE-PHASE-RULE generates), its row in the phase table is marked `wire-терминал`, and EVERY
  boundary candidate that stops BEFORE it carries the caveat «модули ещё не связаны». An `until`
  pause short of the integration terminal is a planned entry boundary — it must never read as
  «всё готово».
- **Готовые команды** — real, runnable syntax, the slug form: the engine's `Run it with:` line
  names a phase file by its path, and the map prints the slug form instead — a path run carries no
  Knowledge (dev's `### SLUG-RESOLVE`):
  - полный прогон: `/mneme-dev <spec-slug>`
  - до границы: `/mneme-dev <spec-slug> until <boundary-candidate-id>` (one line per candidate).
  - DOMAINS-TAIL (optional, last): `domains <a,b>` — the project-map domains the run's recall is
    narrowed to, comma-separated, after `until`. Printed ONLY by a renderer that KNOWS the
    domains — plan's finale, from its recon; migrate itself never prints it: `workflow_migrate`
    returns no domains and the skill guesses none, so its commands end at `until`.

In grammar terms (the shared five-block grammar, DEFINED once in the `mneme-dev` skill's
`## OUTPUT-GRAMMAR` section — never re-stated here): GRAPH-MAP = VERDICT (validation counts) +
DATA (the phase table) + DATA (boundary candidates) + fenced ready commands, CLOSED by a
HANDOFF-DECISION menu (FINALE-CLASS-HANDOFF: the freshly migrated phases are actionable objects
this very turn created, so layer 2 demands the closing menu). The menu holds 2-4 options: the
full run to the terminal, `until` the FIRST boundary candidate, and — in finales that also staged
notes (plan, fix; migrate itself stages nothing) — the staging-queue item per their own
templates. Launch is ALWAYS manual: `/mneme-dev` carries `disable-model-invocation`, so a launch
option promises only «выдать готовую команду» — never that the agent will run it. migrate's
other DECISION blocks are HOLDER-EXIT and the tool-error exit of Step 2 (numbered ways out,
digit-answered). The literal template (fill placeholders, never restructure):

```
create: <N> · identical: <M> · replace: <R> · drop: <D>
Apply: записано <W> файлов → <corpus>/workflow/<spec-slug>/
The previous folder is kept at <corpus>/workflow-replaced/<spec-slug>/<stamp>.

| Фаза | deps | done-when |
|---|---|---|
| <id> | <deps или —> | <executable / agent-judged> |
| <id> | <все code-фазы> | <executable> · wire-терминал |

Кандидаты границ: <ids + причина, или «нет — единственная фаза»; каждый кандидат до
wire-терминала — с оговоркой «модули ещё не связаны»>

/mneme-dev <spec-slug>
/mneme-dev <spec-slug> until <boundary-id>

`1 — выдать команду полного прогона (до терминала)`
`2 — выдать команду until <первый-кандидат>`
```

(the counts are the dry-run's action lines, zeros included; the `The previous folder is kept at …`
line and an `Orphaned runs (branch gone, not holding):` block are the apply answer's, verbatim, and
stand only when the apply carries them; the `· wire-терминал` row and the «модули ещё не связаны»
caveat appear ONLY when the graph carries a wire/integration terminal — see WIRE-TERMINAL-MARK
above; other graphs render the table and candidates exactly as before; the
«← рекомендую: <причина одной строкой>» suffix rides exactly ONE menu option; on the user's digit
the skill re-prints THAT command alone as a fenced block — the launch itself stays the user's, per
`disable-model-invocation`)

## Output format

Russian runtime output (per the user's global ru-RU rule); protocol tokens (`workflow_migrate`,
`create` / `identical` / `replace` / `drop`, `/mneme-dev`) stay literal. Print:

- одна строка исхода валидации: `create: N · identical: M · replace: R · drop: D` — строки
  dry-run по действиям, нули тоже; под ней строка `Replacing …` дословно, когда она есть;
- на happy path — подтверждение apply (сколько файлов записано, куда), после замены строка
  `The previous folder is kept at …` дословно, затем карту GRAPH-MAP;
- на `apply would REFUSE` — блок держателей дословно и меню HOLDER-EXIT; на ошибке — текст ошибки
  дословно и выходы Step 2; блок сирот — дословно, как сведения;
- в конце карты — готовые команды `/mneme-dev` (полный прогон + until-кандидаты). Это ПОДСКАЗКА:
  скилл сам ничего не запускает.

TOKEN-LINE — compact replica (norm: dev's `### TOKEN-LINE`): every DECISION block OPENS with the
token-spend line — before rendering the menu run the read-only call
`node "$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs" --agent opencode --cwd <корень-проекта>` and paste its
output VERBATIM above the chips (`контекст ≈574k/1M · 57%`, or a degradation
`окно: н/д — <причина>`); EMPTY output → no line. Fail-open is absolute: the script always exits
0 and NEVER delays or breaks a menu — a missing line is the degradation, never a wait.

## Rules

- TWO TOOLS — the skill drives `workflow_migrate`, and `workflow_abandon` only in HOLDER-EXIT;
  the tools write, the skill writes nothing. VIOLATION = ABORT.
- VALIDATE → APPLY-IF-CLEAN in ONE pass — no confirmation stop on the happy path, a replacement
  included; a dry-run that does not end on `apply would REFUSE` IS the permission to apply.
- HOLDER-EXIT — a dry-run that ends on `apply would REFUSE` STOPS before the apply: the holding
  runs' block verbatim, one run per menu — finish it, abandon it on the user's digit, or decline;
  orphans are information; the engine keeps the replaced folder in
  `workflow-replaced/<slug>/<stamp>/`, and no folder is moved or deleted by hand.
- ENDS AT THE MAP + MENU (FINALE-CLASS-HANDOFF) — never calls `/mneme-dev`, `workflow_start`, or
  `workflow_step`; launch is always manual (`/mneme-dev` carries `disable-model-invocation` — the
  agent cannot invoke it, even on an explicit digit), so the closing HANDOFF-DECISION menu only
  hands over the ready command; the map plus that menu is the whole artifact.
- MAP FROM THE RESPONSE — GRAPH-MAP renders the tool's returned graph; it never re-parses phase
  files to reconstruct it.
- LANGUAGE: English body; Russian runtime user-facing output.

ARGUMENTS: $ARGUMENTS
