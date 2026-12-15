// Check (ac) of check-skill-handoff: a re-described map section keeps its stored anchors and terms.
// One mutation per clause of STORED-ANCHORS — the INPUT item, the four LIMITS clauses, the six
// VALIDATE clauses, the finale's counts, the Read permission, the Rules bullet and its word.

const map = 'plugin/skills/map/SKILL.md';
const validateParagraph = /^The main agent VALIDATES\b/m;
const finaleCounts = /^2\. The counts:/m;

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: 'map: INPUT hands the describer only the stored body again',
    file: map,
    find: 'its body, its anchors and its terms',
    replace: 'its body',
    expect: 'map: the spawn INPUT does not hand over «its body, its anchors and its terms»',
  },
  {
    label: "map: a re-described section starts its anchors from the graph's draft",
    file: map,
    find: 'anchors start from the stored anchors',
    replace: 'anchors start from `draft.anchors`',
    expect: 'map: the LIMITS item does not say «anchors start from the stored anchors»',
  },
  {
    label: 'map: a live stored anchor may leave at will',
    file: map,
    find: 'leaves only when its path no longer',
    replace: 'leaves whenever the describer drops it or its path no longer',
    expect: 'map: the LIMITS item does not say «a stored anchor leaves only when its path no longer exists»',
  },
  {
    label: 'map: the stored key files no longer count toward the five',
    file: map,
    find: 'the stored key files count toward the 5',
    replace: 'the new key files count toward the 5',
    expect: 'map: the LIMITS item does not say «the stored key files count toward the 5»',
  },
  {
    label: "map: a re-described section starts its terms from the graph's draft",
    file: map,
    find: 'terms start from the stored terms',
    replace: 'terms start from `draft.terms`',
    expect: 'map: the LIMITS item does not say «terms start from the stored terms',
  },
  {
    label: 'map: VALIDATE compares only the stored anchors that are files',
    file: map,
    find: 'every stored anchor whose path still exists',
    replace: 'every stored anchor whose file still exists',
    expect: 'map: VALIDATE does not say «every stored anchor whose path still exists',
  },
  {
    label: 'map: the re-spawn objection no longer names the lost anchors',
    file: map,
    find: 'the objection naming the anchors it lost',
    replace: 'the objection',
    expect: 'map: VALIDATE does not say «the objection naming the anchors it lost»',
  },
  {
    label: 'map: VALIDATE loses the skip of a second loss',
    file: map,
    within: validateParagraph,
    find: '«черновик потерял якоря раздела» and the cluster is skipped',
    replace: '«черновик отложен» and the cluster is skipped',
    expect: 'map: VALIDATE does not say ««черновик потерял якоря раздела» and the cluster is skipped»',
  },
  {
    label: 'map: a lost anchor may be put back by hand',
    file: map,
    find: 'a lost anchor is never put back by hand',
    replace: 'a lost anchor is put back by hand',
    expect: 'map: VALIDATE does not say «a lost anchor is never put back by hand»',
  },
  {
    label: "map: the finale's counts lose the lost-anchors skip",
    file: map,
    within: finaleCounts,
    find: '«черновик потерял якоря раздела» or',
    replace: 'or',
    expect: "map: the finale's counts do not name the clusters skipped as «черновик потерял якоря раздела»",
  },
  {
    label: 'map: the Read permission asks only whether a file still exists',
    file: map,
    find: 'whether that path still exists',
    replace: 'whether its file still exists',
    expect: 'map: the Read permission does not grant «the path of a stored anchor only to learn whether that path still exists»',
  },
  {
    label: 'map: the Rules bullet is renamed away',
    file: map,
    find: '- STORED-ANCHORS — a re-described section',
    replace: '- STORED-NAMES — a re-described section',
    expect: 'map: no `- STORED-ANCHORS` bullet in Rules',
  },
  {
    label: 'map: any error of Read marks a stored anchor dead',
    file: map,
    find: 'dead only when Read answers that its path does not exist',
    replace: 'dead when Read answers with an error',
    expect: 'map: VALIDATE does not say «A stored anchor is dead only when Read answers that its path does not exist»',
  },
  {
    label: 'map: VALIDATE loses the directory clause',
    file: map,
    find: 'answer, an error that names a directory (EISDIR) included,',
    replace: 'answer,',
    expect: 'map: VALIDATE does not say «any other answer, an error that names a directory (EISDIR) included, means the path exists»',
  },
  {
    label: 'map: the Rules bullet lets a stored anchor leave only with its file',
    file: map,
    find: 'leaves only with its path',
    replace: 'leaves only with its file',
    expect: 'map: the `- STORED-ANCHORS` bullet in Rules does not say «a stored anchor leaves only with its path»',
  },
];
