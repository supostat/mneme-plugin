// Check (af) of check-skill-handoff: the per-note step closes with RECOMMENDED-CHOICE, one digit
// answering every note by its recommendation. Each rule of the check, with the mutations that
// would stay green without it:
//   R1 the item is found by its opening in every replica — C1–C3 rename the opening;
//   R2 the item is read inside its own section — C4–C6 push it behind a new heading;
//   R3 every clause stands in the item — C7–C34, one per clause: dev 11, diary 11, design 6;
//   R4 the stamp stands in the payloads item — C35–C40, both anchors in every replica;
//   R5 the stamp is read in its own payloads item — C41–C43 split it off by a blank line;
//   R6 dev's queue template note names the chips — C44;
//   R7 dev's SOFT-NONSTOP bullet of Rules names the item — C45.

const dev = 'plugin/skills/dev/SKILL.md';
const diary = 'plugin/skills/diary/SKILL.md';
const design = 'plugin/skills/design/SKILL.md';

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
];
const stampBreaks = [
  { anchor: '{curation, 2,', find: '{curation, 2,', replace: '{curation, 4,' },
  { anchor: 'one digit, one decision', find: 'one digit, one decision', replace: 'one digit, a decision per note' },
];
const compactClauseBreaks = clauseBreaks.filter((clause) => clause.inCompactReplica);

const replicas = [
  { skill: 'dev', file: dev, sectionName: 'BOUNDARY-CURATION', clauses: clauseBreaks, payloads: /^- dev payloads \(literal\):/m },
  { skill: 'diary', file: diary, sectionName: 'the Curation contract', clauses: clauseBreaks, payloads: /^- diary's payloads \(literal\):/m },
  { skill: 'design', file: design, sectionName: 'the Curation contract', clauses: compactClauseBreaks, payloads: /^- design payloads \(literal\):/m },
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
const stampBreak = ({ skill, file, payloads }, { anchor, find, replace }) => ({
  label: `${skill}: the payloads item stops stamping the chip with «${anchor}»`,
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
  expect: `${skill}: the payloads item does not stamp RECOMMENDED-CHOICE with «{curation, 2,»`,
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
