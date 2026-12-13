import { spawn } from 'node:child_process';
import { accessSync, constants, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADAPTER_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const BUNDLE_DIRECTORY = resolve(ADAPTER_DIRECTORY, '..', 'plugin');
const COMMAND_DIRECTORY = join(ADAPTER_DIRECTORY, 'command');
const SKILLS_DIRECTORY = join(ADAPTER_DIRECTORY, 'skills');
const LAUNCHER_FILE = join(BUNDLE_DIRECTORY, 'bin', 'launch.sh');
const DESIGN_LINT_FILE = join(BUNDLE_DIRECTORY, 'scripts', 'design-lint.mjs');

const MCP_SERVER_NAME = 'mneme';
const COMMAND_FILE_EXTENSION = '.md';
const COMMAND_FILE_SHAPE = /^---\ndescription: (".*")\n---\n\n([\s\S]*)\n$/;
const FILE_WRITING_TOOLS = ['edit', 'write'];
const DESIGN_DIRECTORY_NAME = 'design';
const CORPUS_ROOT_NAME = '.mneme';
const CORPUS_MANIFEST_NAME = 'manifest.json';
const NO_NODE_MARKER_NAME = 'design-lint-no-node';
const NO_NODE_NOTICE =
  'design-lint is not running: no node on PATH. Install Node.js to enable the mneme design advisory hook; this notice appears once.';

const ORIENTATION_BUDGET_MS = 15_000;
const DIARY_BUDGET_MS = 2_000;
const LINT_AFTER_EDIT_BUDGET_MS = 5_000;
const LINT_ON_IDLE_BUDGET_MS = 15_000;

function isExecutableFile(path) {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

const programOnPath = (programName) =>
  process.env.PATH.split(delimiter)
    .map((pathDirectory) => join(pathDirectory, programName))
    .find(isExecutableFile);

const exitCodeDecides = () => {};

const failOpen =
  (hook) =>
  async (...hookArguments) => {
    try {
      await hook(...hookArguments);
    } catch {}
  };

function printedWithinBudget(program, programArguments, { workingDirectory, standardInput, budgetMs }) {
  return new Promise((resolvePrinted) => {
    const child = spawn(program, programArguments, { cwd: workingDirectory, stdio: ['pipe', 'pipe', 'ignore'] });
    let printed = '';
    child.stdout.setEncoding('utf8');
    const budgetSpent = setTimeout(() => {
      child.kill();
      resolvePrinted(undefined);
    }, budgetMs);
    const settle = (answer) => {
      clearTimeout(budgetSpent);
      resolvePrinted(answer);
    };
    child.stdout.on('data', (piece) => {
      printed += piece;
    });
    child.on('error', () => settle(undefined));
    child.on('close', (exitCode) => settle(exitCode === 0 ? printed : undefined));
    child.stdin.on('error', exitCodeDecides);
    child.stdin.end(standardInput);
  });
}

async function launcherLine(engineCommand, projectDirectory, budgetMs) {
  const printed = await printedWithinBudget(LAUNCHER_FILE, [engineCommand, '--brief'], {
    workingDirectory: projectDirectory,
    standardInput: '',
    budgetMs,
  });
  return printed === undefined ? '' : printed.split('\n')[0];
}

function corpusExistsOnMachine() {
  const corpusRoot = join(homedir(), CORPUS_ROOT_NAME);
  return (
    existsSync(corpusRoot) &&
    readdirSync(corpusRoot).some((entryName) => existsSync(join(corpusRoot, entryName, CORPUS_MANIFEST_NAME)))
  );
}

function noNodeNoticeOncePerMachine() {
  const markerFile = join(homedir(), CORPUS_ROOT_NAME, NO_NODE_MARKER_NAME);
  if (existsSync(markerFile)) return '';
  mkdirSync(dirname(markerFile), { recursive: true });
  writeFileSync(markerFile, '');
  return NO_NODE_NOTICE;
}

async function designLintAdvice(lintEvent, budgetMs) {
  const nodeProgram = programOnPath('node');
  if (nodeProgram === undefined) return noNodeNoticeOncePerMachine();
  const printed = await printedWithinBudget(nodeProgram, [DESIGN_LINT_FILE, '--hook'], {
    workingDirectory: lintEvent.cwd,
    standardInput: JSON.stringify(lintEvent),
    budgetMs,
  });
  if (printed === undefined || printed === '') return '';
  const advice = JSON.parse(printed).hookSpecificOutput.additionalContext;
  if (typeof advice !== 'string') throw new TypeError('design-lint answered without additionalContext');
  return advice;
}

function commandEntryOf(commandFileText) {
  const [, descriptionLiteral, template] = commandFileText.match(COMMAND_FILE_SHAPE);
  return { template, description: JSON.parse(descriptionLiteral) };
}

const adapterCommands = () =>
  Object.fromEntries(
    readdirSync(COMMAND_DIRECTORY)
      .filter((fileName) => fileName.endsWith(COMMAND_FILE_EXTENSION))
      .map((fileName) => [
        basename(fileName, COMMAND_FILE_EXTENSION),
        commandEntryOf(readFileSync(join(COMMAND_DIRECTORY, fileName), 'utf8')),
      ]),
  );

export default {
  id: 'mneme',
  server: async ({ directory, client }) => {
    const designDirectory = join(directory, DESIGN_DIRECTORY_NAME);
    const rootnessBySession = new Map();
    const orientedSessions = new Set();
    const orientationBySession = new Map();
    const diaryBySession = new Map();
    const lintFindingsBySession = new Map();

    const isRootSession = async (sessionID) => {
      if (!rootnessBySession.has(sessionID)) {
        const session = await client.session.get({ path: { id: sessionID } });
        rootnessBySession.set(sessionID, session.data.parentID === undefined);
      }
      return rootnessBySession.get(sessionID);
    };

    return {
      config: failOpen(async (config) => {
        config.mcp = { [MCP_SERVER_NAME]: { type: 'local', command: [LAUNCHER_FILE], enabled: true }, ...config.mcp };
        const knownSkillPaths = config.skills?.paths ?? [];
        if (!knownSkillPaths.includes(SKILLS_DIRECTORY)) {
          config.skills = { ...config.skills, paths: [...knownSkillPaths, SKILLS_DIRECTORY] };
        }
        config.command = { ...adapterCommands(), ...config.command };
      }),

      'shell.env': failOpen(async (shell, { env }) => {
        env.MNEME_PLUGIN_ROOT = BUNDLE_DIRECTORY;
      }),

      'chat.message': failOpen(async ({ sessionID }) => {
        if (!corpusExistsOnMachine()) return;
        if (!(await isRootSession(sessionID))) return;
        if (!orientedSessions.has(sessionID)) {
          orientedSessions.add(sessionID);
          orientationBySession.set(sessionID, await launcherLine('survey', directory, ORIENTATION_BUDGET_MS));
        }
        diaryBySession.set(sessionID, await launcherLine('diary', directory, DIARY_BUDGET_MS));
      }),

      'experimental.chat.system.transform': failOpen(async ({ sessionID }, { system }) => {
        const sessionLines = [
          orientationBySession.get(sessionID),
          diaryBySession.get(sessionID),
          lintFindingsBySession.get(sessionID),
        ];
        lintFindingsBySession.delete(sessionID);
        system.push(...sessionLines.filter((line) => line !== undefined && line !== ''));
      }),

      'tool.execute.after': failOpen(async ({ tool, sessionID, args }, toolResult) => {
        if (!FILE_WRITING_TOOLS.includes(tool)) return;
        const writtenFile = resolve(directory, args.filePath);
        if (!writtenFile.startsWith(`${designDirectory}${sep}`)) return;
        const advice = await designLintAdvice(
          { hook_event_name: 'PostToolUse', session_id: sessionID, tool_input: { file_path: writtenFile }, cwd: directory },
          LINT_AFTER_EDIT_BUDGET_MS,
        );
        if (advice !== '') toolResult.output = `${toolResult.output}\n\n${advice}`;
      }),

      event: failOpen(async ({ event }) => {
        if (event.type !== 'session.idle') return;
        const { sessionID } = event.properties;
        if (!existsSync(designDirectory)) return;
        if (!(await isRootSession(sessionID))) return;
        const findings = await designLintAdvice(
          { hook_event_name: 'Stop', session_id: sessionID, cwd: directory },
          LINT_ON_IDLE_BUDGET_MS,
        );
        if (findings !== '') lintFindingsBySession.set(sessionID, findings);
      }),
    };
  },
};
