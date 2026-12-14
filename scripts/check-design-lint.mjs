#!/usr/bin/env node
//
// Two-sided test of the shipped design lint (plugin/scripts/design-lint.mjs).
//
// Every guard gets its NEGATIVE (the raw-px lesson: a validator without a failing case once
// shipped a masking bug), each dirty case must fail WITH the named finding and an explanation,
// and the hook mode is exercised through real stdin piping. Parity with the fixation checker
// is exercised on ONE shared fixture — both binaries spawn on the same etalon.
//
// Fixtures live in an OS temp directory; dev tooling stays at the repo root, never in plugin/.
//
// Usage: node scripts/check-design-lint.mjs   (also runs as part of npm test)

import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, symlinkSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const lint = resolve(scriptsDir, '..', 'plugin', 'scripts', 'design-lint.mjs');
const checker = resolve(scriptsDir, '..', 'plugin', 'scripts', 'check-design-etalon.mjs');
const contrastGate = resolve(scriptsDir, '..', 'plugin', 'scripts', 'check-design-contrast.mjs');
const CONTRAST_TOKENS = readFileSync(resolve(scriptsDir, 'fixtures', 'design-contrast', 'tokens.css'), 'utf8');

const failures = [];

const TOKENS = `:root {
  --bg: #101210;
  --paper: #e8e6df;
  --amber: #d9a441;
  --accent: rgba(217, 164, 65, 0.9);
  --fs-body: 0.95rem;
  --fs-lead: 2.2rem;
  --space-2: 0.5rem;
}
`;

const FONTS = `@font-face { font-family: "Plex Custom"; src: url(data:font/woff2;base64,AAAA); }
`;

const GOOD_ETALON = `<!doctype html>
<html>
<head>
  <meta name="design-fixtures" content="typical">
  <meta name="design-states" content="default">
  <link rel="stylesheet" href="../../system/tokens.css">
  <style>.card { padding: var(--space-2); color: var(--paper); font-family: "Plex Custom", monospace; }</style>
</head>
<body><section data-fixture="typical" data-state="default">One dash — fine.</section></body>
</html>
`;

// Build a full design/ tree; overrides tweak individual files.
function buildProject(root, overrides = {}) {
  mkdirSync(join(root, 'design', 'system'), { recursive: true });
  mkdirSync(join(root, 'design', 'pages', 'page'), { recursive: true });
  writeFileSync(join(root, 'design', 'system', 'tokens.css'), overrides.tokens ?? TOKENS);
  writeFileSync(join(root, 'design', 'system', 'fonts.css'), FONTS);
  if (overrides.appCss !== null && overrides.appCss !== undefined) {
    writeFileSync(join(root, 'design', 'system', 'app.css'), overrides.appCss);
  }
  if (overrides.intentional !== undefined) {
    writeFileSync(join(root, 'design', 'system', 'lint-intentional.json'), JSON.stringify(overrides.intentional));
  }
  writeFileSync(join(root, 'design', 'pages', 'index.html'), '<a href="page/page.html">page</a>\n');
  writeFileSync(join(root, 'design', 'pages', 'page', 'page.html'), overrides.etalon ?? GOOD_ETALON);
  return root;
}

function runLint(args, options = {}) {
  return spawnSync(process.execPath, [lint, ...args], { encoding: 'utf8', ...options });
}

function expectFinding(name, result, finding) {
  if (result.status === 0) {
    failures.push(`${name}: expected a non-zero exit with ${finding}, got exit 0`);
  } else if (!result.stderr.includes(finding)) {
    failures.push(`${name}: fails, but without the named finding ${finding} (stderr: ${result.stderr.trim().slice(0, 200)})`);
  }
}

function expectClean(name, result) {
  if (result.status !== 0) {
    failures.push(`${name}: expected exit 0, got ${result.status}: ${result.stderr.trim().slice(0, 200)}`);
  }
}

function withProject(overrides, body) {
  const root = mkdtempSync(join(tmpdir(), 'design-lint-'));
  try {
    buildProject(root, overrides);
    body(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// --- parity: the fixture etalon passes the fixation checker AND carries no lint findings ---
withProject({}, (root) => {
  const etalon = join(root, 'design', 'pages', 'page', 'page.html');
  const checkerRun = spawnSync(process.execPath, [checker, etalon], { encoding: 'utf8' });
  if (checkerRun.status !== 0) {
    failures.push(`parity: the fixture etalon must pass the fixation checker (stderr: ${checkerRun.stderr.trim().slice(0, 200)})`);
  }
  expectClean('parity-lint', runLint([etalon]));
});

// --- app.css: a foreign color is caught, an intentional entry suppresses it ---
withProject({ appCss: '.hero { color: #ff00aa; }\n' }, (root) => {
  expectFinding('foreign-color', runLint([join(root, 'design', 'system', 'app.css')]), 'FOREIGN-COLOR');
});
withProject({ appCss: '.hero { color: #ff00aa; }\n', intentional: [{ value: '#ff00aa', reason: 'brand accent of the legacy hero' }] }, (root) => {
  expectClean('intentional-suppresses', runLint([join(root, 'design', 'system', 'app.css')]));
});

// --- app.css: foreign font-size and foreign family ---
withProject({ appCss: '.hero { font-size: 1.37rem; }\n' }, (root) => {
  expectFinding('foreign-font-size', runLint([join(root, 'design', 'system', 'app.css')]), 'FOREIGN-FONT-SIZE');
});
withProject({ appCss: '.hero { font-family: "Comic Neue", sans-serif; }\n' }, (root) => {
  expectFinding('foreign-family', runLint([join(root, 'design', 'system', 'app.css')]), 'FOREIGN-FONT-FAMILY');
});

// --- pages: raw hex, second family, em-dash overuse ---
withProject({ etalon: GOOD_ETALON.replace('var(--paper)', '#123456') }, (root) => {
  expectFinding('raw-hex', runLint([join(root, 'design', 'pages', 'page', 'page.html')]), 'RAW-HEX');
});
withProject({ etalon: GOOD_ETALON.replace('"Plex Custom", monospace', '"Alien Grotesk"') }, (root) => {
  expectFinding('second-family', runLint([join(root, 'design', 'pages', 'page', 'page.html')]), 'SECOND-FAMILY');
});
// --- em-dash saturation (the impeccable calibration): fires on >=8 dashes at <=500 chars/dash ---
function dashedBody(dashes, totalChars) {
  const sentence = 'Numbers stay honest — every figure below is reproducible. ';
  let text = sentence.repeat(dashes);
  const filler = 'Plain filler prose keeps the paragraph going with ordinary punctuation. ';
  while (text.length < totalChars) text += filler;
  return text.slice(0, Math.max(totalChars, text.length - filler.length));
}
withProject({ etalon: GOOD_ETALON.replace('One dash — fine.', dashedBody(14, 4300)) }, (root) => {
  expectFinding('em-dash-saturated', runLint([join(root, 'design', 'pages', 'page', 'page.html')]), 'EM-DASH-OVERUSE');
});
withProject({ etalon: GOOD_ETALON.replace('One dash — fine.', dashedBody(3, 5000)) }, (root) => {
  expectClean('em-dash-few', runLint([join(root, 'design', 'pages', 'page', 'page.html')]));
});
withProject({ etalon: GOOD_ETALON.replace('One dash — fine.', dashedBody(9, 10000)) }, (root) => {
  expectClean('em-dash-low-density', runLint([join(root, 'design', 'pages', 'page', 'page.html')]));
});

// --- tokens.css: duplicate custom property ---
withProject({ tokens: TOKENS + '\n:root { --bg: #000000; }\n' }, (root) => {
  expectFinding('duplicate-token', runLint([join(root, 'design', 'system', 'tokens.css')]), 'DUPLICATE-TOKEN');
});

// --- drafts are skipped even when dirty ---
withProject({}, (root) => {
  const draft = join(root, 'design', 'pages', 'page', 'page-draft-a.html');
  writeFileSync(draft, '<style>.x { color: #ff0000; }</style>');
  expectClean('draft-skipped', runLint([draft]));
});

// --- --all: stale intentional entry is reported but never fails the run ---
withProject({ intentional: [{ value: '#dead00', reason: 'gone' }] }, (root) => {
  const result = runLint(['--all'], { cwd: root });
  expectClean('stale-all-exit', result);
  if (!result.stderr.includes('STALE-INTENTIONAL')) {
    failures.push(`stale-all: --all must report the stale entry (stderr: ${result.stderr.trim().slice(0, 200)})`);
  }
});

// --- hook mode: PostToolUse outside design/ → exit 0, no output ---
{
  const outside = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_input: { file_path: '/somewhere/src/main.ts' }, cwd: '/somewhere' }) });
  expectClean('hook-outside', outside);
  if (outside.stdout.trim() !== '') failures.push(`hook-outside: expected empty output, got: ${outside.stdout.trim().slice(0, 120)}`);
}

// --- hook mode: Stop in a project without design/ → exit 0, no output ---
{
  const bare = mkdtempSync(join(tmpdir(), 'design-lint-bare-'));
  try {
    const stop = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'Stop', cwd: bare }) });
    expectClean('hook-stop-no-design', stop);
    if (stop.stdout.trim() !== '') failures.push(`hook-stop-no-design: expected empty output, got: ${stop.stdout.trim().slice(0, 120)}`);
  } finally {
    rmSync(bare, { recursive: true, force: true });
  }
}

// --- hook mode: PostToolUse on a dirty design file → exit 0 AND advisory JSON with the finding ---
withProject({ appCss: '.hero { color: #ff00aa; }\n' }, (root) => {
  const hook = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_input: { file_path: join(root, 'design', 'system', 'app.css') }, cwd: root }) });
  expectClean('hook-advisory-exit', hook);
  let payload = null;
  try {
    payload = JSON.parse(hook.stdout);
  } catch {
    failures.push(`hook-advisory: expected hookSpecificOutput JSON, got: ${hook.stdout.trim().slice(0, 120)}`);
  }
  if (payload !== null) {
    const context = payload?.hookSpecificOutput?.additionalContext ?? '';
    if (payload?.hookSpecificOutput?.hookEventName !== 'PostToolUse' || !context.includes('FOREIGN-COLOR')) {
      failures.push(`hook-advisory: payload must carry hookEventName PostToolUse and the FOREIGN-COLOR finding (got: ${hook.stdout.trim().slice(0, 200)})`);
    }
    if (JSON.stringify(payload).includes('"decision"')) {
      failures.push('hook-advisory: advisory output must carry no decision fields — the lint never blocks');
    }
  }
});

// --- hook mode: broken stdin JSON → fail-open exit 0 ---
{
  const broken = runLint(['--hook'], { input: '{not json' });
  expectClean('hook-broken-stdin', broken);
}

// --- color tolerance: formatting noise and sub-perceptual drift pass, real drift is caught ---
withProject({ appCss: '.hero { color: rgba(217,164,65,.90); }\n' }, (root) => {
  expectClean('tolerance-format-noise', runLint([join(root, 'design', 'system', 'app.css')]));
});
withProject({ appCss: '.hero { color: #dba746; }\n' }, (root) => {
  // The palette's --amber #d9a441 shifted by (+2,+3,+5) — inside the ±6 channel tolerance.
  expectClean('tolerance-near-channel', runLint([join(root, 'design', 'system', 'app.css')]));
});
withProject({ appCss: '.hero { color: rgba(190,164,65,0.9); }\n' }, (root) => {
  expectFinding('tolerance-far-channel', runLint([join(root, 'design', 'system', 'app.css')]), 'FOREIGN-COLOR');
});

// --- session dedup: Stop subtracts what PostToolUse already said; no session_id → no dedup ---
withProject({ appCss: '.hero { color: #ff00aa; }\n' }, (root) => {
  const sessionId = `check-dedup-${process.pid}`;
  const storeFile = join(tmpdir(), `mneme-design-lint-${sessionId}.json`);
  try {
    const post = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'PostToolUse', session_id: sessionId, tool_input: { file_path: join(root, 'design', 'system', 'app.css') }, cwd: root }) });
    expectClean('dedup-post-exit', post);
    if (!post.stdout.includes('FOREIGN-COLOR')) {
      failures.push(`dedup-post: the per-edit pass must show the finding first (got: ${post.stdout.trim().slice(0, 120)})`);
    }
    const stop = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'Stop', session_id: sessionId, cwd: root }) });
    expectClean('dedup-stop-exit', stop);
    if (stop.stdout.trim() !== '') {
      failures.push(`dedup-stop: the deep pass must not repeat an already-shown finding (got: ${stop.stdout.trim().slice(0, 160)})`);
    }
  } finally {
    rmSync(storeFile, { force: true });
  }
});
withProject({ appCss: '.hero { color: #ff00aa; }\n' }, (root) => {
  const post = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_input: { file_path: join(root, 'design', 'system', 'app.css') }, cwd: root }) });
  expectClean('nodedup-post-exit', post);
  const stop = runLint(['--hook'], { input: JSON.stringify({ hook_event_name: 'Stop', cwd: root }) });
  expectClean('nodedup-stop-exit', stop);
  if (!stop.stdout.includes('FOREIGN-COLOR')) {
    failures.push('nodedup-stop: without a session_id dedup is honestly OFF — the deep pass must repeat the finding');
  }
});

// --- session store: Stop only after an edit, current shown set per file, limit, footer ---
const DIRTY_APP_CSS = '.hero { color: #ff00aa; }\n';
const PALETTE_APP_CSS = '.hero { color: #d9a441; }\n';
const FOOTER_MARK = 'lint-intentional.json; say in your reply what you did';
const SEVEN_FOREIGN_COLORS = ['#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#00ffff', '#ffff00', '#808080'];

const foreignColorLineCount = (advice) => advice.split('\n').filter((line) => line.startsWith('FOREIGN-COLOR ')).length;

function adviceOf(name, result) {
  if (result.status !== 0) {
    failures.push(`${name}: hook mode must always exit 0, got ${result.status}: ${result.stderr.trim().slice(0, 160)}`);
    return '';
  }
  if (result.stdout.trim() === '') return '';
  try {
    return JSON.parse(result.stdout).hookSpecificOutput.additionalContext;
  } catch {
    failures.push(`${name}: expected hookSpecificOutput JSON, got: ${result.stdout.trim().slice(0, 160)}`);
    return '';
  }
}

function withSession(name, overrides, body) {
  withProject(overrides, (root) => {
    const sessionId = `check-${name}-${process.pid}`;
    const storeFile = join(tmpdir(), `mneme-design-lint-${sessionId}.json`);
    rmSync(storeFile, { force: true });
    const hook = (event) => adviceOf(name, runLint(['--hook'], { input: JSON.stringify({ session_id: sessionId, cwd: root, ...event }) }));
    try {
      body({
        root,
        storeFile,
        edit: (...segments) => hook({ hook_event_name: 'PostToolUse', tool_input: { file_path: join(root, 'design', ...segments) } }),
        stop: () => hook({ hook_event_name: 'Stop' }),
      });
    } finally {
      rmSync(storeFile, { force: true });
    }
  });
}

withSession('r1-stop-after-edit', { appCss: DIRTY_APP_CSS }, ({ stop }) => {
  const advice = stop();
  if (advice !== '') failures.push(`r1-stop-after-edit: a session that edited nothing in design/ must get no Stop advice (got: ${advice.slice(0, 160)})`);
});

withSession('r2-edit-marks', { appCss: DIRTY_APP_CSS }, ({ edit, stop }) => {
  const editAdvice = edit('pages', 'page', 'page.html');
  if (editAdvice !== '') failures.push(`r2-edit-marks: the clean page edit must advise nothing (got: ${editAdvice.slice(0, 160)})`);
  if (!stop().includes('FOREIGN-COLOR')) {
    failures.push('r2-edit-marks: an edit inside design/ with no findings must still open the Stop sweep, which reports the dirty app.css');
  }
});

withSession('r3-cross-file', { appCss: PALETTE_APP_CSS }, ({ root, edit, stop }) => {
  writeFileSync(join(root, 'design', 'system', 'tokens.css'), TOKENS.replace('  --amber: #d9a441;\n', ''));
  const editAdvice = edit('system', 'tokens.css');
  if (editAdvice !== '') failures.push(`r3-cross-file: the tokens.css edit itself must advise nothing (got: ${editAdvice.slice(0, 160)})`);
  const advice = stop();
  if (!advice.includes('FOREIGN-COLOR') || !advice.includes('app.css')) {
    failures.push(`r3-cross-file: dropping --amber from tokens.css must surface the drift of the untouched app.css on Stop (got: ${advice.slice(0, 160)})`);
  }
});

withSession('r4-r5-r10-pending', { appCss: DIRTY_APP_CSS }, ({ edit }) => {
  const first = edit('system', 'app.css');
  if (!first.includes('FOREIGN-COLOR') || !first.includes('#ff00aa')) {
    failures.push(`r4-new-in-full: a new finding must be shown in full (got: ${first.slice(0, 160)})`);
  }
  if (!first.includes(FOOTER_MARK)) failures.push('r10-footer: an answer with a new finding must carry the footer');
  const second = edit('system', 'app.css');
  if (second.includes('FOREIGN-COLOR')) failures.push(`r5-pending-line: a repeated edit must not repeat the shown finding (got: ${second.slice(0, 160)})`);
  if (!second.includes('1 earlier finding(s) in') || !second.includes('still stand')) {
    failures.push(`r5-pending-line: a repeated edit must sum the standing finding up in one line (got: ${second.slice(0, 160)})`);
  }
  if (second.includes(FOOTER_MARK)) failures.push('r10-footer: an answer with only the pending line must carry no footer');
});

withSession('r6-stop-quiet-pending', { appCss: DIRTY_APP_CSS }, ({ edit, stop }) => {
  edit('system', 'app.css');
  const advice = stop();
  if (advice !== '') failures.push(`r6-stop-quiet-pending: Stop must neither repeat nor recall a finding the edit already showed (got: ${advice.slice(0, 160)})`);
});

withSession('r7-replace', { appCss: DIRTY_APP_CSS }, ({ root, edit }) => {
  const appCss = join(root, 'design', 'system', 'app.css');
  edit('system', 'app.css');
  writeFileSync(appCss, PALETTE_APP_CSS);
  const cleaned = edit('system', 'app.css');
  if (cleaned !== '') failures.push(`r7-replace: the fixed file must advise nothing (got: ${cleaned.slice(0, 160)})`);
  writeFileSync(appCss, DIRTY_APP_CSS);
  if (!edit('system', 'app.css').includes('FOREIGN-COLOR')) {
    failures.push('r7-replace: a fixed and re-introduced finding must be shown again as new');
  }
});

withSession('r8-prose-on-stop', { etalon: GOOD_ETALON.replace('One dash — fine.', dashedBody(14, 4300)) }, ({ root, edit, stop }) => {
  const editAdvice = edit('pages', 'page', 'page.html');
  if (editAdvice.includes('EM-DASH-OVERUSE')) failures.push('r8-prose-on-stop: EM-DASH-OVERUSE must not ride a per-edit answer');
  if (!stop().includes('EM-DASH-OVERUSE')) failures.push('r8-prose-on-stop: the Stop sweep after an edit must report EM-DASH-OVERUSE');
  expectFinding('r8-prose-file-mode', runLint([join(root, 'design', 'pages', 'page', 'page.html')]), 'EM-DASH-OVERUSE');
});

withSession('r9-limit', { appCss: SEVEN_FOREIGN_COLORS.map((color, index) => `.c${index} { color: ${color}; }`).join('\n') + '\n' }, ({ edit }) => {
  const first = edit('system', 'app.css');
  if (foreignColorLineCount(first) !== 5 || !first.includes('2 more new finding(s) not shown') || !first.includes('design-lint.mjs --all')) {
    failures.push(`r9-limit: the first answer must show 5 findings and name the 2 hidden ones with the --all command (got ${foreignColorLineCount(first)} lines: ${first.slice(0, 200)})`);
  }
  const second = edit('system', 'app.css');
  if (foreignColorLineCount(second) !== 2 || !second.includes('5 earlier finding(s) in')) {
    failures.push(`r9-limit: the next answer must surface the 2 hidden findings and sum up the 5 shown ones (got ${foreignColorLineCount(second)} lines: ${second.slice(0, 200)})`);
  }
});

for (const [label, legacyStoreText] of [['array', '["x"]'], ['broken-json', '{not json']]) {
  withSession(`r11-legacy-${label}`, { appCss: DIRTY_APP_CSS }, ({ storeFile, edit, stop }) => {
    writeFileSync(storeFile, legacyStoreText);
    if (!edit('system', 'app.css').includes('FOREIGN-COLOR')) {
      failures.push(`r11-legacy-${label}: a store of the old or broken shape must read as empty, so the finding is shown`);
    }
    const advice = stop();
    if (advice !== '') failures.push(`r11-legacy-${label}: the rewritten store must keep Stop quiet about the shown finding (got: ${advice.slice(0, 160)})`);
  });
}

// --- contrast: LOW-CONTRAST advice on tokens.css edits, from the same pair table as the gate ---
const LIGHT_MUTED_BELOW = ['--color-muted: #5f6672;', '--color-muted: #888888;'];
const DARK_TEXT_BELOW = ['--color-text: #e8eaed;', '--color-text: #2a2a2a;'];
const contrastTokensWith = (...replacements) => replacements.reduce((css, [from, to]) => css.replace(from, to), CONTRAST_TOKENS);
const contrastPairsOf = (lines) => new Set(lines
  .map((line) => line.match(/^LOW-CONTRAST (?:\S+ — )?((?:light|dark) color-[\w-]+ on color-[\w-]+):/))
  .filter((match) => match !== null)
  .map((match) => match[1]));

withSession('l1-lint-low', { tokens: contrastTokensWith(LIGHT_MUTED_BELOW) }, ({ edit }) => {
  const advice = edit('system', 'tokens.css');
  if (!/^LOW-CONTRAST \S+tokens\.css:\d+ — light color-muted on color-bg: 3\.54:1 < 4\.5:1$/m.test(advice)) {
    failures.push(`l1-lint-low: an edit of tokens.css with a failing pair must advise LOW-CONTRAST (got: ${advice.slice(0, 240)})`);
  }
});

withSession('l2-lint-quiet', {}, ({ edit }) => {
  const advice = edit('system', 'tokens.css');
  if (advice.includes('LOW-CONTRAST') || advice.includes('MISSING-ROLE')) {
    failures.push(`l2-lint-quiet: tokens.css without colour roles must get no contrast advice (got: ${advice.slice(0, 240)})`);
  }
});

withSession('l3-lint-parity', { tokens: contrastTokensWith(LIGHT_MUTED_BELOW, DARK_TEXT_BELOW) }, ({ root, edit }) => {
  const advisedPairs = contrastPairsOf(edit('system', 'tokens.css').split('\n'));
  const gateRun = spawnSync(process.execPath, [contrastGate, join(root, 'design', 'system', 'tokens.css')], { encoding: 'utf8' });
  const gatedPairs = contrastPairsOf(gateRun.stderr.split('\n'));
  const sameSets = advisedPairs.size === gatedPairs.size && [...advisedPairs].every((pair) => gatedPairs.has(pair));
  if (gatedPairs.size === 0 || !sameSets) {
    failures.push(`l3-lint-parity: the advised pairs must equal the gate's LOW-CONTRAST pairs (advised: ${[...advisedPairs].join(', ')}; gate: ${[...gatedPairs].join(', ')})`);
  }
});

// --- control states: OUTLINE-REMOVED on app.css and pages, SMALL-TARGET on tokens.css ---
const appCssOf = (root) => join(root, 'design', 'system', 'app.css');
const pageOf = (root) => join(root, 'design', 'pages', 'page', 'page.html');
const tokensOf = (root) => join(root, 'design', 'system', 'tokens.css');
const OUTLINE_NONE = '.button:focus { outline: none; }\n';
const FOCUS_RING = '.button:focus-visible { outline: 2px solid var(--color-focus); }\n';
const OUTLINE_REMOVED_TAIL = '— the focus outline is removed and no :focus-visible rule in this file draws a replacement';

function expectNoFinding(name, result, findingName) {
  if (result.status !== 0 || result.stderr.includes(findingName)) {
    failures.push(`${name}: expected exit 0 without ${findingName}, got exit ${result.status}: ${result.stderr.trim().slice(0, 200)}`);
  }
}

withProject({ appCss: OUTLINE_NONE }, (root) => {
  expectFinding('o1-outline-none', runLint([appCssOf(root)]), `app.css:1 («outline: none») ${OUTLINE_REMOVED_TAIL}`);
});
withProject({ appCss: '.button:focus { outline: 0; }\n' }, (root) => {
  expectFinding('o2-outline-zero', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ appCss: OUTLINE_NONE + FOCUS_RING }, (root) => {
  expectNoFinding('o3-focus-visible-replaces', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ etalon: GOOD_ETALON.replace('<style>', '<style>button:focus { outline: none; } ') }, (root) => {
  expectFinding('o4-style-block', runLint([pageOf(root)]), `page.html:7 («outline: none») ${OUTLINE_REMOVED_TAIL}`);
});
withProject({ etalon: GOOD_ETALON.replace('One dash — fine.', '<button style="outline: none">Go</button>') }, (root) => {
  expectFinding('o5-style-attribute', runLint([pageOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ appCss: '/* .button:focus { outline: none; } */\n' }, (root) => {
  expectNoFinding('o6-commented-removal', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ appCss: `${OUTLINE_NONE}/* :focus-visible ring lives in the shell */\n` }, (root) => {
  expectFinding('o7-commented-focus-visible', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ appCss: '.panel { outline: 2px solid var(--color-focus); outline-offset: 0; }\n' }, (root) => {
  expectNoFinding('o8-visible-outline', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withProject({ appCss: OUTLINE_NONE, intentional: [{ value: 'outline: none', reason: 'the focus ring lives in the shell' }] }, (root) => {
  expectNoFinding('o9-intentional', runLint([appCssOf(root)]), 'OUTLINE-REMOVED');
});
withSession('o10-hook-outline', { appCss: OUTLINE_NONE }, ({ edit }) => {
  const advice = edit('system', 'app.css');
  if (!advice.includes('OUTLINE-REMOVED')) {
    failures.push(`o10-hook-outline: an edit of app.css without a focus ring must advise OUTLINE-REMOVED (got: ${advice.slice(0, 240)})`);
  }
});

const tokensWithTarget = (value) => TOKENS.replace('}', `  --space-target: ${value};\n}`);
const DARK_TARGET_OVERRIDE = '@media (prefers-color-scheme: dark) {\n  :root {\n    --space-target: 20px;\n  }\n}\n';
const smallTargetLines = (result) => result.stderr.split('\n').filter((line) => line.includes('SMALL-TARGET '));

function expectOneSmallTarget(name, result, expected) {
  const lines = smallTargetLines(result);
  if (result.status === 0 || lines.length !== 1 || !lines[0].includes(expected)) {
    failures.push(`${name}: expected exactly one SMALL-TARGET line with «${expected}», got exit ${result.status}: ${result.stderr.trim().slice(0, 240)}`);
  }
}

withProject({ tokens: tokensWithTarget('20px') }, (root) => {
  expectOneSmallTarget('t1-below', runLint([tokensOf(root)]), 'tokens.css:9 — light --space-target is 20px (20px), below the 24×24 CSS px target (WCAG 2.2 SC 2.5.8)');
});
withProject({ tokens: tokensWithTarget('24px') }, (root) => {
  expectNoFinding('t2-exactly-minimum', runLint([tokensOf(root)]), 'SMALL-TARGET');
});
withProject({ tokens: tokensWithTarget('1.25rem') }, (root) => {
  expectOneSmallTarget('t3-rem-below', runLint([tokensOf(root)]), 'light --space-target is 1.25rem (20px)');
});
withProject({ tokens: tokensWithTarget('1.5rem') }, (root) => {
  expectNoFinding('t4-rem-minimum', runLint([tokensOf(root)]), 'SMALL-TARGET');
});
withProject({ tokens: tokensWithTarget('24px') + DARK_TARGET_OVERRIDE }, (root) => {
  expectOneSmallTarget('t5-dark-override', runLint([tokensOf(root)]), 'dark --space-target is 20px (20px)');
});
withProject({}, (root) => {
  expectNoFinding('t6-no-token', runLint([tokensOf(root)]), 'SMALL-TARGET');
});
withProject({ tokens: tokensWithTarget('calc(1rem + 8px)') }, (root) => {
  expectNoFinding('t7-unreadable', runLint([tokensOf(root)]), 'SMALL-TARGET');
});

// --- node guard: the REAL hooks.json command under sh, with and without node on PATH ---
{
  const hooksJson = JSON.parse(readFileSync(resolve(scriptsDir, '..', 'plugin', 'hooks', 'hooks.json'), 'utf8'));
  const guardCommand = hooksJson.hooks.PostToolUse[0].hooks[0].command;
  const pluginRoot = resolve(scriptsDir, '..', 'plugin');
  const guardBin = mkdtempSync(join(tmpdir(), 'design-lint-guardbin-'));
  const guardHome = mkdtempSync(join(tmpdir(), 'design-lint-guardhome-'));
  try {
    // A PATH with the shell utilities the guard needs but NO node.
    symlinkSync('/bin/mkdir', join(guardBin, 'mkdir'));
    const runGuard = (env) => spawnSync('/bin/sh', ['-c', guardCommand], {
      encoding: 'utf8',
      input: '{}',
      env: { PATH: env.PATH, HOME: guardHome, CLAUDE_PLUGIN_ROOT: pluginRoot },
    });
    const first = runGuard({ PATH: guardBin });
    if (first.status !== 0) failures.push(`guard-first: must exit 0 without node, got ${first.status}`);
    if (!first.stdout.includes('systemMessage')) {
      failures.push(`guard-first: the one-time systemMessage must be printed when node is missing (got: ${first.stdout.trim().slice(0, 120)})`);
    }
    if (!existsSync(join(guardHome, '.mneme', 'design-lint-no-node'))) {
      failures.push('guard-first: the marker file must be created under $HOME/.mneme');
    }
    const second = runGuard({ PATH: guardBin });
    if (second.status !== 0 || second.stdout.trim() !== '') {
      failures.push(`guard-second: with the marker present the guard must stay silent (exit ${second.status}, out: ${second.stdout.trim().slice(0, 120)})`);
    }
    const withNode = runGuard({ PATH: process.env.PATH });
    if (withNode.status !== 0) {
      failures.push(`guard-with-node: with node on PATH the lint must run and exit 0 (got ${withNode.status}: ${withNode.stderr.trim().slice(0, 160)})`);
    }
  } finally {
    rmSync(guardBin, { recursive: true, force: true });
    rmSync(guardHome, { recursive: true, force: true });
  }
}

// --- shell guard: [ -d design ] must come FIRST in BOTH hook commands (GUARD-ORDER) ---
{
  const hooksJson = JSON.parse(readFileSync(resolve(scriptsDir, '..', 'plugin', 'hooks', 'hooks.json'), 'utf8'));
  const GUARD_PREFIX = '[ -d design ] || exit 0; ';
  const lintCommands = {
    PostToolUse: hooksJson.hooks.PostToolUse[0].hooks[0].command,
    Stop: hooksJson.hooks.Stop[0].hooks[0].command,
  };
  for (const [hookName, command] of Object.entries(lintCommands)) {
    if (!command.startsWith(GUARD_PREFIX)) {
      failures.push(`GUARD-ORDER: the ${hookName} lint command must START with "${GUARD_PREFIX}" — the design guard comes before the node guard, so a project without design/ never spawns node`);
    }
  }

  const pluginRoot = resolve(scriptsDir, '..', 'plugin');
  const noNodeBin = mkdtempSync(join(tmpdir(), 'design-lint-ordbin-'));
  const cleanHome = mkdtempSync(join(tmpdir(), 'design-lint-ordhome-'));
  const bareCwd = mkdtempSync(join(tmpdir(), 'design-lint-ordcwd-'));
  try {
    symlinkSync('/bin/mkdir', join(noNodeBin, 'mkdir'));
    const runHook = (command, { PATH, input }) => spawnSync('/bin/sh', ['-c', command], {
      encoding: 'utf8',
      input,
      cwd: bareCwd,
      env: { PATH, HOME: cleanHome, CLAUDE_PLUGIN_ROOT: pluginRoot },
    });

    // No design/, no node, clean HOME: total silence and no marker are possible ONLY when the
    // design guard fires before the node guard — otherwise the systemMessage and marker appear.
    // The guard tests design/ in the hook process cwd (the lint's own "design/ under cwd"
    // semantics), so this also proves a non-UI repo pays nothing and sees no no-node notice.
    for (const [hookName, command] of Object.entries(lintCommands)) {
      const silent = runHook(command, { PATH: noNodeBin, input: '{}' });
      if (silent.status !== 0 || silent.stdout.trim() !== '') {
        failures.push(`no-design-silence (${hookName}): without design/ the command must exit 0 with no output (exit ${silent.status}, out: ${silent.stdout.trim().slice(0, 120)})`);
      }
    }
    if (existsSync(join(cleanHome, '.mneme', 'design-lint-no-node'))) {
      failures.push('no-design-silence: the no-node marker must NOT be created in a project without design/ — the design guard must fire before the node guard');
    }

    // EMPTY-LIBRARY revival: design/ appears mid-session; the next hook event re-reads the
    // guard in a fresh shell and the lint comes alive without a session restart.
    buildProject(bareCwd, { appCss: '.hero { color: #ff00aa; }\n' });
    const revived = runHook(lintCommands.PostToolUse, {
      PATH: process.env.PATH,
      input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_input: { file_path: join(bareCwd, 'design', 'system', 'app.css') }, cwd: bareCwd }),
    });
    if (revived.status !== 0) {
      failures.push(`empty-library-revival: with design/ created mid-session the hook must run the lint and exit 0 (got ${revived.status}: ${revived.stderr.trim().slice(0, 160)})`);
    }
    if (!revived.stdout.includes('FOREIGN-COLOR')) {
      failures.push(`empty-library-revival: the revived lint must actually run and report the planted finding (got: ${revived.stdout.trim().slice(0, 160)})`);
    }
  } finally {
    rmSync(noNodeBin, { recursive: true, force: true });
    rmSync(cleanHome, { recursive: true, force: true });
    rmSync(bareCwd, { recursive: true, force: true });
  }
}

if (failures.length > 0) {
  console.error('Design-lint check FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log('Design-lint check passed: parity with the checker holds, every guard has its negative, hook mode advises without blocking and fails open.');
