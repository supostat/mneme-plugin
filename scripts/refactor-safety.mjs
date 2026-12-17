#!/usr/bin/env node
//
// Safety net of the maintainability refactor (REFACTOR_PLAN.md, step 0). Every run compares the
// working tree with the baseline recorded on main @ 57b7f00 and exits 0 only when nothing a user
// of the plugin can observe has moved: manifests, skill contracts, hook output, the binary pins
// and the launcher's checksum gate, plus the repository's own gate chain and shellcheck.
//
// Usage:
//   node scripts/refactor-safety.mjs              every section, the gate chain included
//   node scripts/refactor-safety.mjs --record     write the baseline (refuses to overwrite one)
//   node scripts/refactor-safety.mjs --self-test  corrupt a copy of the tree, expect each section red
//
// Exit codes: 0 green, 1 red, 2 usage error or missing baseline.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE_PATH = join(REPOSITORY_ROOT, 'scripts', 'fixtures', 'refactor-baseline', 'baseline.json');
const USAGE = 'usage: node scripts/refactor-safety.mjs [--record | --self-test]';

const MCP_TOOLS = [
  'anchor_repair', 'anchor_sweep', 'corpus_adopt', 'diary_facts', 'map_delete', 'map_list', 'map_put',
  'note_retire', 'notes_list', 'recall', 'remember', 'staging_list', 'staging_resolve', 'stats',
  'workflow_abandon', 'workflow_migrate', 'workflow_spec', 'workflow_start', 'workflow_step', 'workflow_survey',
];
const MEMORY_WRITING_TOOLS = [
  'anchor_repair', 'anchor_sweep', 'corpus_adopt', 'map_delete', 'map_put', 'note_retire', 'remember',
  'staging_resolve', 'workflow_abandon', 'workflow_migrate', 'workflow_start', 'workflow_step',
];
const MCP_TOOL_PREFIX = 'mcp__plugin_mneme_memory__';

const JSON_MANIFESTS = [
  '.claude-plugin/marketplace.json',
  'plugin/.claude-plugin/plugin.json',
  'plugin/hooks/hooks.json',
  'plugin/bin/release.json',
  'figura/.claude-plugin/plugin.json',
  'figura/bin/release.json',
  'package.json',
  'opencode/package.json',
];
const SKILL_DIRECTORIES = ['plugin/skills', 'figura/skills', 'opencode/skills', '.claude/skills'];
const OPENCODE_COMMAND_DIRECTORY = 'opencode/command';
const READMES = ['README.md', 'plugin/README.md', 'figura/README.md'];
const WORKFLOW_DIRECTORY = '.github/workflows';
const PINNED_FILES = [
  '.claude-plugin/marketplace.json',
  'plugin/.claude-plugin/plugin.json',
  'plugin/bin/release.json',
  'plugin/bin/launch.sh',
  'figura/.claude-plugin/plugin.json',
  'figura/bin/release.json',
  'figura/bin/launch.sh',
];
const VALIDATOR_TARGETS = ['.', 'plugin', 'figura'];
const FLAKY_GATE_STEPS = new Map([['node scripts/check-opencode-plugin.mjs', 3]]);
const RUN_GATES_COMMAND = 'node scripts/run-gates.mjs';

const sha256 = (content) => createHash('sha256').update(content).digest('hex');
const readText = (root, path) => readFileSync(join(root, path), 'utf8');

function run(command, argumentList, options = {}) {
  const result = spawnSync(command, argumentList, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
  return { status: result.error ? null : result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '', error: result.error };
}

function gitLines(root, ...argumentList) {
  const result = run('git', argumentList, { cwd: root });
  if (result.status !== 0) throw new Error(`git ${argumentList.join(' ')} failed: ${result.stderr.trim()}`);
  return result.stdout.split('\n').filter((line) => line !== '');
}

function parseFrontmatter(text, relativePath) {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (block === null) throw new Error(`${relativePath}: no --- delimited frontmatter at the top`);
  const fields = {};
  for (const line of block[1].split('\n')) {
    const field = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (field === null) throw new Error(`${relativePath}: frontmatter line is not "key: value": ${line}`);
    fields[field[1]] = parseScalar(field[2], relativePath);
  }
  return { fields, body: text.slice(block[0].length) };
}

function parseScalar(raw, relativePath) {
  if (raw.startsWith('"')) {
    try {
      return JSON.parse(raw);
    } catch {
      throw new Error(`${relativePath}: a quoted frontmatter value does not parse: ${raw.slice(0, 80)}`);
    }
  }
  if (raw.startsWith('[')) {
    if (!raw.endsWith(']')) throw new Error(`${relativePath}: an unclosed frontmatter list: ${raw.slice(0, 80)}`);
    return raw.slice(1, -1).split(',').map((entry) => entry.trim()).filter((entry) => entry !== '');
  }
  if (raw === 'true' || raw === 'false') return raw === 'true';
  return raw;
}

function skillFiles(root) {
  return SKILL_DIRECTORIES.flatMap((directory) => {
    const absolute = join(root, directory);
    if (!existsSync(absolute)) return [];
    return readdirSync(absolute)
      .filter((name) => existsSync(join(absolute, name, 'SKILL.md')))
      .sort()
      .map((name) => `${directory}/${name}/SKILL.md`);
  });
}

function opencodeCommandFiles(root) {
  return readdirSync(join(root, OPENCODE_COMMAND_DIRECTORY))
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => `${OPENCODE_COMMAND_DIRECTORY}/${name}`);
}

function differences(current, baseline, path = '$') {
  if (JSON.stringify(current) === JSON.stringify(baseline)) return [];
  const bothObjects = typeof current === 'object' && current !== null && typeof baseline === 'object' && baseline !== null
    && Array.isArray(current) === Array.isArray(baseline);
  if (!bothObjects) {
    return [`${path}: baseline ${JSON.stringify(baseline)?.slice(0, 160)}, now ${JSON.stringify(current)?.slice(0, 160)}`];
  }
  const keys = [...new Set([...Object.keys(baseline), ...Object.keys(current)])];
  return keys.flatMap((key) => differences(current[key], baseline[key], Array.isArray(current) ? `${path}[${key}]` : `${path}.${key}`));
}

// ---------- manifests: every JSON manifest and every frontmatter parses ----------

function captureManifests(root) {
  const errors = [];
  const parsed = [];
  for (const path of JSON_MANIFESTS) {
    try {
      JSON.parse(readText(root, path));
      parsed.push(path);
    } catch (error) {
      errors.push(`${path}: not valid JSON (${error.message})`);
    }
  }
  const frontmatterFiles = [...skillFiles(root), ...opencodeCommandFiles(root)];
  for (const path of frontmatterFiles) {
    try {
      const { fields } = parseFrontmatter(readText(root, path), path);
      if (typeof fields.description !== 'string' || fields.description === '') errors.push(`${path}: no description`);
      if (path.endsWith('SKILL.md') && typeof fields.name !== 'string') errors.push(`${path}: no name`);
      parsed.push(path);
    } catch (error) {
      errors.push(error.message);
    }
  }
  return { parsed, errors };
}

function compareManifests(current, baseline) {
  const missing = baseline.parsed.filter((path) => !current.parsed.includes(path));
  return [...current.errors, ...missing.map((path) => `${path}: parsed in the baseline, not now`)];
}

// ---------- validator: `claude plugin validate`, warnings and provided skills ----------

function validatorReport(output, root) {
  const lines = output.replaceAll(root, '<ROOT>').split('\n');
  const warnings = [];
  const provides = [];
  let collecting = null;
  for (const line of lines) {
    if (/^(⚠|✘) Found/.test(line)) collecting = warnings;
    else if (line === 'Provides:') collecting = provides;
    else if (line !== '' && !line.startsWith(' ')) collecting = null;
    else if (collecting !== null && line.startsWith('  ❯ ')) collecting.push(line.slice(4));
  }
  const hookEvents = provides.filter((entry) => entry.startsWith('hooks: ')).map((entry) => entry.replace(/ command .*$/, ''));
  return {
    warnings,
    provides: provides.filter((entry) => !entry.startsWith('hooks: ')),
    hookEvents,
    verdict: lines.filter((line) => /^(✔|✘) Validation/.test(line)),
  };
}

function captureValidator(root) {
  const claude = run('claude', ['--version']);
  if (claude.status !== 0) throw new Error('the claude CLI is not on PATH: `claude plugin validate` cannot run');
  return Object.fromEntries(VALIDATOR_TARGETS.map((target) => {
    const plain = run('claude', ['plugin', 'validate', target], { cwd: root });
    const strict = run('claude', ['plugin', 'validate', target, '--strict'], { cwd: root });
    return [target, { plainExit: plain.status, strictExit: strict.status, ...validatorReport(plain.stdout + plain.stderr, root) }];
  }));
}

const compareValidator = (current, baseline) => differences(current, baseline, 'validate');

// ---------- references: every path the manifests, skills, scripts and docs name exists ----------

function pluginRootReferences(root, bundleDirectory, text, source) {
  return [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]*[A-Za-z0-9_-])/g)]
    .map((match) => ({ source, path: `${bundleDirectory}/${match[1]}` }));
}

function captureReferences(root) {
  const references = [];
  const marketplace = JSON.parse(readText(root, '.claude-plugin/marketplace.json'));
  for (const plugin of marketplace.plugins) {
    const bundle = plugin.source.replace(/^\.\//, '');
    references.push({ source: 'marketplace.json', path: `${bundle}/.claude-plugin/plugin.json` });
    references.push(...pluginRootReferences(root, bundle, readText(root, `${bundle}/.claude-plugin/plugin.json`), `${bundle}/.claude-plugin/plugin.json`));
    const hooksPath = `${bundle}/hooks/hooks.json`;
    if (existsSync(join(root, hooksPath))) references.push(...pluginRootReferences(root, bundle, readText(root, hooksPath), hooksPath));
  }
  for (const path of skillFiles(root)) {
    const text = readText(root, path);
    const bundle = path.split('/')[0];
    if (bundle === 'plugin' || bundle === 'figura') references.push(...pluginRootReferences(root, bundle, text, path));
    for (const match of text.matchAll(/<base-dir-скилла>\/\.\.\/\.\.\/(scripts\/[A-Za-z0-9_.-]+)/g)) {
      references.push({ source: path, path: `${bundle}/${match[1]}` });
    }
  }
  const scriptPaths = (text, source) => [...text.matchAll(/(?:^|[\s"'])(?:node|sh|bash|shellcheck)\s+((?:scripts|plugin|figura)\/[A-Za-z0-9_./-]+)/gm)]
    .map((match) => ({ source, path: match[1] }));
  const testScript = JSON.parse(readText(root, 'package.json')).scripts.test;
  references.push(...scriptPaths(testScript.replaceAll('&&', '\n'), 'package.json'));
  for (const name of readdirSync(join(root, WORKFLOW_DIRECTORY)).sort()) {
    references.push(...scriptPaths(readText(root, `${WORKFLOW_DIRECTORY}/${name}`), `${WORKFLOW_DIRECTORY}/${name}`));
  }
  for (const readme of READMES) {
    const text = readText(root, readme);
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (target === '' || /^[a-z]+:/.test(target)) continue;
      references.push({ source: readme, path: join(dirname(readme), target) });
    }
  }
  const missing = references
    .filter((reference) => !existsSync(join(root, reference.path)))
    .map((reference) => `${reference.source} → ${reference.path}`);
  return { checked: references.length, missing: [...new Set(missing)].sort() };
}

function compareReferences(current, baseline) {
  return current.missing.filter((entry) => !baseline.missing.includes(entry)).map((entry) => `missing file: ${entry}`);
}

// ---------- shellcheck: no finding beyond the baseline's ----------

function shellFiles(root) {
  const candidates = [
    ...gitLines(root, 'ls-files', '--cached', '--others', '--exclude-standard'),
  ].filter((path) => existsSync(join(root, path)) && statSync(join(root, path)).isFile());
  return [...new Set(candidates)].filter((path) => {
    if (path.endsWith('.sh')) return true;
    const head = readFileSync(join(root, path)).subarray(0, 40).toString('utf8');
    return /^#!\s*(\/bin\/sh|\/usr\/bin\/env (ba)?sh|\/bin\/bash)\b/.test(head);
  }).sort();
}

function captureShellcheck(root) {
  const version = run('shellcheck', ['--version']);
  if (version.status !== 0) throw new Error('shellcheck is not on PATH');
  const files = shellFiles(root);
  const findings = {};
  for (const file of files) {
    const result = run('shellcheck', ['-f', 'gcc', file], { cwd: root });
    for (const code of result.stdout.matchAll(/\[(SC\d+)\]$/gm)) {
      const key = `${file} ${code[1]}`;
      findings[key] = (findings[key] ?? 0) + 1;
    }
  }
  return { files, findings };
}

function compareShellcheck(current, baseline) {
  const failures = [];
  for (const [key, count] of Object.entries(current.findings)) {
    const allowed = baseline.findings[key] ?? 0;
    if (count > allowed) failures.push(`shellcheck ${key}: ${count} finding(s), the baseline has ${allowed}`);
  }
  for (const file of baseline.files) {
    if (!current.files.includes(file)) failures.push(`shellcheck: ${file} was checked in the baseline and is gone now`);
  }
  return failures;
}

// ---------- gates: the repository's own gate chain, step by step ----------

async function gateSteps(root) {
  const testScript = JSON.parse(readText(root, 'package.json')).scripts.test;
  if (testScript === RUN_GATES_COMMAND) {
    const runGates = await import(pathToFileURL(join(root, 'scripts', 'run-gates.mjs')).href);
    return [...runGates.GATE_STEPS];
  }
  return testScript.split(' && ').map((step) => step.trim());
}

function runGateSteps(root, steps, report) {
  const failures = [];
  for (const step of steps) {
    const attempts = FLAKY_GATE_STEPS.get(step) ?? 1;
    let result = null;
    let attempt = 0;
    const started = Date.now();
    while (attempt < attempts) {
      attempt += 1;
      result = run('sh', ['-c', step], { cwd: root });
      if (result.status === 0) break;
    }
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    if (result.status === 0) {
      const flakyNote = attempt > 1 ? ` (UNSTABLE: green on attempt ${attempt} of ${attempts}, REFACTOR_NOTES.md Н1)` : '';
      report(`  PASS ${seconds}s ${step}${flakyNote}`);
    } else {
      report(`  FAIL ${seconds}s ${step}`);
      const tail = `${result.stdout}${result.stderr}`.trim().split('\n').slice(-6).join('\n      ');
      failures.push(`${step}: exit ${result.status} after ${attempt} attempt(s)\n      ${tail}`);
    }
  }
  return failures;
}

// ---------- hooks: every hooks.json command on a fixed input, its output against the baseline ----------

const FAKE_ENGINE = `#!/bin/sh
[ -n "\${FAKE_ENGINE_EXIT:-}" ] && exit "$FAKE_ENGINE_EXIT"
[ -n "\${FAKE_ENGINE_ECHO_ARGV:-}" ] && { printf 'argv: %s\\n' "$*"; exit 0; }
printf '%s' "\${FAKE_ENGINE_OUTPUT:-}"
`;

const DESIGN_TOKENS = `:root {
  --bg: #101210;
  --paper: #e8e6df;
  --space-2: 0.5rem;
  --fs-body: 0.95rem;
}
`;
const DESIGN_ETALON = `<!doctype html>
<html>
<head>
  <meta name="design-fixtures" content="typical">
  <meta name="design-states" content="default">
  <link rel="stylesheet" href="../../system/tokens.css">
  <style>.card { padding: var(--space-2); color: var(--paper); }</style>
</head>
<body><section data-fixture="typical" data-state="default">Card.</section></body>
</html>
`;

function buildDesignProject(projectRoot) {
  mkdirSync(join(projectRoot, 'design', 'system'), { recursive: true });
  mkdirSync(join(projectRoot, 'design', 'pages', 'page'), { recursive: true });
  writeFileSync(join(projectRoot, 'design', 'system', 'tokens.css'), DESIGN_TOKENS);
  writeFileSync(join(projectRoot, 'design', 'system', 'app.css'), '.hero { color: #ff00aa; }\n');
  writeFileSync(join(projectRoot, 'design', 'pages', 'index.html'), '<a href="page/page.html">page</a>\n');
  writeFileSync(join(projectRoot, 'design', 'pages', 'page', 'page.html'), DESIGN_ETALON);
}

function filesUnder(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { recursive: true })
    .map((entry) => String(entry))
    .filter((entry) => statSync(join(directory, entry)).isFile())
    .sort();
}

function hookCommand(hooks, event, index) {
  const commands = (hooks[event] ?? []).flatMap((group) => group.hooks.map((hook) => hook.command));
  if (commands[index] === undefined) throw new Error(`hooks.json has no command #${index} for ${event}`);
  return commands[index];
}

function hookScenarios(sandbox) {
  const at = (...segments) => join(sandbox, ...segments);
  const pathWithNode = [dirname(process.execPath), '/usr/bin', '/bin'].join(':');
  const pathWithoutNode = at('bin-without-node');
  const engineLine = (line) => ({ FAKE_ENGINE_OUTPUT: line });
  const postToolUse = (sessionId) => JSON.stringify({
    hook_event_name: 'PostToolUse', tool_name: 'Edit', cwd: at('project-design'),
    tool_input: { file_path: at('project-design', 'design', 'system', 'app.css') },
    ...(sessionId === undefined ? {} : { session_id: sessionId }),
  });
  const stop = (cwd, sessionId) => JSON.stringify({ hook_event_name: 'Stop', cwd, stop_hook_active: false, ...(sessionId === undefined ? {} : { session_id: sessionId }) });
  const sessionStart = JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' });
  const userPrompt = JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hello' });
  const engine = { plugin: 'plugin-dev', home: 'home-corpus', cwd: 'project-plain', path: pathWithNode };
  const lint = { plugin: 'plugin-dev', home: 'home-lint', path: pathWithNode };
  return [
    { id: 'warm-dev-build', event: 'SessionStart', index: 0, ...engine, stdin: sessionStart },
    { id: 'warm-no-pin-no-build', event: 'SessionStart', index: 0, ...engine, plugin: 'plugin-bare', stdin: sessionStart },
    { id: 'orient-no-corpus', event: 'SessionStart', index: 1, ...engine, home: 'home-empty', stdin: sessionStart, env: engineLine('never shown') },
    { id: 'orient-argv', event: 'SessionStart', index: 1, ...engine, stdin: sessionStart, env: { FAKE_ENGINE_ECHO_ARGV: '1' } },
    { id: 'orient-line-with-quotes', event: 'SessionStart', index: 1, ...engine, stdin: sessionStart, env: engineLine('run 01J [branch "feat/\\x"] pending: harvest "a" \\ b\n') },
    { id: 'orient-first-line-only', event: 'SessionStart', index: 1, ...engine, stdin: sessionStart, env: engineLine('first line\nsecond line\n') },
    { id: 'orient-empty-answer', event: 'SessionStart', index: 1, ...engine, stdin: sessionStart, env: engineLine('') },
    { id: 'orient-engine-fails', event: 'SessionStart', index: 1, ...engine, stdin: sessionStart, env: { FAKE_ENGINE_EXIT: '3' } },
    { id: 'orient-no-pin-no-build', event: 'SessionStart', index: 1, ...engine, plugin: 'plugin-bare', stdin: sessionStart },
    { id: 'diary-no-corpus', event: 'UserPromptSubmit', index: 0, ...engine, home: 'home-empty', stdin: userPrompt, env: engineLine('never shown') },
    { id: 'diary-argv', event: 'UserPromptSubmit', index: 0, ...engine, stdin: userPrompt, env: { FAKE_ENGINE_ECHO_ARGV: '1' } },
    { id: 'diary-line-with-quotes', event: 'UserPromptSubmit', index: 0, ...engine, stdin: userPrompt, env: engineLine('memory gaps: "a \\"b\\"", "c\\d"\n') },
    { id: 'diary-first-line-only', event: 'UserPromptSubmit', index: 0, ...engine, stdin: userPrompt, env: engineLine('first\nsecond\n') },
    { id: 'diary-empty-answer', event: 'UserPromptSubmit', index: 0, ...engine, stdin: userPrompt, env: engineLine('') },
    { id: 'diary-engine-fails', event: 'UserPromptSubmit', index: 0, ...engine, stdin: userPrompt, env: { FAKE_ENGINE_EXIT: '2' } },
    { id: 'diary-no-pin-no-build', event: 'UserPromptSubmit', index: 0, ...engine, plugin: 'plugin-bare', stdin: userPrompt },
    { id: 'lint-edit-outside-design', event: 'PostToolUse', index: 0, ...lint, cwd: 'project-plain', stdin: postToolUse() },
    { id: 'lint-edit-design-finding', event: 'PostToolUse', index: 0, ...lint, cwd: 'project-design', stdin: postToolUse() },
    { id: 'lint-edit-design-session', event: 'PostToolUse', index: 0, ...lint, cwd: 'project-design', stdin: postToolUse('refactor-safety-1') },
    { id: 'lint-edit-design-session-again', event: 'PostToolUse', index: 0, ...lint, cwd: 'project-design', stdin: postToolUse('refactor-safety-1') },
    { id: 'lint-stop-after-edit', event: 'Stop', index: 0, ...lint, cwd: 'project-design', stdin: stop(at('project-design'), 'refactor-safety-1') },
    { id: 'lint-stop-new-session', event: 'Stop', index: 0, ...lint, cwd: 'project-design', stdin: stop(at('project-design'), 'refactor-safety-2') },
    { id: 'lint-stop-no-session', event: 'Stop', index: 0, ...lint, cwd: 'project-design', stdin: stop(at('project-design')) },
    { id: 'lint-stop-outside-design', event: 'Stop', index: 0, ...lint, cwd: 'project-plain', stdin: stop(at('project-plain')) },
    { id: 'lint-edit-no-node-first', event: 'PostToolUse', index: 0, ...lint, home: 'home-no-node', cwd: 'project-design', path: pathWithoutNode, stdin: postToolUse() },
    { id: 'lint-edit-no-node-again', event: 'PostToolUse', index: 0, ...lint, home: 'home-no-node', cwd: 'project-design', path: pathWithoutNode, stdin: postToolUse() },
    { id: 'lint-stop-no-node', event: 'Stop', index: 0, ...lint, home: 'home-no-node', cwd: 'project-design', path: pathWithoutNode, stdin: stop(at('project-design')) },
    { id: 'lint-edit-no-node-outside-design', event: 'PostToolUse', index: 0, ...lint, home: 'home-no-node-plain', cwd: 'project-plain', path: pathWithoutNode, stdin: postToolUse() },
  ];
}

function prepareHookSandbox(root, sandbox) {
  const at = (...segments) => join(sandbox, ...segments);
  cpSync(join(root, 'plugin'), at('plugin-dev'), { recursive: true });
  writeFileSync(at('plugin-dev', 'bin', 'mneme'), FAKE_ENGINE);
  chmodSync(at('plugin-dev', 'bin', 'mneme'), 0o755);
  cpSync(join(root, 'plugin'), at('plugin-bare'), { recursive: true });
  rmSync(at('plugin-bare', 'bin', 'release.json'), { force: true });
  rmSync(at('plugin-bare', 'bin', 'mneme'), { force: true });
  for (const home of ['home-empty', 'home-lint', 'home-no-node', 'home-no-node-plain']) mkdirSync(at(home));
  mkdirSync(at('home-corpus', '.mneme', 'corpus-a'), { recursive: true });
  writeFileSync(at('home-corpus', '.mneme', 'corpus-a', 'manifest.json'), '{}\n');
  mkdirSync(at('project-plain'));
  buildDesignProject(at('project-design'));
  mkdirSync(at('tmp'));
  mkdirSync(at('bin-without-node'));
  symlinkSync('/bin/mkdir', at('bin-without-node', 'mkdir'));
}

function captureHooks(root) {
  const hooks = JSON.parse(readText(root, 'plugin/hooks/hooks.json')).hooks;
  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), 'refactor-hooks-')));
  try {
    prepareHookSandbox(root, sandbox);
    const normalize = (text) => text.replaceAll(sandbox, '<SANDBOX>');
    return hookScenarios(sandbox).map((scenario) => {
      const home = join(sandbox, scenario.home);
      const result = run('/bin/sh', ['-c', hookCommand(hooks, scenario.event, scenario.index)], {
        cwd: join(sandbox, scenario.cwd),
        input: scenario.stdin,
        timeout: 60_000,
        env: {
          PATH: scenario.path,
          HOME: home,
          TMPDIR: join(sandbox, 'tmp'),
          CLAUDE_PLUGIN_ROOT: join(sandbox, scenario.plugin),
          ...(scenario.env ?? {}),
        },
      });
      return {
        id: scenario.id,
        status: result.status,
        stdout: normalize(result.stdout),
        homeFiles: filesUnder(home),
        tmpFiles: filesUnder(join(sandbox, 'tmp')),
      };
    });
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

function compareHooks(current, baseline) {
  const failures = [];
  const currentById = new Map(current.map((scenario) => [scenario.id, scenario]));
  for (const expected of baseline) {
    const observed = currentById.get(expected.id);
    if (observed === undefined) {
      failures.push(`hook scenario ${expected.id}: missing`);
      continue;
    }
    failures.push(...differences(observed, expected, `hook scenario ${expected.id}`));
  }
  return failures;
}

// ---------- binaries: pins byte for byte, and the launcher's checksum gate on a real download ----------

function launcherTarget() {
  const os = { Darwin: 'darwin', Linux: 'linux' }[run('uname', ['-s']).stdout.trim()];
  const machine = run('uname', ['-m']).stdout.trim();
  const arch = { arm64: 'arm64', aarch64: 'arm64', x86_64: 'x64', amd64: 'x64' }[machine];
  if (os === undefined || arch === undefined) throw new Error(`unsupported host for the launcher scenario: ${machine}`);
  return `${os}-${arch}`;
}

function checksumScenario(root, sandbox, name, corruptChecksum) {
  const target = launcherTarget();
  const caseRoot = join(sandbox, name);
  const binDirectory = join(caseRoot, 'plugin', 'bin');
  const assets = join(caseRoot, 'assets');
  const home = join(caseRoot, 'home');
  mkdirSync(binDirectory, { recursive: true });
  mkdirSync(assets);
  mkdirSync(home);
  cpSync(join(root, 'plugin', 'bin', 'launch.sh'), join(binDirectory, 'launch.sh'));
  chmodSync(join(binDirectory, 'launch.sh'), 0o755);
  const engine = '#!/bin/sh\necho "fake engine $*"\n';
  writeFileSync(join(assets, `mneme-${target}`), engine);
  const realChecksum = sha256(engine);
  const pinnedChecksum = corruptChecksum ? `${realChecksum[0] === '0' ? '1' : '0'}${realChecksum.slice(1)}` : realChecksum;
  writeFileSync(join(binDirectory, 'release.json'), [
    '{',
    '  "engine_version": "0.0.0-refactor-safety",',
    '  "plugin_version": "0.0.0",',
    `  "base_url": "file://${assets}",`,
    '  "sha256": {',
    `    "${target}": "${pinnedChecksum}"`,
    '  }',
    '}',
    '',
  ].join('\n'));
  const result = run(join(binDirectory, 'launch.sh'), ['probe'], { env: { PATH: '/usr/bin:/bin', HOME: home }, timeout: 60_000 });
  const cacheDirectory = join(home, '.mneme', 'bin', '0.0.0-refactor-safety');
  return { result, cacheFiles: filesUnder(cacheDirectory), cachedBinary: join(cacheDirectory, `mneme-${target}`), target };
}

function captureBinaries(root) {
  const hashes = Object.fromEntries(PINNED_FILES.map((path) => [path, sha256(readFileSync(join(root, path)))]));
  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), 'refactor-launcher-')));
  try {
    const accepted = checksumScenario(root, sandbox, 'right-checksum', false);
    const rejected = checksumScenario(root, sandbox, 'wrong-checksum', true);
    return {
      hashes,
      rightChecksum: {
        status: accepted.result.status,
        stdout: accepted.result.stdout,
        installed: existsSync(accepted.cachedBinary) && (statSync(accepted.cachedBinary).mode & 0o111) !== 0,
      },
      wrongChecksum: {
        status: rejected.result.status,
        namesMismatch: rejected.result.stderr.includes('checksum mismatch'),
        leftInCache: rejected.cacheFiles,
      },
    };
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
}

function compareBinaries(current, baseline) {
  const failures = differences(current.hashes, baseline.hashes, 'pinned file sha256');
  const right = current.rightChecksum;
  if (right.status !== 0 || right.stdout !== 'fake engine probe\n' || !right.installed) {
    failures.push(`launcher with the right checksum: expected exit 0, "fake engine probe" and an executable in the cache, got exit ${right.status}, ${JSON.stringify(right.stdout)}, installed=${right.installed}`);
  }
  const wrong = current.wrongChecksum;
  if (wrong.status === 0 || !wrong.namesMismatch || wrong.leftInCache.length > 0) {
    failures.push(`launcher with a wrong checksum: expected a non-zero exit naming the checksum mismatch and an empty cache, got exit ${wrong.status}, namesMismatch=${wrong.namesMismatch}, left ${JSON.stringify(wrong.leftInCache)}`);
  }
  return failures;
}

// ---------- contracts: skill names, descriptions, grants, MCP tool names, hooks and manifests ----------

function mentionedTools(body) {
  return MCP_TOOLS.filter((tool) => new RegExp(`(?:${MCP_TOOL_PREFIX}|mneme_|\`)${tool}\\b`).test(body));
}

function captureContracts(root) {
  const skills = Object.fromEntries(skillFiles(root).map((path) => {
    const text = readText(root, path);
    const { fields, body } = parseFrontmatter(text, path);
    const grants = (fields['allowed-tools'] ?? []).map((tool) => tool.replace(MCP_TOOL_PREFIX, ''));
    return [path, {
      name: fields.name,
      description: fields.description,
      allowedTools: fields['allowed-tools'] ?? null,
      disableModelInvocation: fields['disable-model-invocation'] ?? false,
      mcpToolsNamed: mentionedTools(body),
      memoryWritingGrants: grants.filter((tool) => MEMORY_WRITING_TOOLS.includes(tool)),
      sha256: sha256(text),
    }];
  }));
  const opencodeCommands = Object.fromEntries(opencodeCommandFiles(root).map((path) => {
    const text = readText(root, path);
    return [path, { description: parseFrontmatter(text, path).fields.description, sha256: sha256(text) }];
  }));
  const marketplace = JSON.parse(readText(root, '.claude-plugin/marketplace.json'));
  const plugins = Object.fromEntries(marketplace.plugins.map((plugin) => {
    const bundle = plugin.source.replace(/^\.\//, '');
    return [bundle, JSON.parse(readText(root, `${bundle}/.claude-plugin/plugin.json`))];
  }));
  const hooks = JSON.parse(readText(root, 'plugin/hooks/hooks.json')).hooks;
  const hookShape = Object.fromEntries(Object.entries(hooks).map(([event, groups]) => [event, groups.map((group) => ({
    matcher: group.matcher ?? null,
    hooks: group.hooks.map((hook) => ({ type: hook.type, timeout: hook.timeout, statusMessage: hook.statusMessage })),
  }))]));
  return { marketplace, plugins, hooks: hookShape, skills, opencodeCommands };
}

const compareContracts = (current, baseline) => differences(current, baseline, 'contracts');

// ---------- driver ----------

const SECTIONS = [
  { name: 'manifests', capture: captureManifests, compare: compareManifests, quick: true },
  { name: 'references', capture: captureReferences, compare: compareReferences, quick: true },
  { name: 'contracts', capture: captureContracts, compare: compareContracts, quick: true },
  { name: 'binaries', capture: captureBinaries, compare: compareBinaries, quick: true },
  { name: 'hooks', capture: captureHooks, compare: compareHooks, quick: true },
  { name: 'validator', capture: captureValidator, compare: compareValidator, quick: false },
  { name: 'shellcheck', capture: captureShellcheck, compare: compareShellcheck, quick: false },
];

function readBaseline() {
  if (!existsSync(BASELINE_PATH)) {
    console.error(`refactor-safety: no baseline at ${relative(REPOSITORY_ROOT, BASELINE_PATH)} — record it with --record on the untouched tree`);
    process.exit(2);
  }
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
}

function checkSection(section, root, baseline) {
  try {
    return section.compare(section.capture(root), baseline[section.name]);
  } catch (error) {
    return [`the section crashed: ${error.message}`];
  }
}

async function record() {
  if (existsSync(BASELINE_PATH)) {
    console.error(`refactor-safety: ${relative(REPOSITORY_ROOT, BASELINE_PATH)} exists — delete it first to record a new baseline`);
    process.exit(2);
  }
  const baseline = { recordedAt: gitLines(REPOSITORY_ROOT, 'rev-parse', 'HEAD')[0] };
  for (const section of SECTIONS) baseline[section.name] = section.capture(REPOSITORY_ROOT);
  baseline.gates = await gateSteps(REPOSITORY_ROOT);
  mkdirSync(dirname(BASELINE_PATH), { recursive: true });
  writeFileSync(BASELINE_PATH, `${JSON.stringify(baseline, null, 2)}\n`);
  console.log(`refactor-safety: baseline recorded at ${baseline.recordedAt} into ${relative(REPOSITORY_ROOT, BASELINE_PATH)}`);
}

async function check() {
  const baseline = readBaseline();
  const red = [];
  for (const section of SECTIONS) {
    const failures = checkSection(section, REPOSITORY_ROOT, baseline);
    console.log(`refactor-safety: [${section.name}] ${failures.length === 0 ? 'ok' : `RED (${failures.length})`}`);
    for (const failure of failures.slice(0, 20)) console.log(`  - ${failure}`);
    if (failures.length > 0) red.push(section.name);
  }
  let steps = [];
  let gateFailures = [];
  try {
    steps = await gateSteps(REPOSITORY_ROOT);
    gateFailures = differences(steps, baseline.gates, 'gate steps');
    console.log(`refactor-safety: [gates] running ${steps.length} steps one by one`);
    gateFailures.push(...runGateSteps(REPOSITORY_ROOT, steps, (line) => console.log(line)));
  } catch (error) {
    gateFailures.push(`the section crashed: ${error.message}`);
  }
  console.log(`refactor-safety: [gates] ${gateFailures.length === 0 ? 'ok' : `RED (${gateFailures.length})`}`);
  for (const failure of gateFailures) console.log(`  - ${failure}`);
  if (gateFailures.length > 0) red.push('gates');
  if (red.length > 0) {
    console.log(`refactor-safety: FAILED — red sections: ${red.join(', ')}`);
    process.exit(1);
  }
  console.log(`refactor-safety: all ${SECTIONS.length + 1} sections green against the baseline of ${baseline.recordedAt.slice(0, 7)}`);
}

const SELF_TEST_MUTATIONS = [
  { id: 'a skill description reworded', files: ['plugin/skills/dev/SKILL.md'], find: 'description: orchestrate', replace: 'description: run', section: 'contracts', names: 'plugin/skills/dev/SKILL.md' },
  { id: 'a memory-writing grant added', files: ['plugin/skills/arch/SKILL.md'], find: '__map_list]', replace: '__map_list, mcp__plugin_mneme_memory__map_put]', section: 'contracts', names: 'memoryWritingGrants' },
  { id: 'a pinned checksum changed', files: ['plugin/bin/release.json'], find: '"darwin-arm64": "9', replace: '"darwin-arm64": "8', section: 'binaries', names: 'plugin/bin/release.json' },
  { id: 'the launcher skips the checksum gate', files: ['plugin/bin/launch.sh'], find: 'if [ "$actual" != "$checksum" ]; then', replace: 'if false; then', section: 'binaries', names: 'wrong checksum' },
  { id: 'the orientation output changed', files: ['plugin/scripts/session-orient.sh'], find: '"systemMessage":"%s"', replace: '"systemMessage":"mneme: %s"', section: 'hooks', names: 'orient-line-with-quotes' },
  { id: 'the diary hook shows a systemMessage', files: ['plugin/scripts/diary-due.sh'], find: '"additionalContext":"%s"}}', replace: '"additionalContext":"%s"},"systemMessage":"%s"}', section: 'hooks', names: 'diary-line-with-quotes' },
  { id: 'the design-lint advice reworded', files: ['plugin/scripts/design-lint.mjs'], find: "ADVICE_HEADER = 'design-lint (advisory,", replace: "ADVICE_HEADER = 'design-lint (advice,", section: 'hooks', names: 'lint-edit-design-finding' },
  { id: 'the no-node notice reworded', files: ['plugin/hooks/hooks.json', 'plugin/scripts/design-lint-hook.sh'], find: 'this notice appears once.', replace: 'this notice appears once!', section: 'hooks', names: 'lint-edit-no-node-first' },
  { id: 'hooks.json broken', files: ['plugin/hooks/hooks.json'], find: '{\n  "hooks"', replace: '{,\n  "hooks"', section: 'manifests', names: 'plugin/hooks/hooks.json' },
  { id: 'a skill names a script that does not exist', files: ['plugin/skills/map/SKILL.md'], find: 'scripts/project-graph.mjs', replace: 'scripts/project-graph-gone.mjs', section: 'references', names: 'project-graph-gone.mjs' },
];

function copyWorkingTree(destination) {
  for (const path of gitLines(REPOSITORY_ROOT, 'ls-files', '--cached', '--others', '--exclude-standard')) {
    const source = join(REPOSITORY_ROOT, path);
    if (!existsSync(source)) continue;
    mkdirSync(dirname(join(destination, path)), { recursive: true });
    cpSync(source, join(destination, path));
  }
  run('git', ['init', '-q'], { cwd: destination });
  run('git', ['add', '-A'], { cwd: destination });
}

function selfTest() {
  const baseline = readBaseline();
  const quickSections = SECTIONS.filter((section) => section.quick);
  const copy = realpathSync(mkdtempSync(join(tmpdir(), 'refactor-safety-self-test-')));
  const failures = [];
  try {
    copyWorkingTree(copy);
    for (const section of quickSections) {
      const clean = checkSection(section, copy, baseline);
      if (clean.length > 0) failures.push(`the untouched copy is red in [${section.name}]: ${clean[0]}`);
    }
    for (const mutation of SELF_TEST_MUTATIONS) {
      const originals = new Map(mutation.files
        .filter((file) => existsSync(join(copy, file)))
        .map((file) => [file, readFileSync(join(copy, file), 'utf8')]));
      const occurrences = [...originals.values()].reduce((total, text) => total + text.split(mutation.find).length - 1, 0);
      if (occurrences === 0) {
        failures.push(`${mutation.id}: the text to corrupt stands nowhere in ${mutation.files.join(', ')}`);
        continue;
      }
      for (const [file, text] of originals) writeFileSync(join(copy, file), text.replaceAll(mutation.find, mutation.replace));
      try {
        const section = SECTIONS.find((candidate) => candidate.name === mutation.section);
        const red = checkSection(section, copy, baseline);
        if (red.length === 0) failures.push(`${mutation.id}: [${mutation.section}] stayed green`);
        else if (!red.some((line) => line.includes(mutation.names))) failures.push(`${mutation.id}: [${mutation.section}] is red without naming «${mutation.names}»: ${red[0]}`);
        else console.log(`refactor-safety self-test: ${mutation.id} (${occurrences} place(s)) → [${mutation.section}] red, names «${mutation.names}»`);
      } finally {
        for (const [file, text] of originals) writeFileSync(join(copy, file), text);
      }
    }
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    console.error('refactor-safety self-test FAILED:');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(`refactor-safety self-test passed: the untouched copy is green in ${quickSections.length} sections and each of ${SELF_TEST_MUTATIONS.length} corruptions turns its section red by name.`);
}

const mode = process.argv.slice(2);
if (mode.length === 0) await check();
else if (mode.length === 1 && mode[0] === '--record') await record();
else if (mode.length === 1 && mode[0] === '--self-test') selfTest();
else {
  console.error(USAGE);
  process.exit(2);
}
