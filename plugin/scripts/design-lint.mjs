#!/usr/bin/env node
//
// design-lint.mjs — the third machine layer of the design discipline: an ADVISORY drift
// watcher for the design/ tree between fixations. Layer 1 is the skill's fixation
// checklist, layer 2 is check-design-etalon.mjs (the blocking fixation gate), this lint
// is layer 3 — it never blocks and never gates.
//
// Modes:
//   node design-lint.mjs <file>     — lint one file; named findings on stderr, exit 1 on any
//   node design-lint.mjs --all      — lint every design/ file under cwd; also reports
//                                     STALE-INTENTIONAL entries (advisory, never affects exit)
//   node design-lint.mjs --hook     — Claude Code hook mode: reads the event JSON from stdin
//                                     (PostToolUse → lint tool_input.file_path without the prose
//                                     rule; Stop → sweep design/ under cwd once the session has
//                                     edited design/); ALWAYS exits 0; advice goes to stdout as
//                                     {"hookSpecificOutput":{"hookEventName","additionalContext"}}
//
// Boundaries: only files inside design/ are ever checked — anything else is a silent exit 0,
// and a project without design/ is an instant no-op (the hook is installed for every mneme
// user). The hooks.json commands put a shell-guard — `[ -d design ] || exit 0;` — FIRST, so a
// project without design/ never even spawns node; the guard tests design/ in the hook process
// cwd, the same "design/ under cwd" semantics this lint applies, so in a monorepo whose design/
// lives deeper than the root both layers stay honestly silent.
// Skipped: names containing -draft-, design/dist/**, design/system/fonts.css.
// Fail-open: unreadable stdin, unknown events, missing fields — silent exit 0; an advisor
// has no right to break someone's session.
//
// Findings by file: tokens.css — DUPLICATE-TOKEN, LOW-CONTRAST, SMALL-TARGET (--space-target
// below 24 CSS px, light and dark); app.css — FOREIGN-COLOR, FOREIGN-FONT-SIZE,
// FOREIGN-FONT-FAMILY, OUTLINE-REMOVED; pages (*.html) — RAW-HEX, RAW-PX, SECOND-FAMILY,
// EM-DASH-OVERUSE, OUTLINE-REMOVED (outline: none or 0 with no :focus-visible rule in the same
// file).
//
// Truth: the PROJECT's design/system/tokens.css (colors and the font-size scale from custom
// properties) and design/system/fonts.css (@font-face families) + generic fallbacks.
// Intentional exceptions: design/system/lint-intentional.json — [{value, reason, files?}] —
// curated ONLY on the user's explicit word (the design skill's rule).
//
// Pinned stdin contract of --hook mode: hook_event_name ("PostToolUse" | "Stop"),
// tool_input.file_path (PostToolUse), cwd, and session_id — the key of the session store
// <os.tmpdir()>/mneme-design-lint-<session_id>.json: {edited, shown: {<file>: [finding keys]}}.
// PostToolUse marks the session as having edited design/ and replaces the file's shown set; Stop
// stays silent until then, and afterwards replaces the shown set of every swept file. A finding
// already in its file's set is not repeated: PostToolUse sums such findings up in one line, Stop
// keeps quiet about them. At most 5 new findings per answer; the rest surface on the next pass.
// A missing or unusable session_id disables the store — Stop sweeps every time, advice repeats.
//
// The heuristics come from design-rules.mjs — the SAME module the fixation checker
// uses, so the two layers cannot disagree by construction.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectStyleContexts, scanRawValues, parseTokens, parseFontFaces, GENERIC_FAMILIES, findDuplicateTokens, parseColor, colorsMatch, checkContrastPairs, readCssSchemeRoles, describeContrastPair, findRemovedOutlines, readTargetSizes, TARGET_SIZE_TOKEN, TARGET_SIZE_MINIMUM_PX } from './design-rules.mjs';

// Em-dash saturation (the impeccable calibration): humans use em dashes legitimately, so the
// finding fires only on the AI saturation pattern — at least 8 dashes AND a density of one per
// 500 visible characters or tighter — never on a long text that uses a few.
const EM_DASH_MIN_COUNT = 8;
const EM_DASH_MAX_CHARS_PER_DASH = 500;

function lineOf(content, needle) {
  const index = needle === undefined ? -1 : content.indexOf(needle);
  if (index === -1) return 1;
  return content.slice(0, index).split('\n').length;
}

// Locate the design root a file belongs to: the path segment named "design".
function designRootOf(filePath) {
  const absolute = resolve(filePath);
  const parts = absolute.split(sep);
  const index = parts.lastIndexOf('design');
  if (index === -1) return null;
  return parts.slice(0, index + 1).join(sep);
}

function isSkipped(filePath) {
  const name = basename(filePath);
  if (name.includes('-draft-')) return true;
  if (name === 'fonts.css') return true;
  const root = designRootOf(filePath);
  if (root !== null && resolve(filePath).startsWith(join(root, 'dist') + sep)) return true;
  return false;
}

function loadTruth(designRoot) {
  const readIfExists = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
  const tokensCss = readIfExists(join(designRoot, 'system', 'tokens.css'));
  const fontsCss = readIfExists(join(designRoot, 'system', 'fonts.css'));
  const intentionalPath = join(designRoot, 'system', 'lint-intentional.json');
  let intentional = [];
  if (existsSync(intentionalPath)) {
    try {
      const parsed = JSON.parse(readFileSync(intentionalPath, 'utf8'));
      if (Array.isArray(parsed)) intentional = parsed.filter((entry) => typeof entry?.value === 'string');
    } catch {
      // A broken exceptions file never breaks the advisor; findings simply stay unsuppressed.
    }
  }
  const tokens = parseTokens(tokensCss);
  return { tokens, families: parseFontFaces(fontsCss), intentional };
}

function isIntentional(truth, filePath, flagged) {
  return truth.intentional.some((entry) => {
    if (!flagged.includes(entry.value)) return false;
    if (Array.isArray(entry.files) && entry.files.length > 0) {
      return entry.files.some((fragment) => filePath.includes(fragment));
    }
    return true;
  });
}

function familyCandidates(declaration) {
  const value = declaration.split(':').slice(1).join(':');
  return value.split(',').map((part) => part.replace(/["']/g, '').trim().toLowerCase())
    .filter((part) => part.length > 0 && !part.startsWith('var('));
}

// A finding is {key, file, text}: `text` is the rendered advice line, `key` is the dedup identity —
// name + file + normalized essence, NEVER the line number (lines jitter across edits).
function makeFinding(name, filePath, essence, text) {
  return { key: `${name}|${filePath}|${essence}`, file: filePath, text };
}

function lintEmDashes(filePath, content, findings) {
  const visible = content
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]*>/g, '');
  const emDashes = (visible.match(/—/g) || []).length;
  if (emDashes >= EM_DASH_MIN_COUNT && visible.length / emDashes <= EM_DASH_MAX_CHARS_PER_DASH) {
    findings.push(makeFinding('EM-DASH-OVERUSE', filePath, 'saturation',
      `EM-DASH-OVERUSE ${filePath}:1 — ${emDashes} em dashes in ~${visible.length} visible characters (≈1 per ${Math.round(visible.length / emDashes)}; saturation threshold: ${EM_DASH_MIN_COUNT}+ at 1 per ${EM_DASH_MAX_CHARS_PER_DASH} or tighter) — advisory: this cadence reads as AI slop; vary the punctuation`));
  }
}

function lintHtml(filePath, content, truth, findings, { withProse }) {
  for (const finding of scanRawValues(collectStyleContexts(content))) {
    if (isIntentional(truth, filePath, finding.declaration)) continue;
    const explanation = finding.name === 'RAW-HEX'
      ? 'raw hex color in a style context — colors come from tokens.css via var(--…)'
      : 'raw px literal with no var(--…) in the declaration — sizes come from tokens.css';
    findings.push(makeFinding(finding.name, filePath, finding.declaration,
      `${finding.name} ${filePath}:${lineOf(content, finding.declaration)} («${finding.declaration}») — ${explanation}`));
  }
  for (const context of collectStyleContexts(content)) {
    for (const declaration of context.split(/[;{}\n]/)) {
      if (!/font(-family)?\s*:/.test(declaration)) continue;
      for (const family of familyCandidates(declaration)) {
        if (GENERIC_FAMILIES.has(family) || truth.families.has(family)) continue;
        if (isIntentional(truth, filePath, family)) continue;
        findings.push(makeFinding('SECOND-FAMILY', filePath, family,
          `SECOND-FAMILY ${filePath}:${lineOf(content, declaration.trim())} — font family "${family}" is outside the system (fonts.css @font-face + generic fallbacks); one system, one voice`));
      }
    }
  }
  if (withProse) lintEmDashes(filePath, content, findings);
}

function lintAppCss(filePath, content, truth, findings) {
  for (const declaration of content.split(/[;{}\n]/)) {
    for (const color of declaration.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) {
      const normalized = color[0].replace(/\s+/g, '').toLowerCase();
      // Channel-tolerant palette match (±6 per channel); an unparseable literal falls back to
      // the exact normalized-string comparison — honest, never a guess.
      const parsed = parseColor(color[0]);
      const inPalette = parsed !== null
        ? truth.tokens.parsedColors.some((paletteColor) => colorsMatch(paletteColor, parsed))
        : truth.tokens.colors.has(normalized);
      if (inPalette) continue;
      if (isIntentional(truth, filePath, color[0]) || isIntentional(truth, filePath, normalized)) continue;
      findings.push(makeFinding('FOREIGN-COLOR', filePath, normalized,
        `FOREIGN-COLOR ${filePath}:${lineOf(content, color[0])} — ${color[0]} is neither in the tokens.css palette (±6 per channel) nor in lint-intentional.json; a fidelity skin may only use system colors or deliberate exceptions`));
    }
    const fontSize = declaration.match(/font-size\s*:\s*([^;{}\n]+)/);
    if (fontSize !== null && !fontSize[1].includes('var(--')) {
      const value = fontSize[1].trim().toLowerCase();
      if (!truth.tokens.fontSizes.has(value) && !isIntentional(truth, filePath, value)) {
        findings.push(makeFinding('FOREIGN-FONT-SIZE', filePath, value,
          `FOREIGN-FONT-SIZE ${filePath}:${lineOf(content, fontSize[0])} — ${value} is outside the tokens.css scale and not an intentional exception`));
      }
    }
    if (/font(-family)?\s*:/.test(declaration)) {
      for (const family of familyCandidates(declaration)) {
        if (GENERIC_FAMILIES.has(family) || truth.families.has(family)) continue;
        if (isIntentional(truth, filePath, family)) continue;
        findings.push(makeFinding('FOREIGN-FONT-FAMILY', filePath, family,
          `FOREIGN-FONT-FAMILY ${filePath}:${lineOf(content, declaration.trim())} — font family "${family}" is neither declared in fonts.css nor an intentional exception`));
      }
    }
  }
}

// Only complete pairs are advised: a missing or unreadable role is the contrast gate's to
// refuse at the book's fixation, and a tokens.css without colour roles stays quiet.
function lintContrast(filePath, content, findings) {
  for (const violation of checkContrastPairs(readCssSchemeRoles(content)).violations) {
    if (violation.code !== 'LOW-CONTRAST') continue;
    findings.push(makeFinding('LOW-CONTRAST', filePath, `${violation.scheme} ${violation.foreground} on ${violation.background}`,
      `LOW-CONTRAST ${filePath}:${violation.line} — ${describeContrastPair(violation)}`));
  }
}

function lintTargetSizes(filePath, content, findings) {
  for (const target of readTargetSizes(content)) {
    if (target.pixels >= TARGET_SIZE_MINIMUM_PX) continue;
    findings.push(makeFinding('SMALL-TARGET', filePath, `${target.scheme} ${target.value}`,
      `SMALL-TARGET ${filePath}:${target.line} — ${target.scheme} ${TARGET_SIZE_TOKEN} is ${target.value} (${target.pixels}px), below the ${TARGET_SIZE_MINIMUM_PX}×${TARGET_SIZE_MINIMUM_PX} CSS px target (WCAG 2.2 SC 2.5.8)`));
  }
}

function lintOutlines(filePath, content, css, truth, findings) {
  for (const declaration of findRemovedOutlines(css)) {
    if (isIntentional(truth, filePath, declaration)) continue;
    findings.push(makeFinding('OUTLINE-REMOVED', filePath, declaration,
      `OUTLINE-REMOVED ${filePath}:${lineOf(content, declaration)} («${declaration}») — the focus outline is removed and no :focus-visible rule in this file draws a replacement; keyboard users lose the focus`));
  }
}

function lintFile(filePath, truth, findings, { withProse }) {
  if (isSkipped(filePath) || !existsSync(filePath)) return;
  const content = readFileSync(filePath, 'utf8');
  const name = basename(filePath);
  if (name === 'tokens.css') {
    for (const duplicate of findDuplicateTokens(content)) {
      findings.push(makeFinding('DUPLICATE-TOKEN', filePath, duplicate,
        `DUPLICATE-TOKEN ${filePath}:${lineOf(content, duplicate)} — custom property ${duplicate} is declared more than once; one token, one truth`));
    }
    lintContrast(filePath, content, findings);
    lintTargetSizes(filePath, content, findings);
    return;
  }
  if (name === 'app.css') {
    lintAppCss(filePath, content, truth, findings);
    lintOutlines(filePath, content, content, truth, findings);
    return;
  }
  if (name.endsWith('.html')) {
    lintHtml(filePath, content, truth, findings, { withProse });
    lintOutlines(filePath, content, collectStyleContexts(content).join('\n'), truth, findings);
  }
}

function walkDesign(designRoot) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'dist') continue;
        walk(path);
      } else {
        files.push(path);
      }
    }
  };
  walk(designRoot);
  return files;
}

function lintAll(designRoot) {
  const truth = loadTruth(designRoot);
  const findings = [];
  const files = walkDesign(designRoot);
  for (const file of files) lintFile(file, truth, findings, { withProse: true });
  // Stale exceptions: an intentional value no longer present anywhere is advisory noise to
  // prune. The exceptions file itself is excluded — every value trivially matches its own entry.
  const stale = [];
  for (const entry of truth.intentional) {
    const found = files.some((file) => basename(file) !== 'lint-intentional.json'
      && !isSkipped(file) && existsSync(file) && readFileSync(file, 'utf8').includes(entry.value));
    if (!found) stale.push(`STALE-INTENTIONAL — lint-intentional.json entry "${entry.value}" matches nothing anymore; prune it (advisory, does not fail the run)`);
  }
  return { findings, stale, files };
}

function relativize(lines) {
  return lines.map((line) => line.replaceAll(process.cwd() + sep, ''));
}

// ---------- the session store: whether design/ was edited, which findings were shown ----------

const MAX_NEW_FINDINGS_PER_ANSWER = 5;
const LINT_SCRIPT_PATH = fileURLToPath(import.meta.url);
const ADVICE_HEADER = 'design-lint (advisory, layer 3 of the design discipline):';
const ADVICE_FOOTER = 'Fix the drift, or if it is intentional ask the user whether to record it in design/system/lint-intentional.json; say in your reply what you did.';

function sessionStorePath(sessionId) {
  // The id comes from untrusted stdin: only a plain token may become a file name.
  if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(sessionId)) return null;
  return join(tmpdir(), `mneme-design-lint-${sessionId}.json`);
}

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

function emptyStore() {
  return { edited: false, shown: {} };
}

function readStore(storePath) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(storePath, 'utf8'));
  } catch {
    return emptyStore();
  }
  if (!isPlainObject(parsed) || !isPlainObject(parsed.shown)) return emptyStore();
  const shown = {};
  for (const [file, keys] of Object.entries(parsed.shown)) {
    if (Array.isArray(keys)) shown[file] = keys.filter((key) => typeof key === 'string');
  }
  return { edited: parsed.edited === true, shown };
}

function writeStore(storePath, store) {
  try {
    writeFileSync(storePath, JSON.stringify(store));
  } catch {
    // Best-effort: a failed write only means the advice may repeat later.
  }
}

function partitionAgainstShown(findings, shown) {
  const displayed = [];
  const nextShown = new Map();
  let pendingCount = 0;
  let hiddenCount = 0;
  for (const finding of findings) {
    if (!nextShown.has(finding.file)) nextShown.set(finding.file, new Set());
    const keysStillShown = nextShown.get(finding.file);
    const shownBefore = shown[finding.file]?.includes(finding.key) === true;
    if (shownBefore) {
      keysStillShown.add(finding.key);
      pendingCount += 1;
    } else if (displayed.length < MAX_NEW_FINDINGS_PER_ANSWER) {
      keysStillShown.add(finding.key);
      displayed.push(finding);
    } else {
      hiddenCount += 1;
    }
  }
  return { displayed, pendingCount, hiddenCount, nextShown };
}

function replaceShownSets(store, lintedFiles, nextShown) {
  for (const file of lintedFiles) {
    const keys = nextShown.get(file);
    if (keys === undefined || keys.size === 0) {
      delete store.shown[file];
    } else {
      store.shown[file] = [...keys];
    }
  }
}

function adviceLines(displayed, hiddenCount, pendingNotice) {
  const lines = displayed.map((finding) => finding.text);
  if (hiddenCount > 0) lines.push(`${hiddenCount} more new finding(s) not shown — run node ${LINT_SCRIPT_PATH} --all`);
  if (pendingNotice !== null) lines.push(pendingNotice);
  if (displayed.length > 0) lines.push(ADVICE_FOOTER);
  return lines;
}

// ---------- entry ----------

const argument = process.argv[2];

if (argument === '--hook') {
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    process.exit(0);
  }
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  const eventName = event?.hook_event_name;
  const storePath = sessionStorePath(event?.session_id);
  const store = storePath === null ? emptyStore() : readStore(storePath);
  let lines;
  if (eventName === 'PostToolUse') {
    const editedPath = event?.tool_input?.file_path;
    if (typeof editedPath !== 'string' || designRootOf(editedPath) === null) process.exit(0);
    const filePath = resolve(editedPath);
    const findings = [];
    lintFile(filePath, loadTruth(designRootOf(filePath)), findings, { withProse: false });
    const { displayed, pendingCount, hiddenCount, nextShown } = partitionAgainstShown(findings, store.shown);
    store.edited = true;
    replaceShownSets(store, [filePath], nextShown);
    const pendingNotice = pendingCount > 0
      ? `${pendingCount} earlier finding(s) in ${filePath} still stand (shown before, not repeated)`
      : null;
    lines = adviceLines(displayed, hiddenCount, pendingNotice);
  } else if (eventName === 'Stop') {
    const sessionEditedNoDesign = storePath !== null && !store.edited;
    if (sessionEditedNoDesign) process.exit(0);
    const cwd = typeof event?.cwd === 'string' ? event.cwd : process.cwd();
    const designRoot = resolve(cwd, 'design');
    if (!existsSync(designRoot)) process.exit(0);
    const { findings, files } = lintAll(designRoot);
    const { displayed, hiddenCount, nextShown } = partitionAgainstShown(findings, store.shown);
    replaceShownSets(store, files, nextShown);
    lines = adviceLines(displayed, hiddenCount, null);
  } else {
    process.exit(0);
  }
  if (lines.length > 0) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: eventName,
        additionalContext: `${ADVICE_HEADER}\n${relativize(lines).join('\n')}`,
      },
    }));
  }
  if (storePath !== null) writeStore(storePath, store);
  process.exit(0);
}

if (argument === '--all') {
  const designRoot = join(process.cwd(), 'design');
  if (!existsSync(designRoot)) process.exit(0);
  const { findings, stale } = lintAll(designRoot);
  for (const line of relativize(stale)) console.error(`design-lint: ${line}`);
  if (findings.length > 0) {
    console.error('design-lint FAILED:');
    for (const line of relativize(findings.map((finding) => finding.text))) console.error(`  - ${line}`);
    process.exit(1);
  }
  console.log('design-lint: design/ is clean.');
  process.exit(0);
}

if (argument === undefined) {
  console.error('design-lint: usage: node design-lint.mjs <file> | --all | --hook');
  process.exit(2);
}

// single-file CLI mode
if (designRootOf(argument) === null || isSkipped(argument)) process.exit(0);
const truth = loadTruth(designRootOf(argument));
const findings = [];
lintFile(argument, truth, findings, { withProse: true });
if (findings.length > 0) {
  console.error(`design-lint: ${argument} FAILED:`);
  for (const line of relativize(findings.map((finding) => finding.text))) console.error(`  - ${line}`);
  process.exit(1);
}
console.log(`design-lint: ${argument} is clean.`);
