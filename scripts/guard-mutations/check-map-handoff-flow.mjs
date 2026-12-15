const diffRule = 'scripts/map-diff-rule.mjs';

export const guard = ['node', 'scripts/check-map-handoff-flow.mjs'];

export const mutations = [
  {
    label: 'the shared untracked listing loses --others, so new files drop out',
    file: diffRule,
    find: "'--others', ",
    replace: '',
    expect: 'flow-4: uncommitted paths [',
  },
  {
    label: 'the shared diff since a commit lists only added files, so edited ones drop out',
    file: diffRule,
    find: "'--name-only'",
    replace: "'--name-only', '--diff-filter=A'",
    expect: 'flow-4: dev touches [',
  },
];
