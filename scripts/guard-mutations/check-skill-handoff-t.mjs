// Check (t) of check-skill-handoff: dev's harvest evidence rules, the addresses its execute_step
// branch takes for them, and the check before an accept recommendation in the dev and diary
// curations, one mutation per rule of the check. The triggers of OBSERVED-CLAIMS,
// HARVEST-ADDRESSES and ONE-MUTATION-PER-RUN also stand in the HARVEST EVIDENCE line of Rules, and
// VERIFY-BEFORE-ACCEPT stands in two skills, so the paragraph mutations carry `within` — breaking
// an anchor in its rule must go red although its twin remains elsewhere. Anchors that wrap in the
// skill text are broken by a fragment that stands on one line. The «split into the next item»
// mutations open a list item inside a rule: the paragraph still holds the clause, the rule's own
// item does not, so they prove that (t1), (t2), (t3), (t6) and (t7) read the item. The place
// mutations swap the whole HARVEST-ADDRESSES item with each neighbour, `- Do the phase work` and
// `- Submit`, put a copy of one of the three items on the wrong side while the original stays,
// rename each neighbour and push Submit out of the branch behind a heading, so the order check
// goes red on a moved item or copy and names a lost neighbour instead of passing without it. The
// adjacency mutations put a foreign item, a second copy of HARVEST-ADDRESSES or a paragraph between
// blank lines right before Submit, where the order holds and only the `- Submit` item right after
// HARVEST-ADDRESSES goes red. The grant mutations reword each of the six restrictions of dev's
// `- Edit / Write / Bash / Grep:` item, and one splits the calls outside the phase work into the
// next item.

const dev = 'plugin/skills/dev/SKILL.md';
const diary = 'plugin/skills/diary/SKILL.md';
const observedClaims = /^- OBSERVED-CLAIMS\b/m;
const harvestAddresses = /^- HARVEST-ADDRESSES\b/m;
const oneMutation = /^- ONE-MUTATION-PER-RUN\b/m;
const harvestEvidence = /^- HARVEST EVIDENCE\b/m;
const verifyBeforeAccept = /^- VERIFY-BEFORE-ACCEPT\b/m;
const devBoundaryCurationRule = /^- SOFT-NONSTOP\b/m;
const diaryReadGrant = /^- Read \/ Grep: ONLY\b/m;
const diaryFinaleRule = /^- FINALE = HANDOFF-DECISION\b/m;

const phaseWorkItem = [
  '- Do the phase work by role + intent + tasks, reading ONLY from the directive payload. Read / Edit',
  '  / Write / Bash / Grep are for DOING the work, NOT for re-fetching the instruction — never re-read',
  '  a file to reconstruct the task.',
  '',
].join('\n');
const harvestAddressesItem = [
  '- HARVEST-ADDRESSES — the last act of the phase work, after its last edit and',
  '  before the `step_result`, is `grep -n` for every `file:line` a harvest artifact will cite:',
  '  the harvest runs no Bash and no Grep (OBSERVED-CLAIMS), so an address not taken here is',
  '  looked for by Read alone. Live episode: run 221b3a1d — the addresses were taken by',
  '  `grep -n` after `DIRECTIVE: harvest`, against that ban.',
  '',
].join('\n');
const submitItem = [
  '- Submit `workflow_step { run_id, step_result: { phase_id, step_id, attempt, outcome: "success" | "failure" } }`',
  '  — carry `run_id` and echo the three ids exactly. `step_result` and `harvest_artifacts` are',
  '  MUTUALLY EXCLUSIVE.',
  '',
].join('\n');
const harvestAddressesOutOfPlace =
  'dev: HARVEST-ADDRESSES does not stand between the `- Do the phase work` item and the `- Submit` item of the execute_step branch';
const submitNotNextToHarvestAddresses =
  'dev: the `- Submit` item does not follow the `- HARVEST-ADDRESSES —` item directly in the execute_step branch';
const workGrant = /^- Edit \/ Write \/ Bash \/ Grep:/m;
const workGrantSaysNot = (anchor) => `dev: the Edit / Write / Bash / Grep permission does not say «${anchor}»`;

const verifyBeforeAcceptAnchorBreaks = (skill, file) => [
  {
    label: `${skill}: VERIFY-BEFORE-ACCEPT stops reading every cited line`,
    file,
    within: verifyBeforeAccept,
    find: 'every `file:line` the queued notes cite',
    replace: 'every `file:line` the queued notes mention',
    expect: `${skill}: VERIFY-BEFORE-ACCEPT does not say «Read every \`file:line\` the queued notes cite»`,
  },
  {
    label: `${skill}: a refuted claim no longer moves the recommendation off accept`,
    file,
    within: verifyBeforeAccept,
    find: 'moves the recommendation off accept',
    replace: 'keeps the recommendation on accept',
    expect: `${skill}: VERIFY-BEFORE-ACCEPT does not say «moves the recommendation off accept»`,
  },
  {
    label: `${skill}: an unquoted command output counts as verified`,
    file,
    within: verifyBeforeAccept,
    find: 'counts as verified only when the note quotes that output',
    replace: 'counts as verified when the note mentions that output',
    expect: `${skill}: VERIFY-BEFORE-ACCEPT does not say «counts as verified only when the note quotes that output»`,
  },
];

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: 'OBSERVED-CLAIMS loses its bullet name',
    file: dev,
    find: '- OBSERVED-CLAIMS —',
    replace: '- OBSERVED CLAIMS —',
    expect: 'dev: no OBSERVED-CLAIMS bullet in the harvest branch',
  },
  {
    label: 'the harvest rules fall out of the harvest branch behind a new heading',
    file: dev,
    find: '- OBSERVED-CLAIMS —',
    replace: '### Harvest claims\n\n- OBSERVED-CLAIMS —',
    expect: 'dev: no OBSERVED-CLAIMS bullet in the harvest branch',
  },
  {
    label: '«states only what THIS phase observed» leaves OBSERVED-CLAIMS (its twin stays in Rules)',
    file: dev,
    within: observedClaims,
    find: 'states only what THIS phase observed',
    replace: 'states what THIS phase observed',
    expect: 'dev: OBSERVED-CLAIMS does not say «states only what THIS phase observed»',
  },
  {
    label: 'OBSERVED-CLAIMS stops tying a cited output to a command run in execute_step',
    file: dev,
    within: observedClaims,
    find: 'the output of a command run in',
    replace: 'the output of a command seen in',
    expect: 'dev: OBSERVED-CLAIMS does not say «the output of a command run in»',
  },
  {
    label: 'OBSERVED-CLAIMS lets an unobserved cause into the artifact',
    file: dev,
    within: observedClaims,
    find: 'a cause the phase did not observe stays out of the artifact',
    replace: 'a cause the phase did not observe is marked in the artifact',
    expect: 'dev: OBSERVED-CLAIMS does not say «a cause the phase did not observe stays out of the artifact»',
  },
  {
    label: 'OBSERVED-CLAIMS lets the harvest skip re-reading the lines it cites (its twin stays in Rules)',
    file: dev,
    within: observedClaims,
    find: 'Reads every `file:line` the artifacts cite',
    replace: 'may Read the `file:line` the artifacts cite',
    expect: 'dev: OBSERVED-CLAIMS does not say «Reads every `file:line` the artifacts cite»',
  },
  {
    label: 'OBSERVED-CLAIMS lets a line be read before the last edit of its file',
    file: dev,
    within: observedClaims,
    find: 'made after the last edit of its file',
    replace: 'made at any point of the harvest',
    expect: 'dev: OBSERVED-CLAIMS does not say «made after the last edit of its file»',
  },
  {
    label: 'OBSERVED-CLAIMS lets the harvest go out before every Read has answered',
    file: dev,
    within: observedClaims,
    find: 'once every Read has answered',
    replace: 'together with the Reads',
    expect: 'dev: OBSERVED-CLAIMS does not say «only once every Read has answered»',
  },
  {
    label: 'OBSERVED-CLAIMS lets the Reads ride the batch of the harvest call',
    file: dev,
    within: observedClaims,
    find: 'never in the same batch',
    replace: 'even in the same batch',
    expect: 'dev: OBSERVED-CLAIMS does not say «never in the same batch»',
  },
  {
    label: 'OBSERVED-CLAIMS keeps a claim whose line moved and was not found again',
    file: dev,
    within: observedClaims,
    find: 'or the claim leaves the artifact',
    replace: 'or the claim keeps its old address',
    expect: 'dev: OBSERVED-CLAIMS does not say «or the claim leaves the artifact»',
  },
  {
    label: 'OBSERVED-CLAIMS lets the harvest run Bash and Grep',
    file: dev,
    within: observedClaims,
    find: 'Grep are phase work only',
    replace: 'Grep are allowed here',
    expect: 'dev: OBSERVED-CLAIMS does not say «runs nothing (Bash and Grep are phase work only)»',
  },
  {
    label: 'OBSERVED-CLAIMS stops sending the harvest to HARVEST-ADDRESSES for its addresses',
    file: dev,
    within: observedClaims,
    find: 'come from HARVEST-ADDRESSES',
    replace: 'come from memory',
    expect: 'dev: OBSERVED-CLAIMS does not say «its addresses come from HARVEST-ADDRESSES»',
  },
  {
    label: 'OBSERVED-CLAIMS lets the harvest look for a moved line by Grep',
    file: dev,
    within: observedClaims,
    find: 'found by Read near',
    replace: 'found by Grep near',
    expect: 'dev: OBSERVED-CLAIMS does not say «is found by Read near its old address»',
  },
  {
    label: 'OBSERVED-CLAIMS: a clause split into the next list item no longer counts',
    file: dev,
    within: observedClaims,
    find: 'artifact. The harvest runs nothing',
    replace: 'artifact.\n- The harvest runs nothing',
    expect: 'dev: OBSERVED-CLAIMS does not say «runs nothing (Bash and Grep are phase work only)»',
  },
  {
    label: 'HARVEST-ADDRESSES loses its item name',
    file: dev,
    find: '- HARVEST-ADDRESSES —',
    replace: '- HARVEST ADDRESSES —',
    expect: 'dev: the execute_step branch has no `- HARVEST-ADDRESSES —` item',
  },
  {
    label: 'HARVEST-ADDRESSES falls out of the execute_step branch behind a new heading',
    file: dev,
    find: '- HARVEST-ADDRESSES —',
    replace: '### Phase addresses\n\n- HARVEST-ADDRESSES —',
    expect: 'dev: the execute_step branch has no `- HARVEST-ADDRESSES —` item',
  },
  {
    label: 'HARVEST-ADDRESSES stops being the last act of the phase work (its twin stays in Rules)',
    file: dev,
    within: harvestAddresses,
    find: 'the last act of the phase work',
    replace: 'one act of the phase work',
    expect: 'dev: HARVEST-ADDRESSES does not say «the last act of the phase work»',
  },
  {
    label: 'HARVEST-ADDRESSES lets the addresses be taken before the last edit',
    file: dev,
    within: harvestAddresses,
    find: 'after its last edit',
    replace: 'before its edits',
    expect: 'dev: HARVEST-ADDRESSES does not say «after its last edit»',
  },
  {
    label: 'HARVEST-ADDRESSES lets the addresses be taken after the step result',
    file: dev,
    within: harvestAddresses,
    find: 'before the `step_result`',
    replace: 'after the `step_result`',
    expect: 'dev: HARVEST-ADDRESSES does not say «before the `step_result`»',
  },
  {
    label: 'HARVEST-ADDRESSES leaves some cited lines without an address',
    file: dev,
    within: harvestAddresses,
    find: '`grep -n` for every `file:line`',
    replace: '`grep -n` for some `file:line`',
    expect: 'dev: HARVEST-ADDRESSES does not say «is `grep -n` for every `file:line` a harvest artifact will cite»',
  },
  {
    label: 'HARVEST-ADDRESSES: a clause split into the next list item no longer counts',
    file: dev,
    within: harvestAddresses,
    find: 'after its last edit and',
    replace: 'after its last edit.\n- And',
    expect: 'dev: HARVEST-ADDRESSES does not say «before the `step_result`»',
  },
  {
    label: 'HARVEST-ADDRESSES lets the harvest run Grep',
    file: dev,
    within: harvestAddresses,
    find: 'the harvest runs no Bash and no Grep',
    replace: 'the harvest runs no Bash',
    expect: 'dev: HARVEST-ADDRESSES does not say «the harvest runs no Bash and no Grep»',
  },
  {
    label: 'HARVEST-ADDRESSES moves after the Submit item',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: submitItem + harvestAddressesItem,
    expect: harvestAddressesOutOfPlace,
  },
  {
    label: 'HARVEST-ADDRESSES moves before the phase work item',
    file: dev,
    find: phaseWorkItem + harvestAddressesItem,
    replace: harvestAddressesItem + phaseWorkItem,
    expect: harvestAddressesOutOfPlace,
  },
  {
    label: 'a copy of HARVEST-ADDRESSES stands after the Submit item, the original kept',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: harvestAddressesItem + submitItem + harvestAddressesItem,
    expect: harvestAddressesOutOfPlace,
  },
  {
    label: 'a copy of the phase work item stands after HARVEST-ADDRESSES',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: harvestAddressesItem + phaseWorkItem + submitItem,
    expect: harvestAddressesOutOfPlace,
  },
  {
    label: 'a copy of the Submit item stands before HARVEST-ADDRESSES',
    file: dev,
    find: phaseWorkItem + harvestAddressesItem,
    replace: phaseWorkItem + submitItem + harvestAddressesItem,
    expect: harvestAddressesOutOfPlace,
  },
  {
    label: 'the Submit item falls out of the execute_step branch behind a new heading',
    file: dev,
    find: '- Submit `workflow_step',
    replace: '### Submission\n\n- Submit `workflow_step',
    expect: 'dev: the execute_step branch has no `- Submit` item — the place of HARVEST-ADDRESSES cannot be checked',
  },
  {
    label: 'the Submit item of the execute_step branch is renamed',
    file: dev,
    find: '- Submit `workflow_step',
    replace: '- Send `workflow_step',
    expect: 'dev: the execute_step branch has no `- Submit` item — the place of HARVEST-ADDRESSES cannot be checked',
  },
  {
    label: 'the phase work item of the execute_step branch is renamed',
    file: dev,
    find: '- Do the phase work by role',
    replace: '- Work the phase by role',
    expect: 'dev: the execute_step branch has no `- Do the phase work` item — the place of HARVEST-ADDRESSES cannot be checked',
  },
  {
    label: 'a foreign item stands between HARVEST-ADDRESSES and the Submit item',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: harvestAddressesItem + '- NOTE — the harvest reads the addresses back.\n' + submitItem,
    expect: submitNotNextToHarvestAddresses,
  },
  {
    label: 'a second copy of HARVEST-ADDRESSES stands right after the original, both before Submit',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: harvestAddressesItem + harvestAddressesItem + submitItem,
    expect: submitNotNextToHarvestAddresses,
  },
  {
    label: 'a paragraph between blank lines stands between HARVEST-ADDRESSES and the Submit item',
    file: dev,
    within: harvestAddresses,
    find: harvestAddressesItem + submitItem,
    replace: harvestAddressesItem + '\nThe harvest reads the addresses back.\n\n' + submitItem,
    expect: submitNotNextToHarvestAddresses,
  },
  {
    label: 'the work grant opens Edit, Write, Bash and Grep to the harvest',
    file: dev,
    within: workGrant,
    find: "YES, but ONLY as the `execute_step` branch's phase work",
    replace: "YES, also as the harvest's work",
    expect: workGrantSaysNot("YES, but ONLY as the `execute_step` branch's phase work"),
  },
  {
    label: 'the work grant lets the agent reconstruct a directive',
    file: dev,
    within: workGrant,
    find: 'NEVER to reconstruct',
    replace: 'Also to reconstruct',
    expect: workGrantSaysNot("NEVER to reconstruct a directive's instruction"),
  },
  {
    label: 'the work grant allows substituting the verdict',
    file: dev,
    within: workGrant,
    find: 'what is FORBIDDEN is SUBSTITUTING',
    replace: 'what is ALLOWED is SUBSTITUTING',
    expect: workGrantSaysNot('what is FORBIDDEN is SUBSTITUTING the verdict'),
  },
  {
    label: "the work grant lets the agent's own run decide the phase",
    file: dev,
    within: workGrant,
    find: "only the engine's `Gate verdict for …` decides",
    replace: "the engine's `Gate verdict for …` or your own run decides",
    expect: workGrantSaysNot("only the engine's `Gate verdict for …` decides PASS / FAIL"),
  },
  {
    label: "the work grant lets the agent report its run as the gate's outcome",
    file: dev,
    within: workGrant,
    find: 'so never report your own',
    replace: 'so you may report your own',
    expect: workGrantSaysNot("never report your own run as the gate's outcome"),
  },
  {
    label: 'the work grant opens the list of calls outside the phase work',
    file: dev,
    within: workGrant,
    find: 'Outside phase work Bash runs only',
    replace: 'Outside phase work Bash runs also',
    expect: workGrantSaysNot('Outside phase work Bash runs only'),
  },
  {
    label: 'the calls outside the phase work split into the next item',
    file: dev,
    within: workGrant,
    find: 'outcome. Outside phase work Bash runs only',
    replace: 'outcome.\n- Outside phase work Bash runs only',
    expect: workGrantSaysNot('Outside phase work Bash runs only'),
  },
  {
    label: 'ONE-MUTATION-PER-RUN loses its bullet name',
    file: dev,
    find: '- ONE-MUTATION-PER-RUN —',
    replace: '- ONE MUTATION PER RUN —',
    expect: 'dev: no ONE-MUTATION-PER-RUN bullet in the harvest branch',
  },
  {
    label: '«exactly one mutation» leaves ONE-MUTATION-PER-RUN (its twin stays in Rules)',
    file: dev,
    within: oneMutation,
    find: 'carries exactly one mutation',
    replace: 'carries a mutation',
    expect: 'dev: ONE-MUTATION-PER-RUN does not say «exactly one mutation»',
  },
  {
    label: 'ONE-MUTATION-PER-RUN stops naming the mutation → check pairs',
    file: dev,
    within: oneMutation,
    find: 'which mutation broke which check',
    replace: 'which checks broke',
    expect: 'dev: ONE-MUTATION-PER-RUN does not say «which mutation broke which check»',
  },
  {
    label: 'ONE-MUTATION-PER-RUN lets a two-mutation run prove something',
    file: dev,
    within: oneMutation,
    find: 'with two mutations applied proves neither',
    replace: 'with two mutations applied proves both',
    expect: 'dev: ONE-MUTATION-PER-RUN does not say «A run with two mutations applied proves neither»',
  },
  {
    label: 'ONE-MUTATION-PER-RUN: a clause split into the next list item no longer counts',
    file: dev,
    within: oneMutation,
    find: '; the artifact names each pair',
    replace: '.\n- The artifact names each pair',
    expect: 'dev: ONE-MUTATION-PER-RUN does not say «which mutation broke which check»',
  },
  {
    label: 'the HARVEST EVIDENCE line of Rules loses its name',
    file: dev,
    find: '- HARVEST EVIDENCE —',
    replace: '- HARVEST PROOF —',
    expect: 'dev: no HARVEST EVIDENCE line in Rules',
  },
  {
    label: 'the HARVEST EVIDENCE line stops repeating the OBSERVED-CLAIMS trigger',
    file: dev,
    within: harvestEvidence,
    find: 'states only what THIS phase observed',
    replace: 'states what THIS phase observed',
    expect: 'dev: the HARVEST EVIDENCE rule line does not repeat «states only what THIS phase observed»',
  },
  {
    label: 'the HARVEST EVIDENCE line stops repeating the ONE-MUTATION-PER-RUN trigger',
    file: dev,
    within: harvestEvidence,
    find: 'exactly one mutation',
    replace: 'one mutation',
    expect: 'dev: the HARVEST EVIDENCE rule line does not repeat «exactly one mutation»',
  },
  {
    label: 'the HARVEST EVIDENCE line stops repeating the re-read trigger of OBSERVED-CLAIMS',
    file: dev,
    within: harvestEvidence,
    find: 'Reads every `file:line` the artifacts cite',
    replace: 'may Read the `file:line` the artifacts cite',
    expect: 'dev: the HARVEST EVIDENCE rule line does not repeat «Reads every `file:line` the artifacts cite»',
  },
  {
    label: 'the HARVEST EVIDENCE line stops repeating the HARVEST-ADDRESSES trigger',
    file: dev,
    within: harvestEvidence,
    find: 'the last act of the phase work',
    replace: 'one act of the phase work',
    expect: 'dev: the HARVEST EVIDENCE rule line does not repeat «the last act of the phase work»',
  },
  {
    label: 'the HARVEST EVIDENCE line: a trigger split into the next list item no longer counts',
    file: dev,
    within: harvestEvidence,
    find: '(HARVEST-ADDRESSES), and the harvest Reads',
    replace: '(HARVEST-ADDRESSES).\n- The harvest Reads',
    expect: 'dev: the HARVEST EVIDENCE rule line does not repeat «Reads every `file:line` the artifacts cite»',
  },
  {
    label: 'dev: VERIFY-BEFORE-ACCEPT loses its bullet name',
    file: dev,
    find: '- VERIFY-BEFORE-ACCEPT —',
    replace: '- VERIFY BEFORE ACCEPT —',
    expect: 'dev: no VERIFY-BEFORE-ACCEPT bullet in BOUNDARY-CURATION',
  },
  {
    label: 'dev: VERIFY-BEFORE-ACCEPT falls out of BOUNDARY-CURATION behind a new heading',
    file: dev,
    find: '- VERIFY-BEFORE-ACCEPT —',
    replace: '### Verification\n\n- VERIFY-BEFORE-ACCEPT —',
    expect: 'dev: no VERIFY-BEFORE-ACCEPT bullet in BOUNDARY-CURATION',
  },
  ...verifyBeforeAcceptAnchorBreaks('dev', dev),
  {
    label: 'diary: VERIFY-BEFORE-ACCEPT loses its bullet name',
    file: diary,
    find: '- VERIFY-BEFORE-ACCEPT —',
    replace: '- VERIFY BEFORE ACCEPT —',
    expect: 'diary: no VERIFY-BEFORE-ACCEPT bullet in the Curation contract',
  },
  ...verifyBeforeAcceptAnchorBreaks('diary', diary),
  {
    label: 'dev: the BOUNDARY-CURATION line of Rules stops naming VERIFY-BEFORE-ACCEPT',
    file: dev,
    within: devBoundaryCurationRule,
    find: 'VERIFY-BEFORE-ACCEPT',
    replace: 'a check',
    expect: 'dev: Rules does not name VERIFY-BEFORE-ACCEPT',
  },
  {
    label: 'diary: Permissions stops granting the Read of VERIFY-BEFORE-ACCEPT',
    file: diary,
    within: diaryReadGrant,
    find: '(VERIFY-BEFORE-ACCEPT)',
    replace: '(the curation check)',
    expect: 'diary: Permissions does not grant the Read of VERIFY-BEFORE-ACCEPT',
  },
  {
    label: 'diary: the FINALE line of Rules stops naming VERIFY-BEFORE-ACCEPT',
    file: diary,
    within: diaryFinaleRule,
    find: 'VERIFY-BEFORE-ACCEPT',
    replace: 'a check',
    expect: 'diary: Rules does not name VERIFY-BEFORE-ACCEPT',
  },
];
