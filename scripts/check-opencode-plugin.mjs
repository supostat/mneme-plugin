#!/usr/bin/env node
// Guard of the OpenCode plugin: a copy of opencode/plugin.js, standing in a fixture clone with a
// fake launcher and the real design-lint, is driven hook by hook the way OpenCode drives it and
// must hold the rules P1-P13.
//
// Usage: node scripts/check-opencode-plugin.mjs

import { spawn } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN_FILE = join(REPOSITORY_ROOT, 'opencode', 'plugin.js');
const BUNDLE_SCRIPTS_DIRECTORY = join(REPOSITORY_ROOT, 'plugin', 'scripts');
const DESIGN_LINT_MODULES = ['design-lint.mjs', 'design-rules.mjs'];

const ROOT_SESSION = 'ses_root';
const SECOND_ROOT_SESSION = 'ses_second';
const CHILD_SESSION = 'ses_child';
const BASE_SYSTEM_PROMPT = 'You are the agent of this project.';
const TOOL_OUTPUT = 'Wrote file successfully.';
const ORIENTATION_LINE = 'main · run 7f3a "quoted branch" [running] · phase wire';
const DIARY_LINE = 'diary: run 7f3a has no entry · gap "why \\ how"';
const ADVICE_OPENING = 'design-lint (advisory';
const DESIGNED_FILE_FROM_PROJECT = join('design', 'system', 'app.css');
const NAMED_FINDING = `FOREIGN-COLOR ${DESIGNED_FILE_FROM_PROJECT}:1`;
const NO_NODE_NOTICE =
  'design-lint is not running: no node on PATH. Install Node.js to enable the mneme design advisory hook; this notice appears once.';
const NO_NODE_MARKER = join('.mneme', 'design-lint-no-node');
const ADVISORY_ANSWER = JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'an advice' } });
const LONG_ADVICE_CHARACTER = '—';
const LONG_ADVICE_LENGTH = 100_000;
const LONG_EVENT_PATH_LENGTH = 200_000;

const ORIENTATION_BUDGET_MS = 15_000;
const DIARY_BUDGET_MS = 2_000;
const LINT_AFTER_EDIT_BUDGET_MS = 5_000;
const LINT_ON_IDLE_BUDGET_MS = 15_000;
const TIMER_GRANULARITY_MS = 50;
const BUDGET_SLACK_MS = 1_500;
const HOST_BUDGET_MS = 30_000;
const CASES_AT_ONCE = 6;

const HOST_STAND_IN_SOURCE = `import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const scenario = JSON.parse(readFileSync(0, 'utf8'));
const pluginModule = await import(pathToFileURL(scenario.pluginFile).href);
const client = {
  session: {
    get: async ({ path }) => ({ data: { id: path.id, parentID: scenario.parentBySession[path.id] } }),
  },
};
const hooks = await pluginModule.default.server({
  directory: scenario.projectDirectory,
  worktree: scenario.projectDirectory,
  client,
});
const outcomes = [];
for (const call of scenario.calls) {
  const startedAt = performance.now();
  let thrown = null;
  try {
    await hooks[call.hook](...call.hookArguments);
  } catch (error) {
    thrown = String(error);
  }
  outcomes.push({ hookArguments: call.hookArguments, elapsedMs: performance.now() - startedAt, thrown });
}
writeFileSync(scenario.outcomesFile, JSON.stringify(outcomes));
`;

const printsLines = (...lines) => `printf '%s\\n' ${lines.map((line) => `'${line}'`).join(' ')}`;
const STAYS_SILENT = 'exit 0';
const SLEEPS_PAST_THE_HOST_BUDGET = 'exec sleep 120';
const REFUSES_WITH_USAGE = `${printsLines('usage: mneme <command> --brief')}\nexit 2`;

const fakeLauncherSource = (launcherLog, { survey, diary }) => `#!/bin/sh
printf '%s|%s\\n' "$(pwd -P)" "$*" >>'${launcherLog}'
call_number=$(grep -c "|$1 " '${launcherLog}')
case "$1" in
survey)
${survey}
;;
diary)
${diary}
;;
esac
`;

const fakeNodeSource = (nodeLog, behaviour) => `#!/bin/sh
printf 'called\\n' >>'${nodeLog}'
${behaviour}
`;
const RUNS_REAL_NODE = `exec '${process.execPath}' "$@"`;
const PRINTS_A_LONG_ADVICE = `exec '${process.execPath}' -e 'process.stdout.write(JSON.stringify({ hookSpecificOutput: { additionalContext: "${LONG_ADVICE_CHARACTER}".repeat(${LONG_ADVICE_LENGTH}) } }))'`;
const ENDS_WITHOUT_READING = 'exit 0';

const SOLO_COMMAND = {
  name: 'mneme-solo',
  description: 'closes the step: "quoted" — and more',
  template: 'Read the note first.\n\n# /mneme-solo\n\nDo the work.\n\nARGUMENTS: $ARGUMENTS',
};
const TWIN_COMMAND = {
  name: 'mneme-twin',
  description: 'composes one line',
  template: 'Read the note first.\n\n# /mneme-twin\n\nARGUMENTS: $ARGUMENTS',
};
const commandFileText = (command) => `---\ndescription: ${JSON.stringify(command.description)}\n---\n\n${command.template}\n`;
const registeredEntry = (command) => ({ template: command.template, description: command.description });

const temporaryRoot = realpathSync(mkdtempSync(join(tmpdir(), 'mneme-opencode-plugin-')));
let fixtureCount = 0;

function writeExecutable(file, source) {
  writeFileSync(file, source);
  chmodSync(file, 0o755);
}

function createFixture({
  launcher = { survey: STAYS_SILENT, diary: STAYS_SILENT },
  nodeBehaviour = RUNS_REAL_NODE,
  corpusExists = true,
  designExists = false,
} = {}) {
  fixtureCount += 1;
  const fixtureRoot = join(temporaryRoot, `fixture-${fixtureCount}`);
  const cloneDirectory = join(fixtureRoot, 'cloned repo');
  const fixture = {
    pluginFile: join(cloneDirectory, 'opencode', 'plugin.js'),
    commandDirectory: join(cloneDirectory, 'opencode', 'command'),
    skillsDirectory: join(cloneDirectory, 'opencode', 'skills'),
    bundleDirectory: join(cloneDirectory, 'plugin'),
    launcherFile: join(cloneDirectory, 'plugin', 'bin', 'launch.sh'),
    launcherLog: join(fixtureRoot, 'launcher.log'),
    nodeLog: join(fixtureRoot, 'node.log'),
    homeDirectory: join(fixtureRoot, 'home'),
    projectDirectory: join(fixtureRoot, 'project'),
    designedFile: join(fixtureRoot, 'project', DESIGNED_FILE_FROM_PROJECT),
    mockProgramsDirectory: join(fixtureRoot, 'mockbin'),
    emptyDirectory: join(fixtureRoot, 'empty'),
    temporaryDirectory: join(fixtureRoot, 'tmp'),
    hostStandInFile: join(fixtureRoot, 'host-stand-in.mjs'),
    replayCount: 0,
  };
  for (const directory of [
    fixture.commandDirectory,
    fixture.skillsDirectory,
    dirname(fixture.launcherFile),
    join(fixture.bundleDirectory, 'scripts'),
    fixture.homeDirectory,
    fixture.projectDirectory,
    fixture.mockProgramsDirectory,
    fixture.emptyDirectory,
    fixture.temporaryDirectory,
  ]) {
    mkdirSync(directory, { recursive: true });
  }
  copyFileSync(PLUGIN_FILE, fixture.pluginFile);
  for (const command of [SOLO_COMMAND, TWIN_COMMAND]) {
    writeFileSync(join(fixture.commandDirectory, `${command.name}.md`), commandFileText(command));
  }
  writeFileSync(join(fixture.commandDirectory, '.DS_Store'), 'not a command');
  for (const moduleName of DESIGN_LINT_MODULES) {
    copyFileSync(join(BUNDLE_SCRIPTS_DIRECTORY, moduleName), join(fixture.bundleDirectory, 'scripts', moduleName));
  }
  if (launcher !== null) writeExecutable(fixture.launcherFile, fakeLauncherSource(fixture.launcherLog, launcher));
  writeExecutable(join(fixture.mockProgramsDirectory, 'node'), fakeNodeSource(fixture.nodeLog, nodeBehaviour));
  if (corpusExists) {
    const corpusDirectory = join(fixture.homeDirectory, '.mneme', '-fixture-project');
    mkdirSync(corpusDirectory, { recursive: true });
    writeFileSync(join(corpusDirectory, 'manifest.json'), '{}\n');
  }
  if (designExists) {
    mkdirSync(dirname(fixture.designedFile), { recursive: true });
    writeFileSync(join(dirname(fixture.designedFile), 'tokens.css'), ':root {\n  --paper: #e8e6df;\n}\n');
    writeFileSync(fixture.designedFile, '.hero { color: #ff00aa; }\n');
  }
  writeFileSync(fixture.hostStandInFile, HOST_STAND_IN_SOURCE);
  return fixture;
}

const pathWithNode = (fixture) => `${fixture.mockProgramsDirectory}:/usr/bin:/bin`;
const pathWithoutNode = (fixture) => fixture.emptyDirectory;

function replay(fixture, calls, { parentBySession = {}, pathVariable = pathWithNode(fixture) } = {}) {
  fixture.replayCount += 1;
  const outcomesFile = join(fixture.temporaryDirectory, `outcomes-${fixture.replayCount}.json`);
  return new Promise((resolveOutcomes, rejectReplay) => {
    const host = spawn(process.execPath, [fixture.hostStandInFile], {
      cwd: fixture.emptyDirectory,
      env: { HOME: fixture.homeDirectory, PATH: pathVariable, TMPDIR: fixture.temporaryDirectory },
      stdio: ['pipe', 'ignore', 'pipe'],
    });
    let complaints = '';
    host.stderr.on('data', (piece) => {
      complaints += piece;
    });
    let stoppedOverBudget = false;
    const overBudget = setTimeout(() => {
      stoppedOverBudget = true;
      host.kill('SIGKILL');
    }, HOST_BUDGET_MS);
    host.on('error', rejectReplay);
    host.on('close', (exitCode) => {
      clearTimeout(overBudget);
      if (stoppedOverBudget) {
        rejectReplay(new Error(`the host stand-in did not end in ${HOST_BUDGET_MS} ms: a process the plugin started outlived its budget`));
        return;
      }
      if (exitCode !== 0) {
        rejectReplay(new Error(`the host stand-in ended with ${exitCode}: ${complaints.trim()}`));
        return;
      }
      const outcomes = JSON.parse(readFileSync(outcomesFile, 'utf8'));
      const thrown = outcomes.filter((outcome) => outcome.thrown !== null);
      if (thrown.length > 0) rejectReplay(new Error(`a hook threw: ${thrown.map((outcome) => outcome.thrown).join('; ')}`));
      else resolveOutcomes(outcomes);
    });
    host.stdin.end(
      JSON.stringify({
        pluginFile: fixture.pluginFile,
        projectDirectory: fixture.projectDirectory,
        parentBySession,
        outcomesFile,
        calls,
      }),
    );
  });
}

const configLoaded = (config) => ({ hook: 'config', hookArguments: [config] });
const shellStarted = (fixture, env) => ({ hook: 'shell.env', hookArguments: [{ cwd: fixture.projectDirectory }, { env }] });
const userMessage = (sessionID) => ({ hook: 'chat.message', hookArguments: [{ sessionID }, { message: {}, parts: [] }] });
const modelRequest = (sessionID) => ({
  hook: 'experimental.chat.system.transform',
  hookArguments: [{ sessionID, model: {} }, { system: [BASE_SYSTEM_PROMPT] }],
});
const toolFinished = (tool, sessionID, filePath) => ({
  hook: 'tool.execute.after',
  hookArguments: [
    { tool, sessionID, callID: 'call_1', args: { filePath } },
    { title: '', output: TOOL_OUTPUT, metadata: {} },
  ],
});
const sessionIdle = (sessionID) => ({ hook: 'event', hookArguments: [{ event: { type: 'session.idle', properties: { sessionID } } }] });

const configAfter = (outcome) => outcome.hookArguments[0];
const systemAfter = (outcome) => outcome.hookArguments[1].system;
const toolOutputAfter = (outcome) => outcome.hookArguments[1].output;

const linesOf = (logFile) => (existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n').filter((line) => line !== '') : []);
const launcherCalls = (fixture, engineCommand) =>
  linesOf(fixture.launcherLog).filter((line) => line.endsWith(`|${engineCommand} --brief`));

function unlessEqual(what, observed, expected) {
  return JSON.stringify(observed) === JSON.stringify(expected)
    ? []
    : [`${what}: expected ${JSON.stringify(expected)}, observed ${JSON.stringify(observed)}`];
}

function unlessAdvice(what, observedText) {
  return typeof observedText === 'string' && observedText.startsWith(ADVICE_OPENING) && observedText.includes(NAMED_FINDING)
    ? []
    : [`${what}: expected an advice that names «${NAMED_FINDING}», observed ${JSON.stringify(observedText)}`];
}

function unlessAdvisedOutput(what, observedOutput) {
  const outputBeforeAdvice = `${TOOL_OUTPUT}\n\n`;
  return observedOutput.startsWith(outputBeforeAdvice)
    ? unlessAdvice(what, observedOutput.slice(outputBeforeAdvice.length))
    : [`${what}: expected the tool output, a blank line and an advice, observed ${JSON.stringify(observedOutput)}`];
}

function unlessWithinBudget(what, outcome, budgetMs) {
  return outcome.elapsedMs >= budgetMs - TIMER_GRANULARITY_MS && outcome.elapsedMs <= budgetMs + BUDGET_SLACK_MS
    ? []
    : [`${what}: expected the hook to give up at ${budgetMs} ms, it returned after ${Math.round(outcome.elapsedMs)} ms`];
}

const lintAnswerCases = [
  { label: 'a design-lint that ends with a failure', nodeBehaviour: `${printsLines(ADVISORY_ANSWER)}\nexit 1` },
  { label: 'a design-lint that prints no JSON', nodeBehaviour: printsLines('not json') },
  { label: 'a design-lint answer without the advice', nodeBehaviour: printsLines('{"hookSpecificOutput":{}}') },
];

const cases = [
  {
    rule: 'P1 REGISTER-MCP',
    label: 'an empty config',
    failures: async () => {
      const fixture = createFixture();
      const [loaded] = await replay(fixture, [configLoaded({})]);
      return unlessEqual('config.mcp', configAfter(loaded).mcp, {
        mneme: { type: 'local', command: [fixture.launcherFile], enabled: true },
      });
    },
  },
  {
    rule: 'P2 REGISTER-COMMANDS',
    label: 'two command files beside a file that is no command',
    failures: async () => {
      const [loaded] = await replay(createFixture(), [configLoaded({})]);
      return unlessEqual('config.command', configAfter(loaded).command, {
        [SOLO_COMMAND.name]: registeredEntry(SOLO_COMMAND),
        [TWIN_COMMAND.name]: registeredEntry(TWIN_COMMAND),
      });
    },
  },
  {
    rule: 'P3 REGISTER-SKILLS',
    label: 'a config without skills',
    failures: async () => {
      const fixture = createFixture();
      const [loaded] = await replay(fixture, [configLoaded({})]);
      return unlessEqual('config.skills', configAfter(loaded).skills, { paths: [fixture.skillsDirectory] });
    },
  },
  {
    rule: 'P3 REGISTER-SKILLS',
    label: 'the hook called again on the config it already filled',
    failures: async () => {
      const fixture = createFixture();
      const userSkills = { paths: ['/home/user/skills'], urls: ['https://example.invalid/skills'] };
      const [firstLoad] = await replay(fixture, [configLoaded({ skills: userSkills })]);
      const [secondLoad] = await replay(fixture, [configLoaded(configAfter(firstLoad))]);
      return unlessEqual('config.skills', configAfter(secondLoad).skills, {
        paths: ['/home/user/skills', fixture.skillsDirectory],
        urls: userSkills.urls,
      });
    },
  },
  {
    rule: 'P4 KEEP-USER',
    label: "a config with the user's own mneme server and mneme-solo command",
    failures: async () => {
      const userServers = { mneme: { type: 'remote', url: 'https://example.invalid/mcp' }, other: { type: 'local', command: ['other'] } };
      const userCommands = { [SOLO_COMMAND.name]: { template: 'my own solo' }, mine: { template: 'my own command' } };
      const [loaded] = await replay(createFixture(), [configLoaded({ mcp: userServers, command: userCommands })]);
      return [
        ...unlessEqual('config.mcp', configAfter(loaded).mcp, userServers),
        ...unlessEqual('config.command', configAfter(loaded).command, {
          [SOLO_COMMAND.name]: userCommands[SOLO_COMMAND.name],
          [TWIN_COMMAND.name]: registeredEntry(TWIN_COMMAND),
          mine: userCommands.mine,
        }),
      ];
    },
  },
  {
    rule: 'P5 ENV',
    label: 'a shell that starts',
    failures: async () => {
      const fixture = createFixture();
      const [started] = await replay(fixture, [shellStarted(fixture, { KEPT: '1' })]);
      return unlessEqual('env', started.hookArguments[1].env, { KEPT: '1', MNEME_PLUGIN_ROOT: fixture.bundleDirectory });
    },
  },
  {
    rule: 'P6 CORPUS-GUARD',
    label: 'a home without .mneme',
    failures: async () => {
      const fixture = createFixture({
        corpusExists: false,
        launcher: { survey: printsLines(ORIENTATION_LINE), diary: printsLines(DIARY_LINE) },
      });
      const [, request] = await replay(fixture, [userMessage(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessEqual('launcher calls', linesOf(fixture.launcherLog), []),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P6 CORPUS-GUARD',
    label: 'a .mneme holding only the engine cache and the no-node marker',
    failures: async () => {
      const fixture = createFixture({
        corpusExists: false,
        launcher: { survey: printsLines(ORIENTATION_LINE), diary: printsLines(DIARY_LINE) },
      });
      mkdirSync(join(fixture.homeDirectory, '.mneme', 'bin', '0.0.0'), { recursive: true });
      writeFileSync(join(fixture.homeDirectory, NO_NODE_MARKER), '');
      const [, request] = await replay(fixture, [userMessage(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessEqual('launcher calls', linesOf(fixture.launcherLog), []),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P7 ORIENT-ONCE',
    label: 'two messages of one session and a line with a quote',
    failures: async () => {
      const fixture = createFixture({
        launcher: { survey: printsLines(ORIENTATION_LINE, 'a second line the engine never prints'), diary: STAYS_SILENT },
      });
      const [, firstRequest, , secondRequest] = await replay(fixture, [
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      return [
        ...unlessEqual('survey calls', launcherCalls(fixture, 'survey'), [`${fixture.projectDirectory}|survey --brief`]),
        ...unlessEqual('system of the first request', systemAfter(firstRequest), [BASE_SYSTEM_PROMPT, ORIENTATION_LINE]),
        ...unlessEqual('system of the second request', systemAfter(secondRequest), [BASE_SYSTEM_PROMPT, ORIENTATION_LINE]),
      ];
    },
  },
  {
    rule: 'P7 ORIENT-ONCE',
    label: 'two root sessions',
    failures: async () => {
      const fixture = createFixture({ launcher: { survey: printsLines(ORIENTATION_LINE), diary: STAYS_SILENT } });
      const [, , , requestOfSecond, requestOfThird] = await replay(fixture, [
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
        userMessage(SECOND_ROOT_SESSION),
        modelRequest(SECOND_ROOT_SESSION),
        modelRequest('ses_without_a_message'),
      ]);
      return [
        ...unlessEqual('survey calls', launcherCalls(fixture, 'survey').length, 2),
        ...unlessEqual('system of the second session', systemAfter(requestOfSecond), [BASE_SYSTEM_PROMPT, ORIENTATION_LINE]),
        ...unlessEqual('system of a session without a message', systemAfter(requestOfThird), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P8 DIARY-PER-MESSAGE',
    label: 'a line on the first message and nothing on the second',
    failures: async () => {
      const fixture = createFixture({
        launcher: { survey: STAYS_SILENT, diary: `if [ "$call_number" -eq 1 ]; then ${printsLines(DIARY_LINE)}; fi` },
      });
      const [, firstRequest, , secondRequest] = await replay(fixture, [
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      const diaryCall = `${fixture.projectDirectory}|diary --brief`;
      return [
        ...unlessEqual('diary calls', launcherCalls(fixture, 'diary'), [diaryCall, diaryCall]),
        ...unlessEqual('system of the first request', systemAfter(firstRequest), [BASE_SYSTEM_PROMPT, DIARY_LINE]),
        ...unlessEqual('system of the second request', systemAfter(secondRequest), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P9 ROOT-ONLY',
    label: 'a child session that gets a message and falls idle',
    failures: async () => {
      const fixture = createFixture({
        designExists: true,
        launcher: { survey: printsLines(ORIENTATION_LINE), diary: printsLines(DIARY_LINE) },
      });
      const [, , request] = await replay(
        fixture,
        [userMessage(CHILD_SESSION), sessionIdle(CHILD_SESSION), modelRequest(CHILD_SESSION)],
        { parentBySession: { [CHILD_SESSION]: ROOT_SESSION } },
      );
      return [
        ...unlessEqual('launcher calls', linesOf(fixture.launcherLog), []),
        ...unlessEqual('node calls', linesOf(fixture.nodeLog), []),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P10 LINT-AFTER-EDIT',
    label: 'a write of a root session and an edit of a child session inside design/',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const [written, edited] = await replay(
        fixture,
        [toolFinished('write', ROOT_SESSION, fixture.designedFile), toolFinished('edit', CHILD_SESSION, DESIGNED_FILE_FROM_PROJECT)],
        { parentBySession: { [CHILD_SESSION]: ROOT_SESSION } },
      );
      return [
        ...unlessAdvisedOutput('output of the write', toolOutputAfter(written)),
        ...unlessAdvisedOutput('output of the edit by a path from the project root', toolOutputAfter(edited)),
      ];
    },
  },
  {
    rule: 'P10 LINT-AFTER-EDIT',
    label: 'a write outside design/ and a read inside it',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const outcomes = await replay(fixture, [
        toolFinished('write', ROOT_SESSION, join(fixture.projectDirectory, 'src', 'main.css')),
        toolFinished('write', ROOT_SESSION, join(fixture.projectDirectory, 'designs', 'app.css')),
        toolFinished('write', ROOT_SESSION, join(fixture.projectDirectory, 'design')),
        toolFinished('read', ROOT_SESSION, fixture.designedFile),
      ]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog), []),
        ...unlessEqual('tool outputs', outcomes.map(toolOutputAfter), outcomes.map(() => TOOL_OUTPUT)),
      ];
    },
  },
  {
    rule: 'P10 LINT-AFTER-EDIT',
    label: 'an advice longer than one read of the pipe, in multi-byte characters',
    failures: async () => {
      const fixture = createFixture({ designExists: true, nodeBehaviour: PRINTS_A_LONG_ADVICE });
      const [written] = await replay(fixture, [toolFinished('write', ROOT_SESSION, fixture.designedFile)]);
      return toolOutputAfter(written) === `${TOOL_OUTPUT}\n\n${LONG_ADVICE_CHARACTER.repeat(LONG_ADVICE_LENGTH)}`
        ? []
        : [`the advice of ${LONG_ADVICE_LENGTH} «${LONG_ADVICE_CHARACTER}» reached the tool output damaged`];
    },
  },
  {
    rule: 'P11 LINT-ON-IDLE',
    label: 'an idle root session after an edit of a clean design file, and two requests after it',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const cleanTokensFile = join(dirname(fixture.designedFile), 'tokens.css');
      const [written, , firstRequest, secondRequest] = await replay(fixture, [
        toolFinished('write', ROOT_SESSION, cleanTokensFile),
        sessionIdle(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      const [basePrompt, findings, ...furtherEntries] = systemAfter(firstRequest);
      return [
        ...unlessEqual('tool output of the clean edit', toolOutputAfter(written), TOOL_OUTPUT),
        ...unlessEqual('system of the first request around the findings', [basePrompt, ...furtherEntries], [BASE_SYSTEM_PROMPT]),
        ...unlessAdvice('findings of the first request', findings),
        ...unlessEqual('system of the second request', systemAfter(secondRequest), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P11 LINT-ON-IDLE',
    label: 'an idle root session that edited nothing inside design/',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const [, request] = await replay(fixture, [sessionIdle(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog).length, 1),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P11 LINT-ON-IDLE',
    label: 'an idle session whose finding the edit already showed',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const [, , request] = await replay(fixture, [
        toolFinished('write', ROOT_SESSION, fixture.designedFile),
        sessionIdle(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog).length, 2),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P11 LINT-ON-IDLE',
    label: 'an idle session of a project without design/',
    failures: async () => {
      const fixture = createFixture();
      const [, request] = await replay(fixture, [sessionIdle(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog), []),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a survey that outlives its budget',
    failures: async () => {
      const fixture = createFixture({ launcher: { survey: SLEEPS_PAST_THE_HOST_BUDGET, diary: printsLines(DIARY_LINE) } });
      const [message, request] = await replay(fixture, [userMessage(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessWithinBudget('the message hook', message, ORIENTATION_BUDGET_MS),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT, DIARY_LINE]),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a diary that outlives its budget',
    failures: async () => {
      const fixture = createFixture({ launcher: { survey: printsLines(ORIENTATION_LINE), diary: SLEEPS_PAST_THE_HOST_BUDGET } });
      const [, messageAfterTheSurvey, request] = await replay(fixture, [
        userMessage(ROOT_SESSION),
        userMessage(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      return [
        ...unlessWithinBudget('the message hook', messageAfterTheSurvey, DIARY_BUDGET_MS),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT, ORIENTATION_LINE]),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a design-lint that outlives its budget after an edit',
    failures: async () => {
      const fixture = createFixture({ designExists: true, nodeBehaviour: SLEEPS_PAST_THE_HOST_BUDGET });
      const [written] = await replay(fixture, [toolFinished('write', ROOT_SESSION, fixture.designedFile)]);
      return [
        ...unlessWithinBudget('the tool hook', written, LINT_AFTER_EDIT_BUDGET_MS),
        ...unlessEqual('tool output', toolOutputAfter(written), TOOL_OUTPUT),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a design-lint that outlives its budget on idle',
    failures: async () => {
      const fixture = createFixture({ designExists: true, nodeBehaviour: SLEEPS_PAST_THE_HOST_BUDGET });
      const [idle, request] = await replay(fixture, [sessionIdle(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessWithinBudget('the event hook', idle, LINT_ON_IDLE_BUDGET_MS),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a launcher that prints and ends with a failure',
    failures: async () => {
      const fixture = createFixture({ launcher: { survey: REFUSES_WITH_USAGE, diary: REFUSES_WITH_USAGE } });
      const [, request] = await replay(fixture, [userMessage(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return [
        ...unlessEqual('launcher calls', linesOf(fixture.launcherLog).length, 2),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a clone without the launcher',
    failures: async () => {
      const fixture = createFixture({ launcher: null });
      const [, request] = await replay(fixture, [userMessage(ROOT_SESSION), modelRequest(ROOT_SESSION)]);
      return unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]);
    },
  },
  {
    rule: 'P12 FAIL-OPEN',
    label: 'a design-lint that ends before it has read a long event',
    failures: async () => {
      const fixture = createFixture({ designExists: true, nodeBehaviour: ENDS_WITHOUT_READING });
      const longNamedFile = join(fixture.projectDirectory, 'design', `${'a'.repeat(LONG_EVENT_PATH_LENGTH)}.css`);
      const [written] = await replay(fixture, [toolFinished('write', ROOT_SESSION, longNamedFile)]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog).length, 1),
        ...unlessEqual('tool output', toolOutputAfter(written), TOOL_OUTPUT),
      ];
    },
  },
  ...lintAnswerCases.map(({ label, nodeBehaviour }) => ({
    rule: 'P12 FAIL-OPEN',
    label,
    failures: async () => {
      const fixture = createFixture({ designExists: true, nodeBehaviour });
      const [written, , request] = await replay(fixture, [
        toolFinished('write', ROOT_SESSION, fixture.designedFile),
        sessionIdle(ROOT_SESSION),
        modelRequest(ROOT_SESSION),
      ]);
      return [
        ...unlessEqual('node calls', linesOf(fixture.nodeLog).length, 2),
        ...unlessEqual('tool output', toolOutputAfter(written), TOOL_OUTPUT),
        ...unlessEqual('system', systemAfter(request), [BASE_SYSTEM_PROMPT]),
      ];
    },
  })),
  {
    rule: 'P13 NO-NODE',
    label: 'two edits inside design/ on a machine without node',
    failures: async () => {
      const fixture = createFixture({ designExists: true, corpusExists: false });
      const [firstEdit, secondEdit] = await replay(
        fixture,
        [toolFinished('write', ROOT_SESSION, fixture.designedFile), toolFinished('edit', ROOT_SESSION, fixture.designedFile)],
        { pathVariable: pathWithoutNode(fixture) },
      );
      return [
        ...unlessEqual('output of the first edit', toolOutputAfter(firstEdit), `${TOOL_OUTPUT}\n\n${NO_NODE_NOTICE}`),
        ...unlessEqual('output of the second edit', toolOutputAfter(secondEdit), TOOL_OUTPUT),
        ...unlessEqual('the marker exists', existsSync(join(fixture.homeDirectory, NO_NODE_MARKER)), true),
      ];
    },
  },
  {
    rule: 'P13 NO-NODE',
    label: 'two idle sessions on a machine without node',
    failures: async () => {
      const fixture = createFixture({ designExists: true });
      const [, firstRequest, , secondRequest] = await replay(
        fixture,
        [sessionIdle(ROOT_SESSION), modelRequest(ROOT_SESSION), sessionIdle(SECOND_ROOT_SESSION), modelRequest(SECOND_ROOT_SESSION)],
        { pathVariable: pathWithoutNode(fixture) },
      );
      return [
        ...unlessEqual('system of the first session', systemAfter(firstRequest), [BASE_SYSTEM_PROMPT, NO_NODE_NOTICE]),
        ...unlessEqual('system of the second session', systemAfter(secondRequest), [BASE_SYSTEM_PROMPT]),
      ];
    },
  },
];

const caseFailures = async (checkedCase) => {
  const named = (failure) => `${checkedCase.rule} «${checkedCase.label}»: ${failure}`;
  try {
    return (await checkedCase.failures()).map(named);
  } catch (error) {
    return [named(error.message)];
  }
};

const failuresByCase = [];
let nextCaseIndex = 0;
const checkCasesInTurn = async () => {
  while (nextCaseIndex < cases.length) {
    const caseIndex = nextCaseIndex;
    nextCaseIndex += 1;
    failuresByCase[caseIndex] = await caseFailures(cases[caseIndex]);
  }
};

let failures;
try {
  await Promise.all(Array.from({ length: CASES_AT_ONCE }, checkCasesInTurn));
  failures = failuresByCase.flat();
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('OpenCode plugin check FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  `OpenCode plugin check passed: ${cases.length} cases hold the rules P1-P13 on a copy of opencode/plugin.js with a fake launcher and the real design-lint.`,
);
