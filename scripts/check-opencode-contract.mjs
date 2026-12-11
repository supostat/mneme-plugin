#!/usr/bin/env node
//
// The facts about the installed OpenCode that the mneme adapter stands on, observed in an
// isolated OpenCode home on a fixture plugin, a fake MCP server and a local stub in place of the
// model provider: no real model is called. Every rule has a case that must turn exactly it red.
//
// Usage: node scripts/check-opencode-contract.mjs   (exit 2 when opencode is not on PATH)

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OPENCODE_MISSING_LINE = 'opencode не найден на PATH';
const OPENCODE_MISSING_EXIT_CODE = 2;

const MCP_SERVER_NAME = 'mneme';
const MCP_TOOL_NAME = 'recall';
const RENAMED_MCP_TOOL_NAME = 'lookup';
const MODEL_TOOL_ID = `${MCP_SERVER_NAME}_${MCP_TOOL_NAME}`;
const SOLO_COMMAND_NAME = 'contract-solo';
const TWIN_NAME = 'contract-twin';
const TWIN_COMMAND_TEMPLATE = 'the twin command, not the twin skill';
const FILE_WRITING_TOOL_IDS = ['edit', 'write'];
const FILE_PATH_PARAMETER = 'filePath';
const SHELL_VARIABLE_NAME = 'MNEME_CONTRACT_PROBE';
const SHELL_VARIABLE_VALUE = 'visible';
const STUB_PROVIDER_ID = 'contract-stub';
const STUB_MODEL_ID = 'stub';
const SERVER_USERNAME = 'opencode';
const SERVER_PASSWORD = randomBytes(24).toString('hex');

const SERVER_READY_BUDGET_MS = 60_000;
const OPENCODE_RUN_BUDGET_MS = 90_000;
const HTTP_ANSWER_BUDGET_MS = 30_000;

const COMPLETE_FIXTURE = {
  registersMcpServer: true,
  registersCommands: true,
  registersSkillsPath: true,
  setsShellVariable: true,
  mcpToolName: MCP_TOOL_NAME,
};

const versionProbe = spawnSync('opencode', ['--version'], { encoding: 'utf8' });
if (versionProbe.error !== undefined) {
  if (versionProbe.error.code !== 'ENOENT') throw versionProbe.error;
  console.error(OPENCODE_MISSING_LINE);
  process.exit(OPENCODE_MISSING_EXIT_CODE);
}
if (versionProbe.status !== 0) throw new Error(`opencode --version ended with ${versionProbe.status}: ${versionProbe.stderr.trim()}`);
const opencodeVersion = versionProbe.stdout.trim();

const rules = [
  {
    id: 'C1 CONFIG-MCP',
    reads: ['connectedMcpServerNames'],
    holds: (facts) => facts.connectedMcpServerNames.includes(MCP_SERVER_NAME),
    evidence: (facts) => `connected MCP servers: ${listed(facts.connectedMcpServerNames)}`,
  },
  {
    id: 'C2 CONFIG-COMMAND',
    reads: ['commands'],
    holds: (facts) => commandsNamed(facts, SOLO_COMMAND_NAME).length === 1,
    evidence: (facts) => `commands named contract-*: ${listed(fixtureNames(facts.commands.map((command) => command.name)))}`,
  },
  {
    id: 'C3 CONFIG-SKILLS',
    reads: ['skillNames'],
    holds: (facts) => facts.skillNames.includes(TWIN_NAME),
    evidence: (facts) => `skills named contract-*: ${listed(fixtureNames(facts.skillNames))}`,
  },
  {
    id: 'C4 TOOL-NAME',
    reads: ['modelToolParameters'],
    holds: (facts) => facts.modelToolParameters.has(MODEL_TOOL_ID),
    evidence: (facts) => `tools sent to the model: ${listed([...facts.modelToolParameters.keys()])}`,
  },
  {
    id: 'C5 COMMAND-USER-ONLY',
    reads: ['modelToolParameters', 'skillNames'],
    holds: (facts) => !facts.modelToolParameters.has(SOLO_COMMAND_NAME) && !facts.skillNames.includes(SOLO_COMMAND_NAME),
    evidence: () => `${SOLO_COMMAND_NAME} is neither a tool sent to the model nor a skill`,
  },
  {
    id: 'C6 TWIN',
    reads: ['commands', 'skillNames'],
    holds: (facts) =>
      commandsNamed(facts, TWIN_NAME).length === 1 &&
      commandsNamed(facts, TWIN_NAME)[0].template === TWIN_COMMAND_TEMPLATE &&
      facts.skillNames.includes(TWIN_NAME),
    evidence: (facts) =>
      `templates of ${TWIN_NAME} in the command list: ${listed(commandsNamed(facts, TWIN_NAME).map((command) => JSON.stringify(command.template)))}; in the skill list: ${facts.skillNames.includes(TWIN_NAME)}`,
  },
  {
    id: 'C7 EDIT-ARGS',
    reads: ['modelToolParameters'],
    holds: (facts) =>
      FILE_WRITING_TOOL_IDS.every(
        (toolId) => facts.modelToolParameters.has(toolId) && facts.modelToolParameters.get(toolId).includes(FILE_PATH_PARAMETER),
      ),
    evidence: (facts) =>
      FILE_WRITING_TOOL_IDS.map(
        (toolId) => `${toolId}(${facts.modelToolParameters.has(toolId) ? facts.modelToolParameters.get(toolId).join(', ') : 'not sent to the model'})`,
      ).join(' '),
  },
  {
    id: 'C8 SHELL-ENV',
    reads: ['shellVariableValue'],
    holds: (facts) => facts.shellVariableValue === SHELL_VARIABLE_VALUE,
    evidence: (facts) => `the bash tool printed ${SHELL_VARIABLE_NAME}=${JSON.stringify(facts.shellVariableValue)}`,
  },
];

function listed(names) {
  return names.length === 0 ? '(none)' : names.join(', ');
}

function fixtureNames(names) {
  return names.filter((name) => name.startsWith('contract-'));
}

function commandsNamed(facts, commandName) {
  return facts.commands.filter((command) => command.name === commandName);
}

function redRuleIds(facts) {
  return rules
    .filter((rule) => rule.reads.every((factName) => factName in facts))
    .filter((rule) => !rule.holds(facts))
    .map((rule) => rule.id);
}

const FAKE_MCP_SERVER_SOURCE = `import { createInterface } from 'node:readline';
const toolName = process.argv[2];
const answer = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  if (message.method === 'initialize') {
    answer(message.id, { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'contract-fixture', version: '0.0.0' } });
  } else if (message.method === 'tools/list') {
    answer(message.id, { tools: [{ name: toolName, description: 'contract fixture', inputSchema: { type: 'object', properties: {} } }] });
  } else {
    answer(message.id, {});
  }
});
`;

function fixturePluginSource(shape, fixturePaths) {
  const mcpEntry = { type: 'local', command: [process.execPath, fixturePaths.mcpServerFile, shape.mcpToolName], enabled: true };
  const commandEntries = {
    [SOLO_COMMAND_NAME]: { template: 'the solo command', description: 'contract fixture command without a twin skill' },
    [TWIN_NAME]: { template: TWIN_COMMAND_TEMPLATE, description: 'contract fixture command with a twin skill' },
  };
  const configHookLines = [
    shape.registersMcpServer ? `config.mcp = { ...config.mcp, ${JSON.stringify(MCP_SERVER_NAME)}: ${JSON.stringify(mcpEntry)} };` : '',
    shape.registersCommands ? `config.command = { ...config.command, ...${JSON.stringify(commandEntries)} };` : '',
    shape.registersSkillsPath
      ? `config.skills = { ...config.skills, paths: [...(config.skills?.paths ?? []), ${JSON.stringify(fixturePaths.skillsDirectory)}] };`
      : '',
  ];
  const shellEnvHook = shape.setsShellVariable
    ? `'shell.env': async (input, output) => { output.env[${JSON.stringify(SHELL_VARIABLE_NAME)}] = ${JSON.stringify(SHELL_VARIABLE_VALUE)}; },`
    : '';
  return `export default {
  id: 'mneme.contract-fixture',
  server: async () => ({
    config: async (config) => {
      ${configHookLines.join('\n      ')}
    },
    ${shellEnvHook}
  }),
};
`;
}

const temporaryRoot = mkdtempSync(join(tmpdir(), 'mneme-opencode-contract-'));
const isolatedHome = join(temporaryRoot, 'home');
const opencodeEnvironment = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('OPENCODE_'))),
  XDG_CONFIG_HOME: join(isolatedHome, 'config'),
  XDG_DATA_HOME: join(isolatedHome, 'data'),
  XDG_STATE_HOME: join(isolatedHome, 'state'),
  XDG_CACHE_HOME: join(isolatedHome, 'cache'),
  OPENCODE_TEST_HOME: isolatedHome,
  OPENCODE_DISABLE_AUTOUPDATE: '1',
  OPENCODE_DISABLE_MODELS_FETCH: '1',
  OPENCODE_DISABLE_LSP_DOWNLOAD: '1',
  OPENCODE_SERVER_PASSWORD: SERVER_PASSWORD,
};

let fixtureCount = 0;

function createFixture(shape, stubModelBaseUrl) {
  fixtureCount += 1;
  const fixtureRoot = join(temporaryRoot, `fixture-${fixtureCount}`);
  const fixturePaths = {
    projectDirectory: join(fixtureRoot, 'project'),
    pluginFile: join(fixtureRoot, 'fixture-plugin.js'),
    mcpServerFile: join(fixtureRoot, 'fake-mcp-server.mjs'),
    skillsDirectory: join(fixtureRoot, 'skills'),
  };
  mkdirSync(fixturePaths.projectDirectory, { recursive: true });
  mkdirSync(join(fixturePaths.skillsDirectory, TWIN_NAME), { recursive: true });
  writeFileSync(fixturePaths.mcpServerFile, FAKE_MCP_SERVER_SOURCE);
  writeFileSync(fixturePaths.pluginFile, fixturePluginSource(shape, fixturePaths));
  writeFileSync(
    join(fixturePaths.skillsDirectory, TWIN_NAME, 'SKILL.md'),
    `---\nname: ${TWIN_NAME}\ndescription: contract fixture skill that shares its name with a command\n---\n\nthe twin skill\n`,
  );
  writeFileSync(
    join(fixturePaths.projectDirectory, 'opencode.json'),
    JSON.stringify({
      plugin: [fixturePaths.pluginFile],
      model: `${STUB_PROVIDER_ID}/${STUB_MODEL_ID}`,
      small_model: `${STUB_PROVIDER_ID}/${STUB_MODEL_ID}`,
      provider: {
        [STUB_PROVIDER_ID]: {
          npm: '@ai-sdk/openai-compatible',
          options: { baseURL: stubModelBaseUrl, apiKey: 'stub' },
          models: { [STUB_MODEL_ID]: {} },
        },
      },
    }),
  );
  const gitInit = spawnSync('git', ['init', '--quiet', fixturePaths.projectDirectory], { encoding: 'utf8' });
  if (gitInit.status !== 0) throw new Error(`git init failed in the fixture project: ${gitInit.stderr}`);
  return fixturePaths;
}

function startStubModel() {
  const receivedRequestBodies = [];
  const completionChunk = (delta, finishReason) =>
    `data: ${JSON.stringify({ id: 'stub', object: 'chat.completion.chunk', created: 0, model: STUB_MODEL_ID, choices: [{ index: 0, delta, finish_reason: finishReason }] })}\n\n`;
  const httpServer = createServer((request, response) => {
    let requestText = '';
    request.on('data', (piece) => {
      requestText += piece;
    });
    request.on('end', () => {
      if (requestText !== '') receivedRequestBodies.push(JSON.parse(requestText));
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      response.write(completionChunk({ role: 'assistant', content: 'stub' }, null));
      response.write(completionChunk({}, 'stop'));
      response.end('data: [DONE]\n\n');
    });
  });
  return new Promise((resolveStarted) => {
    httpServer.listen(0, '127.0.0.1', () => {
      resolveStarted({
        baseUrl: `http://127.0.0.1:${httpServer.address().port}/v1`,
        receivedRequestBodies,
        stop: () => httpServer.close(),
      });
    });
  });
}

function runOpencode(fixturePaths, commandArguments) {
  return new Promise((resolveFinished, rejectFinished) => {
    const child = spawn('opencode', commandArguments, {
      cwd: fixturePaths.projectDirectory,
      env: { ...opencodeEnvironment, PWD: fixturePaths.projectDirectory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (piece) => {
      stdout += piece;
    });
    child.stderr.on('data', (piece) => {
      stderr += piece;
    });
    const overBudget = setTimeout(() => child.kill('SIGKILL'), OPENCODE_RUN_BUDGET_MS);
    child.on('error', rejectFinished);
    child.on('close', (status) => {
      clearTimeout(overBudget);
      if (status === 0) resolveFinished(stdout);
      else rejectFinished(new Error(`opencode ${commandArguments.join(' ')} ended with ${status}: ${stderr.trim() || stdout.trim()}`));
    });
  });
}

function startOpencodeServer(fixturePaths) {
  return new Promise((resolveListening, rejectListening) => {
    const child = spawn('opencode', ['serve', '--hostname', '127.0.0.1', '--port', '0'], {
      cwd: fixturePaths.projectDirectory,
      env: { ...opencodeEnvironment, PWD: fixturePaths.projectDirectory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let printed = '';
    const stopped = new Promise((resolveStopped) => child.on('close', resolveStopped));
    const stop = () => {
      child.kill('SIGTERM');
      return stopped;
    };
    const overBudget = setTimeout(() => {
      stop();
      rejectListening(new Error(`opencode serve printed no listening address in ${SERVER_READY_BUDGET_MS} ms: ${printed.trim()}`));
    }, SERVER_READY_BUDGET_MS);
    const readListeningAddress = (piece) => {
      printed += piece;
      const address = printed.match(/listening on (http:\/\/[^\s]+)/);
      if (address === null) return;
      clearTimeout(overBudget);
      resolveListening({ baseUrl: address[1], projectDirectory: fixturePaths.projectDirectory, stop });
    };
    child.stdout.on('data', readListeningAddress);
    child.stderr.on('data', readListeningAddress);
    child.on('error', rejectListening);
    stopped.then((status) => {
      clearTimeout(overBudget);
      rejectListening(new Error(`opencode serve ended with ${status} before it listened: ${printed.trim()}`));
    });
  });
}

async function serverAnswer(opencodeServer, route) {
  const response = await fetch(`${opencodeServer.baseUrl}${route}?directory=${encodeURIComponent(opencodeServer.projectDirectory)}`, {
    headers: { authorization: `Basic ${Buffer.from(`${SERVER_USERNAME}:${SERVER_PASSWORD}`).toString('base64')}` },
    signal: AbortSignal.timeout(HTTP_ANSWER_BUDGET_MS),
  });
  if (!response.ok) throw new Error(`opencode serve answered ${response.status} on ${route}`);
  return response.json();
}

async function observeServerLists(fixturePaths) {
  const opencodeServer = await startOpencodeServer(fixturePaths);
  try {
    const mcpStatusByName = await serverAnswer(opencodeServer, '/mcp');
    const commands = await serverAnswer(opencodeServer, '/command');
    const skills = await serverAnswer(opencodeServer, '/skill');
    return {
      connectedMcpServerNames: Object.entries(mcpStatusByName)
        .filter(([, mcpStatus]) => mcpStatus.status === 'connected')
        .map(([serverName]) => serverName),
      commands: commands.map((command) => ({ name: command.name, template: command.template })),
      skillNames: skills.map((skill) => skill.name),
    };
  } finally {
    await opencodeServer.stop();
  }
}

async function observeModelTools(fixturePaths, stubModel) {
  stubModel.receivedRequestBodies.length = 0;
  await runOpencode(fixturePaths, ['run', '--model', `${STUB_PROVIDER_ID}/${STUB_MODEL_ID}`, 'contract']);
  const toolBearingRequest = stubModel.receivedRequestBodies.find((requestBody) => Array.isArray(requestBody.tools) && requestBody.tools.length > 0);
  if (toolBearingRequest === undefined) {
    throw new Error(`the stub model received ${stubModel.receivedRequestBodies.length} request(s), none of them with tools`);
  }
  return {
    modelToolParameters: new Map(
      toolBearingRequest.tools.map((tool) => [tool.function.name, Object.keys(tool.function.parameters?.properties ?? {})]),
    ),
  };
}

async function observeShellVariable(fixturePaths) {
  const toolRun = await runOpencode(fixturePaths, [
    'debug',
    'agent',
    'build',
    '--tool',
    'bash',
    '--params',
    JSON.stringify({ command: `printenv ${SHELL_VARIABLE_NAME} || true`, description: 'contract' }),
  ]);
  return { shellVariableValue: JSON.parse(toolRun).result.metadata.output.trim() };
}

function emptyPathRun() {
  const emptyDirectory = join(temporaryRoot, 'empty-path');
  mkdirSync(emptyDirectory);
  return spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
    env: { ...process.env, PATH: emptyDirectory },
    encoding: 'utf8',
  });
}

const failures = [];
const report = [`OpenCode ${opencodeVersion}`];
let selfCheckCaseCount = 0;

function expectRedExactly(caseLabel, facts, expectedRedRuleIds) {
  selfCheckCaseCount += 1;
  const observedRedRuleIds = redRuleIds(facts);
  if (observedRedRuleIds.join('|') !== expectedRedRuleIds.join('|')) {
    failures.push(`self-check "${caseLabel}": expected red ${listed(expectedRedRuleIds)}, observed red ${listed(observedRedRuleIds)}`);
  }
}

const stubModel = await startStubModel();
try {
  const completeFixture = createFixture(COMPLETE_FIXTURE, stubModel.baseUrl);
  const completeFacts = {
    ...(await observeServerLists(completeFixture)),
    ...(await observeModelTools(completeFixture, stubModel)),
    ...(await observeShellVariable(completeFixture)),
  };
  for (const rule of rules) {
    const line = `${rule.id}: ${rule.evidence(completeFacts)}`;
    if (rule.holds(completeFacts)) report.push(line);
    else failures.push(line);
  }

  const fixtureWithout = (omission) => createFixture({ ...COMPLETE_FIXTURE, ...omission }, stubModel.baseUrl);
  expectRedExactly(
    'a fixture without the mcp entry',
    await observeServerLists(fixtureWithout({ registersMcpServer: false })),
    ['C1 CONFIG-MCP'],
  );
  expectRedExactly(
    'a fixture without the command entries',
    await observeServerLists(fixtureWithout({ registersCommands: false })),
    ['C2 CONFIG-COMMAND', 'C6 TWIN'],
  );
  expectRedExactly(
    'a fixture without the skills path',
    await observeServerLists(fixtureWithout({ registersSkillsPath: false })),
    ['C3 CONFIG-SKILLS', 'C6 TWIN'],
  );
  expectRedExactly(
    'an MCP server whose tool has another name',
    await observeModelTools(fixtureWithout({ mcpToolName: RENAMED_MCP_TOOL_NAME }), stubModel),
    ['C4 TOOL-NAME'],
  );
  expectRedExactly(
    'a fixture without the shell.env hook',
    await observeShellVariable(fixtureWithout({ setsShellVariable: false })),
    ['C8 SHELL-ENV'],
  );

  const withModelTool = (toolId, parameterNames) => ({
    ...completeFacts,
    modelToolParameters: new Map([...completeFacts.modelToolParameters, [toolId, parameterNames]]),
  });
  expectRedExactly('a tool list that holds the solo command', withModelTool(SOLO_COMMAND_NAME, []), ['C5 COMMAND-USER-ONLY']);
  expectRedExactly(
    'a skill list that holds the solo command',
    { ...completeFacts, skillNames: [...completeFacts.skillNames, SOLO_COMMAND_NAME] },
    ['C5 COMMAND-USER-ONLY'],
  );
  expectRedExactly(
    'a command list that holds the twin twice',
    { ...completeFacts, commands: [...completeFacts.commands, { name: TWIN_NAME, template: TWIN_COMMAND_TEMPLATE }] },
    ['C6 TWIN'],
  );
  for (const toolId of FILE_WRITING_TOOL_IDS) {
    expectRedExactly(`a description of ${toolId} without ${FILE_PATH_PARAMETER}`, withModelTool(toolId, ['content']), ['C7 EDIT-ARGS']);
  }

  selfCheckCaseCount += 1;
  const withoutOpencode = emptyPathRun();
  if (withoutOpencode.status === OPENCODE_MISSING_EXIT_CODE && withoutOpencode.stderr.trim() === OPENCODE_MISSING_LINE) {
    report.push(`C9 NO-OPENCODE: an empty PATH prints "${OPENCODE_MISSING_LINE}" and exits ${OPENCODE_MISSING_EXIT_CODE}`);
  } else {
    failures.push(
      `C9 NO-OPENCODE: an empty PATH ended with ${withoutOpencode.status} and printed ${JSON.stringify(withoutOpencode.stderr.trim())}`,
    );
  }
} finally {
  stubModel.stop();
  rmSync(temporaryRoot, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`OpenCode ${opencodeVersion} contract check FAILED:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

for (const line of report) console.log(line);
console.log(
  `OpenCode contract check passed: ${rules.length + 1} rules hold on the complete fixture, ${selfCheckCaseCount} self-check cases are red on exactly their rules.`,
);
