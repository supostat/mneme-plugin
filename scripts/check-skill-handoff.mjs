#!/usr/bin/env node
//
// Structural sync test for what the SKILL TEXTS must agree on — the HANDOFF-DECISION norm
// (spec-handoff-decision) and the contracts that have since grown around it.
//
// The norm lives in dev/SKILL.md's OUTPUT-GRAMMAR; its form-critical pieces are REPLICATED into
// the sibling skills because only one skill's text is loaded at runtime. Replication is exactly
// how the original defect shipped (finales drifting from the norm), so drift must be a FAILING
// TEST, not the next live episode. The same argument covers every other fact a skill's text
// states about itself — the finale class it claims, the bundle script it invokes, the tools it is
// granted — and each of those facts is pinned by ONE map here, never by a second copy elsewhere.
// Thirty-two checks:
//
//   (a) every non-dev skill declares its expected FINALE-CLASS token — and never both;
//   (b) handoff finales (plan, fix, migrate) reference HANDOFF-DECISION and carry a closing
//       DECISION chip template;
//   (c) any skill granting staging tools in frontmatter shows the queue and decides by digit —
//       a grant without a curation surface turns the curator back into an operator;
//   (d) the curation-contract anchor lines (batch menu labels, the never-tell-the-user rule)
//       are present in all four replicas (dev, plan, fix, diary) — the diverged-replica detector;
//   (e) dev carries no stale CONTINUE-DECISION marker (the negation a shell-less gate-runner
//       cannot express);
//   (f) every skill granting staging_resolve in frontmatter (plus dev, the norm's home) carries
//       the MENU-CONTEXT block, and its anchor lines (the VIOLATION formula, the verbatim
//       non-events line, the neutrality line) have not diverged — whitespace-normalized compare,
//       the (d) pattern;
//   (g) negation guards, the (e) pattern: a replica must not weaken the norm — «menu
//       опционален»/«menu optional» in a skill that resolves staging, a «без menu-поля» not
//       followed by «= VIOLATION», or a menu-and-retag/retire/reanchor paragraph without the
//       explicit prohibition (v1 stamps note resolutions only) all FAIL;
//   (h) the SPEC-REVIEW-MENU replicas (plan owns the norm, fix carries its own text): both
//       declare the template and share its anchor chips, and neither weakens it — the «принять»
//       chip may never carry «← рекомендую» (ANTI-SELF-ENDORSEMENT: the agent authored the spec
//       under review), and the prose shape the menu retired may appear ONLY as a quoted
//       counter-example, i.e. in a paragraph that also says VIOLATION;
//   (i) SCRIPT-EXISTS — every bundle script a skill invokes (either idiom:
//       `<base-dir-скилла>/../../scripts/X` or `$CLAUDE_PLUGIN_ROOT/scripts/X`) is resolved out
//       of the skill's TEXT and must exist in plugin/scripts/: a renamed or unshipped script is
//       a skill that dies at its first Bash call, and prose cannot notice;
//   (j) TOOL-TOKENS — `allowed-tools` is parsed into EXACT tokens and matched against the
//       expectations table. Exactness is the point: a substring test for «Edit» is green for
//       «NotebookEdit» too. A thin wrapper is pinned to its whole grant (anything extra is an
//       error), a skill whose contract needs a tool must actually carry it, and a skill that is
//       not the map's writer must never carry map_put / map_delete;
//   (k) HANDOFF-TRIGGER — the phrase design hands over and the phrase plan's
//       ETALON-ACCEPTANCE-RULE triggers on are ONE literal: plan must quote it, design must carry
//       it inside its fenced `/mneme:plan "…"` handoff — a replica with an anchor, the (d) pattern;
//   (l) LOG-FREE — resume's text names none of the event-log markers (`events/`, `.jsonl`,
//       `.git/HEAD`, `workflow_step_applied`, `result_kind`, `schema_version`): orientation reads
//       the engine's read-only survey, and a skill that still names the log is a skill that will
//       read it again the day a survey answer looks thin;
//   (m) RESOLVE-INDEX — the stale-index answer (`Index not rebuilt:`) is a COMMITTED decision in
//       the norm (dev) and the curation replicas (plan, fix, diary): the four anchors are present,
//       whitespace-normalized, and no paragraph around the line tells the agent to retry the
//       resolve — a retry writes a second event;
//   (n) MAP — the project-map contract stands where each skill consumes the map: dev names the
//       MAP fence, the memory-gap line, the section-id ban in used_notes and the domains tail;
//       plan names recall_domains and domains; arch opens with map_list {}; migrate's convention
//       names the optional domains <a,b> tail;
//   (o) MODEL-INVOCABLE — the registry of skills the model may invoke on its own is exactly
//       [diary, prompt]: their frontmatter carries no `disable-model-invocation: true`, every other
//       skill directory does. The skill list comes from plugin/skills/ itself, not from a table, so
//       a skill forgotten in every registry is still checked; a registry entry without a directory
//       fails too;
//   (p) DIARY — the diary contract stands where it is consumed: dev's RUN COMPLETE terminal hands
//       over `/mneme:diary run <run_id>`, and the diary skill carries the four question labels,
//       the `run:<run_id>` tag and the `diary:` hook-line prefix in its description, and the
//       skill-candidate rule with its handoff: the `### SKILL-CANDIDATE` heading at a line start,
//       the `skill-candidate` tag, and the `/mneme:plan "создать скилл …` template pinned by (q3);
//   (q) PROMPT — the commands a skill text names, and the command lines it hands over, are the
//       bundle's real ones: every `/mneme:<id>` in every skill is a skill directory; every template
//       of prompt's ROUTE-TABLE takes its argument the way the target's `## Arguments` does, no
//       template composes dev, `diary run` or `map run`, and every skill but dev and prompt has a row; each
//       handoff template is byte-identical in every text that carries it — prompt's route table,
//       the finales that print it, diary's skill-candidate handoff; prompt's
//       description carries its trigger phrases and its body the five self-check labels; setup's
//       «what's next» names every entry. The defects this pins were live: a nonexistent command
//       typed into a prompt, a failure report sent to plan, a finale that knew only some entries.
//   (r) SPEC-LINE-SHAPES — both skills that author a spec (plan owns the rule, fix replicates it)
//       carry the engine parser's line forms: the `**SPEC-LINE-SHAPES` definition at a line start,
//       the executable, agent-judged and task markers, and a check of the draft against the forms
//       in their review step. Twice a draft reached `workflow_migrate` in a form the parser refuses.
//       (r4) dep edges: a spec is a chain (the parser links each phase to the one before), so plan's
//       REAL-DEP-SMOKE-RULE paragraph names both title marks — `(потребляет фазу` and
//       `(order-only после фазы` — and no skill text promises a «deps line» or «deps list».
//   (s) EVIDENCE — plan's two evidence rules stand where they act. (s1) the `**SELF-TEST-CASES-RULE`
//       definition at a line start, its paragraph deriving a tool's self-test cases from its rules
//       «one to one» and naming the rule «without a case», and Step 6 comparing both lists;
//       (s2) the `**SUFFICIENCY-RUN-RULE` definition at a line start inside Step 3, its paragraph
//       marking an unrun claim «не проверено» and «never a reason to reject» and repeating the
//       carve-out's limits «no flag or step that writes» and «no network»; (s3) the fan
//       template's option carrying the «Проверка довода» field; (s4) the choice decision note
//       keeping the mark; (s5) Permissions granting the run as a Bash carve-out with the same two
//       limits, still saying «any other Bash stays FORBIDDEN», with no stale «ONE carve-out».
//       (s2) and (s5) compare after normalize, as (w) does. Each rule closes a live hole: a
//       self-test whose cases skipped four of its tool's rules, a fan that rejected an option on a
//       reading of one function the real run then contradicted.
//   (t) HARVEST EVIDENCE — dev's harvest rules stand where they act and the check before an accept
//       recommendation stands in both curations that stage notes of their own; (t1), (t2), (t3), (t6)
//       and (t7) each read their own list item, so a clause moved into the next item is lost. (t1) the
//       `- OBSERVED-CLAIMS` bullet inside the harvest branch: an artifact «states only what THIS
//       phase observed», a line read or «the output of a command run in» execute_step, and «a cause
//       the phase did not observe stays out of the artifact»; the harvest «Reads every `file:line`
//       the artifacts cite», each Read «made after the last edit of its file», sends the
//       `workflow_step` «only once every Read has answered» and «never in the same batch», a moved
//       line «is found by Read near its old address» «or the claim leaves the artifact», and the
//       harvest «runs nothing (Bash and Grep are phase work only)»: «its addresses come from
//       HARVEST-ADDRESSES»; (t2) the `- ONE-MUTATION-PER-RUN` bullet there: «exactly one mutation»
//       per spec run, the artifact naming «which mutation broke which check», «A run with two
//       mutations applied proves neither»; (t3) the `- HARVEST EVIDENCE` line in Rules repeating
//       the triggers of OBSERVED-CLAIMS, HARVEST-ADDRESSES and ONE-MUTATION-PER-RUN; (t4) the
//       `- VERIFY-BEFORE-ACCEPT` bullet in dev's BOUNDARY-CURATION and in diary's Curation
//       contract, the two replicas sharing three anchors whitespace-normalized; (t5) the rule named
//       in dev's Rules, diary's Permissions (the Read it needs) and diary's Rules; (t6) the
//       `- HARVEST-ADDRESSES —` item of the execute_step branch, every copy of it standing after
//       every `- Do the phase work` item and before every `- Submit` item, the `- Submit` item right
//       after it: «the last act of the phase work», «after its last edit» and «before the
//       `step_result`», «is `grep -n` for every `file:line` a harvest artifact will cite», and «the
//       harvest runs no Bash and no Grep»; (t7) the `- Edit / Write / Bash / Grep:` item of dev's
//       Permissions: «YES, but ONLY as the `execute_step` branch's phase work», «NEVER to
//       reconstruct a directive's instruction», «what is FORBIDDEN is SUBSTITUTING the verdict»,
//       «only the engine's `Gate verdict for …` decides PASS / FAIL», «never report your own run as
//       the gate's outcome» and «Outside phase work Bash runs only». plan and fix carry no replica
//       of the harvest rules by design: plan's note is a choice already marked «не проверено», fix
//       stages its diagnosis as is. Each rule closes a live hole: in corpus boss on 2026-11-03
//       curation rejected two harvest notes — one explained a test by a cause nobody read, one
//       credited a failure to one of two mutations run together; in this corpus, runs c3cb2cf4 and
//       8359e6ac, a harvest note cited a line one off its place, and in run 221b3a1d the harvest
//       took its addresses by grep.
//   (u) JUDGE — the dedup judge's contract stands where the skills consume it. (u1) dev, diary,
//       plan, fix and setup quote the three card forms the engine renders, and setup also the adopt
//       report's `judge flags `; (u2) the `- JUDGE-SUPERSEDE` bullet in the curation of dev and
//       diary (the fifth chip) and of plan and fix (the fourth chip) says that only the
//       recommendation adds the chip, that both bodies are read before recommending it and that the
//       other forms give no recommendation; (u3) their MENU-CONTEXT stamps the judge chip; (u4)
//       setup's Step 3 says where the key lives, that setup never asks for it and that note bodies
//       go to the provider, and its ADOPT mode retires nothing on its own; (u5) plan, fix and setup
//       carry the tools that contract needs.
//   (v) MAP-HANDOFF — a complete run offers the map refresh, and the map takes the run's spec.
//       (v1) dev carries `### MAP-HANDOFF` at a line start, and the section reads the map in
//       one call (pinned by (x)), replicates map's diff rule (`git diff --name-only
//       <commit>`, `git ls-files --others --exclude-standard`, «covers everything inside it»),
//       marks the uncommitted paths (`git diff --name-only HEAD`, «(не закоммичен)», «(новый)»),
//       stays silent on an empty or untouched map
//       («says nothing about the map»), closes with the two chips and never launches
//       (`disable-model-invocation`); (v2) the `RUN COMPLETE` terminal and the HANDOFF-DECISION
//       exemption name MAP-HANDOFF, and dev's Rules carry its bullet; (v3) map's `## Arguments`
//       declares `/mneme:map run <run_id>`, the `### RUN-SPEC` section reads the run once and only
//       when complete, takes the run's spec from one `workflow_spec { run_id }` — the
//       `knowledge:` block and the done-when as the engine extracted them, `spec none` degrading
//       by the engine's line — Step 2 hands RUN-SPEC to the describers, and the `RUN-INVARIANTS`
//       paragraph grounds invariants in code alone; (v4) prompt's ONE ROUTE TABLE names `map run`
//       among the commands never composed; (v5) MAP-HANDOFF carries the COMMIT-FIRST paragraph —
//       the engine's HEAD stamp as the reason, the коммит-блок, one DECISION per message, `3 — сам`
//       for edits beside the run, the run's base from `workflow_spec { run_id }` with its committed
//       paths `git diff --name-only <base> HEAD`, the paths dirty before the start left to the
//       human — and HANDOFF-DECISION names it; (v6) map's
//       Step 1 states the diff rule dev replicates (both literals, taken from
//       scripts/map-diff-rule.mjs, which check-map-handoff-flow runs, and `uncommitted_files`),
//       neither skill keeps the old `<commit>..HEAD`, both Permissions items grant the untracked
//       listing, and dev's item grants COMMIT-FIRST's read-only `git diff --stat HEAD`; these
//       commands are pinned in (v1) and (v6) as whole code spans, so a literal the module shortens
//       goes red;
//       (v7) map's Step 1 carries the COMMIT-WAIT paragraph, the finale counts «ждёт коммита <W>»
//       and Rules carry its bullet; (v8) map's Step 1 carries the COVERED-SKIP paragraph, which
//       re-describes a covered cluster by the diff of its own section's commit, «never the union»,
//       reports a cluster «with no such path» as «принято ранее», and no longer tests the
//       cluster's `changed_files` against the anchors alone; the several-commits item keeps
//       «each commit's own list» for it. (j) pins dev's map_list and workflow_spec,
//       map's diary_facts and workflow_spec, and resume's two read-only engine tools; (q2)
//       refuses a route that composes `map run`.
//   (w) HEAD-LINT-RUN — plan runs the draft's lint criteria against HEAD before the review menu.
//       (w1) the `**HEAD-LINT-RUN` definition stands at a line start inside Step 6, and its
//       paragraph carries every load-bearing clause: the lint class («carry no problems»), the
//       presence checks and tests left out («red at HEAD by design», «never run here»), the gate's
//       own command on clean paths with no rewriting flag, the before-and-after status that
//       «stops the skill», the red file that «leaves the criterion» or gets «исправить старые
//       замечания», and the unrunnable criterion «не проверено на HEAD» that is «never counted
//       green»; (w2) Permissions grants the third carve-out by name, counts «THREE carve-outs»,
//       no longer «TWO carve-outs», and keeps its «no flag that rewrites files»; (w3) the
//       SPEC-REVIEW-MENU shows a HEAD-LINT-RUN line and Rules carry the bullet.
//   (x) ANCHORS-ONE-CALL — dev, map and plan read the map's anchors with `map_list { anchors: true }`
//       and a section's body only where it is consumed. (x1) dev's MAP-HANDOFF calls it and calls
//       neither `map_list {}` nor `map_list { id }`, and its map_list permission names
//       `{ anchors: true }` and grants no `{ id }`; (x2) map's Step 0 reads no section whole,
//       COVERED-SKIP and the merge chip read the section a cluster rewrites with `map_list { id }`,
//       and its permission names `{ anchors: true }` (the first call itself is check-map's (d));
//       (x3) plan's DOMAINS-PICK calls it and reads no candidate whole, and its permission and its
//       DOMAINS rule name `{ anchors: true }` with no `{ id }`; (x4) map's ANCHOR-LIST paragraph
//       opens a line in Step 0, Rules carry its bullet, and the norm and its replicas in MAP-HANDOFF
//       and DOMAINS-PICK say «never split», «whole element» and «never a miss». A list item ends at
//       the next item or a blank line, so a `notes_list { id }` beside a permission is not its text.
//   (y) RUN-SPEC-HANDOFF — the run's spec and phases come from the engine, never from the corpus
//       files. (y1) dev carries `### SPEC-FRAME` at a line start, the section reads
//       `workflow_spec { run_id }` before the work of EVERY `execute_step`, takes the
//       `knowledge:` block, relays `knowledge: not recorded` and names the engine debt; the
//       execute_step branch names SPEC-FRAME and Rules carry its bullet; (y2) SLUG-RESOLVE reads
//       `workflow_spec { spec_slug }` and `workflow_spec {}` and names `spec none` for paths, and
//       Start path relays the engine's both-sources refusal and its EXISTING-RUN notice; (y3)
//       dev's Permissions carry the `workflow_spec` bullet, and its Bash item grants COMMIT-FIRST's
//       `git diff --name-only <base> HEAD`; (y4) resume's Step 4 reads `workflow_spec { run_id }`
//       and the `deps none` phase lines, and the phase-folder degradation line is gone; (y5) dev,
//       map, resume and diary name none of the corpus markers (`<corpus>`, `~/.mneme`,
//       `.mneme.json`, `MNEME_CORPUS_NAME`); (y6) diary's Step 1 shows the spec line
//       `spec <slug>|none|not recorded`, and «Зачем» names the run's spec by its spec line. The
//       grants are (j)'s, the RUN-SPEC anchors (v3)'s, the COMMIT-FIRST base (v5)'s.
//   (z) CONTROL-STATES-REPLICA — the acceptance item for the control states is ONE literal, «the
//       control states: focus-visible and disabled on every interactive element, its target at
//       least 24×24 CSS px», carried exactly once by design's `- ETALON-ACCEPTANCE —` bullet (the
//       owner) and exactly once by plan's `**ETALON-ACCEPTANCE-RULE` paragraph (the replica),
//       whitespace-normalized. Both are read inside their own item, so the literal moved out of
//       the owner — into the CONTROL-STATES bullet right under it — turns the check red, where a
//       search over the whole file would stay green.
//   (aa) TERMINAL-CURATION — the last phase's staged notes are curated on `RUN COMPLETE`, before
//       the commit and the map. (aa1) dev carries `### TERMINAL-CURATION` at a line start;
//       (aa2) the section, whitespace-normalized, states its eleven clauses: the trigger
//       `Harvested <N> artifact(s)`, the zero count `Harvested 0 artifact(s)` and a missing line
//       read as zero, the whole queue from `staging_list`, BOUNDARY-CURATION as it stands,
//       MAP-HANDOFF kept out of the first response and run in the response that closes the
//       notes question, `4 — дальше` leaving the notes queued, COMMIT-FIRST's block as
//       COMMIT-TURN-SPLIT's, no MAP-HANDOFF while a note awaits a digit, and the report ending a
//       response the map leaves silent; (aa3) the `RUN COMPLETE` item names TERMINAL-CURATION
//       before MAP-HANDOFF; (aa4) the Permissions items of the staging tools and of notes_list
//       grant them to it; (aa5) the HANDOFF-DECISION item excepts its batch menu; (aa6) Rules
//       carry its bullet and the OUTPUT-GRAMMAR bullet excepts it; (aa7) the TERMINAL-HEAD
//       paragraph of the templates carries the terminal head line of the staging-очередь render.
//   (ab) DEPENDENCY-IDS — a map section names its dependencies by map section ids, never by graph
//       cluster ids. (ab1) map's INPUT item hands every describer the ids of the pass's clusters
//       and the Step 0 `map_list { anchors: true }` lines; (ab2) the SHAPE item names a
//       dependency by the section that covers the file taken (ANCHOR-LIST), a cluster of the
//       pass only where none does, opens every bullet with that id in a code span and sends an
//       uncovered file to `## Открытые вопросы`; (ab3) the retired «the other clusters by their
//       ids» is nowhere in map; (ab4) VALIDATE compares the first code span of every bullet with
//       those ids and skips a second miss as «черновик не прошёл проверку зависимостей»; (ab5)
//       the finale's counts name that skip; (ab6) Rules carry the `- DEPENDENCY-IDS` bullet.
//   (ac) STORED-ANCHORS — a re-described map section keeps its stored anchors and terms. (ac1)
//       map's INPUT item hands the describer the stored section's body, anchors and terms; (ac2)
//       the LIMITS item starts the anchors from the stored ones, lets a stored anchor leave only
//       when its path no longer exists, counts the stored key files toward the five and starts
//       the terms from the stored ones; (ac3) VALIDATE checks every stored anchor whose path
//       still exists against the draft, takes an anchor for dead only when Read answers that its
//       path does not exist, so an error that names a directory (EISDIR) keeps the anchor live,
//       re-spawns a draft that lost one with the lost anchors named, skips a second loss as
//       «черновик потерял якоря раздела» and never puts an anchor back by hand; (ac4) the
//       finale's counts name that skip; (ac5) the Read permission covers a stored anchor's path,
//       to learn whether that path still exists; (ac6) Rules carry the `- STORED-ANCHORS` bullet,
//       a stored anchor leaving only with its path.
//   (ad) HOLDER-EXIT — a re-migration replaces the phase folder in one pass and stops only for
//       the runs that hold the spec. (ad1) migrate's Step 2 item `- HOLDER-EXIT —` carries its
//       twelve clauses: the trigger, the stop, the holders' block, one run per menu, the three
//       chips with the fenced commands, the digit-only abandon of that one run, the fresh dry-run,
//       the orphans as information and the single return to the dry-run; (ad2) plan's Step 7 and
//       fix's FIX-AUTOMIGRATE carry that item equal to migrate's after normalize, the first
//       differing words named; (ad3) migrate's Step 2, plan's Step 7 opening and fix's
//       FIX-AUTOMIGRATE paragraph apply when the dry-run does not end on `apply would REFUSE`, a
//       replacement included; (ad4) the four-action counts line stands in the three finale
//       templates, migrate's Output format and dev's VERDICT, and the saved-folder line in the
//       three templates; (ad5) the Permissions item of workflow_abandon in migrate, plan and fix
//       grants it only in HOLDER-EXIT on the user's digit for the one run its menu names, and
//       TOOL-TOKENS pins the grant; (ad6) their Rules bullets repeat the trigger; (ad7) no skill
//       carries the retired conflict counts or «снести подпапку»; (ad8) dev's full-paths item of
//       SLUG-RESOLVE says a migrated phase file carries no Knowledge, advises the slug and names
//       `workflow-replaced/<slug>/<stamp>/`, and migrate's Готовые команды item prints the slug form.
//   (ae) ESCALATION-TRIAGE — `RUN ESCALATED` is triaged in the same response toward a new run of
//       the same spec, and a phase HEAD already satisfies is submitted with no edits. (ae1) dev
//       carries `### ESCALATION-TRIAGE` at a line start; (ae2) each area of the section,
//       whitespace-normalized, states its clauses: the opening paragraph the engine's
//       `retry_budget_exhausted` and the `Gate verdict … FAIL` section, THE RED LINES the
//       `workflow_spec { run_id }` mapping, THE CLASS the three classes in their order with a
//       timeout and an agent-judged FAIL as phase work and no class `вне фазы` for an output that
//       names no path, THE MENU the four chips bound to their classes, open criteria settled one
//       chip at a time, no menu with nothing to choose and no menu payload, every chip's own
//       bullet with its outcome, the new run's one block in its order with the DONE-AT-HEAD line,
//       the domains tail and the symptom template, the spec's path by the engine's slug rule and
//       THE COMMIT before the block; (ae3) the `ESCALATION-RUN —` paragraph runs the criterion as
//       the gate does — `/usr/bin/env <argv>`, every word single-quoted, no shell, never a test,
//       no rewriting flag, clean paths only, the tree's status unchanged or a stop, the program's
//       `command -v`, and never the gate's verdict; (ae4) the `RUN ESCALATED` terminal item names
//       the section in the same response, and no retired chip or prompt survives; (ae5) the
//       HANDOFF-DECISION item no longer exempts `RUN ESCALATED` and names the section, and the
//       OUTPUT-GRAMMAR bullet in Rules names it; (ae6) the Bash permission grants ESCALATION-RUN's
//       calls and the one Edit after the digit, and the workflow_spec permission names the
//       section; (ae7) the execute_step branch carries the `- DONE-AT-HEAD —` item after every
//       `- Submit` item and REVIEW-SPAWN hands its reviewers the files whole; (ae8) Rules carry the
//       `- ESCALATION-TRIAGE —` and `- DONE-AT-HEAD —` bullets and the done-when run «in the gate's
//       place», MENU-CONTEXT lists the triage menus as uncovered and the Output format points at
//       them.
//   (af) RECOMMENDED-CHOICE — the per-note step closes with RECOMMENDED-CHOICE: dev's
//       BOUNDARY-CURATION, the Curation contracts of diary and design and grill-agent's finale
//       carry the `- RECOMMENDED-CHOICE —` item, dev and diary with fourteen clauses, design and
//       grill-agent with seven, the closing menu's one recommendation among them; each payloads
//       item stamps the chip with the whole value `{curation, 2, <позиция «← рекомендую» в
//       закрывающем меню>, 1}`, IDENTICAL, as one digit, one decision, the pairs chip making no
//       call; dev's queue template note and SOFT-NONSTOP bullet of Rules name it.
//
// Dev tooling: lives at the repo ROOT, never inside plugin/ (same rule as the other check-*).
//
// Usage: node scripts/check-skill-handoff.mjs   (also runs as part of npm test)

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIFF_RULE_LITERALS, UNTRACKED_LISTING_LITERAL } from './map-diff-rule.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skillText = (name) => readFileSync(join(repoRoot, 'plugin', 'skills', name, 'SKILL.md'), 'utf8');
const frontmatterOf = (text) => {
  const frontmatterEnd = text.indexOf('---', 3);
  return text.slice(0, frontmatterEnd === -1 ? 0 : frontmatterEnd);
};

const HANDOFF = 'FINALE-CLASS-HANDOFF';
const INFORMATIONAL = 'FINALE-CLASS-INFORMATIONAL';
const EXPECTED_FINALE_CLASS = {
  plan: HANDOFF,
  fix: HANDOFF,
  migrate: HANDOFF,
  design: HANDOFF,
  'grill-agent': HANDOFF,
  diary: HANDOFF,
  arch: INFORMATIONAL,
  resume: INFORMATIONAL,
  setup: INFORMATIONAL,
  grill: INFORMATIONAL,
  'design-server': INFORMATIONAL,
  map: INFORMATIONAL,
  prompt: INFORMATIONAL,
};
const CONTRACT_REPLICAS = ['dev', 'plan', 'fix', 'diary'];
const CONTRACT_ANCHORS = ['прими все', 'поштучный разбор', 'отклони все', 'NEVER tell the user'];
const ALL_SKILLS = ['dev', ...Object.keys(EXPECTED_FINALE_CLASS)];

const failures = [];

// (a) finale class declared, and only the expected one
for (const [name, expected] of Object.entries(EXPECTED_FINALE_CLASS)) {
  const text = skillText(name);
  const opposite = expected === HANDOFF ? INFORMATIONAL : HANDOFF;
  if (!text.includes(expected)) failures.push(`${name}: missing its finale-class marker ${expected}`);
  if (text.includes(opposite)) failures.push(`${name}: carries the OPPOSITE class marker ${opposite} — one finale, one class`);
}

// (b) handoff finales close with a menu, per the norm they reference
for (const [name, expected] of Object.entries(EXPECTED_FINALE_CLASS)) {
  if (expected !== HANDOFF) continue;
  const text = skillText(name);
  if (!text.includes('HANDOFF-DECISION')) failures.push(`${name}: handoff finale without a HANDOFF-DECISION reference`);
  if (!/^`1 — /m.test(text)) failures.push(`${name}: no closing DECISION chip template (no line starting with \`1 — …\`)`);
}

// (c) a staging-tool grant demands a curation surface
for (const name of ALL_SKILLS) {
  const text = skillText(name);
  const frontmatter = frontmatterOf(text);
  if (!frontmatter.includes('staging_resolve')) continue;
  if (!text.includes('staging_list')) failures.push(`${name}: staging_resolve granted but the queue is never shown (no staging_list)`);
  if (!/прими/.test(text)) failures.push(`${name}: staging_resolve granted but no digit menu offers «прими»`);
}

// (d) the contract replicas carry the same anchor lines
for (const name of CONTRACT_REPLICAS) {
  const text = skillText(name);
  for (const anchor of CONTRACT_ANCHORS) {
    if (!text.includes(anchor)) failures.push(`${name}: curation-contract anchor «${anchor}» missing — replicas diverged`);
  }
}

// (e) the rename left no stale marker behind
if (skillText('dev').includes('CONTINUE-DECISION')) {
  failures.push('dev: stale CONTINUE-DECISION marker survives — the norm was renamed to HANDOFF-DECISION');
}

// (f) + (g) MENU-CONTEXT: the deciding call carries its menu — replicas aligned, norm not weakened
const normalize = (text) => text.replace(/\s+/g, ' ');
const MENU_ANCHORS = [
  'resolve после меню без menu-поля = VIOLATION',
  '«позже / показать целиком / дальше / молчание → вызова нет, ничего не пишется»',
  'agreement-цифры, coverage и menu-контекст никогда не рендерятся в тексты, где вырабатывается рекомендация',
];
const menuReplicas = new Set(['dev']); // dev is the norm's home even without a frontmatter grant
for (const name of ALL_SKILLS) {
  if (frontmatterOf(skillText(name)).includes('staging_resolve')) menuReplicas.add(name);
}

for (const name of menuReplicas) {
  const text = skillText(name);
  const flat = normalize(text);
  // (f) block present, anchor lines byte-identical after whitespace normalization
  if (!text.includes('MENU-CONTEXT')) {
    failures.push(`${name}: resolves staging but carries no MENU-CONTEXT block — the deciding call would ride unstamped`);
    continue;
  }
  for (const anchor of MENU_ANCHORS) {
    if (!flat.includes(anchor)) failures.push(`${name}: MENU-CONTEXT anchor «${anchor}» missing — replicas diverged`);
  }
  // (g1) no replica may declare the payload skippable
  if (/menu\s+(опционален|optional)/i.test(flat)) {
    failures.push(`${name}: declares menu «опционален/optional» — a replica must not weaken the norm`);
  }
  // (g2) every «без menu-поля» must carry its verdict — a clarified-away VIOLATION is a hole
  for (const tail of flat.split('без menu-поля').slice(1)) {
    if (!tail.startsWith(' = VIOLATION')) {
      failures.push(`${name}: «без menu-поля» appears without «= VIOLATION» — the rule got softened`);
    }
  }
  // (g3) menu next to request resolutions only with the explicit prohibition (v1: notes only)
  for (const paragraph of text.split(/\n\s*\n/)) {
    const flatParagraph = normalize(paragraph);
    if (!/\bmenu\b/i.test(flatParagraph)) continue;
    if (!/\b(retag|retire|reanchor)\b/i.test(flatParagraph)) continue;
    if (!/(НЕ передавать|не передавать|WITHOUT menu|never)/i.test(flatParagraph)) {
      failures.push(`${name}: a paragraph pairs menu with retag/retire/reanchor without the prohibition — v1 stamps note resolutions only`);
    }
  }
}

// (h) SPEC-REVIEW-MENU: the spec-review stop is closed by a menu, and no replica weakens it
const SPEC_REVIEW_REPLICAS = ['plan', 'fix'];
const SPEC_REVIEW_ANCHORS = ['1 — принять', '2 — правки', '4 — отмена', 'ANTI-SELF-ENDORSEMENT'];
const RETIRED_PROSE_SHAPE = /Подтверди\s+—/; // the SHAPE, not the word: morphology must not match

for (const name of SPEC_REVIEW_REPLICAS) {
  const text = skillText(name);
  const flat = normalize(text);
  if (!text.includes('SPEC-REVIEW-MENU')) {
    failures.push(`${name}: the spec-review stop carries no SPEC-REVIEW-MENU template — the agent would improvise prose`);
    continue;
  }
  for (const anchor of SPEC_REVIEW_ANCHORS) {
    if (!flat.includes(anchor)) failures.push(`${name}: SPEC-REVIEW-MENU anchor «${anchor}» missing — replicas diverged`);
  }
  // (h1) self-endorsement: the accept chip may never carry the recommendation
  for (const line of text.split('\n')) {
    if (line.includes('1 — принять') && line.includes('← рекомендую')) {
      failures.push(`${name}: the «принять» chip carries «← рекомендую» — ANTI-SELF-ENDORSEMENT forbids endorsing your own draft`);
    }
  }
  // (h2) the retired prose shape survives only as a quoted counter-example (the (g3) paragraph pattern)
  for (const paragraph of text.split(/\n\s*\n/)) {
    if (!RETIRED_PROSE_SHAPE.test(paragraph)) continue;
    if (!paragraph.includes('VIOLATION')) {
      failures.push(`${name}: «Подтверди —» outside a VIOLATION paragraph — that prose confirmation is what the menu retired`);
    }
  }
}

// (i) SCRIPT-EXISTS: a skill's script call resolves to a file that is actually shipped
const BUNDLE_SCRIPTS = new Set(readdirSync(join(repoRoot, 'plugin', 'scripts')));
const SCRIPT_INVOCATION = /(?:<base-dir-скилла>\/\.\.\/\.\.|\$CLAUDE_PLUGIN_ROOT)\/scripts\/([A-Za-z0-9._-]+)/g;

for (const name of ALL_SKILLS) {
  for (const [, script] of skillText(name).matchAll(SCRIPT_INVOCATION)) {
    if (!BUNDLE_SCRIPTS.has(script)) {
      failures.push(`${name}: invokes plugin/scripts/${script}, which is not in the bundle — the call would die at runtime`);
    }
  }
}

// (j) TOOL-TOKENS: the frontmatter grant parsed into exact tokens, then matched against the table
const MAP_WRITE_TOOLS = ['mcp__plugin_mneme_memory__map_put', 'mcp__plugin_mneme_memory__map_delete'];
const TOOL_TOKEN_EXPECTATIONS = [
  { skill: 'design-server', rule: 'exactly', tools: ['Read', 'Bash'] },
  { skill: 'design', rule: 'carries', tools: ['Edit'] },
  { skill: 'resume', rule: 'exactly', tools: ['mcp__plugin_mneme_memory__workflow_survey', 'mcp__plugin_mneme_memory__workflow_spec'] },
  {
    skill: 'map',
    rule: 'exactly',
    tools: [
      'Read',
      'Grep',
      'Bash',
      'Task',
      'mcp__plugin_mneme_memory__map_list',
      'mcp__plugin_mneme_memory__diary_facts',
      ...MAP_WRITE_TOOLS,
      'mcp__plugin_mneme_memory__workflow_spec',
    ],
  },
  {
    skill: 'arch',
    rule: 'exactly',
    tools: ['Read', 'Grep', 'mcp__plugin_mneme_memory__recall', 'mcp__plugin_mneme_memory__remember', 'mcp__plugin_mneme_memory__map_list'],
  },
  {
    skill: 'plan',
    rule: 'carries',
    tools: ['mcp__plugin_mneme_memory__map_list', 'mcp__plugin_mneme_memory__notes_list', 'mcp__plugin_mneme_memory__workflow_abandon'],
  },
  { skill: 'dev', rule: 'carries', tools: ['mcp__plugin_mneme_memory__map_list', 'mcp__plugin_mneme_memory__workflow_spec'] },
  { skill: 'fix', rule: 'carries', tools: ['mcp__plugin_mneme_memory__notes_list', 'mcp__plugin_mneme_memory__workflow_abandon'] },
  {
    skill: 'migrate',
    rule: 'exactly',
    tools: ['Read', 'Bash', 'mcp__plugin_mneme_memory__workflow_migrate', 'mcp__plugin_mneme_memory__workflow_abandon'],
  },
  {
    skill: 'setup',
    rule: 'carries',
    tools: ['mcp__plugin_mneme_memory__notes_list', 'mcp__plugin_mneme_memory__corpus_adopt', 'mcp__plugin_mneme_memory__note_retire'],
  },
  {
    skill: 'diary',
    rule: 'exactly',
    tools: [
      'Read',
      'Grep',
      'Bash',
      'mcp__plugin_mneme_memory__diary_facts',
      'mcp__plugin_mneme_memory__recall',
      'mcp__plugin_mneme_memory__remember',
      'mcp__plugin_mneme_memory__staging_list',
      'mcp__plugin_mneme_memory__staging_resolve',
      'mcp__plugin_mneme_memory__notes_list',
    ],
  },
  { skill: 'prompt', rule: 'exactly', tools: ['Read', 'Grep', 'Bash'] },
  ...['dev', 'resume', 'design-server', 'fix', 'setup', 'diary', 'prompt'].map((skill) => ({ skill, rule: 'never', tools: MAP_WRITE_TOOLS })),
];

for (const { skill, rule, tools } of TOOL_TOKEN_EXPECTATIONS) {
  const declaration = skillText(skill).match(/^allowed-tools:\s*\[([^\]]*)\]/m);
  if (declaration === null) {
    failures.push(`${skill}: no allowed-tools list in the frontmatter — its grant cannot be checked`);
    continue;
  }
  const grantedTools = declaration[1].split(',').map((token) => token.trim()).filter((token) => token !== '');
  if (rule === 'exactly') {
    const extraTools = grantedTools.filter((token) => !tools.includes(token));
    const missingTools = tools.filter((token) => !grantedTools.includes(token));
    if (extraTools.length > 0) {
      failures.push(`${skill}: allowed-tools grants ${extraTools.join(', ')} beyond its exact contract [${tools.join(', ')}]`);
    }
    if (missingTools.length > 0) {
      failures.push(`${skill}: allowed-tools lacks ${missingTools.join(', ')} of its exact contract [${tools.join(', ')}]`);
    }
  } else if (rule === 'never') {
    for (const token of tools.filter((tool) => grantedTools.includes(tool))) {
      failures.push(`${skill}: allowed-tools carries «${token}» — only /mneme:map writes the map`);
    }
  } else {
    for (const token of tools.filter((tool) => !grantedTools.includes(tool))) {
      failures.push(`${skill}: allowed-tools carries no exact token «${token}» — its contract needs it`);
    }
  }
}

// (k) HANDOFF-TRIGGER: the phrase design hands over is the phrase plan triggers on
const HANDOFF_TRIGGER = 'реализовать по эталону design/pages/<slug>/';
const HANDOFF_PHRASE = `/mneme:plan "${HANDOFF_TRIGGER}`;

if (!skillText('plan').includes(HANDOFF_TRIGGER)) {
  failures.push(`plan: ETALON-ACCEPTANCE-RULE does not quote the trigger «${HANDOFF_TRIGGER}» — the implement-by-etalon rule would fire on nothing design hands over`);
}
if (!skillText('design').includes(HANDOFF_PHRASE)) {
  failures.push(`design: the handoff block carries no line «${HANDOFF_PHRASE}…» — the phrase design hands over would not trigger plan's ETALON-ACCEPTANCE-RULE`);
}

// (l) LOG-FREE: orientation reads the engine's survey, never the event log
const LOG_MARKERS = ['events/', '.jsonl', '.git/HEAD', 'workflow_step_applied', 'result_kind', 'schema_version'];
const resumeText = skillText('resume');

for (const marker of LOG_MARKERS.filter((candidate) => resumeText.includes(candidate))) {
  failures.push(`resume: text mentions «${marker}» — orientation reads the engine's survey, never the event log`);
}

// (m) RESOLVE-INDEX: a stale-index answer is a committed decision in the norm and both replicas
const RESOLVE_INDEX_REPLICAS = ['dev', 'plan', 'fix', 'diary'];
const RESOLVE_INDEX_ANCHORS = ['RESOLVE-INDEX', 'Index not rebuilt:', 'принятое решение, не ошибка', 'не повторять'];
const RETRY_INSTRUCTION = /(?<!не )повторить `?staging_resolve/;

for (const name of RESOLVE_INDEX_REPLICAS) {
  const text = skillText(name);
  const flat = normalize(text);
  for (const anchor of RESOLVE_INDEX_ANCHORS) {
    if (!flat.includes(anchor)) failures.push(`${name}: RESOLVE-INDEX anchor «${anchor}» missing — replicas diverged`);
  }
  for (const paragraph of text.split(/\n\s*\n/)) {
    if (!paragraph.includes('Index not rebuilt:')) continue;
    const retry = normalize(paragraph).match(RETRY_INSTRUCTION);
    if (retry) failures.push(`${name}: «${retry[0]}» next to «Index not rebuilt:» — the decision is committed and never retried`);
  }
}

// (n) MAP: the map contract's load-bearing tokens stand where each skill consumes the map
const MEMORY_GAP_LINE = 'No memory above the relevance threshold for this question: record what you learn with remember.';
const MAP_ANCHORS = {
  dev: ['BEGIN MNEME MAP', MEMORY_GAP_LINE, 'id раздела карты в `used_notes` запрещён', 'recall_domains', 'domains'],
  plan: ['recall_domains', 'domains'],
  arch: ['map_list {}'],
  migrate: ['domains <a,b>'],
};

for (const [name, anchors] of Object.entries(MAP_ANCHORS)) {
  const flat = normalize(skillText(name));
  for (const anchor of anchors) {
    if (!flat.includes(anchor)) failures.push(`${name}: MAP anchor «${anchor}» missing — the map is not consumed where the contract puts it`);
  }
}

// (o) MODEL-INVOCABLE: exactly the registered skills may be invoked by the model; every other skill
// directory carries the disabling key. The list comes from the directory, never from a table.
const MODEL_INVOCABLE_SKILLS = ['diary', 'prompt'];
const DISABLE_MODEL_INVOCATION = 'disable-model-invocation: true';
const skillDirectories = readdirSync(join(repoRoot, 'plugin', 'skills'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

for (const name of MODEL_INVOCABLE_SKILLS.filter((skill) => !skillDirectories.includes(skill))) {
  failures.push(`MODEL-INVOCABLE: the registry names «${name}», but plugin/skills/${name}/ does not exist — a stale registry entry`);
}
for (const name of skillDirectories) {
  const frontmatter = frontmatterOf(skillText(name));
  const registered = MODEL_INVOCABLE_SKILLS.includes(name);
  const disabled = frontmatter.includes(DISABLE_MODEL_INVOCATION);
  if (registered && disabled) {
    failures.push(`${name}: the MODEL-INVOCABLE registry lists it, yet its frontmatter carries «${DISABLE_MODEL_INVOCATION}» — the model could never invoke it`);
  }
  if (!registered && !disabled) {
    failures.push(`${name}: frontmatter lacks «${DISABLE_MODEL_INVOCATION}» — only the MODEL-INVOCABLE registry [${MODEL_INVOCABLE_SKILLS.join(', ')}] may be invoked by the model`);
  }
}

// (p) DIARY: the diary contract stands where it is consumed
const DIARY_ANCHORS = {
  dev: ['/mneme:diary run <run_id>'],
  diary: ['Что произошло:', 'Зачем:', 'Правильно ли:', 'Как улучшить:', 'run:<run_id>', 'skill-candidate'],
};
const DIARY_HOOK_PREFIX = 'diary:';
const SKILL_CANDIDATE_HEADING = /^### SKILL-CANDIDATE\b/m;

for (const [name, anchors] of Object.entries(DIARY_ANCHORS)) {
  const flat = normalize(skillText(name));
  for (const anchor of anchors) {
    if (!flat.includes(anchor)) failures.push(`${name}: DIARY anchor «${anchor}» missing — the diary contract is not carried where it is consumed`);
  }
}
const diaryDescription = skillText('diary').match(/^description:.*$/m)?.[0] ?? '';
if (!diaryDescription.includes(DIARY_HOOK_PREFIX)) {
  failures.push(`diary: the description does not name the hook-line prefix «${DIARY_HOOK_PREFIX}» — the model would not know when to invoke the skill`);
}
if (!SKILL_CANDIDATE_HEADING.test(skillText('diary'))) {
  failures.push('diary: no `### SKILL-CANDIDATE` section — a recurring kind of work would never be offered as a skill');
}

// (q) PROMPT: the commands a skill text names and hands over are the bundle's real ones
const sectionOf = (text, heading) => {
  const start = text.search(heading);
  if (start === -1) return null;
  const level = text.slice(start).match(/^#+/)[0].length;
  const bodyStart = text.indexOf('\n', start) + 1;
  const nextHeading = new RegExp(`^#{1,${level}} `, 'm').exec(text.slice(bodyStart));
  return text.slice(start, nextHeading === null ? undefined : bodyStart + nextHeading.index);
};
const listItemOpenedBy = (text, opening) => {
  const start = text.search(opening);
  if (start === -1) return null;
  const [firstLine, ...followingLines] = text.slice(start).split('\n');
  const end = followingLines.findIndex((line) => line.trim() === '' || /^(?:- |\d+\. )/.test(line));
  return [firstLine, ...(end === -1 ? followingLines : followingLines.slice(0, end))].join('\n');
};
const orderOfItems = (section, places) => {
  const positions = places.map(({ opening }) =>
    [...section.matchAll(new RegExp(opening.source, 'gm'))].map((match) => match.index));
  const missingItems = places.filter((_, index) => positions[index].length === 0).map(({ item }) => item);
  const outOfOrder = missingItems.length === 0 &&
    !positions.every((copies, index) => index === 0 || Math.min(...copies) > Math.max(...positions[index - 1]));
  return { missingItems, outOfOrder };
};
const paragraphOpenedBy = (text, opening) => {
  const start = text.search(opening);
  return start === -1 ? null : text.slice(start).split(/\n\s*\n/)[0];
};
const commandPattern = (name) => new RegExp(`/mneme:${name}(?![a-z0-9-])`);
const codeSpanOf = (literal) => `\`${literal}\``;
const codeSpans = (text) => [...text.matchAll(/`([^`\n]+)`/g)].map(([, span]) => span);
const leadingCommandOf = (span) => span.match(/^\/mneme:([a-z][a-z0-9-]*)/)?.[1];
const COMMAND_TOKEN = /\/mneme:([a-z][a-z0-9-]*)/g;
const argumentKindOf = (template, name) => {
  const rest = template.slice(`/mneme:${name}`.length);
  if (rest === '' || rest.startsWith(' [')) return 'no argument';
  if (rest.startsWith(' "')) return 'quoted text';
  if (rest.startsWith(' <')) return 'a positional value';
  return `the keyword «${rest.trim().split(/\s/)[0]}»`;
};

// (q1) every named command is a skill directory
for (const name of skillDirectories) {
  const unknownCommands = new Set(
    [...skillText(name).matchAll(COMMAND_TOKEN)].map(([, id]) => id).filter((id) => !skillDirectories.includes(id)),
  );
  for (const id of unknownCommands) {
    failures.push(`${name}: names /mneme:${id}, which is no skill of the bundle — fix the name or drop the reference`);
  }
}

// (q2) every route template takes its argument the way its target's ## Arguments does
const NEVER_COMPOSED = [/^\/mneme:dev(?![a-z0-9-])/, /^\/mneme:diary run/, /^\/mneme:map run/];
const UNROUTED_SKILLS = ['dev', 'prompt'];
const promptText = skillText('prompt');
const routeTable = sectionOf(promptText, /^## ROUTE-TABLE\b/m);

if (routeTable === null) {
  failures.push('prompt: no `## ROUTE-TABLE` section — the command would be picked by guesswork');
} else {
  const routedSkills = new Set();
  for (const template of codeSpans(routeTable).filter((span) => leadingCommandOf(span) !== undefined)) {
    const name = leadingCommandOf(template);
    routedSkills.add(name);
    if (NEVER_COMPOSED.some((pattern) => pattern.test(template))) {
      failures.push(`prompt: ROUTE-TABLE composes «${template}» — dev, diary run and map run come only from a finale or resume's survey`);
      continue;
    }
    if (!skillDirectories.includes(name)) continue;
    const argumentsSection = sectionOf(skillText(name), /^## Arguments\b/m);
    if (argumentsSection === null) {
      failures.push(`${name}: no \`## Arguments\` section — prompt's route template for it cannot be checked`);
      continue;
    }
    const targetKinds = new Set(
      codeSpans(argumentsSection)
        .filter((span) => leadingCommandOf(span) === name)
        .map((form) => argumentKindOf(form, name)),
    );
    const templateKind = argumentKindOf(template, name);
    if (!targetKinds.has(templateKind)) {
      failures.push(
        `prompt: ROUTE-TABLE template «${template}» takes ${templateKind}, but /mneme:${name} takes ${[...targetKinds].join(' or ')} — copy the form from plugin/skills/${name}/SKILL.md`,
      );
    }
  }
  for (const name of skillDirectories.filter((skill) => !UNROUTED_SKILLS.includes(skill) && !routedSkills.has(skill))) {
    failures.push(`prompt: ROUTE-TABLE has no row for /mneme:${name} — every skill but dev and prompt must be reachable from the user's words`);
  }
}

// (q3) each handoff template is one literal, byte-identical in every text that prints it
const GRILL_PROTOCOL_TRIGGER = 'по протоколу docs/GRILL-';
const HANDOFF_TEMPLATES = [
  { literal: `/mneme:plan "<задача> ${GRILL_PROTOCOL_TRIGGER}<slug>.md"`, carriers: ['grill', 'grill-agent', 'prompt'] },
  {
    literal: '/mneme:plan "<изменение>. Решено в /mneme:arch: <выбранный вариант своими словами> — <почему он>. Решить: <что осталось открытым>"',
    carriers: ['arch', 'prompt'],
  },
  { literal: `${HANDOFF_PHRASE}<slug>.<html|json>"`, carriers: ['design', 'prompt'] },
  { literal: '/mneme:fix "<симптом: что делал, что ожидал, что получил; текст ошибки дословно>"', carriers: ['plan', 'prompt'] },
  { literal: '/mneme:design "<страница или фича: для кого она и что на ней делают>"', carriers: ['plan', 'prompt'] },
  { literal: '/mneme:migrate <путь>', carriers: ['plan', 'prompt'] },
  {
    literal: '/mneme:plan "создать скилл <вид работы>. Сейчас: <доказательства: прогоны, заметки, повторённые ошибки>. Нужно: <что рецепт закрепит>. Решить: проектный скилл или скилл плагина"',
    carriers: ['diary'],
  },
];

for (const { literal, carriers } of HANDOFF_TEMPLATES) {
  for (const carrier of carriers.filter((name) => !skillText(name).includes(literal))) {
    failures.push(`${carrier}: does not carry the handoff template «${literal}» byte for byte — restore it from HANDOFF_TEMPLATES in scripts/check-skill-handoff.mjs`);
  }
}
if (!skillText('plan').includes(GRILL_PROTOCOL_TRIGGER)) {
  failures.push(`plan: GRILL-READ does not quote the trigger «${GRILL_PROTOCOL_TRIGGER}» — the protocol grill hands over would not be read`);
}

// (q4) prompt's description carries its triggers, its body the five self-check labels
const PROMPT_TRIGGERS = ['дай промпт для mneme:', 'сделаем через mneme'];
const SELF_CHECK_LABELS = ['одна задача', 'только принятые решения', 'нет фаз и шагов', 'контекст раскрыт', 'команда существует'];
const promptDescription = promptText.match(/^description:.*$/m)?.[0] ?? '';
const promptBody = promptText.slice(frontmatterOf(promptText).length);

for (const trigger of PROMPT_TRIGGERS.filter((phrase) => !promptDescription.includes(phrase))) {
  failures.push(`prompt: the description does not carry the trigger «${trigger}» — the model would not know when to invoke the skill`);
}
for (const label of SELF_CHECK_LABELS.filter((phrase) => !promptBody.includes(phrase))) {
  failures.push(`prompt: the self-check label «${label}» is missing from the body — the line would be printed unchecked on that point`);
}

// (q5) setup's «what's next» names every entry of the bundle
const SETUP_UNNAMED = ['setup', 'design-server'];
const setupFinale = sectionOf(skillText('setup'), /^### Step 5\b/m) ?? '';

for (const name of skillDirectories.filter((skill) => !SETUP_UNNAMED.includes(skill))) {
  if (!commandPattern(name).test(setupFinale)) {
    failures.push(`setup: Step 5 «what's next» does not name /mneme:${name} — a new user would never learn that entry`);
  }
}

// (r) SPEC-LINE-SHAPES: both spec authors carry the parser's line forms and check the draft in their review step
const SPEC_LINE_SHAPES_DEFINITION = /^\*\*SPEC-LINE-SHAPES\b/m;
const SPEC_LINE_SHAPES_MARKERS = ['**Done when (EXECUTABLE):**', '**Done when (AGENT-JUDGED):**', '- [ ] '];
const SPEC_REVIEW_STEP_HEADINGS = { plan: /^### Step 6\b/m, fix: /^### Step 5\b/m };

for (const [name, reviewStepHeading] of Object.entries(SPEC_REVIEW_STEP_HEADINGS)) {
  const text = skillText(name);
  if (!SPEC_LINE_SHAPES_DEFINITION.test(text)) {
    failures.push(`${name}: no **SPEC-LINE-SHAPES definition at a line start — drafts would meet the parser's line forms only in the repair after approval`);
    continue;
  }
  for (const marker of SPEC_LINE_SHAPES_MARKERS.filter((literal) => !text.includes(literal))) {
    failures.push(`${name}: SPEC-LINE-SHAPES lost the marker «${marker.trim()}» — restore the forms list (plan owns it, fix replicates it)`);
  }
  if (!(sectionOf(text, reviewStepHeading) ?? '').includes('SPEC-LINE-SHAPES')) {
    failures.push(`${name}: the review step does not check the draft against SPEC-LINE-SHAPES — the rule would stand unused before the menu`);
  }
}

// (r4) dep edges: a spec is a chain, so an edge's kind is a mark in the phase title, never a deps form
const REAL_DEP_SMOKE_RULE_START = /^\*\*REAL-DEP-SMOKE-RULE\b/m;
const DEP_EDGE_MARKS = ['(order-only после фазы', '(потребляет фазу'];
const UNWRITABLE_DEPS_FORM = /\bdeps (?:line|list)\b/i;

const planText = skillText('plan');
const realDepSmokeRule = paragraphOpenedBy(planText, REAL_DEP_SMOKE_RULE_START) ?? '';
for (const mark of DEP_EDGE_MARKS.filter((literal) => !realDepSmokeRule.includes(literal))) {
  failures.push(`plan: REAL-DEP-SMOKE-RULE does not name the title mark «${mark}…» — the drafter would invent a form the spec parser refuses`);
}
for (const name of skillDirectories.filter((skill) => UNWRITABLE_DEPS_FORM.test(skillText(skill)))) {
  failures.push(`${name}: the text promises a «${skillText(name).match(UNWRITABLE_DEPS_FORM)[0]}» — a spec has none, the parser chains each phase to the one before; mark the edge in the phase title`);
}

// (s) EVIDENCE: a tool's self-test cases come from its rules, a sufficiency claim from a run
const SELF_TEST_CASES_RULE_START = /^\*\*SELF-TEST-CASES-RULE\b/m;
const SELF_TEST_CASES_ANCHORS = ['one to one', 'without a case'];
const SUFFICIENCY_RUN_RULE_START = /^\*\*SUFFICIENCY-RUN-RULE\b/m;
const UNVERIFIED_MARK = 'не проверено';
const SUFFICIENCY_RUN_ANCHORS = [UNVERIFIED_MARK, 'never a reason to reject'];
const SUFFICIENCY_RUN_LIMITS = ['no flag or step that writes', 'no network'];
const OPTION_TEMPLATE_START = /^### Option A: <name>$/m;
const CLAIM_CHECK_FIELD = 'Проверка довода';
const OTHER_BASH_FORBIDDEN = 'any other Bash stays FORBIDDEN';
const STALE_CARVE_OUT_COUNT = /\bONE carve-out\b/;

// (s1)
const selfTestCasesRule = paragraphOpenedBy(planText, SELF_TEST_CASES_RULE_START);
if (selfTestCasesRule === null) {
  failures.push('plan: no **SELF-TEST-CASES-RULE definition at a line start — a tool\'s self-test would get the cases its author happens to list, not one per rule');
} else {
  for (const anchor of SELF_TEST_CASES_ANCHORS.filter((literal) => !selfTestCasesRule.includes(literal))) {
    failures.push(`plan: SELF-TEST-CASES-RULE does not say «${anchor}» — restore the rule-to-case derivation in its paragraph`);
  }
}
if (!(sectionOf(planText, /^### Step 6\b/m) ?? '').includes('SELF-TEST-CASES-RULE')) {
  failures.push('plan: Step 6 does not compare the two lists of SELF-TEST-CASES-RULE — a rule without a case would reach the menu');
}

// (s2)
const sufficiencyRunRule = paragraphOpenedBy(sectionOf(planText, /^### Step 3\b/m) ?? '', SUFFICIENCY_RUN_RULE_START);
if (sufficiencyRunRule === null) {
  failures.push('plan: no **SUFFICIENCY-RUN-RULE definition at a line start in Step 3 — the fan would reject an option on a reading again');
} else {
  const normalizedSufficiencyRunRule = normalize(sufficiencyRunRule);
  for (const anchor of SUFFICIENCY_RUN_ANCHORS.filter((literal) => !normalizedSufficiencyRunRule.includes(literal))) {
    failures.push(`plan: SUFFICIENCY-RUN-RULE does not say «${anchor}» — an unrun sufficiency claim must stay marked and never reject an option`);
  }
  for (const limit of SUFFICIENCY_RUN_LIMITS.filter((literal) => !normalizedSufficiencyRunRule.includes(literal))) {
    failures.push(`plan: SUFFICIENCY-RUN-RULE does not say «${limit}» — restore the limit of the second Bash carve-out in the rule's paragraph`);
  }
}

// (s3)
if (!(paragraphOpenedBy(planText, OPTION_TEMPLATE_START) ?? '').includes(CLAIM_CHECK_FIELD)) {
  failures.push(`plan: the fan template's option carries no «${CLAIM_CHECK_FIELD}» field — a sufficiency claim would have nowhere to show its run`);
}

// (s4)
if (!(sectionOf(planText, /^### The choice decision note \(Step 8\)/m) ?? '').includes(UNVERIFIED_MARK)) {
  failures.push(`plan: the choice decision note does not keep the «${UNVERIFIED_MARK}» mark — an unrun claim would enter memory as a fact`);
}

// (s5)
const planPermissions = normalize(sectionOf(planText, /^## Permissions\b/m) ?? '');
if (!planPermissions.includes('SUFFICIENCY-RUN-RULE')) {
  failures.push('plan: Permissions grants no Bash carve-out for the SUFFICIENCY-RUN-RULE run — the fan could not run the mechanism it cites');
}
if (!planPermissions.includes(OTHER_BASH_FORBIDDEN)) {
  failures.push(`plan: Permissions lost «${OTHER_BASH_FORBIDDEN}» — the carve-outs would no longer close Bash`);
}
if (STALE_CARVE_OUT_COUNT.test(planPermissions)) {
  failures.push('plan: Permissions still counts «ONE carve-out» — the SUFFICIENCY-RUN-RULE run is the second one');
}
for (const limit of SUFFICIENCY_RUN_LIMITS.filter((literal) => !planPermissions.includes(literal))) {
  failures.push(`plan: Permissions lost «${limit}» — the second carve-out would let the SUFFICIENCY-RUN-RULE run go beyond reading; restore it in the carve-out`);
}

// (t) HARVEST EVIDENCE: an artifact claims only what its phase observed, on lines the harvest
// re-read and the phase work addressed, a mutation proof runs one mutation per spec run, and a
// curation recommends accept only on lines it read
const devText = skillText('dev');
const diaryText = skillText('diary');
const OBSERVED_CLAIMS_START = /^- OBSERVED-CLAIMS\b/m;
const OBSERVED_CLAIMS_ANCHORS = [
  'states only what THIS phase observed',
  'the output of a command run in',
  'a cause the phase did not observe stays out of the artifact',
  'Reads every `file:line` the artifacts cite',
  'made after the last edit of its file',
  'only once every Read has answered',
  'never in the same batch',
  'is found by Read near its old address',
  'or the claim leaves the artifact',
  'runs nothing (Bash and Grep are phase work only)',
  'its addresses come from HARVEST-ADDRESSES',
];
const ONE_MUTATION_START = /^- ONE-MUTATION-PER-RUN\b/m;
const ONE_MUTATION_ANCHORS = [
  'exactly one mutation',
  'which mutation broke which check',
  'A run with two mutations applied proves neither',
];
const HARVEST_EVIDENCE_START = /^- HARVEST EVIDENCE\b/m;
const HARVEST_EVIDENCE_TRIGGERS = [
  'states only what THIS phase observed',
  'Reads every `file:line` the artifacts cite',
  'the last act of the phase work',
  'exactly one mutation',
];
const HARVEST_ADDRESSES_START = /^- HARVEST-ADDRESSES —/m;
const HARVEST_ADDRESSES_ANCHORS = [
  'the last act of the phase work',
  'after its last edit',
  'before the `step_result`',
  'is `grep -n` for every `file:line` a harvest artifact will cite',
  'the harvest runs no Bash and no Grep',
];
const SUBMIT_START = /^- Submit\b/m;
const HARVEST_ADDRESSES_PLACE = [
  { item: '- Do the phase work', opening: /^- Do the phase work\b/m },
  { item: '- HARVEST-ADDRESSES —', opening: HARVEST_ADDRESSES_START },
  { item: '- Submit', opening: SUBMIT_START },
];
const DEV_WORK_GRANT_START = /^- Edit \/ Write \/ Bash \/ Grep:/m;
const PHASE_WORK_GRANT_CLAUSES = [
  { anchor: "YES, but ONLY as the `execute_step` branch's phase work", loss: 'Edit, Write, Bash and Grep would be open outside the phase work, the harvest included' },
  { anchor: "NEVER to reconstruct a directive's instruction", loss: 'the agent could re-read files to rebuild a task the directive already carries' },
  { anchor: 'what is FORBIDDEN is SUBSTITUTING the verdict', loss: 'a done-when run during the work could stand in for the gate' },
  { anchor: "only the engine's `Gate verdict for …` decides PASS / FAIL", loss: "the agent's own run could decide the phase" },
  { anchor: "never report your own run as the gate's outcome", loss: "the agent's run could be reported as the gate's verdict" },
  { anchor: 'Outside phase work Bash runs only', loss: 'the list of calls outside the phase work would stop being closed' },
];
const VERIFY_BEFORE_ACCEPT = 'VERIFY-BEFORE-ACCEPT';
const VERIFY_BEFORE_ACCEPT_START = /^- VERIFY-BEFORE-ACCEPT\b/m;
const VERIFY_BEFORE_ACCEPT_ANCHORS = [
  'Read every `file:line` the queued notes cite',
  'moves the recommendation off accept',
  'counts as verified only when the note quotes that output',
];
const VERIFY_BEFORE_ACCEPT_REPLICAS = [
  { name: 'dev', text: devText, heading: /^### BOUNDARY-CURATION\b/m, section: 'BOUNDARY-CURATION' },
  { name: 'diary', text: diaryText, heading: /^### Curation contract\b/m, section: 'the Curation contract' },
];
const devRules = sectionOf(devText, /^## Rules$/m) ?? '';

// (t1)
const harvestBranch = sectionOf(devText, /^### harvest branch$/m) ?? '';
const observedClaims = listItemOpenedBy(harvestBranch, OBSERVED_CLAIMS_START);
if (observedClaims === null) {
  failures.push('dev: no OBSERVED-CLAIMS bullet in the harvest branch — an artifact could again explain a test by a cause nobody read');
} else {
  for (const anchor of OBSERVED_CLAIMS_ANCHORS.filter((literal) => !normalize(observedClaims).includes(literal))) {
    failures.push(`dev: OBSERVED-CLAIMS does not say «${anchor}» — restore the clause in its bullet`);
  }
}

// (t2)
const oneMutation = listItemOpenedBy(harvestBranch, ONE_MUTATION_START);
if (oneMutation === null) {
  failures.push('dev: no ONE-MUTATION-PER-RUN bullet in the harvest branch — a failure could again be credited to one of two mutations run together');
} else {
  for (const anchor of ONE_MUTATION_ANCHORS.filter((literal) => !normalize(oneMutation).includes(literal))) {
    failures.push(`dev: ONE-MUTATION-PER-RUN does not say «${anchor}» — restore the clause in its bullet`);
  }
}

// (t3)
const harvestEvidence = listItemOpenedBy(devRules, HARVEST_EVIDENCE_START);
if (harvestEvidence === null) {
  failures.push('dev: no HARVEST EVIDENCE line in Rules — the summary of the harvest evidence rules is gone');
} else {
  for (const trigger of HARVEST_EVIDENCE_TRIGGERS.filter((literal) => !normalize(harvestEvidence).includes(literal))) {
    failures.push(`dev: the HARVEST EVIDENCE rule line does not repeat «${trigger}» — a summary repeats its rule's trigger in full`);
  }
}

// (t4)
for (const { name, text, heading, section } of VERIFY_BEFORE_ACCEPT_REPLICAS) {
  const verifyBeforeAccept = paragraphOpenedBy(sectionOf(text, heading) ?? '', VERIFY_BEFORE_ACCEPT_START);
  if (verifyBeforeAccept === null) {
    failures.push(`${name}: no VERIFY-BEFORE-ACCEPT bullet in ${section} — a recommendation on accept would rest on authorship again`);
    continue;
  }
  for (const anchor of VERIFY_BEFORE_ACCEPT_ANCHORS.filter((literal) => !normalize(verifyBeforeAccept).includes(literal))) {
    failures.push(`${name}: VERIFY-BEFORE-ACCEPT does not say «${anchor}» — the dev and diary replicas must say the same thing`);
  }
}

// (t5)
if (!devRules.includes(VERIFY_BEFORE_ACCEPT)) {
  failures.push('dev: Rules does not name VERIFY-BEFORE-ACCEPT — the BOUNDARY-CURATION summary lost the check before accept');
}
if (!(sectionOf(diaryText, /^## Permissions\b/m) ?? '').includes(VERIFY_BEFORE_ACCEPT)) {
  failures.push('diary: Permissions does not grant the Read of VERIFY-BEFORE-ACCEPT — the curation check would have no tool');
}
if (!(sectionOf(diaryText, /^## Rules$/m) ?? '').includes(VERIFY_BEFORE_ACCEPT)) {
  failures.push('diary: Rules does not name VERIFY-BEFORE-ACCEPT — the finale summary lost the check before accept');
}

// (t6)
const executeStepBranch = sectionOf(devText, /^### execute_step branch\b/m) ?? '';
const harvestAddresses = listItemOpenedBy(executeStepBranch, HARVEST_ADDRESSES_START);
if (harvestAddresses === null) {
  failures.push('dev: the execute_step branch has no `- HARVEST-ADDRESSES —` item — the harvest, which runs no Grep, would have no addresses for its claims; restore the item before Submit');
} else {
  for (const anchor of HARVEST_ADDRESSES_ANCHORS.filter((literal) => !normalize(harvestAddresses).includes(literal))) {
    failures.push(`dev: HARVEST-ADDRESSES does not say «${anchor}» — restore the clause in its item`);
  }
  const harvestAddressesOrder = orderOfItems(executeStepBranch, HARVEST_ADDRESSES_PLACE);
  for (const item of harvestAddressesOrder.missingItems) {
    failures.push(`dev: the execute_step branch has no \`${item}\` item — the place of HARVEST-ADDRESSES cannot be checked; restore the item`);
  }
  if (harvestAddressesOrder.outOfOrder) {
    failures.push('dev: HARVEST-ADDRESSES does not stand between the `- Do the phase work` item and the `- Submit` item of the execute_step branch — an address taken before the phase work ends points at lines its last edit may move, and one taken after the step is submitted falls to the harvest, which runs no Grep; move the item back between the two');
  }
  const submitFollowsEveryCopy = [...executeStepBranch.matchAll(new RegExp(HARVEST_ADDRESSES_START.source, 'gm'))].every((match) => {
    const fromCopy = executeStepBranch.slice(match.index);
    const copyItem = listItemOpenedBy(fromCopy, HARVEST_ADDRESSES_START);
    const nextLine = fromCopy.slice(copyItem.length).split('\n').find((line) => line.trim() !== '');
    return nextLine !== undefined && SUBMIT_START.test(nextLine);
  });
  if (harvestAddressesOrder.missingItems.length === 0 && !submitFollowsEveryCopy) {
    failures.push('dev: the `- Submit` item does not follow the `- HARVEST-ADDRESSES —` item directly in the execute_step branch — HARVEST-ADDRESSES is the last act before the `step_result`, so whatever stands between them comes after the addresses are taken and may move the lines they point at; keep the two items side by side');
  }
}

// (t7)
const devPermissions = sectionOf(devText, /^## Permissions\b/m) ?? '';
const devWorkGrant = normalize(listItemOpenedBy(devPermissions, DEV_WORK_GRANT_START) ?? '');
for (const { anchor, loss } of PHASE_WORK_GRANT_CLAUSES.filter((clause) => !devWorkGrant.includes(clause.anchor))) {
  failures.push(`dev: the Edit / Write / Bash / Grep permission does not say «${anchor}» — ${loss}; restore it in that item`);
}

// (u) JUDGE: the card forms are quoted, the supersede chip is ruled and stamped, setup asks consent and never retires alone
const fixText = skillText('fix');
const setupText = skillText('setup');
const blockUntilNextHeading = (text, opening) => {
  const start = text.search(opening);
  if (start === -1) return null;
  const bodyStart = text.indexOf('\n', start) + 1;
  const nextHeading = /^#{1,6} /m.exec(text.slice(bodyStart));
  return text.slice(start, nextHeading === null ? undefined : bodyStart + nextHeading.index);
};
const JUDGE_CARD_FORMS = ['recommends supersede of', 'supersede not recommended', 'judge: unavailable'];
const JUDGE_LITERALS = {
  dev: JUDGE_CARD_FORMS,
  diary: JUDGE_CARD_FORMS,
  plan: JUDGE_CARD_FORMS,
  fix: JUDGE_CARD_FORMS,
  setup: [...JUDGE_CARD_FORMS, 'judge flags '],
};
const JUDGE_SUPERSEDE_START = /^- JUDGE-SUPERSEDE\b/m;
const FIFTH_CHIP_ANCHORS = [
  'adds a fifth chip to that note',
  'give no supersede recommendation',
  'read both bodies',
  'the chip `5` stays',
  'never supersedes',
  'goes to `2 — поштучный разбор`',
];
const FOURTH_CHIP_ANCHORS = ['adds a fourth chip', 'read both bodies', 'give no supersede recommendation'];
const JUDGE_SUPERSEDE_REPLICAS = [
  { name: 'dev', curation: sectionOf(devText, /^### BOUNDARY-CURATION\b/m), section: 'BOUNDARY-CURATION', anchors: FIFTH_CHIP_ANCHORS },
  { name: 'diary', curation: sectionOf(diaryText, /^### Curation contract\b/m), section: 'the Curation contract', anchors: FIFTH_CHIP_ANCHORS },
  { name: 'plan', curation: sectionOf(planText, /^### Curation contract\b/m), section: 'the Curation contract', anchors: FOURTH_CHIP_ANCHORS },
  {
    name: 'fix',
    curation: blockUntilNextHeading(fixText, /^\*\*Контракт курирования\*\*/m),
    section: 'the Контракт курирования',
    anchors: FOURTH_CHIP_ANCHORS,
  },
];
const JUDGE_CHIP_STAMPS = [
  { name: 'dev', text: devText, stamps: ['{curation, 5,', '1|2|5'] },
  { name: 'diary', text: diaryText, stamps: ['{curation, 5,', '1|2|5'] },
  { name: 'plan', text: planText, stamps: ['options_n: 4'] },
  { name: 'fix', text: fixText, stamps: ['options_n: 4', '1|2|4'] },
];
const SETUP_JUDGE_SECTIONS = [
  {
    heading: /^### Step 3\b/m,
    section: 'Step 3',
    anchors: [
      'MNEME_JUDGE_API_KEY',
      'sends the body of every staged note and of its nearest neighbour to the provider',
      'the engine refuses `judge.api_key`',
      'never asks for the key value',
    ],
    repair: 'the judge offer says where the key lives, that setup never takes it and that note bodies go to the provider',
  },
  {
    heading: /^### ADOPT\b/m,
    section: 'ADOPT',
    anchors: ['judge flags ', 'note_retire', 'retires nothing on its own', 'rides WITHOUT menu'],
    repair: 'the adopt mode turns each judge flag into a candidate and retires nothing without a digit',
  },
];

// (u1)
for (const [name, literals] of Object.entries(JUDGE_LITERALS)) {
  const flat = normalize(skillText(name));
  for (const literal of literals.filter((form) => !flat.includes(form))) {
    failures.push(`${name}: judge literal «${literal}» missing — the card form the engine renders must be quoted as is`);
  }
}

// (u2)
for (const { name, curation, section, anchors } of JUDGE_SUPERSEDE_REPLICAS) {
  const judgeSupersede = paragraphOpenedBy(curation ?? '', JUDGE_SUPERSEDE_START);
  if (judgeSupersede === null) {
    failures.push(`${name}: no JUDGE-SUPERSEDE bullet in ${section} — the supersede chip would appear on any neighbour or never`);
    continue;
  }
  for (const anchor of anchors.filter((literal) => !normalize(judgeSupersede).includes(literal))) {
    failures.push(`${name}: JUDGE-SUPERSEDE does not say «${anchor}» — restore the clause in its bullet`);
  }
}

// (u3)
for (const { name, text, stamps } of JUDGE_CHIP_STAMPS) {
  const menuContext = normalize(sectionOf(text, /^### MENU-CONTEXT\b/m) ?? blockUntilNextHeading(text, /^MENU-CONTEXT — compact replica\b/m) ?? '');
  for (const stamp of stamps.filter((literal) => !menuContext.includes(literal))) {
    failures.push(`${name}: MENU-CONTEXT does not stamp the judge chip («${stamp}» missing) — the supersede resolve rides the payload of an accept`);
  }
}

// (u4)
for (const { heading, section, anchors, repair } of SETUP_JUDGE_SECTIONS) {
  const block = sectionOf(setupText, heading);
  if (block === null) {
    failures.push(`setup: no \`### ${section}\` section — ${repair}`);
    continue;
  }
  for (const anchor of anchors.filter((literal) => !normalize(block).includes(literal))) {
    failures.push(`setup: ${section} does not say «${anchor}» — ${repair}`);
  }
}

// (v) MAP-HANDOFF: a complete run offers the map refresh, and the map takes the run's spec
const mapText = skillText('map');
const DIFF_RULE_SPANS = DIFF_RULE_LITERALS.map(codeSpanOf);
const DIFF_RULE_REPAIR = "the diff rule's command stands in scripts/map-diff-rule.mjs, dev's MAP-HANDOFF and map's Step 1 alike; bring the three back in line";
const STALE_DIFF_RULE = '<commit>..HEAD';
const COMMIT_BLOCK_DIFF_STAT = '`git diff --stat HEAD`';
const MAP_HANDOFF_ANCHORS = [
  'git diff --name-only HEAD',
  '(не закоммичен)',
  '(новый)',
  'covers everything inside it',
  'says nothing about the map',
  '`1 — выдать команду /mneme:map run <run_id>`',
  '`2 — пропустить`',
  'disable-model-invocation',
];
const COMMIT_FIRST_ANCHORS = [
  'stamps a map section with the project HEAD',
  'коммит-блок',
  'one DECISION per message',
  '`3 — сам`',
  'workflow_spec { run_id }',
  'git diff --name-only <base> HEAD',
  'грязные до старта',
];
const COMMIT_WAIT_ANCHORS = ['reads the files from disk', 'stamps the section with the project HEAD', 'no spawn', 'ждёт коммита'];
const COMMIT_WAIT_COUNT = 'ждёт коммита <W>';
const COVERED_SKIP_ANCHORS = ["section's own `commit:`", 'never the union', 'with no such path'];
const KEPT_COMMIT_LISTS = "each commit's own list";
const RETIRED_COVERED_SKIP_TEST = 'its `changed_files` intersect those anchors';
const MAP_RUN_FORM = '/mneme:map run <run_id>';
const RUN_SPEC_ANCHORS = ['diary_facts { run_id }', 'status complete', 'workflow_spec { run_id }', 'the `knowledge:` block', 'spec none'];
const RUN_INVARIANTS_ANCHORS = ['executable done-when', 'never counts', 'the code wins', '## Открытые вопросы'];

// (v1)
const mapHandoff = sectionOf(devText, /^### MAP-HANDOFF\b/m);
if (mapHandoff === null) {
  failures.push('dev: no `### MAP-HANDOFF` section — a complete run would never offer the map update');
} else {
  for (const span of DIFF_RULE_SPANS.filter((literal) => !normalize(mapHandoff).includes(literal))) {
    failures.push(`dev: MAP-HANDOFF does not say «${span}» — ${DIFF_RULE_REPAIR}`);
  }
  for (const anchor of MAP_HANDOFF_ANCHORS.filter((literal) => !normalize(mapHandoff).includes(literal))) {
    failures.push(`dev: MAP-HANDOFF does not say «${anchor}» — restore the clause in its section`);
  }
}

// (v2)
if (!(paragraphOpenedBy(devText, /^- `RUN COMPLETE`/m) ?? '').includes('MAP-HANDOFF')) {
  failures.push('dev: the RUN COMPLETE terminal does not hand over to MAP-HANDOFF');
}
if (!(paragraphOpenedBy(devText, /^- HANDOFF-DECISION\b/m) ?? '').includes('MAP-HANDOFF')) {
  failures.push('dev: HANDOFF-DECISION exempts every terminal — the MAP-HANDOFF exception is missing');
}
if (!/^- MAP-HANDOFF\b/m.test(sectionOf(devText, /^## Rules$/m) ?? '')) {
  failures.push('dev: no `- MAP-HANDOFF` bullet in Rules');
}

// (v3)
if (!codeSpans(sectionOf(mapText, /^## Arguments\b/m) ?? '').includes(MAP_RUN_FORM)) {
  failures.push(`map: ## Arguments lacks \`${MAP_RUN_FORM}\` — the command dev hands over is not the skill's own form`);
}
const runSpec = sectionOf(mapText, /^### RUN-SPEC\b/m);
if (runSpec === null) {
  failures.push('map: no `### RUN-SPEC` section — `run <run_id>` would update the map without the run\'s spec');
} else {
  for (const anchor of RUN_SPEC_ANCHORS.filter((literal) => !normalize(runSpec).includes(literal))) {
    failures.push(`map: RUN-SPEC does not say «${anchor}» — restore the clause in its section`);
  }
}
if (!(sectionOf(mapText, /^### Step 2:/m) ?? '').includes('RUN-SPEC')) {
  failures.push('map: Step 2 does not hand RUN-SPEC to the describers');
}
const runInvariants = paragraphOpenedBy(mapText, /^RUN-INVARIANTS\b/m);
if (runInvariants === null) {
  failures.push('map: no RUN-INVARIANTS paragraph — the run\'s spec could write unconfirmed invariants');
} else {
  for (const anchor of RUN_INVARIANTS_ANCHORS.filter((literal) => !normalize(runInvariants).includes(literal))) {
    failures.push(`map: RUN-INVARIANTS does not say «${anchor}» — restore the clause in its paragraph`);
  }
}

// (v4)
if (!normalize(paragraphOpenedBy(promptText, /^- ONE ROUTE TABLE\b/m) ?? '').includes('`map run`')) {
  failures.push('prompt: ONE ROUTE TABLE does not name `map run` among the commands never composed');
}

// (v5)
const commitFirst = mapHandoff === null ? null : paragraphOpenedBy(mapHandoff, /^COMMIT-FIRST\b/m);
if (commitFirst === null) {
  failures.push('dev: no COMMIT-FIRST paragraph in MAP-HANDOFF — a section described over uncommitted files would surface again after their commit');
} else {
  for (const anchor of COMMIT_FIRST_ANCHORS.filter((literal) => !normalize(commitFirst).includes(literal))) {
    failures.push(`dev: COMMIT-FIRST does not say «${anchor}» — restore the clause in its paragraph`);
  }
}
if (!(paragraphOpenedBy(devText, /^- HANDOFF-DECISION\b/m) ?? '').includes('COMMIT-FIRST')) {
  failures.push("dev: HANDOFF-DECISION does not name COMMIT-FIRST — the terminal's commit block is an exception it does not know");
}

// (v6)
const mapStepOne = normalize(sectionOf(mapText, /^### Step 1:/m) ?? '');
for (const span of DIFF_RULE_SPANS.filter((literal) => !mapStepOne.includes(literal))) {
  failures.push(`map: Step 1 does not say «${span}» — ${DIFF_RULE_REPAIR}`);
}
if (!mapStepOne.includes('`uncommitted_files`')) {
  failures.push("map: Step 1 does not say «`uncommitted_files`» — dev's MAP-HANDOFF replicates a diff rule its norm no longer states");
}
for (const [skill, text] of [['dev', devText], ['map', mapText]]) {
  if (normalize(text).includes(STALE_DIFF_RULE)) {
    failures.push(`${skill}: «${STALE_DIFF_RULE}» still stands — the diff rule counts the working tree now`);
  }
}
const UNTRACKED_LISTING = codeSpanOf(UNTRACKED_LISTING_LITERAL);
if (!devWorkGrant.includes(UNTRACKED_LISTING)) {
  failures.push(`dev: Permissions do not grant «${UNTRACKED_LISTING}» — MAP-HANDOFF would run a Bash call outside its carve-out`);
}
if (!devWorkGrant.includes(COMMIT_BLOCK_DIFF_STAT)) {
  failures.push(`dev: Permissions do not grant «${COMMIT_BLOCK_DIFF_STAT}» — COMMIT-FIRST's commit block would read its diff-stat outside a carve-out; restore it in the Edit / Write / Bash / Grep item`);
}
if (!normalize(listItemOpenedBy(mapText, /^- Bash: /m) ?? '').includes(UNTRACKED_LISTING)) {
  failures.push(`map: Permissions do not grant «${UNTRACKED_LISTING}» — UPDATE would run a Bash call outside its carve-out`);
}

// (v7)
const commitWait = paragraphOpenedBy(sectionOf(mapText, /^### Step 1:/m) ?? '', /^COMMIT-WAIT\b/m);
if (commitWait === null) {
  failures.push('map: no COMMIT-WAIT paragraph — a cluster with uncommitted files would be stamped with a HEAD that lacks them');
} else {
  for (const anchor of COMMIT_WAIT_ANCHORS.filter((literal) => !normalize(commitWait).includes(literal))) {
    failures.push(`map: COMMIT-WAIT does not say «${anchor}» — restore the clause in its paragraph`);
  }
}
if (!(sectionOf(mapText, /^## Output format\b/m) ?? '').includes(COMMIT_WAIT_COUNT)) {
  failures.push(`map: the finale template does not count «${COMMIT_WAIT_COUNT}»`);
}
if (!/^- COMMIT-WAIT\b/m.test(sectionOf(mapText, /^## Rules$/m) ?? '')) {
  failures.push('map: no `- COMMIT-WAIT` bullet in Rules');
}

// (v8)
const mapStepOneText = sectionOf(mapText, /^### Step 1:/m) ?? '';
const coveredSkipParagraph = paragraphOpenedBy(mapStepOneText, /^COVERED-SKIP:/m);
if (coveredSkipParagraph === null) {
  failures.push('map: no COVERED-SKIP paragraph at a line start in Step 1 — a covered cluster has no rule for when it is re-described');
} else {
  const coveredSkip = normalize(coveredSkipParagraph);
  for (const anchor of COVERED_SKIP_ANCHORS.filter((literal) => !coveredSkip.includes(literal))) {
    failures.push(`map: COVERED-SKIP does not say «${anchor}» — restore the clause: a covered cluster is re-described by the diff of its own section's commit`);
  }
  if (coveredSkip.includes(RETIRED_COVERED_SKIP_TEST)) {
    failures.push(`map: COVERED-SKIP still says «${RETIRED_COVERED_SKIP_TEST}» — remove it: with several commits that union re-describes a section untouched since its own commit`);
  }
}
const distinctCommitsItem = normalize(listItemOpenedBy(mapStepOneText, /^- several distinct commits\b/m) ?? '');
if (!distinctCommitsItem.includes(KEPT_COMMIT_LISTS)) {
  failures.push(`map: Step 1's several-commits item does not say «${KEPT_COMMIT_LISTS}» — COVERED-SKIP would point at lists the step no longer keeps`);
}

// (w) HEAD-LINT-RUN: plan runs the draft's lint criteria against HEAD before the review menu
const HEAD_LINT_RUN_START = /^\*\*HEAD-LINT-RUN\b/m;
const HEAD_LINT_RUN_ANCHORS = [
  'carry no problems',
  'red at HEAD by design',
  'never run here',
  'exactly as the gate will run it',
  'clean in the working tree',
  'no flag that rewrites files',
  'is taken before and after',
  'stops the skill',
  'leaves the criterion',
  'исправить старые замечания',
  'не проверено на HEAD',
  'never counted green',
];
const THIRD_CARVE_OUT_COUNT = 'THREE carve-outs';
const STALE_SECOND_CARVE_OUT_COUNT = /\bTWO carve-outs\b/;
const NO_REWRITING_FLAG = 'no flag that rewrites files';

// (w1)
const headLintRun = paragraphOpenedBy(sectionOf(planText, /^### Step 6\b/m) ?? '', HEAD_LINT_RUN_START);
if (headLintRun === null) {
  failures.push('plan: no **HEAD-LINT-RUN definition at a line start in Step 6 — a gate would inherit its files\' old offenses unseen');
} else {
  for (const anchor of HEAD_LINT_RUN_ANCHORS.filter((literal) => !normalize(headLintRun).includes(literal))) {
    failures.push(`plan: HEAD-LINT-RUN does not say «${anchor}» — restore the clause in its paragraph`);
  }
}

// (w2)
if (!planPermissions.includes('HEAD-LINT-RUN')) {
  failures.push('plan: Permissions grants no Bash carve-out for the HEAD-LINT-RUN — Step 6 could not run a criterion');
}
if (!planPermissions.includes(THIRD_CARVE_OUT_COUNT)) {
  failures.push(`plan: Permissions lost «${THIRD_CARVE_OUT_COUNT}» — the carve-out count no longer matches its list`);
}
if (STALE_SECOND_CARVE_OUT_COUNT.test(planPermissions)) {
  failures.push('plan: Permissions still counts «TWO carve-outs» — the HEAD-LINT-RUN is the third one');
}
if (!planPermissions.includes(NO_REWRITING_FLAG)) {
  failures.push(`plan: Permissions lost «${NO_REWRITING_FLAG}» — the third carve-out would allow a fixing run`);
}

// (w3)
if (!(sectionOf(planText, /^### SPEC-REVIEW-MENU\b/m) ?? '').includes('HEAD-LINT-RUN')) {
  failures.push('plan: SPEC-REVIEW-MENU carries no HEAD-LINT-RUN line — the review would not show what HEAD said');
}
if (!/^- HEAD-LINT-RUN\b/m.test(sectionOf(planText, /^## Rules$/m) ?? '')) {
  failures.push('plan: no `- HEAD-LINT-RUN` bullet in Rules');
}

// (x) ANCHORS-ONE-CALL: dev, map and plan read the map's anchors in one call and a body only where it is consumed
const ANCHORS_CALL = 'map_list { anchors: true }';
const ANCHORS_FORM = '{ anchors: true }';
const OVERVIEW_CALL = 'map_list {}';
const WHOLE_READ_CALL = 'map_list { id }';
const WHOLE_READ_FORM = '{ id }';
const ANCHOR_LIST_LITERALS = ['never split', 'whole element', 'never a miss'];
const MAP_LIST_PERMISSION = /^- `mcp__plugin_mneme_memory__map_list`:/m;
const mapStepZero = sectionOf(mapText, /^### Step 0\b/m) ?? '';
const domainsPick = listItemOpenedBy(planText, /^4\. DOMAINS-PICK\b/m);

// (x1) (x3) the one anchors call, and the calls it replaces
const ONE_CALL_AREAS = [
  { name: 'dev', area: 'MAP-HANDOFF', text: mapHandoff ?? '', replacedCalls: [OVERVIEW_CALL, WHOLE_READ_CALL] },
  { name: 'plan', area: 'DOMAINS-PICK', text: domainsPick ?? '', replacedCalls: [WHOLE_READ_CALL] },
];
for (const { name, area, text, replacedCalls } of ONE_CALL_AREAS) {
  const normalizedArea = normalize(text);
  if (!normalizedArea.includes(ANCHORS_CALL)) {
    failures.push(`${name}: ${area} does not call «${ANCHORS_CALL}» — every section's commit and anchors come from that one call`);
  }
  for (const call of replacedCalls.filter((literal) => normalizedArea.includes(literal))) {
    failures.push(`${name}: ${area} still calls «${call}» — the anchors call alone carries what it needs, and no section is read whole`);
  }
}

// (x2) map reads a section whole only where a cluster rewrites it
if (normalize(mapStepZero).includes(WHOLE_READ_CALL)) {
  failures.push(`map: Step 0 still calls «${WHOLE_READ_CALL}» — a section is read whole only when a cluster rewrites it`);
}
const WHOLE_READ_PLACES = [
  { area: 'COVERED-SKIP', text: paragraphOpenedBy(mapText, /^COVERED-SKIP:/m), loss: 'the spawn would get no previous version of the section it rewrites' },
  { area: 'the merge chip', text: listItemOpenedBy(mapText, /^- `3 — слить с <соседний домен>`/m), loss: "the merged draft would lack the stored neighbour's body and terms" },
];
for (const { area, text, loss } of WHOLE_READ_PLACES.filter((place) => !normalize(place.text ?? '').includes(WHOLE_READ_CALL))) {
  failures.push(`map: ${area} does not read the section with «${WHOLE_READ_CALL}» — ${loss}`);
}

// (x1) (x2) (x3) the map_list permission of each skill
const MAP_LIST_GRANTS = [
  { name: 'dev', text: devText, readsSectionsWhole: false },
  { name: 'map', text: mapText, readsSectionsWhole: true },
  { name: 'plan', text: planText, readsSectionsWhole: false },
];
for (const { name, text, readsSectionsWhole } of MAP_LIST_GRANTS) {
  const permission = normalize(listItemOpenedBy(sectionOf(text, /^## Permissions\b/m) ?? '', MAP_LIST_PERMISSION) ?? '');
  if (!permission.includes(ANCHORS_FORM)) {
    failures.push(`${name}: the map_list permission does not name «${ANCHORS_FORM}» — the skill would run a call its grant does not describe`);
  }
  if (!readsSectionsWhole && permission.includes(WHOLE_READ_FORM)) {
    failures.push(`${name}: the map_list permission still grants «${WHOLE_READ_FORM}» — the skill reads no section whole`);
  }
}
const domainsRule = normalize(listItemOpenedBy(sectionOf(planText, /^## Rules$/m) ?? '', /^- DOMAINS —/m) ?? '');
if (!domainsRule.includes(ANCHORS_FORM)) {
  failures.push(`plan: the DOMAINS rule does not name «${ANCHORS_FORM}» — Rules would describe another map read than Step 2`);
}
if (domainsRule.includes(WHOLE_READ_FORM)) {
  failures.push(`plan: the DOMAINS rule still names «${WHOLE_READ_FORM}» — Step 2 reads no candidate whole`);
}

// (x4) ANCHOR-LIST: map's norm and its replicas in dev and plan
const anchorListNorm = paragraphOpenedBy(mapStepZero, /^ANCHOR-LIST —/m);
if (anchorListNorm === null) {
  failures.push('map: no ANCHOR-LIST paragraph at a line start in Step 0 — the anchor list has no norm for dev and plan to replicate');
}
const ANCHOR_LIST_HOLDERS = [
  { name: 'map', area: 'ANCHOR-LIST', text: anchorListNorm },
  { name: 'dev', area: "MAP-HANDOFF's ANCHOR-LIST replica", text: mapHandoff },
  { name: 'plan', area: "DOMAINS-PICK's ANCHOR-LIST replica", text: domainsPick },
];
for (const { name, area, text } of ANCHOR_LIST_HOLDERS.filter((holder) => holder.text !== null)) {
  for (const literal of ANCHOR_LIST_LITERALS.filter((anchor) => !normalize(text).includes(anchor))) {
    failures.push(`${name}: ${area} does not say «${literal}» — an anchor whose path holds «, » would be read apart from map's rule`);
  }
}
if (!/^- ANCHOR-LIST\b/m.test(sectionOf(mapText, /^## Rules$/m) ?? '')) {
  failures.push('map: no `- ANCHOR-LIST` bullet in Rules');
}

// (y) RUN-SPEC-HANDOFF: the run's spec and phases come from the engine, never from the corpus files
const SPEC_FRAME_ANCHORS = ['workflow_spec { run_id }', 'EVERY `execute_step`', 'the `knowledge:` block', '`knowledge: not recorded', 'engine debt'];
const RUN_SOURCE_AREAS = [
  { area: 'SLUG-RESOLVE', heading: /^### SLUG-RESOLVE\b/m, anchors: ['workflow_spec { spec_slug }', 'workflow_spec {}', 'spec none'] },
  { area: 'Start path', heading: /^### Start path\b/m, anchors: ['pass phases or spec_slug, not both', 'NOTICE: an unfinished workflow run already exists'] },
];
const WORKFLOW_SPEC_PERMISSION = /^- `mcp__plugin_mneme_memory__workflow_spec`:/m;
const RUN_BASE_DIFF = 'git diff --name-only <base> HEAD';
const RESUME_SPEC_ANCHORS = ['workflow_spec { run_id }', 'deps none'];
const RETIRED_FOLDER_LINE = 'папка фаз не определена';
const CORPUS_MARKERS = ['<corpus>', '~/.mneme', '.mneme.json', 'MNEME_CORPUS_NAME'];
const ENGINE_SPEC_READERS = [
  { name: 'dev', text: devText },
  { name: 'map', text: mapText },
  { name: 'resume', text: resumeText },
  { name: 'diary', text: diaryText },
];
const SPEC_LINE_SHAPE = 'spec <slug>|none|not recorded';
const SPEC_LINE_NAME = 'spec line';
const missingAnchors = (text, anchors) => anchors.filter((anchor) => !normalize(text ?? '').includes(anchor));

// (y1) SPEC-FRAME
const specFrame = sectionOf(devText, /^### SPEC-FRAME\b/m);
if (specFrame === null) {
  failures.push("dev: no `### SPEC-FRAME` section — the run's Knowledge would reach no phase");
} else {
  for (const anchor of missingAnchors(specFrame, SPEC_FRAME_ANCHORS)) {
    failures.push(`dev: SPEC-FRAME does not say «${anchor}» — restore the clause in its section`);
  }
}
if (!(sectionOf(devText, /^### execute_step branch\b/m) ?? '').includes('SPEC-FRAME')) {
  failures.push('dev: the execute_step branch does not name SPEC-FRAME — the work would start without the frame');
}
if (!/^- SPEC-FRAME\b/m.test(sectionOf(devText, /^## Rules$/m) ?? '')) {
  failures.push('dev: no `- SPEC-FRAME` bullet in Rules');
}

// (y2) the run's source: a slug read through the engine, its refusals relayed
for (const { area, heading, anchors } of RUN_SOURCE_AREAS) {
  for (const anchor of missingAnchors(sectionOf(devText, heading), anchors)) {
    failures.push(`dev: ${area} does not say «${anchor}» — the run's source would no longer come from the engine`);
  }
}

// (y3) dev's grants of the spec reads
if (!WORKFLOW_SPEC_PERMISSION.test(devPermissions)) {
  failures.push('dev: Permissions carry no `mcp__plugin_mneme_memory__workflow_spec` bullet — the grant would have no place and form');
}
if (!devWorkGrant.includes(RUN_BASE_DIFF)) {
  failures.push(`dev: the Bash permission does not grant «${RUN_BASE_DIFF}» — COMMIT-FIRST would run a call its grant does not describe`);
}

// (y4) resume's graph from the run's spec
for (const anchor of missingAnchors(sectionOf(resumeText, /^### Step 4\b/m), RESUME_SPEC_ANCHORS)) {
  failures.push(`resume: Step 4 does not say «${anchor}» — the graph would not come from the run's spec`);
}
if (resumeText.includes(RETIRED_FOLDER_LINE)) {
  failures.push(`resume: text still says «${RETIRED_FOLDER_LINE}» — the graph comes from the run's spec, never from a phase folder`);
}

// (y5) no corpus path in the skills that read the run's spec
for (const { name, text } of ENGINE_SPEC_READERS) {
  for (const marker of CORPUS_MARKERS.filter((candidate) => text.includes(candidate))) {
    failures.push(`${name}: text names «${marker}» — the engine owns the corpus, and no skill computes its path`);
  }
}

// (y6) diary names the run's spec
if (!normalize(sectionOf(diaryText, /^### Step 1\b/m) ?? '').includes(SPEC_LINE_SHAPE)) {
  failures.push(`diary: Step 1 does not show the spec line «${SPEC_LINE_SHAPE}» — the run form's facts would miss the run's spec`);
}
if (!normalize(listItemOpenedBy(diaryText, /^- \*\*Зачем:\*\*/m) ?? '').includes(SPEC_LINE_NAME)) {
  failures.push(`diary: «Зачем» does not name the run's spec by its «${SPEC_LINE_NAME}»`);
}

// (z) the control-states item of the etalon acceptance, in the owner and in its replica
const CONTROL_STATES_ITEM = 'the control states: focus-visible and disabled on every interactive element, its target at least 24×24 CSS px';
const occurrencesOf = (literal, text) => normalize(text ?? '').split(literal).length - 1;
const controlStatesCarriers = [
  {
    name: 'design',
    item: 'the `- ETALON-ACCEPTANCE —` bullet',
    text: listItemOpenedBy(skillText('design'), /^- ETALON-ACCEPTANCE —/m),
    repair: 'put the item back into that bullet, where the acceptance checklist is defined',
  },
  {
    name: 'plan',
    item: 'the `**ETALON-ACCEPTANCE-RULE` paragraph',
    text: paragraphOpenedBy(planText, /^\*\*ETALON-ACCEPTANCE-RULE\b/m),
    repair: 'copy the item from design\'s ETALON-ACCEPTANCE word for word, or generated specs accept a page without its control states',
  },
];
for (const { name, item, text, repair } of controlStatesCarriers) {
  const count = occurrencesOf(CONTROL_STATES_ITEM, text);
  if (count !== 1) {
    failures.push(`${name}: ${item} carries «${CONTROL_STATES_ITEM}» ${count} times, expected exactly once — ${repair}`);
  }
}

// (aa) the last phase's notes curated on RUN COMPLETE, before the commit and the map
const TERMINAL_CURATION_ANCHORS = [
  'Harvested <N> artifact(s)',
  'Harvested 0 artifact(s)',
  'no harvest line reads as N = 0',
  '`staging_list` shows the whole staging queue',
  '`### BOUNDARY-CURATION` as it stands',
  '`### MAP-HANDOFF` does not run in the first response',
  'runs in the response that closes the notes question',
  'on `4 — дальше` the notes stay queued',
  'is the commit block of COMMIT-TURN-SPLIT',
  'a response that still asks about a note runs no `### MAP-HANDOFF`',
  'the response ends on the report',
];
const TERMINAL_HEAD_LINE =
  'Прогон завершён: фаза <phase_id> положила в staging <N> заметок, всего в очереди <Q> — строки file:line сейчас свежие.';

const terminalCuration = sectionOf(devText, /^### TERMINAL-CURATION\b/m);
if (terminalCuration === null) {
  failures.push("dev: no `### TERMINAL-CURATION` section — the last phase's notes would wait for the next run's boundary");
} else {
  for (const anchor of TERMINAL_CURATION_ANCHORS.filter((literal) => !normalize(terminalCuration).includes(literal))) {
    failures.push(`dev: TERMINAL-CURATION does not say «${anchor}» — restore the clause in its section`);
  }
}

const runCompleteItem = listItemOpenedBy(devText, /^- `RUN COMPLETE`/m) ?? '';
const curationAt = runCompleteItem.indexOf('TERMINAL-CURATION');
const mapHandoffAt = runCompleteItem.indexOf('MAP-HANDOFF');
if (curationAt === -1) {
  failures.push("dev: the RUN COMPLETE terminal does not name TERMINAL-CURATION — the last phase's notes would wait for the next run");
} else if (mapHandoffAt !== -1 && mapHandoffAt < curationAt) {
  failures.push('dev: the RUN COMPLETE terminal names MAP-HANDOFF before TERMINAL-CURATION — the commit and the map would come before the notes');
}

const terminalCurationGrants = [
  { tool: 'staging_list / staging_resolve', opening: /^- `staging_list` \/ `staging_resolve`:/m },
  { tool: 'notes_list', opening: /^- `notes_list`:/m },
];
for (const { tool, opening } of terminalCurationGrants) {
  if (!(listItemOpenedBy(devPermissions, opening) ?? '').includes('TERMINAL-CURATION')) {
    failures.push(`dev: Permissions do not grant ${tool} to TERMINAL-CURATION — the terminal could not show or resolve the queue`);
  }
}

if (!(listItemOpenedBy(devText, /^- HANDOFF-DECISION\b/m) ?? '').includes('TERMINAL-CURATION')) {
  failures.push('dev: HANDOFF-DECISION does not except the TERMINAL-CURATION menu of RUN COMPLETE — it exempts every terminal');
}

if (!/^- TERMINAL-CURATION\b/m.test(devRules)) {
  failures.push('dev: no `- TERMINAL-CURATION` bullet in Rules');
}
if (!(listItemOpenedBy(devRules, /^- OUTPUT-GRAMMAR\b/m) ?? '').includes('TERMINAL-CURATION')) {
  failures.push('dev: the OUTPUT-GRAMMAR bullet in Rules does not except TERMINAL-CURATION — it exempts every terminal');
}

const terminalHead = paragraphOpenedBy(sectionOf(devText, /^### Dev templates\b/m) ?? '', /^TERMINAL-HEAD —/m);
if (!normalize(terminalHead ?? '').includes(TERMINAL_HEAD_LINE)) {
  failures.push(`dev: the TERMINAL-HEAD paragraph of the templates does not carry «${TERMINAL_HEAD_LINE}» — the terminal queue would open with the boundary's head`);
}

// (ab) the map's dependencies named by map section ids, a draft naming any other id kept from the menu
const DEPENDENCY_IDS_INPUT = "the ids of every cluster of this pass and the lines of Step 0's `map_list { anchors: true }` answer";
const DEPENDENCY_IDS_SHAPE_CLAUSES = [
  {
    anchor: 'named by the id of the map section that covers the file taken — one of its anchors is that file or a directory above it, read whole (ANCHOR-LIST over the Step 0 lines) — and by the id of a cluster of this pass only where no section covers it',
    loss: "the describer would name a graph cluster's id where a map section's id belongs",
  },
  {
    anchor: 'every bullet opens with that id in a code span',
    loss: 'VALIDATE would find no id to compare in a bullet',
  },
  {
    anchor: 'a file that neither a section nor a cluster of this pass covers goes to `## Открытые вопросы`',
    loss: 'a dependency nobody can name would be written under `## Зависимости` with a made-up id',
  },
];
const DEPENDENCY_IDS_VALIDATION = 'the first code span of every bullet under `## Зависимости` is a section id of the Step 0 lines or the id of a cluster of this pass';
const DEPENDENCY_SKIP = 'черновик не прошёл проверку зависимостей';
const RETIRED_DEPENDENCY_RULE = 'the other clusters by their ids';

const mapStepTwo = sectionOf(mapText, /^### Step 2:/m) ?? '';
if (!normalize(listItemOpenedBy(mapStepTwo, /^2\. INPUT:/m) ?? '').includes(DEPENDENCY_IDS_INPUT)) {
  failures.push(`map: the spawn INPUT does not carry «${DEPENDENCY_IDS_INPUT}» — the describer could not tell a section's id from a cluster's`);
}
const mapShape = normalize(listItemOpenedBy(mapStepTwo, /^3\. SHAPE\b/m) ?? '');
for (const { anchor, loss } of DEPENDENCY_IDS_SHAPE_CLAUSES.filter((clause) => !mapShape.includes(clause.anchor))) {
  failures.push(`map: the SHAPE item does not say «${anchor}» — ${loss}; restore the DEPENDENCY-IDS clause in that item`);
}
if (normalize(mapText).includes(RETIRED_DEPENDENCY_RULE)) {
  failures.push(`map: text still says «${RETIRED_DEPENDENCY_RULE}» — the retired rule makes describers name graph clusters; DEPENDENCY-IDS replaces it`);
}
const mapValidation = normalize(paragraphOpenedBy(mapStepTwo, /^The main agent VALIDATES\b/m) ?? '');
if (!mapValidation.includes(DEPENDENCY_IDS_VALIDATION)) {
  failures.push(`map: VALIDATE does not check that «${DEPENDENCY_IDS_VALIDATION}» — a cluster's id would reach the menu`);
}
if (!mapValidation.includes(DEPENDENCY_SKIP)) {
  failures.push(`map: VALIDATE does not skip a second miss as «${DEPENDENCY_SKIP}» — a draft with a wrong id would be offered or renamed by hand`);
}
const mapFinaleCounts = normalize(listItemOpenedBy(sectionOf(mapText, /^### Step 5:/m) ?? '', /^2\. The counts:/m) ?? '');
if (!mapFinaleCounts.includes(DEPENDENCY_SKIP)) {
  failures.push(`map: the finale's counts do not name the clusters skipped as «${DEPENDENCY_SKIP}» — the skip would go unreported`);
}
if (!/^- DEPENDENCY-IDS\b/m.test(sectionOf(mapText, /^## Rules$/m) ?? '')) {
  failures.push('map: no `- DEPENDENCY-IDS` bullet in Rules');
}

// (ac) a re-described map section keeps its stored anchors and terms, a draft that lost a live anchor kept from the menu
const STORED_SECTION_INPUT = 'its body, its anchors and its terms';
const STORED_ANCHORS_LIMITS = [
  {
    anchor: 'anchors start from the stored anchors',
    loss: "the describer would start from the graph's seed directories and drop the stored key files",
  },
  {
    anchor: 'a stored anchor leaves only when its path no longer exists',
    loss: "a live stored anchor could be dropped at the describer's will",
  },
  {
    anchor: 'the stored key files count toward the 5',
    loss: 'every update could add five more key files',
  },
  {
    anchor: 'terms start from the stored terms, then the names the reading surfaced, at most 24 in that order',
    loss: "the describer would start from the graph's draft terms and swap the stored ones away",
  },
];
const STORED_ANCHORS_SKIP = 'черновик потерял якоря раздела';
const STORED_ANCHORS_VALIDATION = [
  {
    anchor: "every stored anchor whose path still exists — the main agent Reads its path — stands among the draft's anchors",
    loss: 'a draft that lost a stored anchor would reach the menu',
  },
  {
    anchor: 'A stored anchor is dead only when Read answers that its path does not exist',
    loss: 'any error of Read could drop a live anchor from the check',
  },
  {
    anchor: 'any other answer, an error that names a directory (EISDIR) included, means the path exists',
    loss: 'a directory anchor, which Read answers with EISDIR, could be taken for dead and leave the check',
  },
  {
    anchor: 'the objection naming the anchors it lost',
    loss: 'the re-spawned describer would not learn what it dropped',
  },
  {
    anchor: `«${STORED_ANCHORS_SKIP}» and the cluster is skipped`,
    loss: 'a second loss would be offered or patched',
  },
  {
    anchor: 'a lost anchor is never put back by hand',
    loss: 'the main agent would patch a draft nobody re-read',
  },
];
const STORED_ANCHOR_READ = 'the path of a stored anchor only to learn whether that path still exists';
const STORED_ANCHORS_RULE_WORD = 'a stored anchor leaves only with its path';

if (!normalize(listItemOpenedBy(mapStepTwo, /^2\. INPUT:/m) ?? '').includes(STORED_SECTION_INPUT)) {
  failures.push(`map: the spawn INPUT does not hand over «${STORED_SECTION_INPUT}» of the stored section — the describer would rebuild them from the graph's draft`);
}
const mapLimits = normalize(listItemOpenedBy(mapStepTwo, /^4\. LIMITS:/m) ?? '');
for (const { anchor, loss } of STORED_ANCHORS_LIMITS.filter((clause) => !mapLimits.includes(clause.anchor))) {
  failures.push(`map: the LIMITS item does not say «${anchor}» — ${loss}; restore the STORED-ANCHORS clause in that item`);
}
for (const { anchor, loss } of STORED_ANCHORS_VALIDATION.filter((clause) => !mapValidation.includes(clause.anchor))) {
  failures.push(`map: VALIDATE does not say «${anchor}» — ${loss}; restore the STORED-ANCHORS clause in that paragraph`);
}
if (!mapFinaleCounts.includes(STORED_ANCHORS_SKIP)) {
  failures.push(`map: the finale's counts do not name the clusters skipped as «${STORED_ANCHORS_SKIP}» — the skip would go unreported`);
}
const mapReadPermission = normalize(listItemOpenedBy(sectionOf(mapText, /^## Permissions\b/m) ?? '', /^- Read \/ Grep:/m) ?? '');
if (!mapReadPermission.includes(STORED_ANCHOR_READ)) {
  failures.push(`map: the Read permission does not grant «${STORED_ANCHOR_READ}» — VALIDATE could not tell a live stored anchor from a dead one`);
}
const storedAnchorsRule = listItemOpenedBy(sectionOf(mapText, /^## Rules$/m) ?? '', /^- STORED-ANCHORS\b/m);
if (storedAnchorsRule === null) {
  failures.push('map: no `- STORED-ANCHORS` bullet in Rules');
} else if (!normalize(storedAnchorsRule).includes(STORED_ANCHORS_RULE_WORD)) {
  failures.push(`map: the \`- STORED-ANCHORS\` bullet in Rules does not say «${STORED_ANCHORS_RULE_WORD}» — the summary would contradict LIMITS and let a live directory anchor leave; repeat the LIMITS word in the bullet`);
}

// (ad) a re-migration replaces the phase folder in one pass and stops only for the runs that hold the spec
const migrateText = skillText('migrate');
const migrateStepTwo = sectionOf(migrateText, /^### Step 2\b/m) ?? '';
const planStepSeven = sectionOf(planText, /^### Step 7\b/m) ?? '';
const fixAutomigrate = sectionOf(fixText, /^### FIX-AUTOMIGRATE\b/m) ?? '';
const HOLDER_EXIT_ITEM = /^- HOLDER-EXIT —/m;
const fencedBlockAfter = (text, opening) => {
  const start = text.search(opening);
  if (start === -1) return null;
  const fenceStart = text.indexOf('\n```', start);
  const fenceEnd = fenceStart === -1 ? -1 : text.indexOf('\n```', fenceStart + 4);
  return fenceEnd === -1 ? null : text.slice(fenceStart, fenceEnd);
};
const firstDifferenceOf = (replica, owner) => {
  const replicaWords = normalize(replica).trim().split(' ');
  const ownerWords = normalize(owner).trim().split(' ');
  const index = replicaWords.findIndex((word, position) => word !== ownerWords[position]);
  const position = index === -1 ? replicaWords.length : index;
  return `«${replicaWords.slice(position, position + 6).join(' ')}» where migrate says «${ownerWords.slice(position, position + 6).join(' ')}»`;
};

const HOLDER_EXIT_CLAUSES = [
  { anchor: 'the dry-run ends on `apply would REFUSE`', loss: 'the stop would have no trigger the engine prints' },
  { anchor: 'STOP before the apply', loss: 'the apply would run into the refusal' },
  { anchor: 'the block `Unfinished runs holding this spec:` verbatim', loss: 'the user would choose without seeing the holding runs' },
  { anchor: 'a DECISION over the FIRST run of the block, one run per menu', loss: 'one digit could finish or abandon several runs' },
  { anchor: '`1 — довести прогон <id> (ветка <b>): выдать команду`', loss: 'finishing the holding run would not be offered' },
  {
    anchor: 'prints `git checkout <b>`, `/mneme:dev` and `/mneme:migrate <путь>` as one fenced block',
    loss: "the user would not get the commands that finish the run on its branch and migrate again",
  },
  { anchor: '`2 — отменить прогон <id>`', loss: 'abandoning the holding run would not be offered' },
  { anchor: 'only on that digit and only for that run', loss: 'workflow_abandon could be called without the digit or on another run' },
  { anchor: 'then the dry-run again', loss: 'the replacement would be applied without a fresh plan' },
  { anchor: '`3 — отказаться от миграции` writes nothing more', loss: 'declining would not be offered, or would still write' },
  { anchor: 'is information: it never stops the pass and gets no chip', loss: 'an orphan, which holds nothing, could stop the pass or be abandoned' },
  { anchor: 'goes back to the dry-run once', loss: 'a refused apply would be retried blindly or not at all' },
];
const migrateHolderExit = listItemOpenedBy(migrateStepTwo, HOLDER_EXIT_ITEM);
if (migrateHolderExit === null) {
  failures.push('migrate: no `- HOLDER-EXIT —` item in Step 2 — a refused replacement would have no way out; restore the item in Step 2');
} else {
  for (const { anchor, loss } of HOLDER_EXIT_CLAUSES.filter((clause) => !normalize(migrateHolderExit).includes(clause.anchor))) {
    failures.push(`migrate: the HOLDER-EXIT item of Step 2 does not say «${anchor}» — ${loss}; restore the clause in that item`);
  }
  const HOLDER_EXIT_REPLICAS = [
    { name: 'plan', area: '### Step 7', section: planStepSeven },
    { name: 'fix', area: '### FIX-AUTOMIGRATE', section: fixAutomigrate },
  ];
  for (const { name, area, section } of HOLDER_EXIT_REPLICAS) {
    const replica = listItemOpenedBy(section, HOLDER_EXIT_ITEM);
    if (replica === null) {
      failures.push(`${name}: no \`- HOLDER-EXIT —\` item in ${area} — copy migrate's Step 2 item there byte for byte`);
    } else if (normalize(replica).trim() !== normalize(migrateHolderExit).trim()) {
      failures.push(`${name}: the HOLDER-EXIT item of ${area} differs from migrate's Step 2 item at ${firstDifferenceOf(replica, migrateHolderExit)} — copy migrate's item byte for byte`);
    }
  }
}

const HAPPY_PATH_CLAUSES = ['does not end on `apply would REFUSE`', 'a replacement included'];
const HAPPY_PATH_AREAS = [
  { name: 'migrate', area: 'the first item of Step 2', text: listItemOpenedBy(migrateStepTwo, /^- /m) },
  { name: 'plan', area: 'the opening paragraph of Step 7', text: paragraphOpenedBy(planStepSeven, /^Immediately after the spec file is written\b/m) },
  { name: 'fix', area: 'the FIX-AUTOMIGRATE paragraph', text: paragraphOpenedBy(fixAutomigrate, /^Immediately after the Write\b/m) },
];
for (const { name, area, text } of HAPPY_PATH_AREAS) {
  for (const clause of HAPPY_PATH_CLAUSES.filter((anchor) => !normalize(text ?? '').includes(anchor))) {
    failures.push(`${name}: ${area} does not say «${clause}» — a replacement would stop for a confirmation the engine no longer needs; restore the happy-path clause there`);
  }
}

const COUNTS_TEMPLATE_LINE = 'create: <N> · identical: <M> · replace: <R> · drop: <D>';
const COUNTS_LINE = 'create: N · identical: M · replace: R · drop: D';
const SAVED_FOLDER_LINE = 'The previous folder is kept at <corpus>/workflow-replaced/';
const FINALE_TEMPLATES = [
  { name: 'migrate', area: 'the GRAPH-MAP template', text: fencedBlockAfter(migrateText, /^## GRAPH-MAP\b/m) },
  { name: 'plan', area: 'the finale map template', text: fencedBlockAfter(planText, /^### The finale map \(Step 7\)/m) },
  { name: 'fix', area: 'the Финал-карта template', text: fencedBlockAfter(fixText, /^\*\*Финал-карта\*\*/m) },
];
for (const { name, area, text } of FINALE_TEMPLATES) {
  if (!(text ?? '').includes(COUNTS_TEMPLATE_LINE)) {
    failures.push(`${name}: ${area} does not carry «${COUNTS_TEMPLATE_LINE}» — the four actions of the dry-run would not all be counted; restore the counts line`);
  }
  if (!(text ?? '').includes(SAVED_FOLDER_LINE)) {
    failures.push(`${name}: ${area} does not carry «${SAVED_FOLDER_LINE}» — the finale would hide where the replaced folder went; restore the saved-folder line`);
  }
}
const COUNTS_LINE_AREAS = [
  { name: 'migrate', area: 'the Output format', text: sectionOf(migrateText, /^## Output format\b/m) },
  { name: 'dev', area: 'the VERDICT item of OUTPUT-GRAMMAR', text: listItemOpenedBy(devText, /^- \*\*VERDICT\*\* —/m) },
];
for (const { name, area, text } of COUNTS_LINE_AREAS.filter((place) => !normalize(place.text ?? '').includes(COUNTS_LINE))) {
  failures.push(`${name}: ${area} does not carry «${COUNTS_LINE}» — the counts line would differ between skills; restore it`);
}

const ABANDON_PERMISSION = "ONLY in HOLDER-EXIT, on the user's digit, for the one run its menu names";
for (const [name, text] of [['migrate', migrateText], ['plan', planText], ['fix', fixText]]) {
  const permission = listItemOpenedBy(sectionOf(text, /^## Permissions\b/m) ?? '', /^- `mcp__plugin_mneme_memory__workflow_abandon`:/m);
  if (!normalize(permission ?? '').includes(ABANDON_PERMISSION)) {
    failures.push(`${name}: the Permissions item of workflow_abandon does not say «${ABANDON_PERMISSION}» — a run could be abandoned without the user's digit; restore the item`);
  }
}

const HOLDER_EXIT_RULE_WORD = 'ends on `apply would REFUSE`';
const HOLDER_EXIT_RULES = [
  { name: 'migrate', bullet: '- HOLDER-EXIT', text: migrateText, opening: HOLDER_EXIT_ITEM },
  { name: 'plan', bullet: '- PLAN-AUTOMIGRATE FAIL-FAST', text: planText, opening: /^- PLAN-AUTOMIGRATE FAIL-FAST\b/m },
  { name: 'fix', bullet: '- FIX-AUTOMIGRATE', text: fixText, opening: /^- FIX-AUTOMIGRATE\b/m },
];
for (const { name, bullet, text, opening } of HOLDER_EXIT_RULES) {
  const rule = listItemOpenedBy(sectionOf(text, /^## Rules\b/m) ?? '', opening);
  if (!normalize(rule ?? '').includes(HOLDER_EXIT_RULE_WORD)) {
    failures.push(`${name}: the \`${bullet}\` bullet in Rules does not say «${HOLDER_EXIT_RULE_WORD}» — the summary would lose the HOLDER-EXIT trigger; repeat it in the bullet`);
  }
}

const RETIRED_CONFLICT_MARKERS = [
  { pattern: /conflict: <K>/iu, marker: 'conflict: <K>' },
  { pattern: /\bconflict: K\b/iu, marker: 'conflict: K' },
  { pattern: /снести подпапку/iu, marker: 'снести подпапку' },
];
for (const name of skillDirectories) {
  for (const { marker } of RETIRED_CONFLICT_MARKERS.filter((retired) => retired.pattern.test(skillText(name)))) {
    failures.push(`${name}: carries the retired «${marker}» — the engine no longer refuses a changed spec with conflict; drop it`);
  }
}

const SLUG_ADVICE_CLAUSES = ['A migrated phase file carries no Knowledge', 'prefer the slug', 'workflow-replaced/<slug>/<stamp>/'];
const fullPathsItem = normalize(listItemOpenedBy(sectionOf(devText, /^### SLUG-RESOLVE\b/m) ?? '', /^- \*\*full paths stay VALID\*\*/m) ?? '');
for (const clause of SLUG_ADVICE_CLAUSES.filter((anchor) => !fullPathsItem.includes(anchor))) {
  failures.push(`dev: the full-paths item of SLUG-RESOLVE does not say «${clause}» — a path run would look as good as a slug run; restore the slug advice`);
}
const READY_COMMANDS_SLUG = 'the map prints the slug form instead';
const readyCommands = normalize(listItemOpenedBy(sectionOf(migrateText, /^## GRAPH-MAP\b/m) ?? '', /^- \*\*Готовые команды\*\*/m) ?? '');
if (!readyCommands.includes(READY_COMMANDS_SLUG)) {
  failures.push(`migrate: the Готовые команды item of GRAPH-MAP does not say «${READY_COMMANDS_SLUG}» — the map would copy the engine's path command, which carries no Knowledge; restore the slug-form clause in that item`);
}

// (ae) RUN ESCALATED triaged in the same response toward a new run, a phase HEAD already satisfies submitted with no edits
const escalationTriage = sectionOf(devText, /^### ESCALATION-TRIAGE\b/m);
const ESCALATION_TRIAGE_AREAS = [
  {
    area: 'the opening paragraph',
    read: paragraphOpenedBy,
    opening: /^Runs in the response that carries\b/m,
    clauses: [
      { anchor: '`<r>` is always `retry_budget_exhausted` and names no cause', loss: 'the cause would be looked for in the terminal line, which never carries one' },
      { anchor: '`Gate verdict for <p>/<s> (attempt N): FAIL` section of that same response and nowhere later', loss: 'the triage would not read the one place the cause stands' },
      { anchor: 'so a later session has no triage', loss: 'a later session would wait for a verdict the engine no longer gives' },
    ],
  },
  {
    area: 'item 1 THE RED LINES',
    read: listItemOpenedBy,
    opening: /^1\. THE RED LINES\b/m,
    clauses: [
      {
        anchor: '`workflow_spec { run_id }` call maps it to the `- executable: <command> — <description>` line',
        loss: 'a red line names only the description, so the command behind it would be guessed',
      },
    ],
  },
  {
    area: 'item 2 THE CLASS',
    read: listItemOpenedBy,
    opening: /^2\. THE CLASS\b/m,
    clauses: [
      { anchor: 'a timeout and an agent-judged FAIL are `работа фазы`', loss: "a timeout or a reviewer's fail could be sent to /mneme:fix or edited out of the spec" },
      { anchor: 'takes the first class below that fits it, in this order', loss: 'one red line could take two classes' },
      { anchor: '- `критерий` — the output tail', loss: 'a wrong criterion would have no class and no correction' },
      { anchor: 'shows the state the description asks for while the exit is red', loss: 'a criterion would be called wrong without the evidence that the state is right' },
      { anchor: "- `вне фазы` — the red lies outside the run's paths, which are COMMIT-FIRST's", loss: 'a red check the phase did not touch would have no class and no fix line' },
      { anchor: '`git diff --name-only <base> HEAD`', loss: 'what the run committed in past sessions would read as outside the run' },
      { anchor: "every failing path it names is outside the run's paths", loss: 'a red line naming one path of the run could still be sent outside it' },
      { anchor: 'a criterion whose output names no path never takes this class', loss: 'a check whose output names only its own script would read as outside the run' },
      { anchor: '- `работа фазы` — every other red line', loss: 'a red line no other class fits would stay unclassed' },
    ],
  },
  {
    area: 'item 3 THE MENU',
    read: listItemOpenedBy,
    opening: /^3\. THE MENU\b/m,
    clauses: [
      { anchor: 'A criterion is open until a chip settles it', loss: 'the triage would not know which criteria still wait for a choice' },
      { anchor: 'One chip per class that still holds an open criterion, `работа фазы` aside, and the new run last', loss: 'the menu would offer chips for nothing or put the new run first' },
      { anchor: "`проверить на HEAD: <описание>` for `вне фазы` when the class's first open criterion is by text", loss: 'the HEAD check would be offered for a test' },
      { anchor: 'output name are clean in the working tree', loss: 'the HEAD check would be offered over dirty paths, which are not what HEAD holds' },
      { anchor: '`выдать строку /mneme:fix: <описание>` for `вне фазы` otherwise', loss: 'a red line outside the run that cannot be checked would get no fix line' },
      { anchor: '`поправить критерий: <описание>` for `критерий`', loss: 'a wrong criterion would get no correction' },
      { anchor: 'and `новый прогон <slug>` always', loss: 'the menu would have no way to the new run' },
      { anchor: 'Every chip but the new run works on one criterion and renders the triage again', loss: 'one chip would end the triage and leave a second red criterion unanswered' },
      { anchor: 'there is nothing to choose: no menu renders', loss: 'a menu would render with the new run as its only chip' },
      { anchor: 'the class that would turn the new run red again', loss: 'the recommendation would lose its reason' },
      { anchor: 'No menu payload rides these choices', loss: 'a call could be stamped for a choice no engine call meets' },
    ],
  },
  {
    area: 'the `проверить на HEAD` chip bullet',
    read: listItemOpenedBy,
    opening: /^- `проверить на HEAD: <описание>` →/m,
    clauses: [
      { anchor: '→ ESCALATION-RUN of its command, the result as DATA', loss: 'the HEAD check would run some other way than the gate, or be reported as a verdict' },
      { anchor: 'its symptom «на HEAD тоже красный»', loss: 'the fix line would not say that HEAD is red too' },
      { anchor: 'Green → the criterion moves to `работа фазы`', loss: 'a check green at HEAD would still be sent to /mneme:fix' },
    ],
  },
  {
    area: 'the `выдать строку /mneme:fix` chip bullet',
    read: listItemOpenedBy,
    opening: /^- `выдать строку \/mneme:fix: <описание>` →/m,
    clauses: [
      { anchor: 'whose symptom carries «не проверено на HEAD: <причина>»', loss: 'an unchecked red line would read as checked at HEAD' },
      { anchor: 'a criterion not by text, or a dirty path', loss: 'the reason the HEAD check was not run would be lost' },
    ],
  },
  {
    area: 'the `поправить критерий` chip bullet',
    read: listItemOpenedBy,
    opening: /^- `поправить критерий: <описание>` →/m,
    clauses: [
      { anchor: '«не проверено: не по тексту — проверит гейт нового прогона»', loss: 'a corrected test would read as checked' },
      { anchor: '`1 — записать правку в <путь>`, `2 — другая правка`, `3 — отказаться`', loss: 'the correction would be written without its own digit' },
      { anchor: 'Digit `1` → ONE Edit of that spec', loss: 'the correction could take several edits or touch another file' },
      { anchor: "the command line inside the criterion's fence and the description line under it, nothing else", loss: 'the edit could reach beyond the criterion it corrects' },
      { anchor: "the edited spec joins the run's paths", loss: 'the edited spec would stay out of the commit before the new run' },
      { anchor: "the new run's block takes `/mneme:migrate <путь>`", loss: 'the new run would start from the phase files the correction never reached' },
      { anchor: 'Digit `3` → the criterion stays open, and the triage renders again', loss: 'declining a correction would end the triage' },
    ],
  },
  {
    area: 'the `новый прогон` chip bullet',
    read: listItemOpenedBy,
    opening: /^- `новый прогон <slug>` →/m,
    clauses: [
      { anchor: "→ THE COMMIT, then the new run's block", loss: 'the new run could start over uncommitted work' },
      { anchor: 'every criterion still open outside `работа фазы`', loss: "the phase's own work would be listed as unsettled" },
      { anchor: 'is listed under it as «не решено: <описание>»', loss: 'a criterion left open would vanish from the hand-over' },
    ],
  },
  {
    area: "the new run's block paragraph",
    read: paragraphOpenedBy,
    opening: /^The new run's block is ONE fenced block\b/m,
    clauses: [
      { anchor: 'in this order: every `/mneme:fix "<симптом>"` line the triage took', loss: 'the fix lines would not open the block' },
      { anchor: '`/mneme:migrate <путь>` when a criterion was edited', loss: 'an edited criterion would not reach the phase files' },
      { anchor: 'and `/mneme:dev <slug>` last', loss: 'the new run could start before the fixes and the migration' },
      { anchor: 'each line runs after the one above it finishes, a fix run on its `RUN COMPLETE`', loss: 'the lines could be run together' },
      { anchor: '«готовые фазы сдаются без правок — DONE-AT-HEAD»', loss: 'the new run would rework the phases the escalated run committed' },
      { anchor: '«хвост domains прогона не восстановить', loss: 'a lost domains tail would go unmentioned' },
      { anchor: "The symptom follows fix's template", loss: 'the fix line would not take the form /mneme:fix reads' },
      { anchor: '<хвост вывода дословно, строки через « / »>', loss: 'the output tail would break the fix line over several lines' },
      { anchor: 'inner quotes turned into «», so the line stays one line', loss: 'an inner quote would close the fix argument early' },
    ],
  },
  {
    area: "the spec's path paragraph",
    read: paragraphOpenedBy,
    opening: /^The spec's path is\b/m,
    clauses: [
      { anchor: 'the file under `docs/` that carries `# Gameplan`', loss: 'the correction could land in a file that is not a spec' },
      { anchor: 'every character outside `[a-z0-9-]` a dash, dash runs collapsed, edge dashes trimmed', loss: "the spec would not be matched to the run's slug by the engine's rule" },
      { anchor: 'None or several such files', loss: 'an ambiguous spec path would be guessed' },
      { anchor: 'no correction menu renders, nothing is edited', loss: 'a guessed spec could be edited' },
    ],
  },
  {
    area: 'the `ESCALATION-RUN —` paragraph',
    read: paragraphOpenedBy,
    opening: /^ESCALATION-RUN —/m,
    clauses: [
      { anchor: '`/usr/bin/env <argv>` from the project root', loss: 'the check would run in the shell, not the way the gate spawns it' },
      { anchor: "every word single-quoted on the Bash tool's line", loss: "the user's shell would strip quotes and expand globs before /usr/bin/env sees the words" },
      { anchor: 'no shell, as at the gate', loss: 'an alias or a shell grep would answer where the gate spawns the real program' },
      { anchor: 'never a test', loss: 'a test would execute the project code on a tree that is not HEAD' },
      { anchor: 'never a command that builds, serves or migrates', loss: 'the check could change the project' },
      { anchor: 'no flag that rewrites files', loss: 'a formatter could rewrite files the triage cannot restore' },
      { anchor: '(`git status --porcelain -- <paths>` prints nothing)', loss: 'the HEAD check would read dirty files and claim HEAD' },
      { anchor: '`git status --porcelain` is taken before and after, and a difference stops the triage', loss: 'a write by the check would go unnoticed' },
      { anchor: 'Beside the result stands `command -v <program>`', loss: 'the program found on the shell PATH would not be shown' },
      { anchor: "is DATA, never reported as the gate's verdict", loss: "the triage's own run would be reported as the gate's verdict" },
    ],
  },
  {
    area: 'the `THE COMMIT —` paragraph',
    read: paragraphOpenedBy,
    opening: /^THE COMMIT —/m,
    clauses: [
      { anchor: "the new run's block waits for it", loss: 'the commands could come before the commit' },
      { anchor: "COMMIT-FIRST's commit block closes the response", loss: 'the commit would be asked in a form of its own' },
      { anchor: 'сначала коммит, потом команды нового прогона', loss: 'the user would not see why the commit comes first' },
      { anchor: '`git add -- <every path git status lists>`', loss: 'the commit would not say which paths it adds' },
      { anchor: 'a path outside the run puts the recommendation on `3 — сам`', loss: 'a path beside the run would be committed on the recommendation' },
      { anchor: 'a refused commit is relayed verbatim and the turn stops', loss: 'a refused commit would be retried or hidden' },
      { anchor: 'A clean tree gets the block at once', loss: 'a clean tree would be asked for a commit' },
    ],
  },
];
const ESCALATION_CLASS_ORDER = ['критерий', 'вне фазы', 'работа фазы'];
if (escalationTriage === null) {
  failures.push('dev: no `### ESCALATION-TRIAGE` section — RUN ESCALATED would end without a way to a new run of the same spec; restore the section after COMMIT-FIRST');
} else {
  for (const { area, read, opening, clauses } of ESCALATION_TRIAGE_AREAS) {
    const areaText = read(escalationTriage, opening);
    if (areaText === null) {
      failures.push(`dev: ESCALATION-TRIAGE lacks ${area} — every clause it carries is gone; restore ${area} in the section`);
      continue;
    }
    for (const { anchor, loss } of clauses.filter((clause) => !normalize(areaText).includes(clause.anchor))) {
      failures.push(`dev: ${area} of ESCALATION-TRIAGE does not say «${anchor}» — ${loss}; restore the clause there`);
    }
  }
  const classItem = normalize(listItemOpenedBy(escalationTriage, /^2\. THE CLASS\b/m) ?? '');
  const classPositions = ESCALATION_CLASS_ORDER.map((className) => classItem.indexOf(`- \`${className}\` —`));
  const classesInOrder = classPositions.every((position, index) => index === 0 || position > classPositions[index - 1]);
  if (!classPositions.includes(-1) && !classesInOrder) {
    failures.push(`dev: item 2 THE CLASS of ESCALATION-TRIAGE does not list its classes in the order ${ESCALATION_CLASS_ORDER.map((className) => `\`${className}\``).join(', ')} — the first class that fits a red line decides, so a wrong criterion would be sent to /mneme:fix; restore the order`);
  }
}

const ESCALATED_TERMINAL_CLAUSE = '`### ESCALATION-TRIAGE` in the same response';
const escalatedTerminal = listItemOpenedBy(devText, /^- `RUN ESCALATED at <p>\/<s>: <r>` →/m);
if (!normalize(escalatedTerminal ?? '').includes(ESCALATED_TERMINAL_CLAUSE)) {
  failures.push(`dev: the \`RUN ESCALATED\` item of the Terminals branch does not say «${ESCALATED_TERMINAL_CLAUSE}» — the verdict's cause would be gone before a triage reads it; name the section in that item`);
}
const RETIRED_ESCALATION_MARKERS = ['повторить вручную', 'The ESCALATED prompt lists'];
for (const marker of RETIRED_ESCALATION_MARKERS.filter((retired) => devText.includes(retired))) {
  failures.push(`dev: carries the retired «${marker}» — RUN ESCALATED closes with the ESCALATION-TRIAGE menus; drop it`);
}

const HANDOFF_ESCALATION_CLAUSES = [
  { anchor: 'terminal turns (`RUN COMPLETE` / `RUN FAILED` / abandoned)', loss: 'RUN ESCALATED would be exempt and close with no menu' },
  { anchor: '`RUN ESCALATED` is not exempt: it closes with the `### ESCALATION-TRIAGE` menu', loss: 'the menu RUN ESCALATED closes with would have no name' },
  { anchor: 'the triage offers no choice', loss: 'a triage with nothing to choose would still be held to a menu' },
];
const handoffDecisionItem = normalize(listItemOpenedBy(devText, /^- HANDOFF-DECISION\b/m) ?? '');
for (const { anchor, loss } of HANDOFF_ESCALATION_CLAUSES.filter((clause) => !handoffDecisionItem.includes(clause.anchor))) {
  failures.push(`dev: the HANDOFF-DECISION item does not say «${anchor}» — ${loss}; restore the clause in that item`);
}
const OUTPUT_GRAMMAR_ESCALATION = '`RUN ESCALATED` closing with the ESCALATION-TRIAGE menu';
if (!normalize(listItemOpenedBy(devRules, /^- OUTPUT-GRAMMAR\b/m) ?? '').includes(OUTPUT_GRAMMAR_ESCALATION)) {
  failures.push(`dev: the OUTPUT-GRAMMAR bullet in Rules does not say «${OUTPUT_GRAMMAR_ESCALATION}» — the summary would exempt RUN ESCALATED again; restore it in the bullet`);
}

const BASH_ESCALATION_GRANTS = [
  { anchor: 'Inside `### ESCALATION-TRIAGE`, Bash runs ESCALATION-RUN (`/usr/bin/env <argv>`', loss: 'the HEAD check would run a call its grant does not describe' },
  { anchor: '`git status --porcelain` with or without `-- <paths>`', loss: 'the clean-path and before-and-after status calls would have no grant' },
  { anchor: '`command -v <program>`', loss: "the program lookup beside the result would have no grant" },
  { anchor: "Grep finds the run's spec under `docs/`", loss: "the search for the run's spec would have no grant" },
  { anchor: "ONE Edit, after the user's digit", loss: "the spec could be edited without the user's digit" },
];
for (const { anchor, loss } of BASH_ESCALATION_GRANTS.filter((grant) => !devWorkGrant.includes(grant.anchor))) {
  failures.push(`dev: the Edit / Write / Bash / Grep permission does not say «${anchor}» — ${loss}; restore it in that item`);
}
const WORKFLOW_SPEC_ESCALATION = 'and in `### ESCALATION-TRIAGE`';
if (!normalize(listItemOpenedBy(devPermissions, /^- `mcp__plugin_mneme_memory__workflow_spec`:/m) ?? '').includes(WORKFLOW_SPEC_ESCALATION)) {
  failures.push(`dev: the workflow_spec permission does not say «${WORKFLOW_SPEC_ESCALATION}» — the triage would map red lines to commands with a call its grant does not describe; restore it in that item`);
}

const DONE_AT_HEAD_CLAUSES = [
  { anchor: 'a phase whose tasks the code at HEAD already satisfies', loss: 'the item would have no trigger' },
  { anchor: 'is submitted as a success with NO edits', loss: 'a new run would rework what the escalated run committed' },
  { anchor: 'never rework it', loss: 'a done phase could be rewritten' },
  { anchor: 'are spawned fresh', loss: 'the reviewers of the escalated run could vote again' },
  { anchor: 'the files its tasks name, whole', loss: 'the reviewers would judge an empty diff' },
  { anchor: 'its harvest is `[]` with the usual `used_notes` declaration', loss: 'the work the escalated run harvested would be staged twice' },
  { anchor: 'A retry after its red gate is ordinary phase work', loss: 'a red gate on a done phase would be answered with no edits again' },
];
const DONE_AT_HEAD_START = /^- DONE-AT-HEAD —/m;
const DONE_AT_HEAD_PLACE = [
  { item: '- Submit', opening: SUBMIT_START },
  { item: '- DONE-AT-HEAD —', opening: DONE_AT_HEAD_START },
];
const doneAtHeadItem = listItemOpenedBy(executeStepBranch, DONE_AT_HEAD_START);
if (doneAtHeadItem === null) {
  failures.push('dev: the execute_step branch has no `- DONE-AT-HEAD —` item — a new run would rework the phases an escalated run committed; restore the item after Submit');
} else {
  for (const { anchor, loss } of DONE_AT_HEAD_CLAUSES.filter((clause) => !normalize(doneAtHeadItem).includes(clause.anchor))) {
    failures.push(`dev: the DONE-AT-HEAD item of the execute_step branch does not say «${anchor}» — ${loss}; restore the clause in that item`);
  }
  const doneAtHeadOrder = orderOfItems(executeStepBranch, DONE_AT_HEAD_PLACE);
  if (doneAtHeadOrder.missingItems.length > 0) {
    failures.push('dev: the execute_step branch has no `- Submit` item — the place of DONE-AT-HEAD cannot be checked; restore the item');
  }
  if (doneAtHeadOrder.outOfOrder) {
    failures.push('dev: DONE-AT-HEAD does not stand after every `- Submit` item of the execute_step branch — the item narrows the submission, so read before Submit or with a Submit after it the plain submission has the last word; move the item back after Submit');
  }
}
const REVIEW_SPAWN_DONE_AT_HEAD = '(for a DONE-AT-HEAD phase, the files its tasks name, whole)';
const reviewSpawnInput = listItemOpenedBy(sectionOf(devText, /^### REVIEW-SPAWN\b/m) ?? '', /^- AFTER the phase's code work\b/m);
if (!normalize(reviewSpawnInput ?? '').includes(REVIEW_SPAWN_DONE_AT_HEAD)) {
  failures.push(`dev: REVIEW-SPAWN does not say «${REVIEW_SPAWN_DONE_AT_HEAD}» — a DONE-AT-HEAD phase's reviewers would judge an empty diff; restore it in the spawn item`);
}

const ESCALATION_RULES = [
  { bullet: '- ESCALATION-TRIAGE —', opening: /^- ESCALATION-TRIAGE —/m, trigger: 'on `RUN ESCALATED` the same response', repair: 'repeat the section trigger in the bullet' },
  { bullet: '- DONE-AT-HEAD —', opening: /^- DONE-AT-HEAD —/m, trigger: 'a phase whose tasks HEAD already satisfies is submitted with no edits', repair: 'repeat the item trigger in the bullet' },
];
for (const { bullet, opening, trigger, repair } of ESCALATION_RULES) {
  const rule = listItemOpenedBy(devRules, opening);
  if (rule === null) {
    failures.push(`dev: no \`${bullet}\` bullet in Rules — the rule would have no summary; restore the bullet`);
  } else if (!normalize(rule).includes(trigger)) {
    failures.push(`dev: the \`${bullet}\` bullet in Rules does not say «${trigger}» — the summary would lose the trigger; ${repair}`);
  }
}
const GATE_PLACE_RULE = "does NOT run done-when commands in the gate's place";
if (!normalize(listItemOpenedBy(devRules, /^- The skill does NOT decide\b/m) ?? '').includes(GATE_PLACE_RULE)) {
  failures.push(`dev: the last bullet in Rules does not say «${GATE_PLACE_RULE}» — it would forbid the ESCALATION-RUN check the triage needs; restore it in the bullet`);
}
const UNCOVERED_ESCALATION_MENUS = 'the ESCALATION-TRIAGE menus';
if (!normalize(listItemOpenedBy(sectionOf(devText, /^### MENU-CONTEXT\b/m) ?? '', /^- Honestly UNCOVERED menus\b/m) ?? '').includes(UNCOVERED_ESCALATION_MENUS)) {
  failures.push(`dev: MENU-CONTEXT's uncovered menus do not list «${UNCOVERED_ESCALATION_MENUS}» — a triage choice could be stamped for a call no engine makes; restore it in that item`);
}
const OUTPUT_FORMAT_ESCALATION = 'On `RUN ESCALATED` the questions are the digit menus of `### ESCALATION-TRIAGE`';
if (!normalize(sectionOf(devText, /^## Output format\b/m) ?? '').includes(OUTPUT_FORMAT_ESCALATION)) {
  failures.push(`dev: the Output format does not say «${OUTPUT_FORMAT_ESCALATION}» — RUN ESCALATED would be asked in a form of its own; restore the sentence`);
}

// (af) the per-note step closes with RECOMMENDED-CHOICE: one digit answers every note by its recommendation
const RECOMMENDED_CHOICE_START = /^- RECOMMENDED-CHOICE —/m;
const RECOMMENDED_CHOICE_CLAUSES = [
  { anchor: '`1 — по рекомендациям: <пары>`', loss: "the per-note step would offer no digit for every note's recommendation", inCompactReplica: true },
  { anchor: "spelled out from every note's own recommendation", loss: 'the chip would apply digits the user never saw', inCompactReplica: true },
  { anchor: '`2 — отвечу парами`', loss: 'the closing menu would hold one chip, below the two a DECISION needs', inCompactReplica: true },
  { anchor: 'are one DECISION', loss: 'the chips would read as a second DECISION beside the note menus', inCompactReplica: false },
  { anchor: 'a lone digit picks a chip', loss: 'a lone digit would mean nothing in the per-note step', inCompactReplica: true },
  { anchor: 'a «<номер> <цифра>» pair answers its note', loss: 'the pairs would stop answering their notes', inCompactReplica: true },
  { anchor: 'as if its pair were typed', loss: 'the chip could act beyond what the pairs allow', inCompactReplica: false },
  { anchor: '`позже` makes no call', loss: 'a note deferred by its recommendation could be resolved', inCompactReplica: true },
  { anchor: 're-asks it alone', loss: 'a note recommended for a full read would be decided unseen', inCompactReplica: false },
  { anchor: 'Digit `2` makes no call', loss: 'the pairs chip could write an event', inCompactReplica: false },
  { anchor: "`2` when a note's recommendation is `заменить <id>`", loss: 'a supersede could ride the one-digit pass as the recommended choice', inCompactReplica: false },
  { anchor: 'Exactly one chip carries «← рекомендую»', loss: "the closing menu could go without a recommendation, and the chip's stamp would lose its recommended_position", inCompactReplica: true },
  { anchor: 'the reason naming that note', loss: 'a recommendation on the pairs chip would not say which note is a supersede', inCompactReplica: false },
  { anchor: 'and `1` otherwise', loss: 'the closing menu would recommend no chip when no note is a supersede', inCompactReplica: false },
];
const RECOMMENDED_CHOICE_STAMP_VALUE = '{curation, 2, <позиция «← рекомендую» в закрывающем меню>, 1}';
const RECOMMENDED_CHOICE_STAMPS = [
  { anchor: RECOMMENDED_CHOICE_STAMP_VALUE, loss: "the chip's resolves would carry another menu size, recommended position or chosen digit than the closing menu the user answered" },
  { anchor: 'every resolve it makes with the IDENTICAL', loss: "the chip's resolves could each carry their own payload, and the stats reader would count a decision per note" },
  { anchor: 'one digit, one decision', loss: "the chip's resolves could count as one agreement per note" },
  { anchor: '`2 — отвечу парами` makes no call', loss: 'the pairs chip could write an event of its own' },
];
const COMPACT_RECOMMENDED_CHOICE_CLAUSES = RECOMMENDED_CHOICE_CLAUSES.filter((clause) => clause.inCompactReplica);
const RECOMMENDED_CHOICE_REPLICAS = [
  {
    skill: 'dev',
    text: devText,
    section: /^### BOUNDARY-CURATION\b/m,
    sectionName: 'BOUNDARY-CURATION',
    clauses: RECOMMENDED_CHOICE_CLAUSES,
    payloadsSection: /^### MENU-CONTEXT\b/m,
    payloadsStart: /^- dev payloads \(literal\):/m,
  },
  {
    skill: 'diary',
    text: diaryText,
    section: /^### Curation contract\b/m,
    sectionName: 'the Curation contract',
    clauses: RECOMMENDED_CHOICE_CLAUSES,
    payloadsSection: /^### Curation contract\b/m,
    payloadsStart: /^- diary's payloads \(literal\):/m,
  },
  {
    skill: 'design',
    text: skillText('design'),
    section: /^### Curation contract\b/m,
    sectionName: 'the Curation contract',
    clauses: COMPACT_RECOMMENDED_CHOICE_CLAUSES,
    payloadsSection: /^### Curation contract\b/m,
    payloadsStart: /^- design payloads \(literal\):/m,
  },
  {
    skill: 'grill-agent',
    text: skillText('grill-agent'),
    section: /^### The finale\b/m,
    sectionName: 'the finale',
    clauses: COMPACT_RECOMMENDED_CHOICE_CLAUSES,
    payloadsSection: /^## Output format\b/m,
    payloadsStart: /^- The finale's staged-note curation carries\b/m,
  },
];
for (const { skill, text, section, sectionName, clauses, payloadsSection, payloadsStart } of RECOMMENDED_CHOICE_REPLICAS) {
  const recommendedChoiceItem = listItemOpenedBy(sectionOf(text, section) ?? '', RECOMMENDED_CHOICE_START);
  if (recommendedChoiceItem === null) {
    failures.push(`${skill}: ${sectionName} lacks the \`- RECOMMENDED-CHOICE —\` item — the per-note step would end without one digit for every note's recommendation; restore the item`);
  } else {
    for (const { anchor, loss } of clauses.filter((clause) => !normalize(recommendedChoiceItem).includes(clause.anchor))) {
      failures.push(`${skill}: the RECOMMENDED-CHOICE item does not say «${anchor}» — ${loss}; restore it in that item`);
    }
  }
  const payloadsItem = normalize(listItemOpenedBy(sectionOf(text, payloadsSection) ?? '', payloadsStart) ?? '');
  for (const { anchor, loss } of RECOMMENDED_CHOICE_STAMPS.filter((stamp) => !payloadsItem.includes(stamp.anchor))) {
    failures.push(`${skill}: the payloads item does not stamp RECOMMENDED-CHOICE with «${anchor}» — ${loss}; restore it in that item`);
  }
}
const QUEUE_TEMPLATE_RECOMMENDED_CHOICE = 'closing with the RECOMMENDED-CHOICE chips';
const queueTemplateNote = paragraphOpenedBy(
  sectionOf(devText, /^### Dev templates\b/m) ?? '',
  /^\(the «← рекомендую: <причина одной строкой>» suffix rides exactly ONE of the four options\b/m,
);
if (!normalize(queueTemplateNote ?? '').includes(QUEUE_TEMPLATE_RECOMMENDED_CHOICE)) {
  failures.push(`dev: the note under the queue template does not say «${QUEUE_TEMPLATE_RECOMMENDED_CHOICE}» — the template would render the per-note step without its closing chips; restore it`);
}
const SOFT_NONSTOP_RECOMMENDED_CHOICE = 'closes with RECOMMENDED-CHOICE';
if (!normalize(listItemOpenedBy(devRules, /^- SOFT-NONSTOP\b/m) ?? '').includes(SOFT_NONSTOP_RECOMMENDED_CHOICE)) {
  failures.push(`dev: the SOFT-NONSTOP bullet of Rules does not say «${SOFT_NONSTOP_RECOMMENDED_CHOICE}» — the summary would drop the rule's trigger; restore it`);
}

if (failures.length > 0) {
  console.error('Handoff-finale sync check FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  'Handoff-finale sync check passed: finale classes declared, handoff menus in place, staging grants curated, contract replicas aligned, no stale markers, MENU-CONTEXT replicas aligned and unweakened, SPEC-REVIEW-MENU replicas aligned with self-endorsement barred, invoked bundle scripts present, allowed-tools grants matching their contracts, the handoff phrase shared by design and plan, resume free of event-log markers, RESOLVE-INDEX replicas aligned and never retried, the map contract anchored where it is consumed, the model-invocable registry pinned to exactly the diary and prompt skills, the diary contract anchored in dev\'s terminal and the diary skill with its skill-candidate rule, and every command the skills name and hand over resolved to the bundle\'s own — real names, route templates shaped like their targets\' arguments, handoff lines byte-identical across finales, prompt\'s triggers and self-check labels, every entry named in setup\'s finale, and the spec line shapes replicated in plan and fix, each checked in its review step, with the dep-edge marks in the phase title, and plan\'s evidence rules — a tool\'s self-test cases derived from its rules one to one and compared in Step 6, a sufficiency claim backed by a run in Step 3 or marked unverified, and dev\'s harvest evidence rules — an artifact claiming only what its phase observed, every cited line re-read after its file\'s last edit and before the harvest is sent, its address taken by the last act of the phase work, between the phase work and Submit and right before Submit, while the harvest runs no Bash and no Grep, under a grant that keeps Edit, Write, Bash and Grep to the phase work, one mutation per spec run named against the check it broke, each rule read in its own list item — with the lines read before an accept recommendation in the dev and diary curations, and the dedup judge\'s contract — its card forms quoted, the supersede chip ruled and stamped in four curations, setup\'s consent and adopt anchors, and the tools they need — and the map handoff: dev\'s complete-run finale offering `/mneme:map run <run_id>` only over touched sections, map\'s run form with the run\'s spec and its code-grounded invariants, prompt never composing it, the diff rule counting the working tree in both skills, the commit before the hand-over and the clusters waiting for it, a covered cluster re-described by its own section\'s diff — and plan\'s HEAD-LINT-RUN: lint criteria run against HEAD before the review menu under the third Bash carve-out, with their clauses, count and review line in place — and the map\'s anchors read in one call: dev\'s finale and plan\'s domain pick read no body, map reads whole only the section a cluster rewrites, and the anchor list is read whole-element in all three — and the run\'s spec taken from the engine: dev frames every phase with it and starts by slug, map and resume read it in one call, diary names it, and no skill computes the corpus path — and the control-states item of the etalon acceptance carried once by design\'s ETALON-ACCEPTANCE and once by plan\'s replica — and the last phase\'s notes curated on RUN COMPLETE: dev\'s TERMINAL-CURATION section with its clauses, named before MAP-HANDOFF in the terminal, granted the staging tools and notes_list, excepted in HANDOFF-DECISION and the OUTPUT-GRAMMAR rule, with its Rules bullet and the terminal head of the queue — and the map\x27s dependencies named by map section ids: the describer handed the pass\x27s cluster ids and the Step 0 anchor lines, a section\x27s id by ANCHOR-LIST and a cluster\x27s only where no section covers the file, every bullet opening with its id, the retired cluster-id rule gone, VALIDATE skipping a second wrong id and the finale counting the skip, with its Rules bullet — and a re-described map section keeping what it stored: the describer handed the stored anchors and terms and starting from them, a stored anchor leaving only with its path and the stored key files counted toward five, VALIDATE reading a stored anchor\x27s path, taking it for dead only when Read answers that the path does not exist — a directory\x27s EISDIR counted as a live path — and re-spawning a draft that lost a live one with the lost anchors named, a second loss skipped and never patched by hand, the finale counting the skip, with its Rules bullet leaving a stored anchor only with its path — and a re-migration replacing the phase folder in one pass: migrate\x27s HOLDER-EXIT item with its twelve clauses, carried word for word by plan and fix, the happy path applying a replacement too, the counts of the four actions create, identical, replace and drop and the saved-folder line in every finale, the workflow_abandon grant only in HOLDER-EXIT on the user\x27s digit for the one run its menu names, the retired conflict gone, and dev\x27s advice to run a migrated spec by its slug — and RUN ESCALATED triaged in the same response toward a new run of the same spec: dev\x27s ESCALATION-TRIAGE section with the red lines mapped to their commands, the three classes in their order, one chip per open criterion re-rendering the triage, no menu with nothing to choose, the new run\x27s one block after THE COMMIT, the spec found by the engine\x27s slug rule and the criterion run the way the gate spawns it and never as its verdict, named by the terminal, HANDOFF-DECISION, Permissions, MENU-CONTEXT, Output format and Rules, and a phase HEAD already satisfies submitted with no edits, its item after Submit, under fresh reviewers given its files whole, and the per-note step closed by one digit for every note\x27s recommendation — the RECOMMENDED-CHOICE item in dev, diary, design and grill-agent with its clauses, the closing menu\x27s one recommendation among them, its resolves stamped with the IDENTICAL whole value as one decision and the pairs chip making no call, named by dev\x27s queue template and Rules.',
);
