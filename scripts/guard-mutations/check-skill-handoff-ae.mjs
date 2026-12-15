// Check (ae) of check-skill-handoff: RUN ESCALATED is triaged in the same response toward a new run
// of the same spec, and a phase HEAD already satisfies is submitted with no edits. One mutation per
// clause of every area of dev's ESCALATION-TRIAGE section, one per renamed opening and one for the
// order of the classes, then the terminal item, the retired chip and prompt, HANDOFF-DECISION, the
// Permissions grants, the DONE-AT-HEAD item with REVIEW-SPAWN, and the Rules, MENU-CONTEXT and
// Output format mentions. The place of DONE-AT-HEAD after Submit is broken in the four shapes of
// an order check: the two items swapped, a copy of either one beyond the other with the original
// kept, Submit renamed, and Submit moved past the `### REVIEW-SPAWN` heading while DONE-AT-HEAD
// stays in the branch, so the check reads the branch, not the file.

const dev = 'plugin/skills/dev/SKILL.md';
const saysNot = (area, anchor) => `dev: ${area} of ESCALATION-TRIAGE does not say «${anchor}»`;
const lacks = (area) => `dev: ESCALATION-TRIAGE lacks ${area}`;

const opening = { area: 'the opening paragraph', within: /^Runs in the response that carries\b/m };
const redLines = { area: 'item 1 THE RED LINES', within: /^1\. THE RED LINES\b/m };
const theClass = { area: 'item 2 THE CLASS', within: /^2\. THE CLASS\b/m };
const theMenu = { area: 'item 3 THE MENU', within: /^3\. THE MENU\b/m };
const checkAtHead = { area: 'the `проверить на HEAD` chip bullet', within: /^- `проверить на HEAD: <описание>` →/m };
const fixLine = { area: 'the `выдать строку /mneme:fix` chip bullet', within: /^- `выдать строку \/mneme:fix: <описание>` →/m };
const correction = { area: 'the `поправить критерий` chip bullet', within: /^- `поправить критерий: <описание>` →/m };
const newRun = { area: 'the `новый прогон` chip bullet', within: /^- `новый прогон <slug>` →/m };
const newRunBlock = { area: "the new run's block paragraph", within: /^The new run's block is ONE fenced block\b/m };
const specPath = { area: "the spec's path paragraph", within: /^The spec's path is\b/m };
const escalationRun = { area: 'the `ESCALATION-RUN —` paragraph', within: /^ESCALATION-RUN —/m };
const theCommit = { area: 'the `THE COMMIT —` paragraph', within: /^THE COMMIT —/m };

const criterionClassBullet = [
  '   - `критерий` — the output tail, or a read of the files the command or the description',
  '     names, shows the state the description asks for while the exit is red: an inverted exit',
  '     code, a wrong path, a pattern that cannot match. Evidence: the quoted line.',
  '',
].join('\n');
const outsideClassBullet = [
  "   - `вне фазы` — the red lies outside the run's paths, which are COMMIT-FIRST's: the files the",
  "     escalated run's phases changed in this session together with",
  '     `git diff --name-only <base> HEAD`. The output tail names at least one failing path, and',
  "     every failing path it names is outside the run's paths; a criterion whose output names no",
  '     path never takes this class. Evidence: the failing paths the output names.',
  '',
].join('\n');

const clauseMutation = ({ area, within }, label, find, replace, anchor) => ({
  label: `dev: ${area} — ${label}`,
  file: dev,
  find,
  replace,
  within,
  expect: saysNot(area, anchor),
});
const openingMutation = ({ area, within }, find, replace) => ({
  label: `dev: ${area} loses its opening`,
  file: dev,
  find,
  replace,
  within,
  expect: lacks(area),
});

const handoffDecision = /^- HANDOFF-DECISION —/m;
const handoffSaysNot = (anchor) => `dev: the HANDOFF-DECISION item does not say «${anchor}»`;
const bashPermission = /^- Edit \/ Write \/ Bash \/ Grep:/m;
const bashSaysNot = (anchor) => `dev: the Edit / Write / Bash / Grep permission does not say «${anchor}»`;
const doneAtHead = /^- DONE-AT-HEAD — a phase whose tasks the code at HEAD/m;
const doneAtHeadSaysNot = (anchor) => `dev: the DONE-AT-HEAD item of the execute_step branch does not say «${anchor}»`;
const submitItem = [
  '- Submit `workflow_step { run_id, step_result: { phase_id, step_id, attempt, outcome: "success" | "failure" } }`',
  '  — carry `run_id` and echo the three ids exactly. `step_result` and `harvest_artifacts` are',
  '  MUTUALLY EXCLUSIVE.',
  '',
].join('\n');
const doneAtHeadItem = [
  "- DONE-AT-HEAD — a phase whose tasks the code at HEAD already satisfies (a new run's phase",
  '  whose work an escalated run already committed) is submitted as a success with NO edits: read',
  '  the files its tasks name, find every task done, and submit — never rework it. Its reviewers',
  '  (`### REVIEW-SPAWN`) are spawned fresh and get, in place of the empty diff, the files its tasks',
  '  name, whole; its harvest is `[]` with the usual `used_notes` declaration — the escalated run',
  '  harvested that work already. A retry after its red gate is ordinary phase work.',
  '',
].join('\n');
const finalStepItem = [
  '- FINAL-STEP note: on a final-step SUCCESS the engine ITSELF runs the done-when gate commands — the',
  '  GATE verdict, not the submission, becomes the real outcome. When the done-when block says "Do not',
  '  send agent_votes" (ZERO agent-judged criteria — e.g. from-spec / converter graphs, all executable),',
  '  NEVER send `agent_votes`. When it DOES carry agent-judged / review criteria, run',
  '  `### REVIEW-SPAWN` and send `agent_votes` with the success. (`agent_votes` only ever rides with a',
  '  final-step success.)',
  '',
].join('\n');
const reviewSpawnHeading = '### REVIEW-SPAWN — reviewers on agent-judged criteria only\n\n';
const doneAtHeadOutOfPlace = 'dev: DONE-AT-HEAD does not stand after every `- Submit` item of the execute_step branch';
const submitMissingForDoneAtHead =
  'dev: the execute_step branch has no `- Submit` item — the place of DONE-AT-HEAD cannot be checked';

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: 'dev: the ESCALATION-TRIAGE heading renamed',
    file: dev,
    find: '### ESCALATION-TRIAGE — from `RUN ESCALATED`',
    replace: '### ESCALATION — from `RUN ESCALATED`',
    expect: 'dev: no `### ESCALATION-TRIAGE` section',
  },

  clauseMutation(opening, 'the engine reason named as a cause', '`<r>` is always `retry_budget_exhausted`', '`<r>` is the reason', '`<r>` is always `retry_budget_exhausted` and names no cause'),
  clauseMutation(opening, 'the verdict looked for later', 'section of that same response and nowhere later', 'section of a later response', '`Gate verdict for <p>/<s> (attempt N): FAIL` section of that same response and nowhere later'),
  clauseMutation(opening, 'a later session triages too', 'later session has no triage;', 'later session triages it too;', 'so a later session has no triage'),

  clauseMutation(redLines, 'the red line no longer mapped to its command', 'call maps it to the', 'call reads the', '`workflow_spec { run_id }` call maps it to the `- executable: <command> — <description>` line'),

  clauseMutation(theClass, 'an agent-judged FAIL classed as a criterion', 'agent-judged FAIL are `работа фазы`;', 'agent-judged FAIL are `критерий`;', 'a timeout and an agent-judged FAIL are `работа фазы`'),
  clauseMutation(theClass, 'the class order dropped', 'fits it, in this order:', 'fits it:', 'takes the first class below that fits it, in this order'),
  clauseMutation(theClass, 'the `критерий` class unnamed', '- `критерий` — the output tail', '- `критерий`: the output tail', '- `критерий` — the output tail'),
  clauseMutation(theClass, 'the `критерий` evidence reduced to a red exit', 'shows the state the description asks for while the exit is red', 'shows a red exit', 'shows the state the description asks for while the exit is red'),
  clauseMutation(theClass, 'the `вне фазы` class softened', '- `вне фазы` — the red lies outside', '- `вне фазы` — the red may lie outside', "- `вне фазы` — the red lies outside the run's paths, which are COMMIT-FIRST's"),
  clauseMutation(theClass, "the run's committed paths dropped", '`git diff --name-only <base> HEAD`. The output tail', 'the base commit. The output tail', '`git diff --name-only <base> HEAD`'),
  clauseMutation(theClass, 'one failing path outside is enough', 'every failing path it names is outside', 'some failing path it names is outside', "every failing path it names is outside the run's paths"),
  clauseMutation(theClass, 'an output naming no path sent outside the run', 'path never takes this class.', 'path takes this class too.', 'a criterion whose output names no path never takes this class'),
  clauseMutation(theClass, 'the `работа фазы` class no longer takes the rest', '- `работа фазы` — every other red line', '- `работа фазы` — the red lines left', '- `работа фазы` — every other red line'),
  {
    label: 'dev: item 2 THE CLASS — `вне фазы` moved before `критерий`',
    file: dev,
    find: criterionClassBullet + outsideClassBullet,
    replace: outsideClassBullet + criterionClassBullet,
    within: theClass.within,
    expect: 'dev: item 2 THE CLASS of ESCALATION-TRIAGE does not list its classes in the order',
  },

  clauseMutation(theMenu, 'an open criterion no longer defined', 'A criterion is open until a chip settles it.', 'A criterion is open.', 'A criterion is open until a chip settles it'),
  clauseMutation(theMenu, '`работа фазы` gets a chip', 'holds an open criterion, `работа фазы` aside, and', 'holds an open criterion, and', 'One chip per class that still holds an open criterion, `работа фазы` aside, and the new run last'),
  clauseMutation(theMenu, 'the HEAD check chip renamed', '`проверить на HEAD: <описание>` for', '`проверить: <описание>` for', "`проверить на HEAD: <описание>` for `вне фазы` when the class's first open criterion is by text"),
  clauseMutation(theMenu, 'the HEAD check offered for a test', 'first open criterion is by', 'first open criterion is a test or by', "`проверить на HEAD: <описание>` for `вне фазы` when the class's first open criterion is by text"),
  clauseMutation(theMenu, 'the HEAD check offered over dirty paths', 'output name are clean in', 'output name exist in', 'output name are clean in the working tree'),
  clauseMutation(theMenu, 'the fix chip renamed', '`выдать строку /mneme:fix: <описание>` for', '`выдать строку: <описание>` for', '`выдать строку /mneme:fix: <описание>` for `вне фазы` otherwise'),
  clauseMutation(theMenu, 'the correction chip renamed', '`поправить критерий: <описание>` for', '`поправить: <описание>` for', '`поправить критерий: <описание>` for `критерий`'),
  clauseMutation(theMenu, 'the new run chip made conditional', 'and `новый прогон <slug>` always', 'and `новый прогон <slug>` when nothing else is left', 'and `новый прогон <slug>` always'),
  clauseMutation(theMenu, 'a chip ends the triage', 'criterion and renders the triage again. When', 'criterion and ends the triage. When', 'Every chip but the new run works on one criterion and renders the triage again'),
  clauseMutation(theMenu, 'a one-chip menu renders', 'there is nothing to choose: no menu renders', 'the menu renders the new run alone', 'there is nothing to choose: no menu renders'),
  clauseMutation(theMenu, 'the recommendation loses its reason', 'the class that would turn the new run red again', 'the class with the most criteria', 'the class that would turn the new run red again'),
  clauseMutation(theMenu, 'a menu payload rides the choice', 'No menu payload rides these choices', 'A curation payload rides these choices', 'No menu payload rides these choices'),

  openingMutation(checkAtHead, '- `проверить на HEAD: <описание>` → ESCALATION-RUN', '- `проверить: <описание>` → ESCALATION-RUN'),
  clauseMutation(checkAtHead, 'the check runs in the shell', 'ESCALATION-RUN of its command', 'its command in the shell', '→ ESCALATION-RUN of its command, the result as DATA'),
  clauseMutation(checkAtHead, 'the fix symptom no longer says HEAD is red', '«на HEAD тоже красный». Green', '«красный». Green', 'its symptom «на HEAD тоже красный»'),
  clauseMutation(checkAtHead, 'a green check still sent to fix', 'Green → the criterion moves to `работа фазы`.', 'Green → the criterion takes a fix line too.', 'Green → the criterion moves to `работа фазы`'),

  openingMutation(fixLine, '- `выдать строку /mneme:fix: <описание>` → the criterion', '- `выдать fix: <описание>` → the criterion'),
  clauseMutation(fixLine, 'an unchecked line no longer marked', 'carries «не проверено на HEAD: <причина>»', 'carries «<причина>»', 'whose symptom carries «не проверено на HEAD: <причина>»'),
  clauseMutation(fixLine, 'the reason of no check lost', 'a criterion not by text, or a dirty', 'a test or a dirty', 'a criterion not by text, or a dirty path'),

  openingMutation(correction, '- `поправить критерий: <описание>` → the criterion', '- `поправить: <описание>` → the criterion'),
  clauseMutation(correction, 'a corrected test reads as checked', 'тексту — проверит гейт нового прогона»', 'тексту»', '«не проверено: не по тексту — проверит гейт нового прогона»'),
  clauseMutation(correction, 'the other-correction chip dropped', '`1 — записать правку в <путь>`, `2 — другая правка`,', '`1 — записать правку в <путь>`,', '`1 — записать правку в <путь>`, `2 — другая правка`, `3 — отказаться`'),
  clauseMutation(correction, 'the write takes several edits', 'Digit `1` → ONE Edit', 'Digit `1` → edits', 'Digit `1` → ONE Edit of that spec'),
  clauseMutation(correction, 'the edit reaches beyond the criterion', 'it, nothing else;', 'it;', "the command line inside the criterion's fence and the description line under it, nothing else"),
  clauseMutation(correction, 'the edited spec left out of the commit', "the edited spec joins the run's paths", 'the edited spec stays out', "the edited spec joins the run's paths"),
  clauseMutation(correction, 'the re-migration dropped from the block', '`/mneme:migrate <путь>` — the re-migration', 'a re-migration', "the new run's block takes `/mneme:migrate <путь>`"),
  clauseMutation(correction, 'declining ends the triage', 'stays open, and the triage renders again.', 'is dropped, and the triage ends.', 'Digit `3` → the criterion stays open, and the triage renders again'),

  openingMutation(newRun, '- `новый прогон <slug>` → THE COMMIT', '- `запуск <slug>` → THE COMMIT'),
  clauseMutation(newRun, 'the new run without the commit', "THE COMMIT, then the new run's block;", "the new run's block;", "→ THE COMMIT, then the new run's block"),
  clauseMutation(newRun, 'the phase work listed as unsettled', 'outside `работа фазы` is listed', 'is listed', 'every criterion still open outside `работа фазы`'),
  clauseMutation(newRun, 'an open criterion no longer listed', '«не решено: <описание>»', '«открыт»', 'is listed under it as «не решено: <описание>»'),

  clauseMutation(newRunBlock, 'the fix lines lose their place', 'every `/mneme:fix "<симптом>"` line the', 'every fix line the', 'in this order: every `/mneme:fix "<симптом>"` line the triage took'),
  clauseMutation(newRunBlock, 'migrate always in the block', '`/mneme:migrate <путь>` when a criterion was edited', '`/mneme:migrate <путь>` always', '`/mneme:migrate <путь>` when a criterion was edited'),
  clauseMutation(newRunBlock, 'dev first in the block', 'and `/mneme:dev <slug>` last;', 'and `/mneme:dev <slug>` first;', 'and `/mneme:dev <slug>` last'),
  clauseMutation(newRunBlock, 'the lines run together', 'each line runs after the one above it finishes', 'the lines run together', 'each line runs after the one above it finishes, a fix run on its `RUN COMPLETE`'),
  clauseMutation(newRunBlock, 'the DONE-AT-HEAD line dropped', '«готовые фазы сдаются без правок — DONE-AT-HEAD»', '«готовые фазы переделываются»', '«готовые фазы сдаются без правок — DONE-AT-HEAD»'),
  clauseMutation(newRunBlock, 'the lost domains tail unmentioned', '«хвост domains прогона не восстановить', '«хвост domains не нужен', '«хвост domains прогона не восстановить'),
  clauseMutation(newRunBlock, "the symptom leaves fix's template", "The symptom follows fix's template", 'The symptom is free text', "The symptom follows fix's template"),
  clauseMutation(newRunBlock, 'the output tail breaks the line', '<хвост вывода дословно, строки через « / »>', '<хвост вывода дословно>', '<хвост вывода дословно, строки через « / »>'),
  clauseMutation(newRunBlock, 'inner quotes kept', 'turned into «», so the line stays one line.', 'kept as they are.', 'inner quotes turned into «», so the line stays one line'),

  clauseMutation(specPath, 'the spec no longer told by its Gameplan', 'that carries `# Gameplan` (Grep) and', 'and', 'the file under `docs/` that carries `# Gameplan`'),
  clauseMutation(specPath, "the engine's slug rule cut short", 'dash runs collapsed, edge dashes trimmed', 'dash runs kept', 'every character outside `[a-z0-9-]` a dash, dash runs collapsed, edge dashes trimmed'),
  clauseMutation(specPath, 'an ambiguous path guessed', 'None or', 'Two or', 'None or several such files'),
  clauseMutation(specPath, 'a guessed spec edited', 'correction menu renders, nothing is edited', 'correction menu renders, the first one is edited', 'no correction menu renders, nothing is edited'),

  openingMutation(escalationRun, "ESCALATION-RUN — a criterion's command", "HEAD-RUN — a criterion's command"),
  clauseMutation(escalationRun, 'the command run without env', '`/usr/bin/env <argv>` from the project root', 'the command line from the project root', '`/usr/bin/env <argv>` from the project root'),
  clauseMutation(escalationRun, 'the words left unquoted', "single-quoted on the Bash tool's line", "as typed on the Bash tool's line", "every word single-quoted on the Bash tool's line"),
  clauseMutation(escalationRun, 'the shell takes part', '— no shell, as at the gate:', '— in the shell:', 'no shell, as at the gate'),
  clauseMutation(escalationRun, 'a test allowed', '— never a test and never a', '— a test too, never a', 'never a test'),
  clauseMutation(escalationRun, 'a serving or migrating command allowed', 'command that builds, serves or migrates;', 'command that builds;', 'never a command that builds, serves or migrates'),
  clauseMutation(escalationRun, 'a rewriting flag allowed', 'no flag that rewrites files', 'any flag', 'no flag that rewrites files'),
  clauseMutation(escalationRun, 'dirty paths checked as HEAD', '(`git status --porcelain -- <paths>` prints nothing)', '(the paths look clean)', '(`git status --porcelain -- <paths>` prints nothing)'),
  clauseMutation(escalationRun, 'a write by the check only noted', 'after, and a difference stops the triage', 'after, and a difference is noted', '`git status --porcelain` is taken before and after, and a difference stops the triage'),
  clauseMutation(escalationRun, 'the program lookup dropped', 'Beside the result stands `command -v <program>`', 'Beside the result stands the program name', 'Beside the result stands `command -v <program>`'),
  clauseMutation(escalationRun, "the result reported as the gate's verdict", "never reported as the gate's verdict", "reported as the gate's verdict", "is DATA, never reported as the gate's verdict"),

  openingMutation(theCommit, "THE COMMIT — the new run's block waits", "COMMIT — the new run's block waits"),
  clauseMutation(theCommit, 'the block comes before the commit', "block waits for it.", 'block comes first.', "the new run's block waits for it"),
  clauseMutation(theCommit, "a commit form of its own", "COMMIT-FIRST's commit block closes the response", 'a commit question closes the response', "COMMIT-FIRST's commit block closes the response"),
  clauseMutation(theCommit, 'the reason for the commit dropped', 'коммит, потом команды нового прогона;', 'коммит;', 'сначала коммит, потом команды нового прогона'),
  clauseMutation(theCommit, 'the added paths left unnamed', '`git add -- <every path git status lists>`', '`git add -A`', '`git add -- <every path git status lists>`'),
  clauseMutation(theCommit, 'a path beside the run committed on the recommendation', 'puts the recommendation on `3 — сам`', 'puts the recommendation on `1 — коммитить`', 'a path outside the run puts the recommendation on `3 — сам`'),
  clauseMutation(theCommit, 'a refused commit retried', 'a refused commit is relayed verbatim and the turn stops', 'a refused commit is retried', 'a refused commit is relayed verbatim and the turn stops'),
  clauseMutation(theCommit, 'a clean tree asked for a commit', 'A clean tree gets the block at once.', 'A clean tree gets the commit block too.', 'A clean tree gets the block at once'),

  {
    label: 'dev: the RUN ESCALATED terminal asks instead of triaging',
    file: dev,
    find: 'phase and step, then `### ESCALATION-TRIAGE` in the same response',
    replace: 'phase and step, then ask the user how to proceed',
    within: /^- `RUN ESCALATED at <p>\/<s>: <r>` →/m,
    expect: 'dev: the `RUN ESCALATED` item of the Terminals branch does not say «`### ESCALATION-TRIAGE` in the same response»',
  },
  {
    label: 'dev: the retired chip comes back to the terminal',
    file: dev,
    find: 'spec. Do NOT silently',
    replace: 'spec, or `1. повторить вручную`. Do NOT silently',
    within: /^- `RUN ESCALATED at <p>\/<s>: <r>` →/m,
    expect: 'dev: carries the retired «повторить вручную»',
  },
  {
    label: 'dev: the retired prompt comes back to the Output format',
    file: dev,
    find: 'yes/no OR-question. On `RUN ESCALATED`',
    replace: 'yes/no OR-question. The ESCALATED prompt lists concrete numbered choices. On `RUN ESCALATED`',
    expect: 'dev: carries the retired «The ESCALATED prompt lists»',
  },

  {
    label: 'dev: HANDOFF-DECISION exempts RUN ESCALATED again',
    file: dev,
    find: '`RUN FAILED` / abandoned) — there a suggested',
    replace: '`RUN FAILED` / `RUN ESCALATED` / abandoned) — there a suggested',
    within: handoffDecision,
    expect: handoffSaysNot('terminal turns (`RUN COMPLETE` / `RUN FAILED` / abandoned)'),
  },
  {
    label: 'dev: HANDOFF-DECISION calls RUN ESCALATED exempt',
    file: dev,
    find: '`RUN ESCALATED` is not exempt: it',
    replace: '`RUN ESCALATED` is exempt too: it',
    within: handoffDecision,
    expect: handoffSaysNot('`RUN ESCALATED` is not exempt: it closes with the `### ESCALATION-TRIAGE` menu'),
  },
  {
    label: 'dev: HANDOFF-DECISION no longer names the triage menu',
    file: dev,
    find: 'closes with the `### ESCALATION-TRIAGE` menu, whose options',
    replace: 'closes with a menu, whose options',
    within: handoffDecision,
    expect: handoffSaysNot('`RUN ESCALATED` is not exempt: it closes with the `### ESCALATION-TRIAGE` menu'),
  },
  {
    label: 'dev: HANDOFF-DECISION holds a triage with nothing to choose to a menu',
    file: dev,
    find: 'the triage offers no choice and',
    replace: 'the triage still asks and',
    within: handoffDecision,
    expect: handoffSaysNot('the triage offers no choice'),
  },
  {
    label: 'dev: the OUTPUT-GRAMMAR rule no longer names the triage',
    file: dev,
    find: '`RUN ESCALATED` closing with the ESCALATION-TRIAGE',
    replace: '`RUN ESCALATED` closing with its',
    within: /^- OUTPUT-GRAMMAR —/m,
    expect: 'dev: the OUTPUT-GRAMMAR bullet in Rules does not say «`RUN ESCALATED` closing with the ESCALATION-TRIAGE menu»',
  },

  {
    label: 'dev: the Bash grant no longer names ESCALATION-RUN',
    file: dev,
    find: 'Bash runs ESCALATION-RUN (`/usr/bin/env <argv>`,',
    replace: "Bash runs the criterion's command,",
    within: bashPermission,
    expect: bashSaysNot('Inside `### ESCALATION-TRIAGE`, Bash runs ESCALATION-RUN (`/usr/bin/env <argv>`'),
  },
  {
    label: 'dev: the Bash grant drops the path-scoped status',
    file: dev,
    find: 'with or without `-- <paths>`, ',
    replace: '',
    within: bashPermission,
    expect: bashSaysNot('`git status --porcelain` with or without `-- <paths>`'),
  },
  {
    label: 'dev: the Bash grant drops the program lookup',
    file: dev,
    find: '`command -v <program>`),',
    replace: 'the program lookup),',
    within: bashPermission,
    expect: bashSaysNot('`command -v <program>`'),
  },
  {
    label: 'dev: the Grep grant searches the whole repository',
    file: dev,
    find: "Grep finds the run's spec under `docs/`;",
    replace: 'Grep searches the repository;',
    within: bashPermission,
    expect: bashSaysNot("Grep finds the run's spec under `docs/`"),
  },
  {
    label: "dev: the Edit grant no longer waits for the user's digit",
    file: dev,
    find: "the user's digit, changes the command line",
    replace: 'any digit, changes the command line',
    within: bashPermission,
    expect: bashSaysNot("ONE Edit, after the user's digit"),
  },
  {
    label: 'dev: the workflow_spec grant no longer names the triage',
    file: dev,
    find: "in MAP-HANDOFF's COMMIT-FIRST and in `### ESCALATION-TRIAGE`.",
    replace: "in MAP-HANDOFF's COMMIT-FIRST.",
    expect: 'dev: the workflow_spec permission does not say «and in `### ESCALATION-TRIAGE`»',
  },

  {
    label: 'dev: the DONE-AT-HEAD item renamed',
    file: dev,
    find: '- DONE-AT-HEAD — a phase whose tasks the code at HEAD',
    replace: '- DONE-PHASE — a phase whose tasks the code at HEAD',
    within: doneAtHead,
    expect: 'dev: the execute_step branch has no `- DONE-AT-HEAD —` item',
  },
  {
    label: 'dev: DONE-AT-HEAD loses its trigger',
    file: dev,
    find: 'the code at HEAD already satisfies (a new',
    replace: 'the escalated run touched (a new',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('a phase whose tasks the code at HEAD already satisfies'),
  },
  {
    label: 'dev: DONE-AT-HEAD allows edits',
    file: dev,
    find: 'with NO edits:',
    replace: 'with edits where needed:',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('is submitted as a success with NO edits'),
  },
  {
    label: 'dev: DONE-AT-HEAD allows rework',
    file: dev,
    find: '— never rework it.',
    replace: '— rework it if needed.',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('never rework it'),
  },
  {
    label: 'dev: DONE-AT-HEAD reuses the old reviewers',
    file: dev,
    find: 'are spawned fresh and get',
    replace: 'are reused and get',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('are spawned fresh'),
  },
  {
    label: 'dev: DONE-AT-HEAD reviewers get the files in part',
    file: dev,
    find: 'name, whole; its harvest',
    replace: 'name; its harvest',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('the files its tasks name, whole'),
  },
  {
    label: 'dev: DONE-AT-HEAD harvests again',
    file: dev,
    find: 'its harvest is `[]` with the usual',
    replace: 'its harvest is the usual',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('its harvest is `[]` with the usual `used_notes` declaration'),
  },
  {
    label: 'dev: DONE-AT-HEAD answers a red gate with no edits again',
    file: dev,
    find: 'A retry after its red gate is ordinary phase work.',
    replace: 'A retry after its red gate is submitted the same way.',
    within: doneAtHead,
    expect: doneAtHeadSaysNot('A retry after its red gate is ordinary phase work'),
  },
  {
    label: 'dev: DONE-AT-HEAD and the Submit item swap places',
    file: dev,
    find: submitItem + doneAtHeadItem,
    replace: doneAtHeadItem + submitItem,
    expect: doneAtHeadOutOfPlace,
  },
  {
    label: 'dev: a copy of DONE-AT-HEAD stands before the Submit item, the original kept',
    file: dev,
    find: submitItem + doneAtHeadItem,
    replace: doneAtHeadItem + submitItem + doneAtHeadItem,
    expect: doneAtHeadOutOfPlace,
  },
  {
    label: 'dev: a copy of the Submit item stands after DONE-AT-HEAD, the original kept',
    file: dev,
    within: doneAtHead,
    find: doneAtHeadItem,
    replace: doneAtHeadItem + submitItem,
    expect: doneAtHeadOutOfPlace,
  },
  {
    label: 'dev: the Submit item of the execute_step branch is renamed',
    file: dev,
    find: '- Submit `workflow_step',
    replace: '- Send `workflow_step',
    expect: submitMissingForDoneAtHead,
  },
  {
    label: 'dev: the Submit item moves past the REVIEW-SPAWN heading, DONE-AT-HEAD left in the branch',
    file: dev,
    find: submitItem + doneAtHeadItem + finalStepItem + '\n' + reviewSpawnHeading,
    replace: doneAtHeadItem + finalStepItem + '\n' + reviewSpawnHeading + submitItem + '\n',
    expect: submitMissingForDoneAtHead,
  },
  {
    label: 'dev: REVIEW-SPAWN hands a DONE-AT-HEAD phase the empty diff',
    file: dev,
    find: 'DIFF (for a DONE-AT-HEAD phase, the files its tasks name, whole),',
    replace: 'DIFF,',
    expect: 'dev: REVIEW-SPAWN does not say «(for a DONE-AT-HEAD phase, the files its tasks name, whole)»',
  },

  {
    label: 'dev: the ESCALATION-TRIAGE rule renamed',
    file: dev,
    find: '- ESCALATION-TRIAGE — on `RUN ESCALATED`',
    replace: '- ESCALATION — on `RUN ESCALATED`',
    expect: 'dev: no `- ESCALATION-TRIAGE —` bullet in Rules',
  },
  {
    label: 'dev: the ESCALATION-TRIAGE rule loses its trigger',
    file: dev,
    find: 'on `RUN ESCALATED` the same response reads',
    replace: 'on a failed run the same response reads',
    expect: 'dev: the `- ESCALATION-TRIAGE —` bullet in Rules does not say «on `RUN ESCALATED` the same response»',
  },
  {
    label: 'dev: the DONE-AT-HEAD rule renamed',
    file: dev,
    find: '- DONE-AT-HEAD — a phase whose tasks HEAD already',
    replace: '- DONE — a phase whose tasks HEAD already',
    expect: 'dev: no `- DONE-AT-HEAD —` bullet in Rules',
  },
  {
    label: 'dev: the DONE-AT-HEAD rule allows rework',
    file: dev,
    find: 'is submitted with no edits, fresh',
    replace: 'is reworked, fresh',
    expect: 'dev: the `- DONE-AT-HEAD —` bullet in Rules does not say «a phase whose tasks HEAD already satisfies is submitted with no edits»',
  },
  {
    label: 'dev: the last rule forbids every done-when run',
    file: dev,
    find: "in the gate's place (ESCALATION-RUN shows a result, never a verdict), ",
    replace: '',
    expect: "dev: the last bullet in Rules does not say «does NOT run done-when commands in the gate's place»",
  },
  {
    label: 'dev: MENU-CONTEXT forgets the triage menus',
    file: dev,
    find: 'the ESCALATION-TRIAGE menus — no engine call',
    replace: '— no engine call',
    expect: "dev: MENU-CONTEXT's uncovered menus do not list «the ESCALATION-TRIAGE menus»",
  },
  {
    label: 'dev: the Output format no longer points at the triage menus',
    file: dev,
    find: 'On `RUN ESCALATED` the questions are the digit menus of',
    replace: 'On `RUN ESCALATED` the questions are numbered prose of',
    expect: 'dev: the Output format does not say «On `RUN ESCALATED` the questions are the digit menus of `### ESCALATION-TRIAGE`»',
  },
];
