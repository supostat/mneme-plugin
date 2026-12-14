#!/usr/bin/env node
//
// check-design-contrast.mjs — the contrast gate of the design book: every pair of colour roles
// in CONTRAST_PAIRS (design-rules.mjs) holds its WCAG minimum in the light and the dark scheme.
//
// Modes:
//   node check-design-contrast.mjs <design/system/tokens.css>
//     — the gate. Every violation is one stderr line (LOW-CONTRAST, MISSING-ROLE,
//       UNREADABLE-COLOR, TRANSLUCENT-BASE) and the exit is 1; a clean file prints one stdout
//       line and exits 0.
//   node check-design-contrast.mjs --draft <design/pages/design-book/design-book-draft.json>
//     — the figures for the colour-scheme chips of stage 0: one stdout line per direction
//       (a fixture pair <variant>-light / <variant>-dark, or light / dark) with the lowest text
//       and control ratios and every violation of the pair. Always exit 0 on a readable draft.
// A missing argument, an unreadable file or a path together with --draft exits 2.

import { readFileSync } from 'node:fs';
import {
  CONTRAST_PAIRS, checkContrastPairs, describeContrastPair, formatContrastRatio, readCssSchemeRoles, readFixtureRoles,
} from './design-rules.mjs';

const USAGE = 'usage: node check-design-contrast.mjs <tokens.css> | --draft <design-book-draft.json>';

function refuse(reason) {
  console.error(`check-design-contrast: ${reason}`);
  console.error(USAGE);
  process.exit(2);
}

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

function gateLine(violation) {
  switch (violation.code) {
    case 'LOW-CONTRAST':
      return `LOW-CONTRAST ${describeContrastPair(violation)}`;
    case 'MISSING-ROLE':
      return `MISSING-ROLE color-${violation.role}`;
    case 'UNREADABLE-COLOR':
      return `UNREADABLE-COLOR ${violation.scheme} color-${violation.role}: ${violation.value}`;
    case 'TRANSLUCENT-BASE':
      return `TRANSLUCENT-BASE ${violation.scheme} color-bg: ${violation.value}`;
    default:
      throw new Error(`unknown contrast violation ${violation.code}`);
  }
}

function draftSegment(violation) {
  switch (violation.code) {
    case 'LOW-CONTRAST':
      return `below: ${violation.scheme} ${violation.foreground} on ${violation.background} ${formatContrastRatio(violation.ratio)}`;
    case 'MISSING-ROLE':
      return `missing: ${violation.role}`;
    case 'UNREADABLE-COLOR':
      return `unreadable: ${violation.scheme} ${violation.role} ${violation.value}`;
    case 'TRANSLUCENT-BASE':
      return `translucent: ${violation.scheme} bg ${violation.value}`;
    default:
      throw new Error(`unknown contrast violation ${violation.code}`);
  }
}

function runGate(tokensPath) {
  let css;
  try {
    css = readFileSync(tokensPath, 'utf8');
  } catch {
    refuse(`cannot read ${tokensPath}`);
  }
  const { violations } = checkContrastPairs(readCssSchemeRoles(css));
  if (violations.length === 0) {
    console.log(`contrast: ${CONTRAST_PAIRS.length} pairs hold in light and dark`);
    process.exit(0);
  }
  for (const violation of violations) console.error(gateLine(violation));
  process.exit(1);
}

const LIGHT_SUFFIX = '-light';
const BARE_DIRECTION = 'default';

function colorsOf(fixture) {
  return isPlainObject(fixture) && isPlainObject(fixture.color) ? fixture.color : null;
}

function colourDirections(fixtures) {
  const directions = [];
  for (const fixtureName of Object.keys(fixtures)) {
    const isBareLight = fixtureName === 'light';
    if (!isBareLight && !fixtureName.endsWith(LIGHT_SUFFIX)) continue;
    const variant = isBareLight ? BARE_DIRECTION : fixtureName.slice(0, -LIGHT_SUFFIX.length);
    const darkFixtureName = isBareLight ? 'dark' : `${variant}-dark`;
    const lightColors = colorsOf(fixtures[fixtureName]);
    const darkColors = colorsOf(fixtures[darkFixtureName]);
    if (lightColors === null && darkColors === null) continue;
    directions.push({ variant, lightColors: lightColors ?? {}, darkColors: darkColors ?? {} });
  }
  return directions;
}

function directionLine({ variant, lightColors, darkColors }) {
  const { violations, measurements } = checkContrastPairs({
    light: readFixtureRoles(lightColors),
    dark: readFixtureRoles(darkColors),
  });
  const lowestRatio = (scheme, kind) => {
    const ratios = measurements
      .filter((measurement) => measurement.scheme === scheme && measurement.kind === kind)
      .map((measurement) => measurement.ratio);
    return ratios.length === 0 ? 'n/a' : formatContrastRatio(Math.min(...ratios));
  };
  return [
    `${variant}: text ≥ ${lowestRatio('light', 'text')} / ${lowestRatio('dark', 'text')}`,
    `controls ≥ ${lowestRatio('light', 'controls')} / ${lowestRatio('dark', 'controls')}`,
    ...violations.map(draftSegment),
  ].join(' · ');
}

function runDraft(draftPath) {
  let draft;
  try {
    draft = JSON.parse(readFileSync(draftPath, 'utf8'));
  } catch {
    refuse(`${draftPath} is not a readable JSON document`);
  }
  if (!isPlainObject(draft) || !isPlainObject(draft.data)) refuse(`${draftPath} carries no data object`);
  const directions = colourDirections(draft.data);
  if (directions.length === 0) {
    console.log('contrast: the draft carries no colour direction');
    process.exit(0);
  }
  for (const direction of directions) console.log(directionLine(direction));
  process.exit(0);
}

const commandArguments = process.argv.slice(2);
if (commandArguments.length === 2 && commandArguments[0] === '--draft') {
  runDraft(commandArguments[1]);
} else if (commandArguments.length === 1 && !commandArguments[0].startsWith('--')) {
  runGate(commandArguments[0]);
} else {
  refuse('expected one tokens.css path, or --draft and one draft path');
}
