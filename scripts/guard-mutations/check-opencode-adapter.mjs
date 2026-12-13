export const guard = ['node', 'scripts/check-opencode-adapter.mjs'];

export const mutations = [
  {
    label: 'a command names a tool the way Claude Code does',
    file: 'opencode/command/mneme-resume.md',
    find: 'Call `mneme_workflow_survey {}`',
    replace: 'Call `mcp__plugin_mneme_memory__workflow_survey {}`',
    expect: 'R3 NO-RESIDUE: command/mneme-resume.md still carries «mcp__plugin_mneme_memory__workflow_survey»',
  },
  {
    label: 'a source skill is edited and the tree is not rebuilt',
    file: 'plugin/skills/resume/SKILL.md',
    find: 'Then STOP. Do NOT run the command',
    replace: 'Then stop. Do NOT run the command',
    expect: "R8 EXACT-TREE: command/mneme-resume.md differs from the generator's output",
  },
  {
    label: 'opencode/command holds a file the generator does not write',
    file: 'scripts/build-opencode.mjs',
    find: '    files.set(commandPath(skill.name), commandFileText(description, body));',
    replace: "    if (skill.name !== 'resume') files.set(commandPath(skill.name), commandFileText(description, body));",
    expect: "R8 EXACT-TREE: command/mneme-resume.md is on disk but not in the generator's output",
  },
  {
    label: 'a tree file writes a bundle script path outside double quotes',
    file: 'opencode/command/mneme-map.md',
    find: 'node "$MNEME_PLUGIN_ROOT/scripts/project-graph.mjs" --root',
    replace: 'node $MNEME_PLUGIN_ROOT/scripts/project-graph.mjs --root',
    expect: 'R11 QUOTED-SCRIPT-PATH: command/mneme-map.md writes «$MNEME_PLUGIN_ROOT/scripts/project-graph.mjs» outside double quotes',
  },
  {
    label: 'the generator stops quoting a bundle script path',
    file: 'scripts/build-opencode.mjs',
    find: `replacement: '"$MNEME_PLUGIN_ROOT/scripts/$<scriptName>"',`,
    replace: `replacement: '$MNEME_PLUGIN_ROOT/scripts/$<scriptName>',`,
    expect: "R8 EXACT-TREE: command/mneme-map.md differs from the generator's output",
  },
];
