// Check (af) of check-skill-handoff: the per-note step closes with RECOMMENDED-CHOICE, one digit
// answering every note by its recommendation. Each rule of the check, with the mutations that
// would stay green without it:
//   R1 the item is found by its opening in every replica — C1–C4 rename the opening;
//   R2 the item is read inside its own section — C5–C8 push it behind a new heading;
//   R3 every clause stands in the item — C9–C50, one per clause: dev 14, diary 14, design 7,
//      grill-agent 7;
//   R4 the stamp stands in the payloads item — C51–C74, six breaks in every replica: the whole
//      value broken in its options_n, its recommended_position and its chosen_position, then
//      IDENTICAL, one digit, one decision and the pairs chip's no call;
//   R5 the stamp is read in its own payloads item — C75–C78 split it off by a blank line;
//   R6 dev's queue template note names the chips — C79;
//   R7 dev's SOFT-NONSTOP bullet of Rules names the item — C80.

const dev = 'plugin/skills/dev/SKILL.md';
const diary = 'plugin/skills/diary/SKILL.md';
const design = 'plugin/skills/design/SKILL.md';
const grillAgent = 'plugin/skills/grill-agent/SKILL.md';

const ITEM_OPENING = '- RECOMMENDED-CHOICE —';
const recommendedChoiceItem = /^- RECOMMENDED-CHOICE —/m;

const clauseBreaks = [
  { anchor: '`1 — по рекомендациям: <пары>`', find: '`1 — по рекомендациям: <пары>`', replace: '`1 — по рекомендациям`', inCompactReplica: true },
  { anchor: "spelled out from every note's own recommendation", find: "spelled out from every note's own recommendation", replace: 'spelled out from the notes', inCompactReplica: true },
  { anchor: '`2 — отвечу парами`', find: '`2 — отвечу парами`', replace: '`2 — пары`', inCompactReplica: true },
  { anchor: 'are one DECISION', find: 'are one DECISION', replace: 'are two menus', inCompactReplica: false },
  { anchor: 'a lone digit picks a chip', find: 'a lone digit picks a chip', replace: 'a lone digit is ignored', inCompactReplica: true },
  { anchor: 'a «<номер> <цифра>» pair answers its note', find: 'a «<номер> <цифра>» pair answers its note', replace: 'a «<номер> <цифра>» pair is ignored', inCompactReplica: true },
  { anchor: 'as if its pair were typed', find: 'as if its pair were typed', replace: 'whatever its pair says', inCompactReplica: false },
  { anchor: '`позже` makes no call', find: '`позже` makes no call', replace: '`позже` resolves', inCompactReplica: true },
  { anchor: 're-asks it alone', find: 're-asks it alone', replace: 're-asks the queue', inCompactReplica: false },
  { anchor: 'Digit `2` makes no call', find: 'Digit `2` makes no call', replace: 'Digit `2` resolves', inCompactReplica: false },
  {
    anchor: "`2` when a note's recommendation is `заменить <id>`",
    find: "`2` when a note's recommendation is",
    replace: "`2` when a note's recommendation names",
    inCompactReplica: false,
  },
  { anchor: 'Exactly one chip carries «← рекомендую»', find: 'Exactly one chip carries', replace: 'One chip may carry', inCompactReplica: true },
  { anchor: 'the reason naming that note', find: 'the reason naming that note', replace: 'with no reason', inCompactReplica: false },
  { anchor: 'and `1` otherwise', find: 'and `1` otherwise', replace: 'and none otherwise', inCompactReplica: false },
];
const STAMP_VALUE = '{curation, 2, <позиция «← рекомендую» в закрывающем меню>, 1}';
const stampBreaks = [
  { anchor: STAMP_VALUE, breaks: 'its options_n turns 4', find: '{curation, 2,', replace: '{curation, 4,' },
  { anchor: STAMP_VALUE, breaks: 'its recommended_position points at a note menu', find: 'закрывающем меню>', replace: 'меню заметки>' },
  { anchor: STAMP_VALUE, breaks: 'its chosen_position takes 1|2', find: 'меню>, 1}', replace: 'меню>, 1|2}' },
  { anchor: 'every resolve it makes with the IDENTICAL', breaks: 'each resolve takes its own payload', find: 'with the IDENTICAL', replace: 'with its own' },
  { anchor: 'one digit, one decision', breaks: 'one digit counts a decision per note', find: 'one digit, one decision', replace: 'one digit, a decision per note' },
  { anchor: '`2 — отвечу парами` makes no call', breaks: 'the pairs chip resolves every pair', find: 'makes no call', replace: 'resolves every pair' },
];
const compactClauseBreaks = clauseBreaks.filter((clause) => clause.inCompactReplica);

const replicas = [
  { skill: 'dev', file: dev, sectionName: 'BOUNDARY-CURATION', clauses: clauseBreaks, payloads: /^- dev payloads \(literal\):/m },
  { skill: 'diary', file: diary, sectionName: 'the Curation contract', clauses: clauseBreaks, payloads: /^- diary's payloads \(literal\):/m },
  { skill: 'design', file: design, sectionName: 'the Curation contract', clauses: compactClauseBreaks, payloads: /^- design payloads \(literal\):/m },
  {
    skill: 'grill-agent',
    file: grillAgent,
    sectionName: 'the finale',
    clauses: compactClauseBreaks,
    payloads: /^- The finale's staged-note curation carries\b/m,
  },
];

const lacksItem = ({ skill, sectionName }) => `${skill}: ${sectionName} lacks the \`- RECOMMENDED-CHOICE —\` item`;

const openingRename = (replica) => ({
  label: `${replica.skill}: the RECOMMENDED-CHOICE item loses its opening`,
  file: replica.file,
  within: recommendedChoiceItem,
  find: ITEM_OPENING,
  replace: '- RECOMMENDED CHOICE —',
  expect: lacksItem(replica),
});
const headingBeforeItem = (replica) => ({
  label: `${replica.skill}: the RECOMMENDED-CHOICE item falls out of ${replica.sectionName} behind a new heading`,
  file: replica.file,
  within: recommendedChoiceItem,
  find: ITEM_OPENING,
  replace: `### Per-note details\n\n${ITEM_OPENING}`,
  expect: lacksItem(replica),
});
const clauseBreak = ({ skill, file }, { anchor, find, replace }) => ({
  label: `${skill}: the RECOMMENDED-CHOICE item stops saying «${anchor}»`,
  file,
  within: recommendedChoiceItem,
  find,
  replace,
  expect: `${skill}: the RECOMMENDED-CHOICE item does not say «${anchor}»`,
});
const stampBreak = ({ skill, file, payloads }, { anchor, breaks, find, replace }) => ({
  label: `${skill}: the RECOMMENDED-CHOICE stamp breaks — ${breaks}`,
  file,
  within: payloads,
  find,
  replace,
  expect: `${skill}: the payloads item does not stamp RECOMMENDED-CHOICE with «${anchor}»`,
});
const stampSplitOff = ({ skill, file, payloads }) => ({
  label: `${skill}: a blank line splits the RECOMMENDED-CHOICE stamp off the payloads item`,
  file,
  within: payloads,
  find: '. The RECOMMENDED-CHOICE',
  replace: '.\n\nThe RECOMMENDED-CHOICE',
  expect: `${skill}: the payloads item does not stamp RECOMMENDED-CHOICE with «${STAMP_VALUE}»`,
});

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  ...replicas.map(openingRename),
  ...replicas.map(headingBeforeItem),
  ...replicas.flatMap((replica) => replica.clauses.map((clause) => clauseBreak(replica, clause))),
  ...replicas.flatMap((replica) => stampBreaks.map((stamp) => stampBreak(replica, stamp))),
  ...replicas.map(stampSplitOff),
  {
    label: 'dev: the note under the queue template stops naming the RECOMMENDED-CHOICE chips',
    file: dev,
    within: /^\(the «← рекомендую: <причина одной строкой>» suffix rides exactly ONE of the four options\b/m,
    find: 'with the RECOMMENDED-CHOICE chips',
    replace: 'with the chips',
    expect: 'dev: the note under the queue template does not say «closing with the RECOMMENDED-CHOICE chips»',
  },
  {
    label: 'dev: the SOFT-NONSTOP bullet of Rules stops naming RECOMMENDED-CHOICE',
    file: dev,
    within: /^- SOFT-NONSTOP\b/m,
    find: 'closes with RECOMMENDED-CHOICE',
    replace: 'closes with its chips',
    expect: 'dev: the SOFT-NONSTOP bullet of Rules does not say «closes with RECOMMENDED-CHOICE»',
  },
];
