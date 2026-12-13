#!/usr/bin/env node
// Guard of the OpenCode adapter tree: opencode/command and opencode/skills hold exactly what
// scripts/build-opencode.mjs makes of plugin/skills, and opencode/plugin.js registers exactly
// those files, by the rules R1-R11. A self-check on fixtures in tmpdir first proves every rule
// red on its own break.
//
// Usage: node scripts/check-opencode-adapter.mjs

import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

import {
  ADAPTER_DIRECTORY,
  ADAPTER_NAME_PREFIX,
  ARGUMENTS_TAIL,
  BUNDLE_SCRIPTS_DIRECTORY,
  COMMAND_DIRECTORY_NAME,
  MODEL_INVOCATION_BAN,
  PREAMBLE,
  PROMPT_COMMAND_EXISTS_CHECK,
  PROMPT_SIBLING_SKILL_READ_GRANT,
  SKILLS_DIRECTORY_NAME,
  SOURCE_SKILLS_DIRECTORY,
  commandPath,
  generateTree,
  readAdapterTree,
  skillPath,
  treeDifferences,
  writeTree,
} from './build-opencode.mjs';

const SOURCE_FILE_NAME = 'SKILL.md';
const PLUGIN_FILE_NAME = 'plugin.js';
const FRONTMATTER_FENCE = '---\n';
const FRONTMATTER_CLOSING = '\n---\n';
const COMMAND_FRONTMATTER_KEYS = ['description'];
const SKILL_FRONTMATTER_KEYS = ['name', 'description'];
const BUNDLE_SCRIPT_REFERENCE = /\$MNEME_PLUGIN_ROOT\/scripts\/([\w-]+(?:\.[\w-]+)*)/g;
const PREAMBLE_TERMS = [
  'scripts/build-opencode.mjs',
  '`disable-model-invocation`',
  '`allowed-tools`',
  '`task`',
  '`<instructions-file>`',
  '`AGENTS.md`',
  '`CLAUDE.md`',
  '`~/.claude/settings.json`',
  '`MNEME_CONTEXT_WINDOW`',
];
const CLAUDE_CODE_RESIDUES = [
  /mcp__plugin_\w*/,
  /CLAUDE_PLUGIN_ROOT/,
  /<base-dir-скилла>/,
  /mneme:[A-Za-z][\w-]*/,
  /CLAUDE\.md/,
];
const TEMPLATE_HAZARDS = [
  { name: 'the arguments placeholder before the tail', pattern: /\$ARGUMENTS/ },
  { name: 'a positional argument', pattern: /\$\d+/ },
  { name: 'a shell call', pattern: /!`[^`\n]*`?/ },
  { name: 'a file reference', pattern: /(?<![\w`])@[^\s`]*/ },
];

const standsInDoubleQuotes = (text, reference) =>
  text[reference.index - 1] === '"' && text[reference.index + reference[0].length] === '"';
const isCommandFile = (filePath) => filePath.startsWith(`${COMMAND_DIRECTORY_NAME}/`);
const commandFilePath = (commandName) => `${COMMAND_DIRECTORY_NAME}/${commandName}.md`;
const commandFileOf = (registeredEntry) =>
  `${FRONTMATTER_FENCE}description: ${JSON.stringify(registeredEntry.description)}${FRONTMATTER_CLOSING}\n${registeredEntry.template}\n`;

function frontmatterKeysAndTemplate(fileText) {
  const closingAt = fileText.indexOf(FRONTMATTER_CLOSING, FRONTMATTER_FENCE.length);
  if (!fileText.startsWith(FRONTMATTER_FENCE) || closingAt === -1) return { frontmatterKeys: [], template: fileText };
  return {
    frontmatterKeys: fileText
      .slice(FRONTMATTER_FENCE.length, closingAt)
      .split('\n')
      .map((line) => line.slice(0, line.indexOf(': '))),
    template: fileText.slice(closingAt + FRONTMATTER_CLOSING.length),
  };
}

function sourceSkillsOf(sourceSkillsDirectory) {
  return readdirSync(sourceSkillsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(sourceSkillsDirectory, entry.name, SOURCE_FILE_NAME)))
    .map((entry) => {
      const sourceText = readFileSync(join(sourceSkillsDirectory, entry.name, SOURCE_FILE_NAME), 'utf8');
      const frontmatter = sourceText.slice(0, sourceText.indexOf(FRONTMATTER_CLOSING, FRONTMATTER_FENCE.length));
      return { name: entry.name, modelInvocable: !frontmatter.split('\n').includes(MODEL_INVOCATION_BAN) };
    });
}

async function registrationOf(adapterDirectory) {
  const pluginModule = await import(pathToFileURL(join(adapterDirectory, PLUGIN_FILE_NAME)).href);
  const hooks = await pluginModule.default.server({ directory: adapterDirectory });
  const config = {};
  await hooks.config(config);
  return { commands: config.command ?? {}, skillPaths: config.skills?.paths ?? [] };
}

async function observe({ sourceSkillsDirectory, adapterDirectory, bundleScriptsDirectory }) {
  const generated = generateTree(sourceSkillsDirectory);
  return {
    sourceSkills: sourceSkillsOf(sourceSkillsDirectory),
    generatedFiles: generated.files,
    table: generated.table,
    tableHitCounts: generated.tableHitCounts,
    diskFiles: readAdapterTree(adapterDirectory),
    bundleScriptNames: readdirSync(bundleScriptsDirectory),
    preamble: PREAMBLE,
    skillsDirectory: join(adapterDirectory, SKILLS_DIRECTORY_NAME),
    registration: await registrationOf(adapterDirectory),
  };
}

const diskFileFailures = (facts, failuresOfFile) =>
  [...facts.diskFiles].flatMap(([filePath, fileText]) => failuresOfFile(filePath, fileText));

const rules = [
  {
    id: 'R1 SOURCE-SET',
    failures: (facts) => {
      const calledForPaths = [
        ...facts.sourceSkills.map((skill) => commandPath(skill.name)),
        ...facts.sourceSkills.filter((skill) => skill.modelInvocable).map((skill) => skillPath(skill.name)),
      ];
      return [
        ...calledForPaths
          .filter((filePath) => !facts.generatedFiles.has(filePath))
          .map((filePath) => `the generator writes no ${filePath}`),
        ...[...facts.generatedFiles.keys()]
          .filter((filePath) => !calledForPaths.includes(filePath))
          .map((filePath) => `the generator writes ${filePath}, which no source skill calls for`),
      ];
    },
  },
  {
    id: 'R2 TABLE-CLOSED',
    failures: (facts) =>
      facts.table.flatMap((entry) => {
        const hitCount = facts.tableHitCounts.get(entry.label);
        if (entry.exactlyOnce === true && hitCount !== 1) {
          return [`the sentence «${entry.label}» stands ${hitCount} times in the sources, not once`];
        }
        return hitCount === 0 ? [`the entry «${entry.label}» fires nowhere in the sources`] : [];
      }),
  },
  {
    id: 'R3 NO-RESIDUE',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) => {
        const adaptedText = fileText.replace(facts.preamble, () => '');
        return CLAUDE_CODE_RESIDUES.map((residue) => adaptedText.match(residue))
          .filter((found) => found !== null)
          .map((found) => `${filePath} still carries «${found[0]}»`);
      }),
  },
  {
    id: 'R4 NO-TEMPLATE-HAZARD',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) => {
        if (!isCommandFile(filePath)) return [];
        const { template } = frontmatterKeysAndTemplate(fileText);
        const tailAt = template.lastIndexOf(ARGUMENTS_TAIL);
        const templateBeforeTail = template.endsWith(`${ARGUMENTS_TAIL}\n`) ? template.slice(0, tailAt) : template;
        return TEMPLATE_HAZARDS.map((hazard) => ({ hazard, found: templateBeforeTail.match(hazard.pattern) }))
          .filter(({ found }) => found !== null)
          .map(({ hazard, found }) => `${filePath} carries ${hazard.name} «${found[0]}»`);
      }),
  },
  {
    id: 'R5 FRONTMATTER',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) => {
        const givenKeys = isCommandFile(filePath) ? COMMAND_FRONTMATTER_KEYS : SKILL_FRONTMATTER_KEYS;
        const { frontmatterKeys } = frontmatterKeysAndTemplate(fileText);
        return frontmatterKeys.join(', ') === givenKeys.join(', ')
          ? []
          : [`${filePath} has the frontmatter keys «${frontmatterKeys.join(', ')}», not «${givenKeys.join(', ')}»`];
      }),
  },
  {
    id: 'R6 PREAMBLE',
    failures: (facts) => [
      ...PREAMBLE_TERMS.filter((term) => !facts.preamble.includes(term)).map((term) => `the preamble does not name ${term}`),
      ...diskFileFailures(facts, (filePath, fileText) =>
        frontmatterKeysAndTemplate(fileText).template.startsWith(`\n${facts.preamble}\n\n`)
          ? []
          : [`${filePath} does not open with the preamble`],
      ),
    ],
  },
  {
    id: 'R7 ARGUMENTS-TAIL',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) => {
        if (isCommandFile(filePath)) {
          return fileText.endsWith(`\n\n${ARGUMENTS_TAIL}\n`) ? [] : [`${filePath} does not end with «${ARGUMENTS_TAIL}»`];
        }
        return fileText.includes(ARGUMENTS_TAIL) ? [`${filePath} carries «${ARGUMENTS_TAIL}», the tail of a command`] : [];
      }),
  },
  {
    id: 'R8 EXACT-TREE',
    failures: (facts) => {
      const differences = treeDifferences(facts.generatedFiles, facts.diskFiles);
      return [
        ...differences.extra.map((filePath) => `${filePath} is on disk but not in the generator's output`),
        ...differences.missing.map((filePath) => `${filePath} is in the generator's output but not on disk`),
        ...differences.changed.map((filePath) => `${filePath} differs from the generator's output`),
      ];
    },
  },
  {
    id: 'R9 SCRIPT-EXISTS',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) =>
        [...new Set([...fileText.matchAll(BUNDLE_SCRIPT_REFERENCE)].map((reference) => reference[1]))]
          .filter((scriptName) => !facts.bundleScriptNames.includes(scriptName))
          .map((scriptName) => `${filePath} names scripts/${scriptName}, which the bundle does not hold`),
      ),
  },
  {
    id: 'R10 REGISTERED',
    failures: (facts) => {
      const registeredFiles = Object.entries(facts.registration.commands).map(([commandName, registeredEntry]) => ({
        filePath: commandFilePath(commandName),
        fileText: commandFileOf(registeredEntry),
      }));
      const registeredPaths = registeredFiles.map((registered) => registered.filePath);
      const registeredSkillPaths = facts.registration.skillPaths.join(', ');
      return [
        ...[...facts.diskFiles.keys()]
          .filter((filePath) => isCommandFile(filePath) && !registeredPaths.includes(filePath))
          .map((filePath) => `the plugin does not register ${filePath}`),
        ...registeredFiles.flatMap((registered) => {
          if (!facts.diskFiles.has(registered.filePath)) return [`the plugin registers ${registered.filePath}, which is not on disk`];
          return facts.diskFiles.get(registered.filePath) === registered.fileText
            ? []
            : [`the plugin registers ${registered.filePath} with another description or template`];
        }),
        ...(registeredSkillPaths === facts.skillsDirectory
          ? []
          : [`the plugin registers the skill paths «${registeredSkillPaths}», not «${facts.skillsDirectory}»`]),
      ];
    },
  },
  {
    id: 'R11 QUOTED-SCRIPT-PATH',
    failures: (facts) =>
      diskFileFailures(facts, (filePath, fileText) =>
        [...fileText.matchAll(BUNDLE_SCRIPT_REFERENCE)]
          .filter((reference) => !standsInDoubleQuotes(fileText, reference))
          .map((reference) => `${filePath} writes «${reference[0]}» outside double quotes, so a plugin root with a space splits it`),
      ),
  },
];

const namedFailures = (facts) =>
  rules.flatMap((rule) => rule.failures(facts).map((failure) => `${rule.id}: ${failure}`));
const redRuleIds = (facts) => rules.filter((rule) => rule.failures(facts).length > 0).map((rule) => rule.id);

const USER_ONLY_SKILL = 'solo';
const MODEL_INVOCABLE_SKILL = 'twin';
const USER_ONLY_SOURCE = `---
name: ${USER_ONLY_SKILL}
description: closes the step that /mneme:${MODEL_INVOCABLE_SKILL} opened
allowed-tools: [Read, mcp__plugin_mneme_memory__recall]
${MODEL_INVOCATION_BAN}
---

# /mneme:${USER_ONLY_SKILL}

Call \`mcp__plugin_mneme_memory__recall\`, then read \`CLAUDE.md\` and run
\`node "$CLAUDE_PLUGIN_ROOT/scripts/session-tokens.mjs"\`.
`;
const MODEL_INVOCABLE_SOURCE = `---
name: ${MODEL_INVOCABLE_SKILL}
description: "composes one /mneme:* line"
allowed-tools: [Read]
---

# /mneme:${MODEL_INVOCABLE_SKILL}

- Read / Grep: ${PROMPT_SIBLING_SKILL_READ_GRANT} a spec.
- **команда существует** — ${PROMPT_COMMAND_EXISTS_CHECK} Every file the line names exists.

\`node <base-dir-скилла>/../../scripts/session-tokens.mjs --cwd <корень-проекта>\`
`;
const FIXTURE_BUNDLE_SCRIPT = 'session-tokens.mjs';

const temporaryRoot = realpathSync(mkdtempSync(join(tmpdir(), 'mneme-opencode-adapter-')));
let fixtureCount = 0;

function buildFixture({ userOnlySource = USER_ONLY_SOURCE, modelInvocableSource = MODEL_INVOCABLE_SOURCE } = {}) {
  fixtureCount += 1;
  const fixtureRoot = join(temporaryRoot, `fixture-${fixtureCount}`);
  const directories = {
    sourceSkillsDirectory: join(fixtureRoot, 'plugin', 'skills'),
    adapterDirectory: join(fixtureRoot, 'opencode'),
    bundleScriptsDirectory: join(fixtureRoot, 'plugin', 'scripts'),
  };
  const sourceTexts = { [USER_ONLY_SKILL]: userOnlySource, [MODEL_INVOCABLE_SKILL]: modelInvocableSource };
  for (const [skillName, sourceText] of Object.entries(sourceTexts)) {
    mkdirSync(join(directories.sourceSkillsDirectory, skillName), { recursive: true });
    writeFileSync(join(directories.sourceSkillsDirectory, skillName, SOURCE_FILE_NAME), sourceText);
  }
  mkdirSync(directories.bundleScriptsDirectory, { recursive: true });
  writeFileSync(join(directories.bundleScriptsDirectory, FIXTURE_BUNDLE_SCRIPT), '');
  writeTree(directories.adapterDirectory, generateTree(directories.sourceSkillsDirectory).files);
  copyFileSync(join(ADAPTER_DIRECTORY, PLUGIN_FILE_NAME), join(directories.adapterDirectory, PLUGIN_FILE_NAME));
  return directories;
}

const fixtureFacts = (sources) => observe(buildFixture(sources));
const withUserOnlyLine = (line) => fixtureFacts({ userOnlySource: `${USER_ONLY_SOURCE}\n${line}\n` });

async function inBothTrees(rewriteFiles) {
  const directories = buildFixture();
  const rewrittenFiles = rewriteFiles(generateTree(directories.sourceSkillsDirectory).files);
  writeTree(directories.adapterDirectory, rewrittenFiles);
  return { ...(await observe(directories)), generatedFiles: rewrittenFiles };
}

const fileRewritten = (filePath, rewriteText) => (files) => files.set(filePath, rewriteText(files.get(filePath)));

async function onDisk(changeAdapterDirectory) {
  const directories = buildFixture();
  changeAdapterDirectory(directories.adapterDirectory);
  return { directories, facts: await observe(directories) };
}

async function withPreambleMissing(term) {
  const shortPreamble = PREAMBLE.replaceAll(term, () => 'something else');
  const facts = await inBothTrees(
    (files) => new Map([...files].map(([filePath, fileText]) => [filePath, fileText.replace(PREAMBLE, () => shortPreamble)])),
  );
  return { ...facts, preamble: shortPreamble };
}

async function withRegistration(changeRegistration) {
  const facts = await fixtureFacts();
  return { ...facts, registration: changeRegistration(facts.registration) };
}

const userOnlyCommand = commandPath(USER_ONLY_SKILL);
const userOnlyCommandName = `${ADAPTER_NAME_PREFIX}${USER_ONLY_SKILL}`;
const modelInvocableSkill = skillPath(MODEL_INVOCABLE_SKILL);

const selfCheckCases = [
  {
    label: 'a skill written for a user-only source',
    expectedRed: ['R1 SOURCE-SET'],
    facts: () => inBothTrees((files) => files.set(skillPath(USER_ONLY_SKILL), files.get(modelInvocableSkill))),
  },
  {
    label: 'no command written for a source skill',
    expectedRed: ['R1 SOURCE-SET'],
    facts: () =>
      inBothTrees((files) => {
        files.delete(userOnlyCommand);
        return files;
      }),
  },
  {
    label: 'sources that never say mneme:',
    expectedRed: ['R2 TABLE-CLOSED'],
    facts: () =>
      fixtureFacts({
        userOnlySource: USER_ONLY_SOURCE.replaceAll('mneme:', 'mneme '),
        modelInvocableSource: MODEL_INVOCABLE_SOURCE.replaceAll('mneme:', 'mneme '),
      }),
  },
  {
    label: 'the command-exists sentence reworded in its source',
    expectedRed: ['R2 TABLE-CLOSED'],
    facts: () =>
      fixtureFacts({ modelInvocableSource: MODEL_INVOCABLE_SOURCE.replace(PROMPT_COMMAND_EXISTS_CHECK, () => 'the command is real.') }),
  },
  {
    label: 'the command-exists sentence standing twice in the sources',
    expectedRed: ['R2 TABLE-CLOSED'],
    facts: () => fixtureFacts({ modelInvocableSource: `${MODEL_INVOCABLE_SOURCE}\n${PROMPT_COMMAND_EXISTS_CHECK}\n` }),
  },
  {
    label: 'a tool of another MCP server',
    expectedRed: ['R3 NO-RESIDUE'],
    facts: () => withUserOnlyLine('Call `mcp__plugin_other__x`.'),
  },
  {
    label: 'the plugin root written in braces',
    expectedRed: ['R3 NO-RESIDUE'],
    facts: () => withUserOnlyLine('See `${CLAUDE_PLUGIN_ROOT}/hooks`.'),
  },
  {
    label: 'a sibling skill reached from the base directory',
    expectedRed: ['R3 NO-RESIDUE'],
    facts: () => withUserOnlyLine('Read `<base-dir-скилла>/../twin/SKILL.md`.'),
  },
  {
    label: 'a name of no skill',
    expectedRed: ['R3 NO-RESIDUE'],
    facts: () => withUserOnlyLine('Run `mneme:ghost`.'),
  },
  {
    label: 'CLAUDE.md written into a tree file',
    expectedRed: ['R3 NO-RESIDUE'],
    facts: () =>
      inBothTrees(fileRewritten(userOnlyCommand, (fileText) => fileText.replace('read `<instructions-file>`', () => 'read `CLAUDE.md`'))),
  },
  {
    label: 'the arguments placeholder inside a command body',
    expectedRed: ['R4 NO-TEMPLATE-HAZARD'],
    facts: () => withUserOnlyLine('Echo $ARGUMENTS back.'),
  },
  {
    label: 'a positional argument inside a command body',
    expectedRed: ['R4 NO-TEMPLATE-HAZARD'],
    facts: () => withUserOnlyLine('Pass $1 on.'),
  },
  {
    label: 'a shell call inside a command body',
    expectedRed: ['R4 NO-TEMPLATE-HAZARD'],
    facts: () => withUserOnlyLine('The listing is !`ls`.'),
  },
  {
    label: 'a file reference inside a command body',
    expectedRed: ['R4 NO-TEMPLATE-HAZARD'],
    facts: () => withUserOnlyLine('See @README.md for more.'),
  },
  {
    label: 'an extra key in a command frontmatter',
    expectedRed: ['R5 FRONTMATTER', 'R10 REGISTERED'],
    facts: () =>
      inBothTrees(fileRewritten(userOnlyCommand, (fileText) => fileText.replace(FRONTMATTER_FENCE, () => `${FRONTMATTER_FENCE}agent: build\n`))),
  },
  {
    label: 'a skill frontmatter without its name',
    expectedRed: ['R5 FRONTMATTER'],
    facts: () =>
      inBothTrees(fileRewritten(modelInvocableSkill, (fileText) => fileText.replace(`name: mneme-${MODEL_INVOCABLE_SKILL}\n`, () => ''))),
  },
  {
    label: 'a file without the preamble',
    expectedRed: ['R6 PREAMBLE'],
    facts: () => inBothTrees(fileRewritten(userOnlyCommand, (fileText) => fileText.replace(`${PREAMBLE}\n\n`, () => ''))),
  },
  {
    label: 'the preamble below the first heading of a file',
    expectedRed: ['R6 PREAMBLE'],
    facts: () =>
      inBothTrees(
        fileRewritten(userOnlyCommand, (fileText) =>
          fileText.replace(`${PREAMBLE}\n\n# /mneme-${USER_ONLY_SKILL}\n\n`, () => `# /mneme-${USER_ONLY_SKILL}\n\n${PREAMBLE}\n\n`),
        ),
      ),
  },
  ...PREAMBLE_TERMS.map((term) => ({
    label: `a preamble that does not name ${term}`,
    expectedRed: ['R6 PREAMBLE'],
    facts: () => withPreambleMissing(term),
  })),
  {
    label: 'a command without the arguments tail',
    expectedRed: ['R7 ARGUMENTS-TAIL'],
    facts: () => inBothTrees(fileRewritten(userOnlyCommand, (fileText) => fileText.replace(`\n\n${ARGUMENTS_TAIL}\n`, () => '\n'))),
  },
  {
    label: 'a command with text below the arguments tail',
    expectedRed: ['R4 NO-TEMPLATE-HAZARD', 'R7 ARGUMENTS-TAIL'],
    facts: () => inBothTrees(fileRewritten(userOnlyCommand, (fileText) => `${fileText}\nOne more line.\n`)),
  },
  {
    label: 'a skill with the arguments tail',
    expectedRed: ['R7 ARGUMENTS-TAIL'],
    facts: () => inBothTrees(fileRewritten(modelInvocableSkill, (fileText) => `${fileText}\n${ARGUMENTS_TAIL}\n`)),
  },
  {
    label: 'an extra file in the command directory',
    expectedRed: ['R8 EXACT-TREE'],
    facts: async () =>
      (
        await onDisk((adapterDirectory) =>
          copyFileSync(join(adapterDirectory, userOnlyCommand), join(adapterDirectory, commandPath('ghost'))),
        )
      ).facts,
  },
  {
    label: 'a command file missing from disk',
    expectedRed: ['R8 EXACT-TREE'],
    facts: async () => (await onDisk((adapterDirectory) => rmSync(join(adapterDirectory, userOnlyCommand)))).facts,
  },
  {
    label: 'a skill file changed on disk',
    expectedRed: ['R8 EXACT-TREE'],
    facts: async () =>
      (
        await onDisk((adapterDirectory) =>
          writeFileSync(
            join(adapterDirectory, modelInvocableSkill),
            readFileSync(join(adapterDirectory, modelInvocableSkill), 'utf8').replace('Every file', () => 'Each file'),
          ),
        )
      ).facts,
  },
  {
    label: 'a script the bundle does not hold',
    expectedRed: ['R9 SCRIPT-EXISTS'],
    facts: () => withUserOnlyLine('Run `node <base-dir-скилла>/../../scripts/ghost.mjs`.'),
  },
  {
    label: 'a command file the plugin does not register',
    expectedRed: ['R10 REGISTERED'],
    facts: () =>
      withRegistration(({ commands, skillPaths }) => ({
        commands: Object.fromEntries(Object.entries(commands).filter(([commandName]) => commandName !== userOnlyCommandName)),
        skillPaths,
      })),
  },
  {
    label: 'a command the plugin registers without a file',
    expectedRed: ['R10 REGISTERED'],
    facts: () =>
      withRegistration(({ commands, skillPaths }) => ({
        commands: { ...commands, [`${ADAPTER_NAME_PREFIX}ghost`]: commands[userOnlyCommandName] },
        skillPaths,
      })),
  },
  {
    label: 'a command the plugin registers with another description',
    expectedRed: ['R10 REGISTERED'],
    facts: () =>
      withRegistration(({ commands, skillPaths }) => ({
        commands: { ...commands, [userOnlyCommandName]: { ...commands[userOnlyCommandName], description: 'another description' } },
        skillPaths,
      })),
  },
  {
    label: 'a command the plugin registers with another template',
    expectedRed: ['R10 REGISTERED'],
    facts: () =>
      withRegistration(({ commands, skillPaths }) => ({
        commands: { ...commands, [userOnlyCommandName]: { ...commands[userOnlyCommandName], template: 'another template' } },
        skillPaths,
      })),
  },
  {
    label: 'a plugin that registers no skills directory',
    expectedRed: ['R10 REGISTERED'],
    facts: () => withRegistration(({ commands }) => ({ commands, skillPaths: [] })),
  },
  {
    label: 'a bundle script path written outside double quotes',
    expectedRed: ['R11 QUOTED-SCRIPT-PATH'],
    facts: () =>
      inBothTrees(
        fileRewritten(userOnlyCommand, (fileText) =>
          fileText.replace('"$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs"', () => '$MNEME_PLUGIN_ROOT/scripts/session-tokens.mjs'),
        ),
      ),
  },
];

async function driftedTreeWrittenAgainFailures() {
  const ghostSkill = skillPath('ghost');
  const drifted = await onDisk((adapterDirectory) => {
    copyFileSync(join(adapterDirectory, userOnlyCommand), join(adapterDirectory, commandPath('ghost')));
    mkdirSync(dirname(join(adapterDirectory, ghostSkill)));
    copyFileSync(join(adapterDirectory, modelInvocableSkill), join(adapterDirectory, ghostSkill));
    writeFileSync(join(adapterDirectory, userOnlyCommand), 'drifted');
    rmSync(join(adapterDirectory, modelInvocableSkill));
  });
  const { adapterDirectory } = drifted.directories;
  if (!redRuleIds(drifted.facts).includes('R8 EXACT-TREE')) return ['the drift is not red on R8 EXACT-TREE'];
  writeTree(adapterDirectory, drifted.facts.generatedFiles);
  return [
    ...namedFailures(await observe(drifted.directories)),
    ...(existsSync(dirname(join(adapterDirectory, ghostSkill))) ? [`the emptied directory of ${ghostSkill} is left on disk`] : []),
    ...(existsSync(join(adapterDirectory, 'command')) ? [] : ['the command directory is gone']),
  ];
}

const failures = [];
let realTreeFacts;
try {
  const completeFixtureFailures = namedFailures(await fixtureFacts());
  failures.push(...completeFixtureFailures.map((failure) => `self-check «the complete fixture»: ${failure}`));
  if (completeFixtureFailures.length === 0) {
    for (const selfCheckCase of selfCheckCases) {
      const observedRed = redRuleIds(await selfCheckCase.facts());
      if (observedRed.join(', ') !== selfCheckCase.expectedRed.join(', ')) {
        failures.push(
          `self-check «${selfCheckCase.label}»: expected red «${selfCheckCase.expectedRed.join(', ')}», observed red «${observedRed.join(', ')}»`,
        );
      }
    }
    failures.push(
      ...(await driftedTreeWrittenAgainFailures()).map((failure) => `self-check «a drifted tree the generator wrote again»: ${failure}`),
    );
  }
  realTreeFacts = await observe({
    sourceSkillsDirectory: SOURCE_SKILLS_DIRECTORY,
    adapterDirectory: ADAPTER_DIRECTORY,
    bundleScriptsDirectory: BUNDLE_SCRIPTS_DIRECTORY,
  });
  failures.push(...namedFailures(realTreeFacts));
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('OpenCode adapter check FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
const commandCount = [...realTreeFacts.diskFiles.keys()].filter(isCommandFile).length;
console.log(
  `OpenCode adapter check passed: ${commandCount} commands and ${realTreeFacts.diskFiles.size - commandCount} skills equal the generator's output and the plugin's registration by the rules R1-R11, ${selfCheckCases.length} self-check cases are red on exactly their rules and a drifted fixture tree is written back.`,
);
