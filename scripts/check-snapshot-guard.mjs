#!/usr/bin/env node
// Self-test of scripts/check-contract-snapshots.mjs: the guard that holds the contract items of
// the skills is itself proven here, on a toy skill inside throwaway git repositories. Each case
// names the guard's rule it proves (П1–П24 of the spec that introduced the guard), arranges the
// toy, runs the real guard and pins its exit code and its named lines; a case that must write
// nothing compares the whole toy tree before and after. After every case the toy is rebuilt from
// the constants below, so no case leans on another. What a case needs at HEAD is committed once,
// before the cases, into a repository of its own: a commit inside a case would move HEAD under
// every case after it.
//
// Git runs without the caller's GIT_* variables and without global or system config, and never
// above the workspace: an inherited GIT_DIR would aim the guard at the real repository, and a
// parent repository would hide the case of a directory outside git.

import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const guardScript = join(dirname(fileURLToPath(import.meta.url)), 'check-contract-snapshots.mjs');
const SKILL_PATH = 'plugin/skills/toy/SKILL.md';
const REGISTRY = 'scripts/fixtures/contract-items';

const TOY_SKILL = `# Toy

## Grants

- Read: any file of the project.
- Write: only after the user's digit.
- Bash: never.

## Curation

- FIRST-RULE — the first rule says one thing and holds it to the end.
- SECOND-RULE — the neighbour rule says another thing.

## Tail

The tail paragraph closes the toy contract.

## Notes

A free section no snapshot holds.
`;

const snapshotFile = (header, body) => `${header.join('\n')}\n---\n${body}`;
const FIRST_RULE_HEADER = ['section: ## Curation', 'item: - FIRST-RULE —', 'why: the first rule of the toy'];
const FIRST_RULE_BODY = '- FIRST-RULE — the first rule says one thing and holds it to the end.\n';
const TOY_SNAPSHOTS = {
  'toy/grants': snapshotFile(
    ['section: ## Grants', 'why: the grants of the toy'],
    "## Grants\n\n- Read: any file of the project.\n- Write: only after the user's digit.\n- Bash: never.\n",
  ),
  'toy/first-rule': snapshotFile(FIRST_RULE_HEADER, FIRST_RULE_BODY),
  'toy/tail': snapshotFile(
    ['section: ## Tail', 'why: the closing paragraph of the toy'],
    '## Tail\n\nThe tail paragraph closes the toy contract.\n',
  ),
};
const SECOND_RULE_SNAPSHOT = snapshotFile(
  ['section: ## Curation', 'item: - SECOND-RULE —', 'why: the neighbour rule of the toy'],
  '- SECOND-RULE — the neighbour rule says another thing.\n',
);
const snapshotPath = (id) => `${REGISTRY}/${id}.md`;
const HIDDEN_AT_HEAD = {
  [`${REGISTRY}/.DS_Store`]: 'finder',
  [`${REGISTRY}/.trash/old.md`]: TOY_SNAPSHOTS['toy/tail'],
  [`${REGISTRY}/toy/.keep`]: '',
};
const BROKEN_AT_HEAD = {
  [`${REGISTRY}/toy/broken.md`]: 'a file with no header\n',
};

const isolatedGitEnvironment = (workspace) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CEILING_DIRECTORIES: workspace,
});

const writeFile = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
const writeFiles = (root, files) => {
  for (const [path, content] of Object.entries(files)) writeFile(root, path, content);
};
const writeToy = (root) => {
  rmSync(join(root, 'plugin'), { recursive: true, force: true });
  rmSync(join(root, 'scripts'), { recursive: true, force: true });
  writeFile(root, SKILL_PATH, TOY_SKILL);
  for (const [id, content] of Object.entries(TOY_SNAPSHOTS)) writeFile(root, snapshotPath(id), content);
};
const replaceOnce = (root, path, find, replace) => {
  const text = readFileSync(join(root, path), 'utf8');
  if (text.split(find).length !== 2) throw new Error(`self-test fixture: «${find}» must occur once in ${path}`);
  writeFileSync(join(root, path), text.replace(find, replace));
};
const editSkill = (root, find, replace) => replaceOnce(root, SKILL_PATH, find, replace);
const treeOf = (root) => {
  const files = new Map();
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.name === '.git') continue;
      if (entry.isDirectory()) walk(path);
      else files.set(relative(root, path), readFileSync(path, 'utf8'));
    }
  };
  walk(root);
  return files;
};
const treeDifferenceOf = (before, after) => {
  const paths = new Set([...before.keys(), ...after.keys()]);
  return [...paths].filter((path) => before.get(path) !== after.get(path));
};

const secondWordReplaced = (root) => editSkill(root, 'says one thing', 'says two thing');
const firstRuleSnapshotBody = (root, body) =>
  writeFile(root, snapshotPath('toy/first-rule'), snapshotFile(FIRST_RULE_HEADER, body));
const firstRuleChangedInTextAndSnapshot = (root) => {
  secondWordReplaced(root);
  firstRuleSnapshotBody(root, FIRST_RULE_BODY.replace('says one thing', 'says two thing'));
};

const CASES = [
  {
    name: 'С1 · П1 — the toy as written matches its snapshots',
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots'],
  },
  {
    name: 'С2 · П2 — a word of the item replaced',
    arrange: secondWordReplaced,
    exit: 1,
    lines: [
      'toy/first-rule: the text differs from its snapshot at «two thing and holds it to» where the snapshot says «one thing and holds it to»',
      '— the first rule of the toy;',
      '--update=toy/first-rule',
    ],
  },
  {
    name: 'С3 · П3 — the tail of the item cut off',
    arrange: (root) => editSkill(root, ' holds it to the end.', ''),
    exit: 1,
    lines: ['toy/first-rule: the text ends before its snapshot, which goes on «holds it to the end.»'],
  },
  {
    name: 'С4 · П4 — words appended to the item',
    arrange: (root) => editSkill(root, 'holds it to the end.', 'holds it to the end. And then some more.'),
    exit: 1,
    lines: ['toy/first-rule: the text goes on past its snapshot with «And then some more.»'],
  },
  {
    name: 'С5 · П5 — the item wrapped over other lines',
    arrange: (root) => editSkill(root, 'says one thing and holds it', 'says one thing\n  and   holds it'),
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots'],
  },
  {
    name: 'С6 · П6 — a fourth item inserted into the section unit',
    arrange: (root) => editSkill(root, '- Write:', '- Edit: any file.\n- Write:'),
    exit: 1,
    lines: ['toy/grants: the text differs from its snapshot at «Edit: any file. - Write: only» where the snapshot says «Write: only after the user\'s digit.»'],
  },
  {
    name: 'С7 · П7 — the neighbour of the item unit edited',
    arrange: (root) => editSkill(root, 'says another thing', 'says a different thing'),
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots'],
  },
  {
    name: 'С8 · П8 — the section heading renamed',
    arrange: (root) => editSkill(root, '## Grants', '## Rights'),
    exit: 1,
    lines: ['toy/grants: the section «## Grants» is not found in plugin/skills/toy/SKILL.md — the grants of the toy;'],
  },
  {
    name: 'С9 · П8 — the section heading repeated',
    arrange: (root) => editSkill(root, '## Notes', '## Grants\n\n- Extra: a second grant list.\n\n## Notes'),
    exit: 1,
    lines: ['toy/grants: the section «## Grants» is found 2 times in plugin/skills/toy/SKILL.md'],
  },
  {
    name: 'С10 · П9 — the item moved into another section',
    arrange: (root) => {
      editSkill(root, `${FIRST_RULE_BODY}`, '');
      editSkill(root, 'A free section no snapshot holds.\n', `A free section no snapshot holds.\n\n${FIRST_RULE_BODY}`);
    },
    exit: 1,
    lines: ['toy/first-rule: the item «- FIRST-RULE —» is not found in its section of plugin/skills/toy/SKILL.md'],
  },
  {
    name: 'С11 · П9 — the item opener repeated in its section',
    arrange: (root) => editSkill(root, 'says another thing.\n', 'says another thing.\n- FIRST-RULE — a twin.\n'),
    exit: 1,
    lines: ['toy/first-rule: the item «- FIRST-RULE —» is found 2 times in its section of plugin/skills/toy/SKILL.md'],
  },
  {
    name: 'С12 · П10 — a snapshot of a skill the bundle does not have',
    arrange: (root) => writeFile(root, snapshotPath('ghost/item'), snapshotFile(['section: ## Ghost', 'why: a ghost item'], '## Ghost\n')),
    exit: 1,
    lines: ['ghost/item: plugin/skills/ghost/SKILL.md does not exist — a ghost item; restore the skill or remove'],
  },
  {
    name: 'С13 · П11 — an empty registry',
    arrange: (root) => rmSync(join(root, REGISTRY, 'toy'), { recursive: true }),
    exit: 1,
    lines: ['no contract item is registered under scripts/fixtures/contract-items — a guard that checks nothing must not pass'],
  },
  {
    name: 'С14 · П12 — a snapshot without why:',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), 'why: the closing paragraph of the toy\n', ''),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: no why: line says what the item holds'],
  },
  {
    name: 'С15 · П12 — a snapshot without its --- line',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), '---\n', ''),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: no --- line ends the header'],
  },
  {
    name: 'С16 · П12 — a foreign line in the header',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), '---\n', 'owner: someone\n---\n'),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: the header line «owner: someone» is none of section:, item:, why:'],
  },
  {
    name: 'С17 · П12 — a snapshot file named outside the grammar',
    arrange: (root) => writeFile(root, `${REGISTRY}/toy/Toy.md`, TOY_SNAPSHOTS['toy/tail']),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/Toy.md: a snapshot is a file <item>.md'],
  },
  {
    name: 'С18 · П13 — a red run writes nothing',
    arrange: secondWordReplaced,
    exit: 1,
    lines: ['toy/first-rule: the text differs from its snapshot'],
    unchanged: true,
  },
  {
    name: 'С19 · П14 — --update rewrites the body and keeps the header',
    arrange: secondWordReplaced,
    commandArguments: ['--update=toy/first-rule'],
    exit: 0,
    lines: ['Contract snapshots rewritten from the skill texts: toy/first-rule'],
    afterwards: (root, runGuard) => {
      const content = readFileSync(join(root, snapshotPath('toy/first-rule')), 'utf8');
      const problems = [];
      if (!content.startsWith(`${FIRST_RULE_HEADER.join('\n')}\n---\n`)) problems.push('the header was not kept byte for byte');
      if (!content.includes('says two thing')) problems.push('the body was not rewritten from the text');
      const plainRun = runGuard([]);
      if (plainRun.status !== 0) problems.push(`the plain run after --update exits ${plainRun.status}: ${plainRun.output.trim()}`);
      return problems;
    },
  },
  {
    name: 'С20 · П15 — --update leaves the other snapshots alone',
    arrange: secondWordReplaced,
    commandArguments: ['--update=toy/first-rule'],
    exit: 0,
    lines: ['Contract snapshots rewritten from the skill texts: toy/first-rule'],
    afterwards: (root) =>
      ['toy/grants', 'toy/tail']
        .filter((id) => readFileSync(join(root, snapshotPath(id)), 'utf8') !== TOY_SNAPSHOTS[id])
        .map((id) => `${id} was touched by --update=toy/first-rule`),
  },
  {
    name: 'С21 · П16 — --update without a value',
    commandArguments: ['--update'],
    exit: 2,
    lines: ['--update needs =<ids>'],
    unchanged: true,
  },
  {
    name: 'С22 · П16 — --update with an empty value',
    commandArguments: ['--update='],
    exit: 2,
    lines: ['--update= names no item'],
    unchanged: true,
  },
  {
    name: 'С23 · П16 — --update of an unknown id',
    arrange: secondWordReplaced,
    commandArguments: ['--update=toy/unknown'],
    exit: 2,
    lines: ['--update names toy/unknown, which no snapshot under scripts/fixtures/contract-items registers'],
    unchanged: true,
  },
  {
    name: 'С24 · П17 — --update writes every named snapshot or none',
    arrange: (root) => {
      secondWordReplaced(root);
      editSkill(root, '## Grants', '## Rights');
    },
    commandArguments: ['--update=toy/first-rule,toy/grants'],
    exit: 1,
    lines: ['toy/grants: the section «## Grants» is not found', 'Nothing was written: --update rewrites every named snapshot or none'],
    unchanged: true,
  },
  {
    name: 'С25 · П18 — a modified snapshot left out of the list',
    arrange: firstRuleChangedInTextAndSnapshot,
    commandArguments: ['--changed-only=toy/grants'],
    exit: 1,
    lines: ["toy/first-rule: its snapshot is modified against HEAD and --changed-only does not name it — the first rule of the toy; a contract item changed outside the list the spec approved: name toy/first-rule in the spec's --changed-only list or restore scripts/fixtures/contract-items/toy/first-rule.md from HEAD"],
    unchanged: true,
  },
  {
    name: 'С26 · П18 — an added snapshot left out of the list',
    arrange: (root) => writeFile(root, snapshotPath('toy/second-rule'), SECOND_RULE_SNAPSHOT),
    commandArguments: ['--changed-only='],
    exit: 1,
    lines: ['toy/second-rule: its snapshot is added against HEAD and --changed-only does not name it — the neighbour rule of the toy', 'or remove scripts/fixtures/contract-items/toy/second-rule.md'],
    unchanged: true,
  },
  {
    name: 'С27 · П18 — a deleted snapshot left out of the list',
    arrange: (root) => rmSync(join(root, snapshotPath('toy/tail'))),
    commandArguments: ['--changed-only='],
    exit: 1,
    lines: ['toy/tail: its snapshot is deleted against HEAD and --changed-only does not name it — the closing paragraph of the toy'],
    unchanged: true,
  },
  {
    name: 'С28 · П19 — a modified snapshot the list names',
    arrange: firstRuleChangedInTextAndSnapshot,
    commandArguments: ['--changed-only=toy/first-rule'],
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots, and the one snapshot changed against HEAD is named'],
    unchanged: true,
  },
  {
    name: 'С29 · П19 — an unchanged snapshot the list names',
    commandArguments: ['--changed-only=toy/grants'],
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots, and no snapshot changed against HEAD'],
    unchanged: true,
  },
  {
    name: 'С30 · П20 — an empty list with nothing changed',
    commandArguments: ['--changed-only='],
    exit: 0,
    lines: ['and no snapshot changed against HEAD'],
    unchanged: true,
  },
  {
    name: 'С31 · П20 — an empty list with a snapshot changed',
    arrange: firstRuleChangedInTextAndSnapshot,
    commandArguments: ['--changed-only='],
    exit: 1,
    lines: ['toy/first-rule: its snapshot is modified against HEAD and --changed-only does not name it'],
    unchanged: true,
  },
  {
    name: 'С32 · П21 — --changed-only compares the texts too',
    arrange: (root) => firstRuleSnapshotBody(root, FIRST_RULE_BODY.replace('holds it', 'keeps it')),
    commandArguments: ['--changed-only=toy/first-rule'],
    exit: 1,
    lines: ['toy/first-rule: the text differs from its snapshot at «holds it to the end.» where the snapshot says «keeps it to the end.»'],
    unchanged: true,
  },
  {
    name: 'С33 · П22 — an unknown id in --changed-only',
    commandArguments: ['--changed-only=toy/unknown'],
    exit: 2,
    lines: ['--changed-only names toy/unknown, which no snapshot registers, here or at HEAD'],
    unchanged: true,
  },
  {
    name: 'С34 · П23 — --changed-only outside a git repository',
    directory: 'no-git',
    commandArguments: ['--changed-only='],
    exit: 2,
    lines: ['the current directory is not inside a git repository'],
    unchanged: true,
  },
  {
    name: 'С35 · П23 — --changed-only in a repository without a commit',
    directory: 'no-commit',
    commandArguments: ['--changed-only='],
    exit: 2,
    lines: ['the repository has no commit yet'],
    unchanged: true,
  },
  {
    name: 'С36 · П24 — an unknown flag',
    commandArguments: ['--force'],
    exit: 2,
    lines: ['unknown flag «--force»'],
    unchanged: true,
  },
  {
    name: 'С37 · П24 — --update together with --changed-only',
    arrange: secondWordReplaced,
    commandArguments: ['--update=toy/first-rule', '--changed-only=toy/first-rule'],
    exit: 2,
    lines: ['the guard takes one flag at most'],
    unchanged: true,
  },
  {
    name: 'С38 · П24 — an id outside the grammar',
    commandArguments: ['--update=../x'],
    exit: 2,
    lines: ['«../x» is not an id'],
    unchanged: true,
  },
  {
    name: 'С39 · П12 — a section: line that is not a heading',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), 'section: ## Tail', 'section: Tail'),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: section: «Tail» is not a markdown heading'],
  },
  {
    name: 'С40 · П12 — a header naming a field twice',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), '---\n', 'why: a second why\n---\n'),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: the header names why: twice'],
  },
  {
    name: 'С41 · П12 — a header out of its order',
    arrange: (root) =>
      writeFile(root, snapshotPath('toy/tail'), snapshotFile(['why: the closing paragraph of the toy', 'section: ## Tail'], '## Tail\n\nThe tail paragraph closes the toy contract.\n')),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: the header reads section:, then item: when the unit is a list item, then why:'],
  },
  {
    name: 'С42 · П12 — a skill directory named outside the grammar',
    arrange: (root) => writeFile(root, `${REGISTRY}/toy_old/tail.md`, TOY_SNAPSHOTS['toy/tail']),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy_old: the registry holds one directory per skill'],
  },
  {
    name: 'С43 · П8 — a heading that only begins with the section literal is another section',
    arrange: (root) => editSkill(root, '## Notes', '## Grants-old\n\n- Old: a retired grant.\n\n## Notes'),
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots'],
  },
  {
    name: 'С44 · П12 — a hidden file of the registry is no snapshot',
    arrange: (root) => {
      writeFile(root, `${REGISTRY}/.DS_Store`, 'finder');
      writeFile(root, `${REGISTRY}/toy/.DS_Store`, 'finder');
    },
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots'],
  },
  {
    name: 'С45 · П12 — a header without section:',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), 'section: ## Tail\n', ''),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: no section: line names the heading'],
  },
  {
    name: 'С46 · П11 — no registry directory at all',
    arrange: (root) => rmSync(join(root, REGISTRY), { recursive: true }),
    exit: 1,
    lines: ['no contract item is registered under scripts/fixtures/contract-items — a guard that checks nothing must not pass'],
  },
  {
    name: 'С47 · П12 — a file where the registry holds a skill directory',
    arrange: (root) => writeFile(root, `${REGISTRY}/readme`, 'a stray file\n'),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/readme: the registry holds one directory per skill'],
  },
  {
    name: 'С48 · П12 — a directory where a skill holds a snapshot file',
    arrange: (root) => writeFile(root, `${REGISTRY}/toy/nested.md/inner.md`, TOY_SNAPSHOTS['toy/tail']),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/nested.md: a snapshot is a file <item>.md'],
  },
  {
    name: 'С49 · П12 — a snapshot file without .md',
    arrange: (root) => writeFile(root, `${REGISTRY}/toy/notes`, TOY_SNAPSHOTS['toy/tail']),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/notes: a snapshot is a file <item>.md'],
  },
  {
    name: 'С50 · П12 — a header value of blanks only',
    arrange: (root) => replaceOnce(root, snapshotPath('toy/tail'), 'why: the closing paragraph of the toy', 'why:   '),
    exit: 2,
    lines: ['scripts/fixtures/contract-items/toy/tail.md: the header line «why:   » is none of section:, item:, why: with a value'],
  },
  {
    name: 'С51 · П19 — an added snapshot the list names',
    arrange: (root) => writeFile(root, snapshotPath('toy/second-rule'), SECOND_RULE_SNAPSHOT),
    commandArguments: ['--changed-only=toy/second-rule'],
    exit: 0,
    lines: ['Contract snapshot check passed: 4 items match their snapshots, and the one snapshot changed against HEAD is named'],
    unchanged: true,
  },
  {
    name: 'С52 · П19 — a deleted snapshot the list names',
    arrange: (root) => rmSync(join(root, snapshotPath('toy/tail'))),
    commandArguments: ['--changed-only=toy/tail'],
    exit: 0,
    lines: ['Contract snapshot check passed: 2 items match their snapshots, and the one snapshot changed against HEAD is named'],
    unchanged: true,
  },
  {
    name: 'С53 · П18 — a deleted snapshot whose header at HEAD does not read',
    directory: 'broken-at-head',
    commandArguments: ['--changed-only='],
    exit: 1,
    lines: ['toy/broken: its snapshot is deleted against HEAD and --changed-only does not name it — the snapshot at HEAD names no why'],
    unchanged: true,
  },
  {
    name: 'С54 · П12 — hidden entries committed at HEAD are no snapshots',
    directory: 'hidden-at-head',
    arrange: (root) => writeFiles(root, HIDDEN_AT_HEAD),
    commandArguments: ['--changed-only='],
    exit: 0,
    lines: ['Contract snapshot check passed: 3 items match their snapshots, and no snapshot changed against HEAD'],
    unchanged: true,
  },
];

const workspace = realpathSync(mkdtempSync(join(tmpdir(), 'check-snapshot-guard-')));
const environment = isolatedGitEnvironment(workspace);
const run = (command, commandArguments, cwd) =>
  spawnSync(command, commandArguments, { cwd, env: environment, encoding: 'utf8' });
const git = (repository, ...gitArguments) => {
  const result = run('git', gitArguments, repository);
  if (result.status !== 0) throw new Error(`git ${gitArguments.join(' ')} failed: ${result.stderr.trim()}`);
};
const commitToyWith = (repository, extraFiles) => {
  writeToy(repository);
  writeFiles(repository, extraFiles);
  git(repository, 'init', '--quiet');
  git(repository, 'config', 'user.name', 'self-test');
  git(repository, 'config', 'user.email', 'self-test@example.invalid');
  git(repository, 'config', 'core.autocrlf', 'false');
  git(repository, 'add', '.');
  git(repository, 'commit', '--quiet', '--message', 'toy contract');
  writeToy(repository);
};
const guardIn = (directory) => (commandArguments) => {
  const result = run('node', [guardScript, ...commandArguments], directory);
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};
const failures = [];

try {
  commitToyWith(join(workspace, 'repository'), {});
  commitToyWith(join(workspace, 'hidden-at-head'), HIDDEN_AT_HEAD);
  commitToyWith(join(workspace, 'broken-at-head'), BROKEN_AT_HEAD);
  writeToy(join(workspace, 'no-git'));
  writeToy(join(workspace, 'no-commit'));
  git(join(workspace, 'no-commit'), 'init', '--quiet');

  for (const testCase of CASES) {
    const directory = join(workspace, testCase.directory ?? 'repository');
    testCase.arrange?.(directory);
    const treeBefore = treeOf(directory);
    const runGuard = guardIn(directory);
    const { status, output } = runGuard(testCase.commandArguments ?? []);
    if (status !== testCase.exit) {
      failures.push(`${testCase.name}: exit ${status}, expected ${testCase.exit} — ${output.trim().split('\n').slice(0, 3).join(' / ')}`);
    }
    for (const line of testCase.lines.filter((expected) => !output.includes(expected))) {
      failures.push(`${testCase.name}: no line «${line}» in the output:\n${output.trim()}`);
    }
    if (testCase.unchanged) {
      const touched = treeDifferenceOf(treeBefore, treeOf(directory));
      if (touched.length > 0) failures.push(`${testCase.name}: the guard changed ${touched.join(', ')}`);
    }
    for (const problem of testCase.afterwards?.(directory, runGuard) ?? []) failures.push(`${testCase.name}: ${problem}`);
    writeToy(directory);
  }
} finally {
  rmSync(workspace, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('contract snapshot guard self-test FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `contract snapshot guard self-test passed: ${CASES.length} cases — a match, a word replaced, a tail cut, words appended, a re-wrap, an item inserted into a section unit and a neighbour of an item unit edited, a section and an item not found or doubled, a missing skill, an empty or missing registry, a heading that only begins with the literal, malformed snapshots and headers, a stray file or directory in the registry, hidden files left aside in the tree and at HEAD, nothing written on a red run, --update rewriting one body under its kept header and leaving the rest, refusing bad ids and writing all or none, changes against HEAD unnamed (modified, added, deleted, a header at HEAD that does not read) or named (modified, added, deleted), an empty list, texts compared under --changed-only, an unknown id, no repository or no commit, an unknown flag, two flags and an id outside the grammar.`,
);
