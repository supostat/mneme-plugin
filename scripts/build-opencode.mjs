#!/usr/bin/env node
// Writes the OpenCode adapter tree, opencode/command and opencode/skills, from plugin/skills.
//
// Usage: node scripts/build-opencode.mjs [--check]

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'usage: node scripts/build-opencode.mjs [--check]';
const SOURCE_FILE_NAME = 'SKILL.md';
const FRONTMATTER_FENCE = '---\n';
const FRONTMATTER_CLOSING = '\n---\n';
const DESCRIPTION_KEY = 'description: ';
const UNSUPPORTED_DESCRIPTION_FORM = /^['|>]/;

export const COMMAND_DIRECTORY_NAME = 'command';
export const SKILLS_DIRECTORY_NAME = 'skills';
export const SOURCE_SKILLS_DIRECTORY = join(repositoryRoot, 'plugin', 'skills');
export const BUNDLE_SCRIPTS_DIRECTORY = join(repositoryRoot, 'plugin', 'scripts');
export const ADAPTER_DIRECTORY = join(repositoryRoot, 'opencode');
export const MODEL_INVOCATION_BAN = 'disable-model-invocation: true';
export const ADAPTER_NAME_PREFIX = 'mneme-';
export const MODEL_TOOL_PREFIX = 'mneme_';
export const ARGUMENTS_TAIL = 'ARGUMENTS: $ARGUMENTS';

export const PREAMBLE = [
  '> **OpenCode adapter.** This text is generated from the mneme skill sources by `scripts/build-opencode.mjs` and is never edited by hand: change `plugin/skills` and rebuild. It was written for Claude Code, so read its Claude Code terms this way:',
  '>',
  '> - `disable-model-invocation` marks a command that only the user starts. It exists here as a slash command with no skill of the same name: never start it yourself, print the ready command line for the user.',
  '> - `allowed-tools` is a frontmatter grant this text does not carry: its `## Permissions` section is the whole grant.',
  '> - A subagent, in any wording (the Agent tool, the Task tool, a Task spawn), is the `task` tool.',
  '> - `<instructions-file>` is the instructions file of the project: `AGENTS.md` in the project root when it exists, otherwise `CLAUDE.md`; when neither exists, `AGENTS.md`.',
  '> - `~/.claude/settings.json` and `MNEME_CONTEXT_WINDOW` configure Claude Code and do not apply here.',
].join('\n');

export const PROMPT_SIBLING_SKILL_READ_GRANT =
  'ONLY two kinds of target — `<base-dir-скилла>/../<имя>/SKILL.md` (does the command\n  exist), and the files the route depends on or the line names:';
export const PROMPT_COMMAND_EXISTS_CHECK =
  'Read `<base-dir-скилла>/../<имя>/SKILL.md`: no file, no command (a name\n  like agent-grill dies here).';

const NAMED_GROUP_PLACEHOLDER = /\$<(\w+)>/g;
const literalPattern = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');

export const commandPath = (skillName) => `${COMMAND_DIRECTORY_NAME}/${ADAPTER_NAME_PREFIX}${skillName}.md`;
export const skillPath = (skillName) => `${SKILLS_DIRECTORY_NAME}/${ADAPTER_NAME_PREFIX}${skillName}/${SOURCE_FILE_NAME}`;

export function replacementTable(skillNames) {
  const commandRoster = skillNames.map((skillName) => `\`/${ADAPTER_NAME_PREFIX}${skillName}\``).join(', ');
  const longestNameFirst = [...skillNames].sort((left, right) => right.length - left.length).join('|');
  return [
    {
      label: 'prompt grant to read a sibling skill file',
      exactlyOnce: true,
      pattern: literalPattern(PROMPT_SIBLING_SKILL_READ_GRANT),
      replacement:
        'ONLY the files the route depends on or the line names (whether a command exists is settled by the roster of SELF-CHECK, never by a read):',
    },
    {
      label: 'prompt check that the command exists',
      exactlyOnce: true,
      pattern: literalPattern(PROMPT_COMMAND_EXISTS_CHECK),
      replacement: `the name stands in the generated roster, ${commandRoster}: no such name, no command (a name\n  like agent-grill dies here).`,
    },
    { label: 'MCP tool prefix', pattern: literalPattern('mcp__plugin_mneme_memory__'), replacement: MODEL_TOOL_PREFIX },
    {
      label: 'skill and command names',
      pattern: new RegExp(`mneme:(?=(?:${longestNameFirst})(?![a-z0-9-]))|(?<=/)mneme:(?![a-z0-9])`, 'g'),
      replacement: ADAPTER_NAME_PREFIX,
    },
    { label: 'plugin root variable', pattern: literalPattern('$CLAUDE_PLUGIN_ROOT'), replacement: '$MNEME_PLUGIN_ROOT' },
    {
      label: 'bundle script path, quoted',
      pattern: /<base-dir-скилла>\/\.\.\/\.\.\/scripts\/(?<scriptName>[\w.-]+)/g,
      replacement: '"$MNEME_PLUGIN_ROOT/scripts/$<scriptName>"',
    },
    {
      label: 'session-tokens agent',
      pattern: literalPattern('session-tokens.mjs" --cwd'),
      replacement: 'session-tokens.mjs" --agent opencode --cwd',
    },
    { label: 'instructions file', pattern: literalPattern('CLAUDE.md'), replacement: '<instructions-file>' },
  ];
}

function parseSourceSkill(skillName, sourceText) {
  const frontmatterEnd = sourceText.indexOf(FRONTMATTER_CLOSING, FRONTMATTER_FENCE.length);
  if (!sourceText.startsWith(FRONTMATTER_FENCE) || frontmatterEnd === -1) {
    throw new Error(`${skillName}: ${SOURCE_FILE_NAME} opens with no frontmatter`);
  }
  const frontmatterLines = sourceText.slice(FRONTMATTER_FENCE.length, frontmatterEnd).split('\n');
  const descriptionLine = frontmatterLines.find((line) => line.startsWith(DESCRIPTION_KEY));
  if (descriptionLine === undefined) throw new Error(`${skillName}: the frontmatter carries no description`);
  const writtenDescription = descriptionLine.slice(DESCRIPTION_KEY.length);
  if (UNSUPPORTED_DESCRIPTION_FORM.test(writtenDescription)) {
    throw new Error(`${skillName}: the description must be a plain or a double-quoted one-line scalar`);
  }
  return {
    name: skillName,
    description: writtenDescription.startsWith('"') ? JSON.parse(writtenDescription) : writtenDescription,
    modelInvocable: !frontmatterLines.includes(MODEL_INVOCATION_BAN),
    body: sourceText.slice(frontmatterEnd + FRONTMATTER_CLOSING.length).trim(),
  };
}

function readSourceSkills(sourceSkillsDirectory) {
  return readdirSync(sourceSkillsDirectory)
    .filter((entryName) => existsSync(join(sourceSkillsDirectory, entryName, SOURCE_FILE_NAME)))
    .sort()
    .map((skillName) =>
      parseSourceSkill(skillName, readFileSync(join(sourceSkillsDirectory, skillName, SOURCE_FILE_NAME), 'utf8')),
    );
}

function replacedByTable(text, table, tableHitCounts) {
  return table.reduce(
    (replacedText, entry) =>
      replacedText.replace(entry.pattern, (...matchParts) => {
        tableHitCounts.set(entry.label, tableHitCounts.get(entry.label) + 1);
        return entry.replacement.replace(NAMED_GROUP_PLACEHOLDER, (placeholder, groupName) => matchParts.at(-1)[groupName]);
      }),
    text,
  );
}

const commandFileText = (description, body) =>
  `${FRONTMATTER_FENCE}${DESCRIPTION_KEY}${JSON.stringify(description)}${FRONTMATTER_CLOSING}\n${PREAMBLE}\n\n${body}\n\n${ARGUMENTS_TAIL}\n`;

const skillFileText = (skillName, description, body) =>
  `${FRONTMATTER_FENCE}name: ${ADAPTER_NAME_PREFIX}${skillName}\n${DESCRIPTION_KEY}${JSON.stringify(description)}${FRONTMATTER_CLOSING}\n${PREAMBLE}\n\n${body}\n`;

export function generateTree(sourceSkillsDirectory) {
  const sourceSkills = readSourceSkills(sourceSkillsDirectory);
  const table = replacementTable(sourceSkills.map((skill) => skill.name));
  const tableHitCounts = new Map(table.map((entry) => [entry.label, 0]));
  const files = new Map();
  for (const skill of sourceSkills) {
    const description = replacedByTable(skill.description, table, tableHitCounts);
    const body = replacedByTable(skill.body, table, tableHitCounts);
    files.set(commandPath(skill.name), commandFileText(description, body));
    if (skill.modelInvocable) files.set(skillPath(skill.name), skillFileText(skill.name, description, body));
  }
  return { files, table, tableHitCounts };
}

function filePathsUnder(directory, pathPrefix) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filePathsUnder(join(directory, entry.name), `${pathPrefix}${entry.name}/`)
      : [`${pathPrefix}${entry.name}`],
  );
}

export function readAdapterTree(adapterDirectory) {
  return new Map(
    [COMMAND_DIRECTORY_NAME, SKILLS_DIRECTORY_NAME]
      .flatMap((directoryName) => filePathsUnder(join(adapterDirectory, directoryName), `${directoryName}/`))
      .sort()
      .map((filePath) => [filePath, readFileSync(join(adapterDirectory, filePath), 'utf8')]),
  );
}

export function treeDifferences(generatedFiles, diskFiles) {
  return {
    missing: [...generatedFiles.keys()].filter((filePath) => !diskFiles.has(filePath)),
    extra: [...diskFiles.keys()].filter((filePath) => !generatedFiles.has(filePath)),
    changed: [...generatedFiles.keys()].filter(
      (filePath) => diskFiles.has(filePath) && diskFiles.get(filePath) !== generatedFiles.get(filePath),
    ),
  };
}

function removeFileWithItsEmptiedSkillDirectory(adapterDirectory, filePath) {
  const fileDirectory = dirname(join(adapterDirectory, filePath));
  const holdsOneSkill = dirname(fileDirectory) === join(adapterDirectory, SKILLS_DIRECTORY_NAME);
  rmSync(join(adapterDirectory, filePath));
  if (holdsOneSkill && readdirSync(fileDirectory).length === 0) rmdirSync(fileDirectory);
}

export function writeTree(adapterDirectory, generatedFiles) {
  for (const diskPath of readAdapterTree(adapterDirectory).keys()) {
    if (!generatedFiles.has(diskPath)) removeFileWithItsEmptiedSkillDirectory(adapterDirectory, diskPath);
  }
  for (const [filePath, fileText] of generatedFiles) {
    mkdirSync(dirname(join(adapterDirectory, filePath)), { recursive: true });
    writeFileSync(join(adapterDirectory, filePath), fileText);
  }
}

function runFromCommandLine(commandLineArguments) {
  const checkOnly = commandLineArguments.length === 1 && commandLineArguments[0] === '--check';
  if (commandLineArguments.length > 0 && !checkOnly) {
    console.error(USAGE);
    process.exit(2);
  }
  const { files } = generateTree(SOURCE_SKILLS_DIRECTORY);
  if (!checkOnly) {
    writeTree(ADAPTER_DIRECTORY, files);
    console.log(`OpenCode adapter tree written: ${files.size} files under opencode/.`);
    return;
  }
  const differences = treeDifferences(files, readAdapterTree(ADAPTER_DIRECTORY));
  const driftLines = [
    ...differences.missing.map((filePath) => `opencode/${filePath} is missing`),
    ...differences.extra.map((filePath) => `opencode/${filePath} is not written by the generator`),
    ...differences.changed.map((filePath) => `opencode/${filePath} differs from the generator's output`),
  ];
  if (driftLines.length > 0) {
    console.error('OpenCode adapter tree is out of date, run node scripts/build-opencode.mjs:');
    for (const driftLine of driftLines) console.error(`  - ${driftLine}`);
    process.exit(1);
  }
  console.log(`OpenCode adapter tree is up to date: ${files.size} files under opencode/.`);
}

const invokedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) runFromCommandLine(process.argv.slice(2));
