---
description: "build or refresh the project map section by section — a static graph script clusters the files, a fresh subagent describes each cluster, and every domain or flow is written to the engine only on the user's digit"
---

> **OpenCode adapter.** This text is generated from the mneme skill sources by `scripts/build-opencode.mjs` and is never edited by hand: change `plugin/skills` and rebuild. It was written for Claude Code, so read its Claude Code terms this way:
>
> - `disable-model-invocation` marks a command that only the user starts. It exists here as a slash command with no skill of the same name: never start it yourself, print the ready command line for the user.
> - `allowed-tools` is a frontmatter grant this text does not carry: its `## Permissions` section is the whole grant.
> - A subagent, in any wording (the Agent tool, the Task tool, a Task spawn), is the `task` tool.
> - `<instructions-file>` is the instructions file of the project: `AGENTS.md` in the project root when it exists, otherwise `CLAUDE.md`; when neither exists, `AGENTS.md`.
> - `~/.claude/settings.json` and `MNEME_CONTEXT_WINDOW` configure Claude Code and do not apply here.

# /mneme-map — Build or refresh the project map, one digit per section

The project map is the engine's synthetic layer: domain sections (one area of the project each)
and flow sections (one path across domains each), stored in the corpus and served by `recall`
BEFORE the notes. This skill PRODUCES that layer: a deterministic graph script clusters the files
the repository tracks, a fresh subagent per cluster writes the section draft, and the user
accepts, renames, merges or rejects EVERY section by digit before `map_put` stores it. The consumer
of the map is the agent, never a human: a question about how the project is built goes through
`recall`, and `/mneme-plan` narrows its recall by the domains this skill wrote.

The gate lives HERE, in the plugin: the engine's `map_put` has no human gate (the map is a
synthetic layer the plugin rebuilds), so this skill's digit menus ARE the gate — ни один раздел не
пишется без цифры. Progress lives in the map itself: every accepted section is stored at once,
and a re-run after an interruption skips what is already covered.

## Arguments

`/mneme-map` — no argument. Whether the run is a PRIMARY analysis or an UPDATE is decided by the
map itself in Step 0, never by a flag.

`/mneme-map run <run_id>` — an UPDATE that also hands every cluster it describes the spec of that
finished run (`### RUN-SPEC`). dev's MAP-HANDOFF finale prints it after `RUN COMPLETE`;
`/mneme-prompt` never composes it. On an empty map it stops with «карта пуста: `run` уточняет
обновление существующей карты, первичный анализ — `/mneme-map`».

## Permissions (VIOLATION = ABORT)

- `mneme_map_list`: YES — `{ anchors: true }` at Step 0 for every section's
  commit and anchors; `{ id }` only for a section a cluster rewrites — the one COVERED-SKIP
  re-describes or a stored domain a digit-chosen merge joins; `{}` for the finale.
- `mneme_map_put`: ONLY after the user's explicit DIGIT on THAT section
  (`1 — принять`, or the re-shown draft after `2 — переименовать` / `3 — слить с …`). A put
  without a digit is a VIOLATION. The call carries NO `menu` payload — the tool has no such field
  (an honestly uncovered menu, like the commit menu of dev).
- `mneme_map_delete`: ONLY for the section a digit-chosen rename or merge
  absorbed, and only when that section was already stored. Never as a cleanup.
- `mneme_diary_facts`: ONLY in `run` mode, ONCE, `{ run_id }`
  (`### RUN-SPEC`) — read-only by construction: it reads the event log and writes nothing.
- `mneme_workflow_spec`: ONLY in `run` mode, ONCE, `{ run_id }`, after
  `diary_facts` answered `status complete` (`### RUN-SPEC`) — read-only by construction: it
  renders the spec the run's start recorded and writes nothing.
- Bash: THREE carve-outs and nothing else — (1) the graph script,
  `node "$MNEME_PLUGIN_ROOT/scripts/project-graph.mjs" …`; (2) in UPDATE mode the read-only
  calls of Step 1's DIFF RULE, `git diff --name-only <commit>` and
  `git ls-files --others --exclude-standard`, to intersect stored anchors with the files changed
  since a section was written, the working tree included; (3) the session-tokens script: the
  read-only TOKEN-LINE call before every DECISION block and this skill's own RUN-COST bearer calls
  (`--mark map-…` right after Step 0, `--delta map-… --label карта` on the finale). Any other
  Bash — tests, installs, git writes — is FORBIDDEN.
- Task: YES, but ONLY to spawn a cluster describer per `### CLUSTER-SPAWN` — a FRESH spawn per
  cluster, at most 4 running at once, and each one answers from the files alone: a spawn never
  calls an engine tool and never writes anything.
- Read / Grep: YES — the main agent reads a cluster's files only to judge a draft (does the claimed
  entry point exist, which neighbour is the right merge target), the path of a stored anchor only
  to learn whether that path still exists (STORED-ANCHORS), and the project's `docs/` specs for
  flows. Reading to REWRITE a draft by hand is not this skill's job: a draft the main agent
  disagrees with is re-spawned with the objection, or rejected.
- Write / Edit: FORBIDDEN — the map lives in the corpus, and the project tree is never touched.
  The corpus files `map/`, `INDEX.md`, `glossary.md` are the ENGINE's: `INDEX.md` and
  `glossary.md` are derived and rewritten on every put, and `map/` is written only through
  `map_put`. Touching any of them on disk is a VIOLATION.
- `recall` / `remember` / staging tools / every workflow tool but `workflow_spec`: FORBIDDEN —
  the map is produced from the code, and curation here is by digit, not by staging.

## Procedure

### Step 0: `map_list { anchors: true }` — primary or update

Call `mneme_map_list { anchors: true }` FIRST — one call: every section's
commit and anchors, no body. The answer decides the mode:

- `The project map is empty.` → PRIMARY analysis: every cluster of the graph is new.
- otherwise → UPDATE: one line per section, `<id> [<kind>] commit <sha> anchors: <a>, <b>`, read
  by ANCHOR-LIST below: the anchors decide which clusters are already covered (COVERED-SKIP), the
  commit is the project HEAD the section was written at. No body is read at this step: a section
  is read whole only when a cluster rewrites it (COVERED-SKIP, the merge chip of Step 4).
- `run <run_id>` on an empty map → the stop line of `## Arguments`, nothing else runs; `run` on a
  stored map → UPDATE, and `### RUN-SPEC` runs right after the RUN-COST mark, before Step 1.

ANCHOR-LIST — the engine joins a line's anchors with `, `, and a path may itself contain `, `, so
the list is never split. A path lies under a section when the path itself or a directory above it
stands in the list as a whole element: right after `anchors: ` or `, `, right before `, ` or the
line's end. An anchor that contains `, ` is found whole that way, so the reading is never a miss;
its one error is an excess — a path at or under a part of such an anchor reads as covered, and the
digit of Step 4 is where a wrong «предыдущая версия» shows. `anchors: (none)` covers nothing.
dev's `### MAP-HANDOFF` and plan's DOMAINS-PICK carry this rule's replica.

The overview, `map_list {}`, is the finale's (Step 5): its `warning: depends_on …` lines reach the
user there, verbatim, and no step before it reads them.

Right after the answer, call the RUN-COST mark ONCE, silently (`### RUN-COST`):

```
node "$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs" --agent opencode --cwd <корень-проекта> --mark map-<project-slug>
```

`<project-slug>` is the last path segment of the project root (`mneme-plugin` for
`…/Projects/mneme-plugin`) — deterministic, so a second `/mneme-map` in one session overwrites the
snapshot, which is the semantics «стоимость ТЕКУЩЕЙ карты».

### RUN-SPEC — the finished run's spec (`run` mode only)

The engine owns the run's spec: its start recorded the spec, and the engine renders it back. The
skill computes no corpus path and reads no corpus file.

1. Call `mneme_diary_facts { run_id }` ONCE. Go on only when the answer opens
   with `Diary facts for run <run_id>` and its second line starts with `status complete`; any
   other answer (`No workflow run …`, `… is still running …`, `run_id is not a ULID or UUID.`,
   `… cannot be read from the log …`, a status other than complete) is relayed verbatim with
   «обновление по прогону — только после RUN COMPLETE», and the skill STOPS before the graph.
2. Call `mneme_workflow_spec { run_id }` ONCE. The answer opens with
   `Spec of run <run_id> on branch "<b>". Nothing was written: …`, then the spec line
   `spec <slug>|none|not recorded · base commit <sha>|none|not recorded`, then `knowledge:` with
   its bullets, then every phase after its deps — `phase <id> · deps <a>, <b>` or `deps none` —
   with its criteria `- executable: <command> — <description>` and `- agent-judged: <text>`.
3. The RUN-SPEC block is the slug of the spec line, the `knowledge:` block and every phase line
   with its criteria, verbatim as the engine extracted them: continuation lines already glued to
   their bullet, HTML comments already dropped. Nothing else enters it — the plan's Baseline,
   Stack and tasks describe the plan, the map describes the code — and nothing is re-read from a
   file.
4. Degradations are the engine's lines, relayed verbatim. `spec none` (the run started from
   phase texts), `knowledge: none — specs/<slug>.md was absent at start` and
   `knowledge: not recorded — the run started before schema v25` give a block of the phases'
   done-when without Knowledge, headed by that engine line in place of the slug. A non-answer
   (`Run <id> cannot be read from the log: …`, `No workflow run <id> in this corpus. …`) is
   relayed verbatim, and the pass goes on as a plain UPDATE without RUN-SPEC.

That block is this pass's RUN-SPEC: `### CLUSTER-SPAWN` hands it to every describer it spawns,
and the finale names its slug, or the engine's degradation line verbatim.

### Step 1: the graph — one script call, its summary verbatim

PRIMARY:

```
node "$MNEME_PLUGIN_ROOT/scripts/project-graph.mjs" --root <корень-проекта> --out <scratchpad>/project-graph.json
```

UPDATE — the graph is narrowed to what changed since the map was written, the working tree
included. The DIFF RULE, stated here and replicated in dev's `### MAP-HANDOFF`: the files changed
since a section's `commit:` are `git diff --name-only <commit>` — that commit against the working
tree: the commits after it, staged and unstaged edits, deletions — together with
`git ls-files --others --exclude-standard` — new files outside `.gitignore`. A file written and not
yet committed counts at once.

- every stored section shares ONE `commit:` → `--since <commit>` on the same call — the script
  applies the DIFF RULE itself;
- several distinct commits → `git diff --name-only <commit>` per distinct commit and
  `git ls-files --others --exclude-standard` once, the UNION of the paths, and
  `--changed <path,…>` on the same call; each commit's own list and the untracked list are kept
  for the covered clusters;
- a `commit:` git no longer knows (history rewritten) → the full graph, as PRIMARY, with a PROSE
  line naming the section whose commit was lost.

The script prints ONE summary line — paste it VERBATIM to the user, it is the honest limit of the
graph: `project-graph: <N> files · <E> edges · <C> clusters · <languages> · <S> seams · LSP not
used: static graph; metaprogramming is invisible`, plus every `warnings` entry of the JSON as its
own line. Exit 2 (`is not inside a git repository`, a bad argument) is relayed verbatim and the
skill STOPS: there is no graph to map. The JSON holds `clusters[]` with `id`, `dirs`, `files`,
`symbols`, `edges_out`, `seams` and `draft { id, anchors, terms }`, and `seams[]` with `from`,
`to`, `kind`, `route`, `evidence`; in UPDATE mode only the touched clusters, each with
`changed_files` and `uncommitted_files` — the cluster's files that differ from HEAD or are
untracked: the DIFF RULE with `HEAD` in place of `<commit>`.

COVERED-SKIP: a cluster whose `dirs` ALL lie under the anchors of a stored domain (ANCHOR-LIST; a
directory anchor without a trailing slash covers everything inside it) is already in the map. In
PRIMARY mode after an interruption it is reported as «принято ранее» and skipped; in UPDATE mode it
is re-described ONLY when a path of its `changed_files` under those anchors changed since that
section's own `commit:` — then `map_list { id }` reads that section whole as the spawn's
«предыдущая версия», and the put is a full replacement; with no such path it is reported as
«принято ранее» as well. Under `--since` every path of `changed_files` changed since the one
commit. Under `--changed` a path counts only when it stands in the `git diff --name-only` of that
section's commit or among the untracked files, the lists Step 1 kept — never the union, which also
carries paths changed only since an older commit of another section. A cluster that COMMIT-WAIT
holds back gets no spawn, so its section is not read.

COMMIT-WAIT — in UPDATE mode a cluster whose `uncommitted_files` is not empty is not described
yet: the describer reads the files from disk, while the engine stamps the section with the project
HEAD at `map_put`, so a section written over uncommitted files would read as touched again once
they are committed. Such a cluster gets no spawn and no menu: the PROSE line «ждёт коммита:
`<cluster id>` — <uncommitted_files>» names it, the finale counts it, and the next `/mneme-map`
after the commit describes it. `run` mode is no exception — dev's `### MAP-HANDOFF` offers the
commit before it hands the command over.

### Step 2: domains — `### CLUSTER-SPAWN`, one fresh spawn per cluster

For every cluster that is neither covered nor waiting for a commit (COMMIT-WAIT), spawn ONE
describer (Task) — fresh per cluster, at most 4 at once, the rest queued. The prompt is assembled
in this FIXED order:

1. ROLE (literal): «описатель домена для карты проекта: читаешь только файлы своего кластера,
   пишешь раздел для агента, не для человека; каждый факт несёт путь файла; чего не знаешь — пишешь
   в «Открытые вопросы», не додумываешь; инструменты движка mneme не вызываешь; ничего не
   пишешь на диск».
2. INPUT: the cluster object from the JSON, verbatim — `id`, `dirs`, `files`, `symbols`,
   `edges_out`, `seams`, `draft` — and, for DEPENDENCY-IDS in every mode, the ids of every
   cluster of this pass and the lines of Step 0's `map_list { anchors: true }` answer, no lines
   when the map is empty; in UPDATE mode also the stored section as «предыдущая версия»:
   its body, its anchors and its terms, as COVERED-SKIP's `map_list { id }` read them, with the
   `changed_files` list; in `run` mode also the RUN-SPEC block, headed «спека прогона <slug> —
   контекст, не факт: факт раздела берётся только из файлов кластера», with the engine's
   degradation line verbatim in place of `<slug>` whenever the run's spec degraded.
3. SHAPE — the etalon is the `domain-identity` skill of the boss plugin in STRUCTURE, never in
   text: the first line is the cluster's responsibility in ONE sentence (it becomes the section's
   line in `map_list`); then `## Сущности` (the classes and modules that matter, with paths),
   `## Инварианты` (what must always hold, with the predicate or validation that holds it),
   `## Точки входа` (controllers, routes, exported functions, jobs — the doors into the cluster),
   `## Зависимости` (what the cluster takes from other areas, by DEPENDENCY-IDS below),
   `## Открытые вопросы` (what the files do not answer). A heading with nothing under it is
   omitted. DEPENDENCY-IDS — a graph cluster's id is not a map section's id, so a dependency is
   named by the id of the map section that covers the file taken — one of its anchors is that
   file or a directory above it, read whole (ANCHOR-LIST over the Step 0 lines) — and by the id
   of a cluster of this pass only where no section covers it; every bullet opens with that id
   in a code span, then what is taken; a file that neither a section nor a cluster of this pass
   covers goes to `## Открытые вопросы`.
4. LIMITS: read a file only where its NAME does not carry its meaning; LSP (`incomingCalls`,
   `findReferences`) on at most 20 symbols, never on the whole cluster; the body is at most 3000
   code points with a non-empty first line; at most 24 terms of at most 32 code points each, no
   duplicates. With no «предыдущая версия», terms start from `draft.terms` and add only names the
   reading surfaced; anchors start from `draft.anchors` — up to 5 key files may be added, a
   directory is never removed. A section re-described under STORED-ANCHORS keeps what it stored:
   anchors start from the stored anchors, and a stored anchor leaves only when its path no longer
   exists — a file that moved off it may take its place; the stored key files count toward the 5,
   so a section holding 5 or more keeps them and adds none; terms start from the stored terms,
   then the names the reading surfaced, at most 24 in that order — a stored term the code no
   longer carries may be dropped.
5. RETURN (literal): one fenced JSON object `{ "id", "body", "anchors", "terms" }` and nothing
   else.

RUN-INVARIANTS — in `run` mode the SHAPE's `## Инварианты` takes a statement only when the
cluster's code holds it (the predicate's `path:line`). An executable done-when of the run that
checks the statement is named beside it as its check — a command anyone can run again; an
agent-judged criterion never counts as a check — it was a reviewer's vote at the gate, and a vote
cannot be run again. The describer runs nothing, and a gate that passed during the run proves
nothing about today's code: when the spec or a gate disagrees with the code, the code wins — the
section states what the code does, with its path, and the spec's version is not written. A
statement of the spec the code neither confirms nor contradicts goes to `## Открытые вопросы`,
never to `## Инварианты`, even when a gate of the run passed on it. In `run` mode the prompt's
SHAPE item carries this paragraph verbatim.

The main agent VALIDATES the return before it is offered: `id` matches
`^[a-z0-9][a-z0-9_-]{0,63}$`, body 1–3000 code points with a non-empty first line, terms ≤24 ×
≤32 without duplicates, anchors without a trailing slash. A draft outside the limits is re-spawned
ONCE with the limit named; a second miss is reported as «черновик не уложился в лимит» and the
cluster is skipped — never trimmed by hand into something nobody read. DEPENDENCY-IDS is checked
the same way: the first code span of every bullet under `## Зависимости` is a section id of the
Step 0 lines or the id of a cluster of this pass. A draft naming any other id is re-spawned ONCE
with the objection — the wrong id, and the section that covers the file taken or
`## Открытые вопросы` when none does; a second miss is reported as
«черновик не прошёл проверку зависимостей» and the cluster is skipped — never renamed by hand.
A re-described section is checked by STORED-ANCHORS: every stored anchor whose path still exists
— the main agent Reads its path — stands among the draft's anchors. A stored anchor is
dead only when Read answers that its path does not exist: any other
answer, an error that names a directory (EISDIR) included, means the path exists. A draft that
lost a live one is re-spawned ONCE with the objection naming the anchors it lost; a second
miss is reported as «черновик потерял якоря раздела» and the cluster is skipped, its stored
section left as it was — a lost anchor is never put back by hand.

### Step 3: flows — drafted by the main agent, from the edges and the specs

Flows are paths ACROSS domains, so they are drafted after the domains are curated, by the main
agent, from three sources: inter-cluster edges (`edges_out`), seams (a frontend literal hitting a
route — `seams[].route` and `evidence`), and the project's `docs/` specs when the directory exists
(Grep the accepted domain anchors across `docs/*.md`; a spec naming paths of two or more domains
is a flow candidate). Each flow draft: `kind: flow`, a slug `id`, `depends_on` = the ACCEPTED
domain ids on the path (a rejected domain cannot be depended on; a renamed one is named by its
new id), the body = the steps in order with the file of each hop, terms omitted — the glossary is
derived from the domains. A project with one accepted domain has no flows, and the step says so.

### Step 4: curation — every domain its own menu, flows as a list

Domains are shown ONE AT A TIME, in graph order (by cluster id), each with the раздел-меню
template (Output format) — the draft's head, its anchors, its terms count, its dependencies, the
TOKEN-LINE, then exactly these chips, answered by DIGIT ONLY:

- `1 — принять` → `map_put { kind: "domain", id, body, anchors, terms }` at once — ONE call per
  section. The engine's `Stored map section domain "<id>"; committed <sha>.` is relayed verbatim:
  progress is saved. A result carrying `Index not rebuilt: <reason>` is ALSO принято — the section
  is stored; the reason is relayed verbatim, the call is NEVER repeated (повторять нельзя: a
  retry writes a second event), and the finale carries one line «индекс не пересобран: <reason>;
  догонит при следующем чтении».
- `2 — переименовать` → a clarifying DECISION: up to 3 candidate slugs as chips (the cluster's
  seed directory name, its dominant term, its parent directory), and a typed slug matching the
  pattern is accepted as well; then the SAME draft is re-shown under the new id with the same
  five chips — a rename is not an acceptance. When the old id was already stored (UPDATE), the
  accepting put is followed by `map_delete { id: <old> }`.
- `3 — слить с <соседний домен>` → a clarifying DECISION over the neighbours (clusters and stored
  domains this cluster has edges or seams with, by edge weight, at most 4 chips); the MERGED
  draft — the surviving id, bodies joined under their first lines, anchors united, terms united
  and capped at 24 in that order; a stored neighbour's body and terms come from `map_list { id }`,
  its one whole read — is shown AGAIN with the same five chips. On acceptance:
  `map_put` of the survivor, then `map_delete` of the absorbed id when it was stored.
- `4 — отклонить` → nothing is written; the cluster is listed in the finale as rejected, and its
  files stay unmapped (notes under them join no domain).
- `5 — показать целиком` → the MANDATORY full-body branch: the whole draft, verbatim, then the
  same menu for the same section.

Exactly ONE chip carries «← рекомендую: <причина одной строкой>» — the agent read the draft and
knows what the user has not seen yet (a thin cluster that is really part of its neighbour, a draft
whose open questions outnumber its facts). Silence = pause; the next section is shown only after
the digit. In UPDATE mode a re-described section carries the same five chips, and `1` is a full
replacement of the stored body.

Flows are offered as ONE numbered list (id — depends_on — first line) with the batch menu
`1 — прими все`, `2 — поштучно`, `3 — отклони все`; `2` re-renders each flow with its own
`1 прими · 2 отклони · 3 показать целиком` tail. An accepted flow is one `map_put { kind: "flow",
id, body, anchors, depends_on }` — its anchors are the files of its hops.

### Step 5: the finale — INFORMATIONAL

When the last section has its digit:

1. `mneme_map_list {}` — pasted VERBATIM: that IS the map now.
2. The counts: принято / переименовано / слито / отклонено / ждёт коммита, and the clusters
   skipped as «принято ранее», «черновик не уложился в лимит», «черновик потерял якоря раздела» or
   «черновик не прошёл проверку зависимостей». In `run` mode one more line —
   `спека прогона: <slug>`, or the engine's degradation line or non-answer verbatim.
3. The RUN-COST line — the output of `--delta map-<project-slug> --label карта`, verbatim
   (`### RUN-COST`); empty output → no line. Under it, when any put answered
   `Index not rebuilt:`, the single line «индекс не пересобран: <reason>; догонит при следующем
   чтении».
4. When a `map_delete` happened: the PROSE warning «если на ветке есть незавершённый run с
   `domains`, удалённый домен уронит бандл его фазы — верни его через `map_put` или перезапусти
   run без него» (this skill cannot see runs; the line is unconditional on delete).
5. Three «дальше» lines as DATA — `/mneme-plan` сузит подборки доменами (`domains a,b` in its
   ready command); вопросы об устройстве проекта — через `recall` (сначала разделы карты, потом
   заметки); повторный `/mneme-map` — обновление по diff от commit разделов.

No DECISION: every section was decided by digit on the way, and the finale creates nothing it
could offer. FINALE-CLASS-INFORMATIONAL — the turn shows what was stored and stops.

### RUN-COST — the map's token cost (bearer replica; norm: dev's `### RUN-COST`)

map is a BEARER in the RUN_COST_BEARERS registry (dev — runs; grill-agent — interrogations; map —
maps): it drives the mark/delta modes of the session-tokens script for its own cycle. Two call
points:

- RIGHT AFTER STEP 0 (the graph and every spawn are part of the map's cost), call ONCE, silently:

  ```
  node "$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs" --agent opencode --cwd <корень-проекта> --mark map-<project-slug>
  ```

- ON THE FINALE, call:

  ```
  node "$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs" --agent opencode --cwd <корень-проекта> --delta map-<project-slug> --label карта
  ```

  and paste the output VERBATIM as the finale's RUN-COST line. The normal form:
  `карта ~Xk out · M турн · субагенты Yk out` (the cluster spawns ARE the subagent figure); a mark
  unavailable in this session's cache degrades honestly by naming its base —
  `карта (с начала текущей сессии) ~Xk out · M турн`.

Fail-open is ABSOLUTE exactly as everywhere: exit 0 always, EMPTY output → no line, the finale is
never delayed or broken by the script.

## Output format

Russian runtime (per the user's global ru-RU rule). Every render follows the shared five-block
grammar — STATUS / PROSE / DATA / VERDICT / DECISION — DEFINED once in the `mneme-dev` skill's
`## OUTPUT-GRAMMAR` section (dev is the anchor skill; re-stating the grammar here is a
VIOLATION). map OWNS three layer-3 templates: раздел-меню, потоки-меню and the финал. Fill the
placeholders, never reinvent the structure. Display as plain markdown (NOT inside a code fence).

TOKEN-LINE — compact replica (norm: dev's `### TOKEN-LINE`): every DECISION block OPENS with the
token-spend line — before rendering the menu run the read-only call
`node "$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs" --agent opencode --cwd <корень-проекта>` and paste its
output VERBATIM above the chips (`контекст ≈574k/1M · 57%`, or a degradation
`окно: н/д — <причина>`); EMPTY output → no line. Fail-open is absolute: the script always exits
0 and NEVER delays or breaks a menu — a missing line is the degradation, never a wait.

**раздел-меню** — one domain, PROSE head + DATA draft + DECISION:

```
Домен <n>/<N>: `<id>` — <первая строка тела>
якоря: <anchors> · термов <M> · файлов <K> · зависит от: <ids | (none)>
<первые ~12 строк тела>
…

<строка TOKEN-LINE>
`1 — принять`
`2 — переименовать`
`3 — слить с <соседний домен>`
`4 — отклонить`
`5 — показать целиком`
```

(the «← рекомендую: <причина одной строкой>» suffix rides exactly ONE of the five chips; `5` shows
the whole draft and re-asks the same menu; a clarifying question raised by `2` or `3` is its own
numbered DECISION in the next message, never prose)

**потоки-меню** — all flow drafts, DATA list + DECISION:

```
Потоки (<N>):
1. `<id>` — <depends_on> — <первая строка тела>
2. …

<строка TOKEN-LINE>
`1 — прими все`
`2 — поштучно`
`3 — отклони все`
```

**финал** — DATA only, no DECISION:

```
<вывод map_list {} дословно>

принято <A> · переименовано <R> · слито <M> · отклонено <D> · принято ранее <S> · ждёт коммита <W>
спека прогона: <slug> | <строка движка дословно>   (only in run mode)
<строка RUN-COST — вывод `--delta map-<project-slug> --label карта` дословно; пусто — строки нет>
индекс не пересобран: <reason>; догонит при следующем чтении   (only when a put said so)

дальше:
- `/mneme-plan` сузит подборки доменами — хвост `domains <a,b>` в готовой команде
- вопросы об устройстве проекта — через `recall`: разделы карты идут перед заметками
- повторный `/mneme-map` — обновление по diff от commit разделов
```

### Honest limit

The graph is STATIC: imports, requires, Ruby constants, associations, routes and frontend-to-API
seams, no language server at the graph level — метапрограммирование не видно (`define_method`,
dynamic `send`, concerns included by string), and a cluster boundary the code does not express in
paths or edges is drawn by the user's `3 — слить` and `2 — переименовать`, not by the script. The
quality of a section body is a spawn's reading, judged by the user per section; nothing here
machine-checks it. A note's membership in a domain follows the anchors: a directory anchor binds
every note under it, so a domain with a too-wide anchor (`app`) swallows the corpus — the draft
anchors are the cluster's seed directories for that reason.

In `run` mode the clusters are the UPDATE diff since the sections' commits, not strictly the run's
files, the working tree included: edits beside the run, committed or not, count too. The run's
base commit is not an input of the diff rule — the UPDATE starts from the sections' commits, so
work beside the run since the map was written is re-described too, and the run's spec reaches
those clusters as well — that is why the spec is context and the code wins. The run's spec is the
text its start read: a re-migration after the run does not change it. A run started from phase
texts hands over its done-when without Knowledge.

PRIMARY mode describes the disk as well and is never narrowed: a primary pass over uncommitted
files stamps HEAD over them, and the next UPDATE re-describes those clusters once the files are
committed.

The graph's nodes are code files: a stored section touched only through a non-code anchor
(`package.json`, a workflow file) is named by dev's finale but selects no cluster here, so it is
re-described only when a code file under it changes.

DEPENDENCY-IDS reads the map as Step 0 found it: a cluster renamed or merged at Step 4 keeps its
old id in a body accepted earlier in the same pass, and VALIDATE checks that a named id exists,
not that its section really covers the file taken — that reading is judged by the user per
section.

STORED-ANCHORS holds the anchors, not the terms: VALIDATE compares a draft's anchors with the
stored ones, while the terms are kept by the LIMITS item alone — the menu shows only their count,
and a term swapped for a fixture name shows in `5 — показать целиком`. A key file chosen once
stays while its file exists: the skill offers no way to swap a live key file for another.

### Language

Print user-facing text in Russian; keep engine/protocol tokens (`map_list`, `map_put`,
`The project map is empty.`, `Stored map section`, `Index not rebuilt:`, `/mneme-map`) literal.

## Rules

- DIGIT-GATE — ни один раздел не пишется без цифры: `map_put` follows an explicit `1 — принять`
  (or the re-shown draft after a rename / merge), one call per section; `map_delete` only for an
  absorbed stored section. VIOLATION = ABORT.
- ENGINE-OWNED FILES — the corpus `map/`, `INDEX.md` and `glossary.md` are never touched on disk;
  the only way into the map is `map_put`.
- RESOLVE-INDEX — a put answering `Index not rebuilt:` is принято, not an error: the section is
  stored, the reason is relayed verbatim, the call is not repeated (не повторять), the finale
  carries the one-line summary.
- GRAPH-BY-SCRIPT — the clusters come from `project-graph.mjs` (PRIMARY: the whole repository;
  UPDATE: `--since <commit>` or the `--changed` union by the DIFF RULE, the working tree
  included); the summary line is pasted verbatim; LSP is a spawn's tool inside ONE cluster, ≤20
  symbols, never the graph's.
- COMMIT-WAIT — a cluster with `uncommitted_files` is not described: no spawn, no menu, «ждёт
  коммита» and a count in the finale; a section is written only over committed files, so the
  engine's HEAD stamp stays true.
- FRESH-SPAWN — one describer per cluster, at most 4 at once, the fixed preamble order, no engine
  tools inside a spawn; a draft outside the engine limits (3000 code points, 24 terms of 32) is
  re-spawned once, then skipped — never hand-trimmed.
- DEPENDENCY-IDS — `## Зависимости` names the map section that covers each file taken (ANCHOR-LIST
  over the Step 0 lines), a cluster of this pass only where none does, every bullet opening with
  that id in a code span; VALIDATE re-spawns a draft naming any other id once with the objection,
  then skips it as «черновик не прошёл проверку зависимостей» — never renamed by hand.
- STORED-ANCHORS — a re-described section keeps what it stored: the describer starts from its
  anchors and terms, a stored anchor leaves only with its path, and VALIDATE re-spawns a draft
  that lost a live one once with the objection, then skips it as «черновик потерял якоря раздела»
  — never put back by hand.
- RUN-SPEC — `run <run_id>` is an UPDATE plus the finished run's spec: `diary_facts` once, and
  anything but `status complete` stops the skill; then one `workflow_spec { run_id }`, its
  Knowledge and done-when into every spawn as the engine extracted them; a degradation or a
  non-answer is the engine's line, relayed verbatim — no corpus path, no corpus file, never
  `docs/`. The invariants of such a pass follow RUN-INVARIANTS:
  the code is the only ground, an executable done-when is named beside it as a check anyone can
  run again, an agent-judged criterion never counts, and the code wins.
- PROGRESS-IN-THE-MAP — an interrupted run loses nothing: `map_list { anchors: true }` on the next
  start skips the covered clusters, the graph is recomputed in seconds.
- ANCHOR-LIST — the anchors of a `map_list { anchors: true }` line are matched as whole entries,
  never cut at `, `: a path with `, ` is found, the one error is an excess; dev's MAP-HANDOFF and
  plan's DOMAINS-PICK carry the replica.
- TOKEN-LINE — every DECISION block opens with the token-spend line (compact replica above).
- RUN-COST — map is a bearer: `--mark map-<project-slug>` right after Step 0, `--delta
  map-<project-slug> --label карта` on the finale (`### RUN-COST`).
- FINALE — INFORMATIONAL: `map_list {}` verbatim, counts, the RUN-COST line, the three «дальше»
  lines; no DECISION.
- LANGUAGE: English body + literal English protocol tokens; RUSSIAN runtime user-facing output.

ARGUMENTS: $ARGUMENTS
