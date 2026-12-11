#!/usr/bin/env node
//
// The real OpenCode with the real mneme adapter: a temporary project whose opencode.json holds the
// one plugin line of the README, the real plugin, tree, launcher and engine in an isolated home,
// and a local stub in place of the model provider. Rules L1-L5; a self-check turns each of them red.
//
// Usage: node scripts/check-opencode-live.mjs   (exit 2 when opencode is not on PATH)

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import {
  ADAPTER_DIRECTORY,
  ADAPTER_NAME_PREFIX,
  COMMAND_DIRECTORY_NAME,
  MODEL_TOOL_PREFIX,
  SKILLS_DIRECTORY_NAME,
  readAdapterTree,
} from './build-opencode.mjs';

const OPENCODE_MISSING_LINE = 'opencode не найден на PATH';
const OPENCODE_MISSING_EXIT_CODE = 2;

const MCP_SERVER_NAME = 'mneme';
const CONNECTED_STATUS = 'connected';
const UNREGISTERED_STATUS = 'not registered';
const PLUGIN_FILE = join(ADAPTER_DIRECTORY, 'plugin.js');
const LAUNCHER_FILE = join(ADAPTER_DIRECTORY, '..', 'plugin', 'bin', 'launch.sh');
const COMMAND_FILE_EXTENSION = '.md';
const MODEL_TOOL_ID_PATTERN = new RegExp(`(?<![A-Za-z0-9_])${MODEL_TOOL_PREFIX}[a-z_]+`, 'g');
const STUB_PROVIDER_ID = 'live-stub';
const STUB_MODEL_ID = 'stub';
const SERVER_USERNAME = 'opencode';
const SERVER_PASSWORD = randomBytes(24).toString('hex');

const ENGINE_CACHE_FILL_BUDGET_MS = 120_000;
const SERVER_READY_BUDGET_MS = 60_000;
const HTTP_ANSWER_BUDGET_MS = 120_000;

const versionProbe = spawnSync('opencode', ['--version'], { encoding: 'utf8' });
if (versionProbe.error !== undefined) {
  if (versionProbe.error.code !== 'ENOENT') throw versionProbe.error;
  console.error(OPENCODE_MISSING_LINE);
  process.exit(OPENCODE_MISSING_EXIT_CODE);
}
if (versionProbe.status !== 0) throw new Error(`opencode --version ended with ${versionProbe.status}: ${versionProbe.stderr.trim()}`);
const opencodeVersion = versionProbe.stdout.trim();

const adapterTree = readAdapterTree(ADAPTER_DIRECTORY);
const treePathsUnder = (directoryName) => [...adapterTree.keys()].filter((treePath) => treePath.startsWith(`${directoryName}/`));
const tree = {
  commandNames: treePathsUnder(COMMAND_DIRECTORY_NAME)
    .map((treePath) => basename(treePath, COMMAND_FILE_EXTENSION))
    .sort(),
  skillNames: treePathsUnder(SKILLS_DIRECTORY_NAME)
    .map((treePath) => treePath.split('/')[1])
    .sort(),
  modelToolIds: [
    ...new Set([...adapterTree.values()].flatMap((fileText) => [...fileText.matchAll(MODEL_TOOL_ID_PATTERN)].map(([toolId]) => toolId))),
  ].sort(),
};
const userOnlyCommandNames = tree.commandNames.filter((commandName) => !tree.skillNames.includes(commandName));

const listed = (names) => (names.length === 0 ? '(none)' : names.join(', '));
const adapterNamed = (names) => names.filter((name) => name.startsWith(ADAPTER_NAME_PREFIX)).sort();
const absentFrom = (presentNames, wantedNames) => wantedNames.filter((name) => !presentNames.includes(name));
const sameNames = (leftNames, rightNames) => leftNames.join('|') === rightNames.join('|');

const listAgainstTree = (listedNames, treeNames, treePlace) =>
  `not listed: ${listed(absentFrom(listedNames, treeNames))}; listed with nothing in ${treePlace}: ${listed(absentFrom(treeNames, listedNames))}; OpenCode lists ${listedNames.length} for the ${treeNames.length} in ${treePlace}`;

const mcpServerStatus = (facts) =>
  MCP_SERVER_NAME in facts.mcpStatusByName ? facts.mcpStatusByName[MCP_SERVER_NAME] : UNREGISTERED_STATUS;

const namedToolsTheModelLacks = (facts) => absentFrom(facts.modelToolIds, tree.modelToolIds);

const userOnlyCommandsTheModelCanStart = (facts) =>
  userOnlyCommandNames.filter((commandName) => facts.modelToolIds.includes(commandName) || facts.skillNames.includes(commandName));

const rules = [
  {
    id: 'L1 SERVER-CONNECTED',
    holds: (facts) => mcpServerStatus(facts) === CONNECTED_STATUS,
    evidence: (facts) => `the MCP server ${MCP_SERVER_NAME} is ${mcpServerStatus(facts)}`,
  },
  {
    id: 'L2 COMMAND-SET',
    holds: (facts) => sameNames(adapterNamed(facts.commandNames), tree.commandNames),
    evidence: (facts) => listAgainstTree(adapterNamed(facts.commandNames), tree.commandNames, 'opencode/command'),
  },
  {
    id: 'L3 SKILL-SET',
    holds: (facts) => sameNames(adapterNamed(facts.skillNames), tree.skillNames),
    evidence: (facts) => listAgainstTree(adapterNamed(facts.skillNames), tree.skillNames, 'opencode/skills'),
  },
  {
    id: 'L4 TOOL-IDS',
    holds: (facts) => namedToolsTheModelLacks(facts).length === 0,
    evidence: (facts) =>
      `tools the tree names and the model does not receive: ${listed(namedToolsTheModelLacks(facts))}; the tree names ${tree.modelToolIds.length}`,
  },
  {
    id: 'L5 COMMAND-USER-ONLY',
    holds: (facts) => userOnlyCommandsTheModelCanStart(facts).length === 0,
    evidence: (facts) =>
      `commands without a twin skill that are a tool or a skill: ${listed(userOnlyCommandsTheModelCanStart(facts))}; such commands: ${userOnlyCommandNames.length}`,
  },
];

const redRuleIds = (facts) => rules.filter((rule) => !rule.holds(facts)).map((rule) => rule.id);

const factsOfACompleteAdapter = {
  mcpStatusByName: { [MCP_SERVER_NAME]: CONNECTED_STATUS },
  commandNames: tree.commandNames,
  skillNames: tree.skillNames,
  modelToolIds: tree.modelToolIds,
};

const selfCheckCases = [
  { label: 'the facts of a complete adapter', factsChange: {}, expectedRed: [] },
  {
    label: 'an MCP server that failed to start',
    factsChange: { mcpStatusByName: { [MCP_SERVER_NAME]: 'failed' } },
    expectedRed: ['L1 SERVER-CONNECTED'],
  },
  { label: 'no MCP server of that name', factsChange: { mcpStatusByName: {} }, expectedRed: ['L1 SERVER-CONNECTED'] },
  { label: 'a command list without one command', factsChange: { commandNames: tree.commandNames.slice(1) }, expectedRed: ['L2 COMMAND-SET'] },
  {
    label: 'a command list that holds a command twice',
    factsChange: { commandNames: [...tree.commandNames, tree.commandNames[0]] },
    expectedRed: ['L2 COMMAND-SET'],
  },
  { label: 'a skill list without one skill', factsChange: { skillNames: tree.skillNames.slice(1) }, expectedRed: ['L3 SKILL-SET'] },
  {
    label: 'a tool list without a tool the tree names',
    factsChange: { modelToolIds: tree.modelToolIds.slice(1) },
    expectedRed: ['L4 TOOL-IDS'],
  },
  {
    label: 'a tool list that holds a command without a twin skill',
    factsChange: { modelToolIds: [...tree.modelToolIds, userOnlyCommandNames[0]] },
    expectedRed: ['L5 COMMAND-USER-ONLY'],
  },
  {
    label: 'a skill list that holds a command without a twin skill',
    factsChange: { skillNames: [...tree.skillNames, userOnlyCommandNames[0]] },
    expectedRed: ['L3 SKILL-SET', 'L5 COMMAND-USER-ONLY'],
  },
];

const temporaryRoot = realpathSync(mkdtempSync(join(tmpdir(), 'mneme-opencode-live-')));
const isolatedHome = join(temporaryRoot, 'home');
const isolatedConfigHome = join(isolatedHome, 'config');
const projectDirectory = join(temporaryRoot, 'project');
const downloadsOfTheRealHome = {
  enginesDirectory: join(homedir(), '.mneme', 'bin'),
  npmCacheDirectory: join(homedir(), '.npm'),
};
const inheritedEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('OPENCODE_') && !name.startsWith('GIT_')),
);
const opencodeEnvironment = {
  ...inheritedEnvironment,
  ...(existsSync(downloadsOfTheRealHome.npmCacheDirectory) ? { npm_config_cache: downloadsOfTheRealHome.npmCacheDirectory } : {}),
  HOME: isolatedHome,
  PWD: projectDirectory,
  XDG_CONFIG_HOME: isolatedConfigHome,
  XDG_DATA_HOME: join(isolatedHome, 'data'),
  XDG_STATE_HOME: join(isolatedHome, 'state'),
  XDG_CACHE_HOME: join(isolatedHome, 'cache'),
  OPENCODE_TEST_HOME: isolatedHome,
  OPENCODE_DISABLE_AUTOUPDATE: '1',
  OPENCODE_DISABLE_MODELS_FETCH: '1',
  OPENCODE_DISABLE_LSP_DOWNLOAD: '1',
  OPENCODE_SERVER_PASSWORD: SERVER_PASSWORD,
};

function createLiveFixture(stubModelBaseUrl) {
  mkdirSync(projectDirectory, { recursive: true });
  writeFileSync(join(projectDirectory, 'opencode.json'), JSON.stringify({ plugin: [PLUGIN_FILE] }));
  const gitInit = spawnSync('git', ['init', '--quiet', projectDirectory], { env: opencodeEnvironment, encoding: 'utf8' });
  if (gitInit.status !== 0) throw new Error(`git init failed in the live project: ${gitInit.stderr}`);

  mkdirSync(join(isolatedConfigHome, 'opencode'), { recursive: true });
  writeFileSync(
    join(isolatedConfigHome, 'opencode', 'opencode.json'),
    JSON.stringify({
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

  if (existsSync(downloadsOfTheRealHome.enginesDirectory)) {
    mkdirSync(join(isolatedHome, '.mneme'), { recursive: true });
    symlinkSync(downloadsOfTheRealHome.enginesDirectory, join(isolatedHome, '.mneme', 'bin'));
  }
}

function fillEngineCache() {
  const cacheFill = spawnSync(LAUNCHER_FILE, ['--warm'], {
    cwd: projectDirectory,
    env: opencodeEnvironment,
    encoding: 'utf8',
    timeout: ENGINE_CACHE_FILL_BUDGET_MS,
  });
  if (cacheFill.error !== undefined) throw cacheFill.error;
  if (cacheFill.status !== 0) throw new Error(`plugin/bin/launch.sh --warm ended with ${cacheFill.status}: ${cacheFill.stderr.trim()}`);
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

function startOpencodeServer() {
  return new Promise((resolveListening, rejectListening) => {
    const child = spawn('opencode', ['serve', '--hostname', '127.0.0.1', '--port', '0'], {
      cwd: projectDirectory,
      env: opencodeEnvironment,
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
      resolveListening({ baseUrl: address[1], stop });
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

async function serverAnswer(opencodeServer, method, route, requestBody) {
  const response = await fetch(`${opencodeServer.baseUrl}${route}?directory=${encodeURIComponent(projectDirectory)}`, {
    method,
    headers: {
      authorization: `Basic ${Buffer.from(`${SERVER_USERNAME}:${SERVER_PASSWORD}`).toString('base64')}`,
      'content-type': 'application/json',
    },
    body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
    signal: AbortSignal.timeout(HTTP_ANSWER_BUDGET_MS),
  });
  if (!response.ok) throw new Error(`opencode serve answered ${response.status} on ${method} ${route}: ${await response.text()}`);
  return response.json();
}

async function toolIdsOfOneModelTurn(opencodeServer, stubModel) {
  const session = await serverAnswer(opencodeServer, 'POST', '/session', {});
  await serverAnswer(opencodeServer, 'POST', `/session/${session.id}/message`, {
    parts: [{ type: 'text', text: 'live' }],
    model: { providerID: STUB_PROVIDER_ID, modelID: STUB_MODEL_ID },
  });
  const toolBearingRequest = stubModel.receivedRequestBodies.find((requestBody) => Array.isArray(requestBody.tools) && requestBody.tools.length > 0);
  if (toolBearingRequest === undefined) {
    throw new Error(`the stub model received ${stubModel.receivedRequestBodies.length} request(s), none of them with tools`);
  }
  return toolBearingRequest.tools.map((tool) => tool.function.name);
}

async function observeLiveOpencode(stubModel) {
  const opencodeServer = await startOpencodeServer();
  try {
    const mcpAnswer = await serverAnswer(opencodeServer, 'GET', '/mcp');
    const commands = await serverAnswer(opencodeServer, 'GET', '/command');
    const skills = await serverAnswer(opencodeServer, 'GET', '/skill');
    return {
      mcpStatusByName: Object.fromEntries(
        Object.entries(mcpAnswer).map(([serverName, mcpStatus]) => [
          serverName,
          'error' in mcpStatus ? `${mcpStatus.status} (${mcpStatus.error})` : mcpStatus.status,
        ]),
      ),
      commandNames: commands.map((command) => command.name),
      skillNames: skills.map((skill) => skill.name),
      modelToolIds: await toolIdsOfOneModelTurn(opencodeServer, stubModel),
    };
  } finally {
    await opencodeServer.stop();
  }
}

const failures = [];
const report = [`OpenCode ${opencodeVersion}`];

for (const { label, factsChange, expectedRed } of selfCheckCases) {
  const observedRed = redRuleIds({ ...factsOfACompleteAdapter, ...factsChange });
  if (!sameNames(observedRed, expectedRed)) {
    failures.push(`self-check "${label}": expected red ${listed(expectedRed)}, observed red ${listed(observedRed)}`);
  }
}

const stubModel = await startStubModel();
let liveFacts;
try {
  createLiveFixture(stubModel.baseUrl);
  fillEngineCache();
  liveFacts = await observeLiveOpencode(stubModel);
} finally {
  stubModel.stop();
  rmSync(temporaryRoot, { recursive: true, force: true });
}

for (const rule of rules) {
  (rule.holds(liveFacts) ? report : failures).push(`${rule.id}: ${rule.evidence(liveFacts)}`);
}

if (failures.length > 0) {
  console.error(`OpenCode ${opencodeVersion} live check FAILED:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

for (const line of report) console.log(line);
console.log(
  `OpenCode live check passed: ${rules.length} rules hold with the real plugin, tree, launcher and engine, ${selfCheckCases.length} self-check cases are red on exactly their rules.`,
);
