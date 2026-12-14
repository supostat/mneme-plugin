// Check (z) of check-skill-handoff: the control-states item of the etalon acceptance, once in
// design's ETALON-ACCEPTANCE bullet and once in plan's ETALON-ACCEPTANCE-RULE paragraph. The move
// mutation keeps the literal in design's file, right under the owner in the CONTROL-STATES bullet,
// so only a check scoped to the owner's own bullet goes red on it.

const design = 'plugin/skills/design/SKILL.md';
const plan = 'plugin/skills/plan/SKILL.md';
const designItem = ' Both formats\n  add one item: the control states: focus-visible and disabled on every interactive element, its\n  target at least 24×24 CSS px.';
const planItem = ' Both formats add\none item: the control states: focus-visible and disabled on every interactive element, its\ntarget at least 24×24 CSS px.';
const designBroken = 'design: the `- ETALON-ACCEPTANCE —` bullet carries';
const planBroken = 'plan: the `**ETALON-ACCEPTANCE-RULE` paragraph carries';

export const guard = ['node', 'scripts/check-skill-handoff.mjs'];

export const mutations = [
  {
    label: 'design: the owner loses the control-states item',
    file: design,
    find: designItem,
    replace: '',
    expect: designBroken,
  },
  {
    label: 'plan: the replica loses the control-states item',
    file: plan,
    find: planItem,
    replace: '',
    expect: planBroken,
  },
  {
    label: 'plan: the replica raises the target to 44×44',
    file: plan,
    within: /^\*\*ETALON-ACCEPTANCE-RULE\b/m,
    find: '24×24',
    replace: '44×44',
    expect: planBroken,
  },
  {
    label: 'design: the item moves out of the owner into the CONTROL-STATES bullet',
    file: design,
    find: `${designItem}\n- CONTROL-STATES — `,
    replace: '\n- CONTROL-STATES — Both formats add one item: the control states: focus-visible and disabled on every interactive element, its target at least 24×24 CSS px. ',
    expect: designBroken,
  },
];
