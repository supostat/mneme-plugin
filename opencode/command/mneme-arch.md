---
description: "Read-only architecture analysis — 2-3 solutions with trade-offs, one recommended. Use when designing a component or scoping a refactor."
---

> **OpenCode adapter.** This text is generated from the mneme skill sources by `scripts/build-opencode.mjs` and is never edited by hand: change `plugin/skills` and rebuild. It was written for Claude Code, so read its Claude Code terms this way:
>
> - `disable-model-invocation` marks a command that only the user starts. It exists here as a slash command with no skill of the same name: never start it yourself, print the ready command line for the user.
> - `allowed-tools` is a frontmatter grant this text does not carry: its `## Permissions` section is the whole grant.
> - A subagent, in any wording (the Agent tool, the Task tool, a Task spawn), is the `task` tool.
> - `<instructions-file>` is the instructions file of the project: `AGENTS.md` in the project root when it exists, otherwise `CLAUDE.md`; when neither exists, `AGENTS.md`.
> - `~/.claude/settings.json` and `MNEME_CONTEXT_WINDOW` configure Claude Code and do not apply here.

# /mneme-arch — Architecture analysis and decision support

Read-only analysis of an architecture question. Draws on recalled mneme memory and the
codebase, proposes 2-3 solutions with trade-offs, recommends one. Does NOT modify code.

Context comes from mneme (the project map via `map_list`, then `recall`) plus generic repository
anchors (`<instructions-file>`, `docs/`, `README`) — this skill depends on no project-specific layout.

## Arguments

`/mneme-arch "<question>"` — architecture question or decision to analyze.

Examples:
- `/mneme-arch "how should the auth module be structured?"`
- `/mneme-arch "should this service be split in two?"`
- `/mneme-arch "REST vs gRPC for the internal API?"`

## Permissions (VIOLATION = ABORT)

- Read files: YES
- Write / Edit files: FORBIDDEN — this skill analyzes, it never changes code
- Bash: FORBIDDEN
- Memory recall (`mneme_recall`): YES
- Project map (`mneme_map_list`): YES — READ only, `{}` for the overview and
  `{ id }` for the question's area; arch never writes the map (`map_put` / `map_delete` are
  `/mneme-map`'s and FORBIDDEN here)
- Memory remember (`mneme_remember`): permitted ONLY to STAGE a decision
  the user explicitly asked to persist — never automatically, and it stages for review, it
  does not publish

"Read-only" here means read-only with respect to the codebase: no file is created or edited.
Staging a memory via `remember` is the one permitted side effect, and only on user request.

## Procedure

### Step 0: Recall prior memory — MANDATORY

Before researching the codebase, call `mneme_recall` with the architecture
question (key concepts, modules, technologies).

1. There is NO scoring/judge step — mneme has no judge tool. Use recalled notes directly to
   inform the options in Step 4; rejected-approach and decision notes are especially valuable.
2. If recall surfaces an antipattern note, every proposed option MUST state whether it triggers
   that antipattern. Silent ignore = protocol violation.
3. Recall augments, it never gates. An empty result or a "degraded mode" notice (no stored
   vectors yet) is normal on a cold store — proceed to Step 1 and note that memory was empty.

### Step 1: Load context — the map first

The project map is the FIRST overview, before any file is opened:

1. `mneme_map_list {}` — one line per domain and flow (`<id> [<kind>] … —
   <первая строка>`). `The project map is empty.` → no map; say so in the Context line and go on
   with the anchors below — building it is `/mneme-map`'s job, never arch's.
2. `map_list { id }` for the domain(s) and flow(s) whose line names the question's area — the
   whole section: responsibility, invariants, entry points, dependencies, open questions. Read
   only those; the map is a frame, not a corpus to page through.
3. `recall { query, domains: [<those domain ids>] }` — the Step 0 recall narrowed to the area: the
   answer opens with the sections' MAP blocks and keeps the notes linked to them. `no map domain
   "<id>"` → the map changed under the step; drop the id and say so.

Then the anchors that exist in any repository, degrading gracefully when one is absent:

- `<instructions-file>` (repo root and any nested ones) — conventions, constraints, instructions
- `README` / `docs/` — architecture, stack, and design notes, if present
- the notes recalled in Step 0 and the sections read above

### Step 2: Research codebase

1. Find code related to the question (Grep).
2. Read the relevant files (max 15).
3. Map the current architecture around the question area.
4. Identify existing patterns that apply.
5. Weigh related prior decisions surfaced by recall (Step 0) against the current question.

### Step 3: Analyze from 3 perspectives

MUST evaluate from ALL 3, noting conflicts explicitly:

- **Maintainability** — clear module boundaries, explicit dependencies, testable in isolation.
- **Security** — attack surface, trust boundaries, where user input enters, authN/authZ, data protection.
- **Pragmatism** — effort vs value, fit with the current phase, over-engineering risk.

### Step 4: Propose solutions

MUST propose **2-3 solutions** (not 1, not 5+). Each includes: Summary · How it works (concrete
file paths / module names) · Pros (specific) · Cons (specific) · Fits conventions? · Effort
(small / medium / large) · Risk.

### Step 5: Recommend

Pick ONE. Justify: why over the others · which perspective it optimizes for · which trade-offs are accepted.

## Output format

Display as plain markdown (NOT inside a code fence). The render below is arch's layer-3 template
per the shared five-block grammar (DEFINED once in the `mneme-dev` skill's `## OUTPUT-GRAMMAR`
section — never re-stated here): PROSE context + DATA options + a closing DECISION menu — the same
DATA+DECISION form as plan's fan. FINALE-CLASS-INFORMATIONAL: arch creates nothing (read-only,
stages nothing), so its finale carries no HANDOFF-DECISION of created objects — the fan's closing
menu is the option-choice QUESTION of arch's contract, not a handoff. Fill the placeholders,
never restructure:

## ARCH: <question short form>

**Context** — Project · Branch · files analyzed · existing patterns · recalled memory (decisions / antipatterns, or "none — memory empty") · домены карты (`<ids>`, or «карта пуста»)

### Option A: <name>
<summary> · **How** · **Pros** · **Cons** · **Conventions** (matches / deviates) · **Effort** · **Risk**

### Option B / C: <same structure>

### Perspective conflicts
<if perspectives disagree — describe and resolve>

### RECOMMENDATION
**Option <A/B/C>: <name>** — justification + concrete next steps.

The render CLOSES with a DECISION block — the numbered option menu, digit-answered, nothing after
it:

```
1 — вариант A: <name>
2 — вариант B: <name>
3 — вариант C: <name>
```

(the «← рекомендую: <причина одной строкой>» suffix rides exactly the recommended option's line)

### ARCH-HANDOFF — after the digit

On the user's digit arch prints the chosen option in one line, then the next command as a fenced
block — DATA, no menu, the finale stays informational:

```
/mneme-plan "<изменение>. Решено в /mneme-arch: <выбранный вариант своими словами> — <почему он>. Решить: <что осталось открытым>"
```

The option is spelled out in words, never «вариант B» — plan runs in a session that has not seen
this fan. «Решить:» carries what the analysis left open; a section with nothing in it drops out
whole, label included. The line is printed, never run: plan carries `disable-model-invocation`.

Persisting the chosen decision via `mneme_remember` (type `decision`, staged
for human review) stays available — ONLY when the user explicitly asks, on a later turn. Staging
queues the note; the human accepts it separately. Never publish automatically.

## Rules

- **Read-only w.r.t. the codebase** — NEVER create or modify a file. VIOLATION = ABORT.
- **Map is read, never written** — `map_list {}` opens Step 1, `map_list { id }` reads the area,
  `recall { domains }` narrows to it; `map_put` / `map_delete` never.
- **MUST propose 2-3 options** — not 1, not 5+.
- **Evidence-based** — every claim references a specific file or recalled note. No "generally speaking".
- **Concrete** — name files and modules, not "consider separating concerns".
- **Convention-aware** — flag and justify any deviation from established patterns.
- **No code** — describe what to do; implementation is the coder's job.
- **ARCH-HANDOFF** — after the user's digit, print the chosen option and the ready `/mneme-plan`
  line with the option spelled out in words; printed, never run.

ARGUMENTS: $ARGUMENTS
