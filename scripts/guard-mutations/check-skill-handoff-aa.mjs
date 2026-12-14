// Check (aa) of check-skill-handoff: the last phase's staged notes are curated on RUN COMPLETE,
// before the commit and the map. One mutation per clause of the TERMINAL-CURATION section, one per
// place outside it that names the section, and two moves: the closing-digit bullet carried under
// the MAP-HANDOFF heading and the terminal head carried into the коммит-блок paragraph, so only
// checks scoped to their own section and paragraph go red on them.

const dev = 'plugin/skills/dev/SKILL.md';
const runCompleteTerminal = /^- `RUN COMPLETE`/m;
const handoffDecision = /^- HANDOFF-DECISION\b/m;

const terminalCurationClauseBreak = (anchor, find, replace) => ({
  label: `dev: TERMINAL-CURATION drops «${anchor}»`,
  file: dev,
  find,
  replace,
  expect: `dev: TERMINAL-CURATION does not say «${anchor}»`,
});

const closingDigitBullet = [
  '- THE CLOSING DIGIT — `### MAP-HANDOFF` runs in the response that closes the notes question: after',
  '  the resolves and the «принято/отклонено/осталось» report on `1` or `3`, or on the per-note',
  '  answers once no note awaits a digit; on `4 — дальше` the notes stay queued, no call is made, and',
  '  MAP-HANDOFF runs at once in that response. MAP-HANDOFF itself is unchanged: when it reaches',
  '  COMMIT-FIRST, that commit block is the commit block of COMMIT-TURN-SPLIT and closes the',
  '  response; touched sections with nothing uncommitted close it with the two-chip map menu; with',
  '  nothing for MAP-HANDOFF to show, the response ends on the report — this section adds no commit',
  '  of its own.',
].join('\n');
const mapHandoffHeading = '### MAP-HANDOFF — the map after `RUN COMPLETE`';

const terminalHeadLine = [
  '«Прогон',
  'завершён: фаза <phase_id> положила в staging <N> заметок, всего в очереди <Q> — строки file:line',
  'сейчас свежие.»',
].join('\n');
const terminalHeadTail = [
  ' in place of the boundary\'s two sentences: <N> is the harvest line\'s count, <Q> the',
  'number of cards `staging_list` showed. The declaration line is left out — the terminal\'s summary',
  'already carries the usage aggregate; the queue and the batch menu stay as they are.',
].join('\n');
const commitBlockOpening = '**коммит-блок** — the COMMIT-TURN-SPLIT render';
const terminalHeadBroken = 'dev: the TERMINAL-HEAD paragraph of the templates does not carry';

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: 'dev: the TERMINAL-CURATION heading loses its name',
    file: dev,
    find: "### TERMINAL-CURATION — the last phase's notes",
    replace: "### TERMINAL CURATION — the last phase's notes",
    expect: 'dev: no `### TERMINAL-CURATION` section',
  },
  terminalCurationClauseBreak(
    'Harvested <N> artifact(s)',
    '`Harvested <N> artifact(s) for phase',
    '`Harvested <count> artifact(s) for phase',
  ),
  terminalCurationClauseBreak('Harvested 0 artifact(s)', '`Harvested 0 artifact(s)` → no staging call', '`Harvested none` → no staging call'),
  terminalCurationClauseBreak('no harvest line reads as N = 0', 'no harvest line reads as N = 0', 'a missing line counts as zero'),
  terminalCurationClauseBreak(
    '`staging_list` shows the whole staging queue',
    '`staging_list` shows the whole staging queue',
    '`staging_list` shows the staging notes of this run',
  ),
  terminalCurationClauseBreak(
    '`### BOUNDARY-CURATION` as it stands',
    '`### BOUNDARY-CURATION` as it stands',
    '`### BOUNDARY-CURATION` in a short form',
  ),
  terminalCurationClauseBreak(
    '`### MAP-HANDOFF` does not run in the first response',
    '`### MAP-HANDOFF` does not run in',
    '`### MAP-HANDOFF` may run in',
  ),
  terminalCurationClauseBreak(
    'runs in the response that closes the notes question',
    'runs in the response that closes the notes question',
    'runs right after the queue is shown',
  ),
  terminalCurationClauseBreak(
    'on `4 — дальше` the notes stay queued',
    'on `4 — дальше` the notes stay queued',
    'on `4 — дальше` the notes are rejected',
  ),
  terminalCurationClauseBreak(
    'is the commit block of COMMIT-TURN-SPLIT',
    'is the commit block of COMMIT-TURN-SPLIT',
    'comes after a commit block of its own',
  ),
  terminalCurationClauseBreak(
    'a response that still asks about a note runs no `### MAP-HANDOFF`',
    'a response that still asks about a note runs no `### MAP-HANDOFF`',
    'a response that still asks about a note runs `### MAP-HANDOFF` too',
  ),
  terminalCurationClauseBreak(
    'the response ends on the report',
    'the response ends on the report',
    'the response adds a commit block of its own',
  ),
  {
    label: 'dev: the closing-digit bullet moves out of TERMINAL-CURATION under the MAP-HANDOFF heading',
    file: dev,
    find: `${closingDigitBullet}\n\n${mapHandoffHeading}\n`,
    replace: `\n${mapHandoffHeading}\n\n${closingDigitBullet}\n`,
    expect: 'dev: TERMINAL-CURATION does not say «runs in the response that closes the notes question»',
  },
  {
    label: 'dev: the RUN COMPLETE terminal stops naming TERMINAL-CURATION',
    file: dev,
    within: runCompleteTerminal,
    find: 'TERMINAL-CURATION',
    replace: 'TERMINAL CURATION',
    all: true,
    expect: 'dev: the RUN COMPLETE terminal does not name TERMINAL-CURATION',
  },
  {
    label: 'dev: the RUN COMPLETE terminal hands over to MAP-HANDOFF before TERMINAL-CURATION',
    file: dev,
    within: runCompleteTerminal,
    find: 'Then\n  `### TERMINAL-CURATION` when',
    replace: 'Then\n  `### MAP-HANDOFF` first, then `### TERMINAL-CURATION` when',
    expect: 'dev: the RUN COMPLETE terminal names MAP-HANDOFF before TERMINAL-CURATION',
  },
  {
    label: 'dev: Permissions stop granting the staging tools to TERMINAL-CURATION',
    file: dev,
    find: 'stop and, through `### TERMINAL-CURATION`, at the `RUN COMPLETE` terminal',
    replace: 'stop and at the `RUN COMPLETE` terminal',
    expect: 'dev: Permissions do not grant staging_list / staging_resolve to TERMINAL-CURATION',
  },
  {
    label: 'dev: Permissions stop granting notes_list to TERMINAL-CURATION',
    file: dev,
    find: 'never outside a boundary stop or `### TERMINAL-CURATION`.',
    replace: 'never outside a boundary stop.',
    expect: 'dev: Permissions do not grant notes_list to TERMINAL-CURATION',
  },
  {
    label: 'dev: HANDOFF-DECISION loses the TERMINAL-CURATION exception',
    file: dev,
    within: handoffDecision,
    find: [
      'the TWO exceptions are a `RUN COMPLETE` whose',
      '  `### TERMINAL-CURATION` shows a queue — it closes with the batch menu, and the map waits for',
      '  the digit that closes the notes question — and one whose `### MAP-HANDOFF` found',
    ].join('\n'),
    replace: 'the ONE exception is a `RUN COMPLETE` whose `### MAP-HANDOFF` found',
    expect: 'dev: HANDOFF-DECISION does not except the TERMINAL-CURATION menu of RUN COMPLETE',
  },
  {
    label: 'dev: the TERMINAL-CURATION bullet in Rules loses its name',
    file: dev,
    find: '- TERMINAL-CURATION — on `RUN COMPLETE` whose harvest line',
    replace: '- TERMINAL CURATION — on `RUN COMPLETE` whose harvest line',
    expect: 'dev: no `- TERMINAL-CURATION` bullet in Rules',
  },
  {
    label: 'dev: the OUTPUT-GRAMMAR bullet in Rules drops the TERMINAL-CURATION exception',
    file: dev,
    find: 'exempt, the TERMINAL-CURATION batch menu and the MAP-HANDOFF commit',
    replace: 'exempt, the MAP-HANDOFF commit',
    expect: 'dev: the OUTPUT-GRAMMAR bullet in Rules does not except TERMINAL-CURATION',
  },
  {
    label: 'dev: the TERMINAL-HEAD paragraph loses the terminal head line',
    file: dev,
    find: `is ${terminalHeadLine} in place`,
    replace: 'is a terminal line in place',
    expect: terminalHeadBroken,
  },
  {
    label: 'dev: the terminal head line moves out of TERMINAL-HEAD into the коммит-блок paragraph',
    file: dev,
    find: `is ${terminalHeadLine}${terminalHeadTail}\n\n${commitBlockOpening}`,
    replace: `is the terminal line${terminalHeadTail}\n\n${commitBlockOpening} (${terminalHeadLine.replace(/\n/g, ' ')})`,
    expect: terminalHeadBroken,
  },
];
