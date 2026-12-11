export const guard = ['node', 'scripts/check-opencode-live.mjs'];

export const mutations = [
  {
    label: 'the plugin registers no MCP server',
    file: 'opencode/plugin.js',
    find: "config.mcp = { [MCP_SERVER_NAME]: { type: 'local', command: [LAUNCHER_FILE], enabled: true }, ...config.mcp };",
    replace: 'config.mcp = { ...config.mcp };',
    expect: 'L1 SERVER-CONNECTED: the MCP server mneme is not registered',
  },
  {
    label: 'the plugin registers no commands',
    file: 'opencode/plugin.js',
    find: 'config.command = { ...adapterCommands(), ...config.command };',
    replace: 'config.command = { ...config.command };',
    expect: 'L2 COMMAND-SET: not listed: mneme-arch',
  },
  {
    label: 'the plugin adds no skills path',
    file: 'opencode/plugin.js',
    find: 'config.skills = { ...config.skills, paths: [...knownSkillPaths, SKILLS_DIRECTORY] };',
    replace: 'config.skills = { ...config.skills, paths: knownSkillPaths };',
    expect: 'L3 SKILL-SET: not listed: mneme-diary, mneme-prompt',
  },
];
