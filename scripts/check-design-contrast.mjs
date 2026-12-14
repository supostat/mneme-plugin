#!/usr/bin/env node
//
// Self-test of the contrast gate (plugin/scripts/check-design-contrast.mjs) and of the contrast
// rule in plugin/scripts/design-rules.mjs. Every rule C1–C21 has a case that fails without it;
// the base is scripts/fixtures/design-contrast/tokens.css, clean in all 11 pairs of both
// schemes, and a case changes one or two roles of it.
//
// Usage: node scripts/check-design-contrast.mjs   (also runs as part of npm test)

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio, formatContrastRatio, parseColor } from '../plugin/scripts/design-rules.mjs';

const scriptsDirectory = dirname(fileURLToPath(import.meta.url));
const gate = resolve(scriptsDirectory, '..', 'plugin', 'scripts', 'check-design-contrast.mjs');
const fixtureDirectory = resolve(scriptsDirectory, 'fixtures', 'design-contrast');
const BASE_TOKENS = readFileSync(join(fixtureDirectory, 'tokens.css'), 'utf8');
const DRAFT_FIXTURE = join(fixtureDirectory, 'design-book-draft.json');
const CLEAN_LINE = 'contrast: 11 pairs hold in light and dark';

const failures = [];
const workDirectory = mkdtempSync(join(tmpdir(), 'design-contrast-'));

function replaceOnce(text, from, to) {
  const occurrences = text.split(from).length - 1;
  if (occurrences !== 1) throw new Error(`fixture edit: "${from}" occurs ${occurrences} times, expected once`);
  return text.replace(from, to);
}

function tokensWith(...replacements) {
  return replacements.reduce((css, [from, to]) => replaceOnce(css, from, to), BASE_TOKENS);
}

let writtenFiles = 0;
function writeWorkFile(name, content) {
  writtenFiles += 1;
  const path = join(workDirectory, `${writtenFiles}-${name}`);
  writeFileSync(path, content);
  return path;
}

const runGate = (...commandArguments) => spawnSync(process.execPath, [gate, ...commandArguments], { encoding: 'utf8' });
const gateOnTokens = (css) => runGate(writeWorkFile('tokens.css', css));
const gateOnDraft = (draft) => runGate('--draft', writeWorkFile('draft.json', typeof draft === 'string' ? draft : JSON.stringify(draft)));

function expectClean(caseName, result) {
  if (result.status !== 0) {
    failures.push(`${caseName}: expected exit 0, got ${result.status} (stderr: ${result.stderr.trim().slice(0, 240)})`);
  }
}

function expectViolation(caseName, result, line) {
  if (result.status !== 1) {
    failures.push(`${caseName}: expected exit 1, got ${result.status} (stderr: ${result.stderr.trim().slice(0, 240)})`);
  } else if (!result.stderr.split('\n').some((stderrLine) => stderrLine.startsWith(line))) {
    failures.push(`${caseName}: expected a stderr line starting with "${line}" (stderr: ${result.stderr.trim().slice(0, 240)})`);
  }
}

function expectUsage(caseName, result) {
  if (result.status !== 2 || !result.stderr.includes('usage:')) {
    failures.push(`${caseName}: expected the usage line and exit 2, got ${result.status} (stderr: ${result.stderr.trim().slice(0, 160)})`);
  }
}

function expectNoLine(caseName, result, fragment) {
  if (`${result.stdout}${result.stderr}`.includes(fragment)) {
    failures.push(`${caseName}: no line may carry "${fragment}" (stderr: ${result.stderr.trim().slice(0, 240)})`);
  }
}

const WHITE_SURFACE = ['--color-surface: #f4f5f7;', '--color-surface: #ffffff;'];
const lightMuted = (value) => ['--color-muted: #5f6672;', `--color-muted: ${value};`];

try {
  // C1 RATIO
  const black = parseColor('#000000');
  const white = parseColor('#ffffff');
  if (formatContrastRatio(contrastRatio(black, white)) !== '21.00') failures.push('C1: black on white must be 21.00');
  if (formatContrastRatio(contrastRatio(white, black)) !== '21.00') failures.push('C1: the ratio must not depend on the order of the pair');
  if (formatContrastRatio(contrastRatio(white, white)) !== '1.00') failures.push('C1: a colour on itself must be 1.00');

  // C2 NO-ROUND-UP
  expectViolation('C2', gateOnTokens(tokensWith(WHITE_SURFACE, lightMuted('#777777'))),
    'LOW-CONTRAST light color-muted on color-bg: 4.48:1 < 4.5:1');

  // C3 TEXT-MIN
  expectClean('C3-pass', gateOnTokens(tokensWith(WHITE_SURFACE, lightMuted('#767676'))));
  expectViolation('C3-fail', gateOnTokens(tokensWith(WHITE_SURFACE, lightMuted('#888888'))),
    'LOW-CONTRAST light color-muted on color-bg: 3.54:1 < 4.5:1');

  // C4 NON-TEXT-MIN
  const lightControlBorder = (value) => ['--color-control-border: #7b838f;', `--color-control-border: ${value};`];
  expectClean('C4-pass', gateOnTokens(tokensWith(lightControlBorder('#888888'))));
  expectViolation('C4-fail', gateOnTokens(tokensWith(lightControlBorder('#aaaaaa'))),
    'LOW-CONTRAST light color-control-border on color-bg: 2.32:1 < 3:1');

  // C5 DARK
  expectViolation('C5', gateOnTokens(tokensWith(['--color-text: #e8eaed;', '--color-text: #2a2a2a;'])),
    'LOW-CONTRAST dark color-text on color-bg');

  // C6 DARK-INHERITS
  const darkWithoutMuted = gateOnTokens(tokensWith(['    --color-muted: #9aa1ad;\n', '']));
  expectViolation('C6', darkWithoutMuted, 'LOW-CONTRAST dark color-muted on color-bg');
  expectNoLine('C6', darkWithoutMuted, 'MISSING-ROLE');

  // C7 MISSING-ROLE
  expectViolation('C7', gateOnTokens(tokensWith(['  --color-focus: #2563eb;\n', ''], ['    --color-focus: #7aa2f7;\n', ''])),
    'MISSING-ROLE color-focus');

  // C8 ALPHA-FOREGROUND
  expectViolation('C8', gateOnTokens(tokensWith(['--color-text: #16181d;', '--color-text: rgba(0, 0, 0, 0.3);'])),
    'LOW-CONTRAST light color-text on color-bg');

  // C9 ALPHA-SURFACE
  expectViolation('C9', gateOnTokens(tokensWith(
    ['--color-surface: #f4f5f7;', '--color-surface: rgba(0, 0, 0, 0.05);'],
    lightMuted('#767676'),
  )), 'LOW-CONTRAST light color-muted on color-surface');

  // C10 TRANSLUCENT-BASE
  expectViolation('C10', gateOnTokens(tokensWith(['--color-bg: #ffffff;', '--color-bg: rgba(255, 255, 255, 0.9);'])),
    'TRANSLUCENT-BASE light color-bg: rgba(255, 255, 255, 0.9)');

  // C11 VAR
  const lightFocus = (value) => ['--color-focus: #2563eb;', `--color-focus: ${value};`];
  expectClean('C11-resolves', gateOnTokens(tokensWith(lightFocus('var(--color-accent)'))));
  expectViolation('C11-broken', gateOnTokens(tokensWith(lightFocus('var(--color-nowhere)'))),
    'UNREADABLE-COLOR light color-focus: var(--color-nowhere)');

  // C12 UNREADABLE
  expectViolation('C12', gateOnTokens(tokensWith(['--color-text: #16181d;', '--color-text: white;'])),
    'UNREADABLE-COLOR light color-text: white');

  // C13 COMMENTS
  expectClean('C13', gateOnTokens(tokensWith(
    ['  --color-text: #16181d;\n', '  --color-text: #16181d;\n  /* retired; --color-text: #ffffff; */\n'],
  )));

  // C14 OTHER-BLOCKS
  expectClean('C14', gateOnTokens(`${BASE_TOKENS}\n.card { --color-text: #ffffff; }\n`));

  // C15 EXIT
  const clean = runGate(join(fixtureDirectory, 'tokens.css'));
  expectClean('C15-clean', clean);
  if (clean.stdout.trim() !== CLEAN_LINE) failures.push(`C15-clean: expected "${CLEAN_LINE}" on stdout (got: ${clean.stdout.trim()})`);
  expectUsage('C15-no-argument', runGate());
  expectUsage('C15-missing-file', runGate(join(workDirectory, 'absent-tokens.css')));
  expectUsage('C15-path-and-draft', runGate(join(fixtureDirectory, 'tokens.css'), '--draft', DRAFT_FIXTURE));

  // C16 DRAFT
  const draftRun = runGate('--draft', DRAFT_FIXTURE);
  expectClean('C16', draftRun);
  const draftLines = draftRun.stdout.trim().split('\n');
  if (draftLines.length !== 2) failures.push(`C16: expected one line per direction, two in all (got: ${draftRun.stdout.trim()})`);
  if (!draftLines[0].startsWith('graphite: text ≥ ') || draftLines[0].includes('below:')) {
    failures.push(`C16: the clean direction must carry its figures and no "below" (got: ${draftLines[0]})`);
  }
  if (!draftLines[1].startsWith('sand: ') || !draftLines[1].includes('below: light muted on surface')) {
    failures.push(`C16: the second direction must name its muted pair below the minimum (got: ${draftLines[1]})`);
  }

  const draftFixture = JSON.parse(readFileSync(DRAFT_FIXTURE, 'utf8'));
  const graphiteLight = draftFixture.data['graphite-light'].color;
  const graphiteDark = draftFixture.data['graphite-dark'].color;
  const draftOf = (fixtures) => ({ ...draftFixture, data: fixtures });

  // C17 DRAFT-MISSING
  const withoutFocus = (colors) => Object.fromEntries(Object.entries(colors).filter(([role]) => role !== 'focus'));
  const missingRun = gateOnDraft(draftOf({ 'a-light': { color: withoutFocus(graphiteLight) }, 'a-dark': { color: withoutFocus(graphiteDark) } }));
  expectClean('C17', missingRun);
  if (!missingRun.stdout.includes('missing: focus')) failures.push(`C17: the direction line must name the missing role (got: ${missingRun.stdout.trim()})`);

  // C18 DRAFT-SKIP
  const scaleOnly = { space: { sm: '0.5rem' } };
  const skipRun = gateOnDraft(draftOf({
    'a-light': { color: graphiteLight }, 'a-dark': { color: graphiteDark }, 'scale-light': scaleOnly, 'scale-dark': scaleOnly,
  }));
  expectClean('C18', skipRun);
  const skipLines = skipRun.stdout.trim().split('\n');
  if (skipLines.length !== 1 || !skipLines[0].startsWith('a: ')) {
    failures.push(`C18: a fixture pair without colours must give no line (got: ${skipRun.stdout.trim()})`);
  }
  const noDirectionRun = gateOnDraft(draftOf({ 'scale-light': scaleOnly, 'scale-dark': scaleOnly }));
  expectClean('C18-none', noDirectionRun);
  if (noDirectionRun.stdout.trim() !== 'contrast: the draft carries no colour direction') {
    failures.push(`C18-none: a draft without any colour direction must say so (got: ${noDirectionRun.stdout.trim()})`);
  }

  // C19 DRAFT-UNREADABLE
  expectUsage('C19-not-json', gateOnDraft('{not json'));
  expectUsage('C19-no-data', gateOnDraft({ slug: 'design-book' }));

  // C20 DRAFT-UNREADABLE-COLOR
  const unreadableRun = gateOnDraft(draftOf({ light: { color: { ...graphiteLight, text: 'white' } }, dark: { color: graphiteDark } }));
  expectClean('C20', unreadableRun);
  if (!unreadableRun.stdout.startsWith('default: ') || !unreadableRun.stdout.includes('unreadable: light text white')) {
    failures.push(`C20: the bare light/dark pair must be named "default" and carry the unreadable role (got: ${unreadableRun.stdout.trim()})`);
  }

  // C21 DRAFT-TRANSLUCENT-BASE
  const translucentRun = gateOnDraft(draftOf({ 'a-light': { color: { ...graphiteLight, bg: '#ffffffcc' } }, 'a-dark': { color: graphiteDark } }));
  expectClean('C21', translucentRun);
  if (!translucentRun.stdout.includes('translucent: light bg #ffffffcc')) {
    failures.push(`C21: the direction line must name the translucent base (got: ${translucentRun.stdout.trim()})`);
  }
} finally {
  rmSync(workDirectory, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('Design-contrast check FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log('Design-contrast check passed: every contrast rule C1–C21 has its failing case, and the gate and the draft mode exit as documented.');
