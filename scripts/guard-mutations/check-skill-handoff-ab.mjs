// Check (ab) of check-skill-handoff: a map section names its dependencies by map section ids.
// One mutation per clause of DEPENDENCY-IDS — the INPUT item, the SHAPE item, VALIDATE, the
// finale's counts and the Rules bullet — and one that writes the retired cluster-id rule back
// into another paragraph while the new clauses stay, so only the ban on the old literal goes red.

const map = 'plugin/skills/map/SKILL.md';
const validateParagraph = /^The main agent VALIDATES\b/m;
const finaleCounts = /^2\. The counts:/m;

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: "map: INPUT no longer hands the describer the Step 0 lines",
    file: map,
    find: "and the lines of Step 0's `map_list { anchors: true }` answer",
    replace: '',
    expect: 'map: the spawn INPUT does not carry',
  },
  {
    label: 'map: SHAPE names a dependency by its graph cluster again',
    file: map,
    find: 'named by the id of the map section that covers the file taken',
    replace: 'named by the cluster id from `edges_out` or `seams`',
    expect: 'map: the SHAPE item does not say «named by the id of the map section',
  },
  {
    label: 'map: the retired cluster-id rule is written back beside the new one',
    file: map,
    find: 'DEPENDENCY-IDS reads the map as Step 0 found it:',
    replace: 'DEPENDENCY-IDS reads the map as Step 0 found it, never the other clusters by their ids:',
    expect: 'map: text still says «the other clusters by their ids»',
  },
  {
    label: 'map: a bullet no longer opens with its id in a code span',
    file: map,
    find: 'every bullet opens with that id',
    replace: 'every bullet mentions that id',
    expect: 'map: the SHAPE item does not say «every bullet opens with that id in a code span»',
  },
  {
    label: 'map: an uncovered file is no longer sent to the open questions',
    file: map,
    find: 'covers goes to `## Открытые вопросы`',
    replace: 'covers is left out',
    expect: 'map: the SHAPE item does not say «a file that neither a section nor a cluster',
  },
  {
    label: 'map: VALIDATE no longer compares the dependency ids',
    file: map,
    find: 'the first code span of every bullet under',
    replace: 'the wording of every bullet under',
    expect: 'map: VALIDATE does not check that',
  },
  {
    label: 'map: VALIDATE loses the skip of a second wrong id',
    file: map,
    within: validateParagraph,
    find: '«черновик не прошёл проверку зависимостей» and the cluster is skipped',
    replace: '«черновик отложен» and the cluster is skipped',
    expect: 'map: VALIDATE does not skip a second miss',
  },
  {
    label: "map: the finale's counts lose the dependency skip",
    file: map,
    within: finaleCounts,
    find: '«черновик не прошёл проверку зависимостей». In `run` mode',
    replace: '«черновик без ответа». In `run` mode',
    expect: "map: the finale's counts do not name the clusters skipped",
  },
  {
    label: 'map: the Rules bullet is renamed away',
    file: map,
    find: '- DEPENDENCY-IDS — `## Зависимости` names',
    replace: '- DEPENDENCY-NAMES — `## Зависимости` names',
    expect: 'map: no `- DEPENDENCY-IDS` bullet in Rules',
  },
];
