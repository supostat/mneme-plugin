// design-rules.mjs — the SINGLE source of the design-value heuristics, consumed by
// check-design-etalon.mjs (the blocking fixation gate), check-design-contrast.mjs (the blocking
// contrast gate of the design book) and design-lint.mjs (the advisory drift watcher). Keeping
// the rules in one module makes "the layers never disagree" a property of the construction,
// not of a parity test.
//
// Scan granularity is the CSS DECLARATION (split on /[;{}\n]/), never the line: a var(--…)
// in a NEIGHBORING declaration must not mask a raw value on the same line (the raw-px
// lesson). The heuristics are FALSE-NEGATIVE by design: a bypass that mimics a token slips
// through; they never false-positive on tokens.
//
// Dependency-free Node; shipped in the plugin bundle.

// Style contexts of an HTML document: <style> block bodies plus style="…" attribute values.
export function collectStyleContexts(html) {
  const contexts = [];
  for (const match of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) contexts.push(match[1]);
  for (const match of html.matchAll(/style="([^"]*)"/g)) contexts.push(match[1]);
  return contexts;
}

// Raw values bypassing tokens.css inside style contexts. Returns findings as
// { name: 'RAW-HEX' | 'RAW-PX', declaration } — the caller renders the message.
export function scanRawValues(contexts) {
  const findings = [];
  for (const context of contexts) {
    for (const declaration of context.split(/[;{}\n]/)) {
      if (/#[0-9a-fA-F]{3,8}\b/.test(declaration)) {
        findings.push({ name: 'RAW-HEX', declaration: declaration.trim().slice(0, 60) });
      }
      if (/\b\d+px\b/.test(declaration) && !declaration.includes('var(--')) {
        findings.push({ name: 'RAW-PX', declaration: declaration.trim().slice(0, 60) });
      }
    }
  }
  return findings;
}

// Parse a CSS color literal into RGB(+alpha) channels. Returns {r,g,b,a} or null when the
// literal is outside the supported forms (#rgb/#rrggbb/#rrggbbaa, rgb()/rgba(), hsl()/hsla()).
export function parseColor(literal) {
  const value = literal.trim().toLowerCase();
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex !== null) {
    const digits = hex[1];
    if (digits.length === 3) {
      return {
        r: parseInt(digits[0] + digits[0], 16),
        g: parseInt(digits[1] + digits[1], 16),
        b: parseInt(digits[2] + digits[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgb = value.match(/^rgba?\(([^)]+)\)$/);
  if (rgb !== null) {
    const parts = rgb[1].split(',').map((part) => part.trim());
    if (parts.length < 3) return null;
    const channels = parts.slice(0, 3).map((part) => Number.parseFloat(part));
    if (channels.some((channel) => Number.isNaN(channel))) return null;
    const alpha = parts.length > 3 ? Number.parseFloat(parts[3]) : 1;
    return { r: channels[0], g: channels[1], b: channels[2], a: Number.isNaN(alpha) ? 1 : alpha };
  }
  const hsl = value.match(/^hsla?\(([^)]+)\)$/);
  if (hsl !== null) {
    const parts = hsl[1].split(',').map((part) => part.trim());
    if (parts.length < 3) return null;
    const h = Number.parseFloat(parts[0]);
    const s = Number.parseFloat(parts[1]) / 100;
    const l = Number.parseFloat(parts[2]) / 100;
    if ([h, s, l].some((channel) => Number.isNaN(channel))) return null;
    const alpha = parts.length > 3 ? Number.parseFloat(parts[3]) : 1;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const sector = Math.floor(((h % 360) + 360) % 360 / 60);
    const [r1, g1, b1] = [
      [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
    ][sector] ?? [0, 0, 0];
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255),
      a: Number.isNaN(alpha) ? 1 : alpha,
    };
  }
  return null;
}

// Channel-tolerant color equality (the impeccable calibration): two colors are the same value
// when every RGB channel differs by at most 6 and alpha by at most 0.02 — formatting noise
// (rgba(x,y,z,.9) vs rgba(x, y, z, 0.90)) and sub-perceptual drift never count as foreign.
const COLOR_CHANNEL_TOLERANCE = 6;
const COLOR_ALPHA_TOLERANCE = 0.02;
export function colorsMatch(a, b) {
  return Math.abs(a.r - b.r) <= COLOR_CHANNEL_TOLERANCE
    && Math.abs(a.g - b.g) <= COLOR_CHANNEL_TOLERANCE
    && Math.abs(a.b - b.b) <= COLOR_CHANNEL_TOLERANCE
    && Math.abs(a.a - b.a) <= COLOR_ALPHA_TOLERANCE;
}

// The project's truth, parsed from design/system/tokens.css: every color literal and every
// font-size value that appears in a CUSTOM PROPERTY declaration. `parsedColors` carries the
// channel form of every palette literal for tolerant matching; `colors` keeps the normalized
// strings as the fallback for literals parseColor cannot read.
export function parseTokens(css) {
  const colors = new Set();
  const parsedColors = [];
  const fontSizes = new Set();
  for (const declaration of css.split(/[;{}\n]/)) {
    const custom = declaration.match(/^\s*(--[\w-]+)\s*:\s*(.+)$/);
    if (custom === null) continue;
    const value = custom[2].trim();
    for (const color of value.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) {
      colors.add(color[0].replace(/\s+/g, '').toLowerCase());
      const parsed = parseColor(color[0]);
      if (parsed !== null) parsedColors.push(parsed);
    }
    if (/^--(font-size|fs)-/.test(custom[1])) {
      fontSizes.add(value.toLowerCase());
    }
  }
  return { colors, parsedColors, fontSizes };
}

// Font families declared via @font-face in design/system/fonts.css.
export function parseFontFaces(css) {
  const families = new Set();
  for (const match of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const family = match[1].match(/font-family\s*:\s*["']?([^;"'\n]+)["']?/);
    if (family !== null) families.add(family[1].trim().toLowerCase());
  }
  return families;
}

// Generic CSS family keywords that are always allowed as fallbacks.
export const GENERIC_FAMILIES = new Set([
  'system-ui', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy',
  'ui-monospace', 'ui-sans-serif', 'ui-serif', 'ui-rounded',
  '-apple-system', 'inherit', 'initial', 'unset',
]);

// Duplicate custom-property names in a css text: returns the names declared
// twice+ within ONE cascade context — the same stack of block headers
// (selector plus enclosing at-rules). A fallback re-declaration inside
// @supports/@media, or under a different selector, is a legitimate cascade
// layer, not a duplicate; two declarations in the very same block still are.
export function findDuplicateTokens(css) {
  const seen = new Set();
  const duplicates = new Set();
  const blockStack = [];
  let buffer = '';
  const flush = () => {
    const custom = buffer.match(/^\s*(--[\w-]+)\s*:/);
    buffer = '';
    if (custom === null) return;
    const contextKey = `${blockStack.join(' > ')}|${custom[1]}`;
    if (seen.has(contextKey)) duplicates.add(custom[1]);
    seen.add(contextKey);
  };
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') {
      blockStack.push(buffer.trim().replace(/\s+/g, ' '));
      buffer = '';
    } else if (char === '}') {
      flush();
      blockStack.pop();
    } else if (char === ';') {
      flush();
    } else {
      buffer += char;
    }
  }
  return [...duplicates];
}

// ---------- contrast of the colour-role pairs (WCAG 2.x) ----------

export const TEXT_CONTRAST_MINIMUM = 4.5;
export const CONTROL_CONTRAST_MINIMUM = 3;

export const CONTRAST_ROLES = [
  'bg', 'surface', 'text', 'muted', 'accent', 'on-accent', 'danger', 'control-border', 'focus',
];

const textPair = (foreground, background) => ({ foreground, background, kind: 'text', minimum: TEXT_CONTRAST_MINIMUM });
const controlPair = (foreground, background) => ({ foreground, background, kind: 'controls', minimum: CONTROL_CONTRAST_MINIMUM });

export const CONTRAST_PAIRS = [
  textPair('text', 'bg'),
  textPair('text', 'surface'),
  textPair('muted', 'bg'),
  textPair('muted', 'surface'),
  textPair('danger', 'bg'),
  textPair('danger', 'surface'),
  textPair('on-accent', 'accent'),
  controlPair('control-border', 'bg'),
  controlPair('control-border', 'surface'),
  controlPair('focus', 'bg'),
  controlPair('focus', 'surface'),
];

function relativeLuminance({ r, g, b }) {
  const linearChannel = (channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

export function contrastRatio(foreground, background) {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function formatContrastRatio(ratio) {
  return ratio.toFixed(2);
}

function compositeOver(color, backdrop) {
  if (color.a >= 1) return color;
  const blendChannel = (channel) => color[channel] * color.a + backdrop[channel] * (1 - color.a);
  return { r: blendChannel('r'), g: blendChannel('g'), b: blendChannel('b'), a: 1 };
}

const LIGHT_SCHEME_SELECTOR = ':root';
const DARK_SCHEME_MEDIA = /^@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/i;

const isLightSchemeBlock = (blockStack) => blockStack.length === 1 && blockStack[0] === LIGHT_SCHEME_SELECTOR;
const isDarkSchemeBlock = (blockStack) => blockStack.length === 2
  && DARK_SCHEME_MEDIA.test(blockStack[0]) && blockStack[1] === LIGHT_SCHEME_SELECTOR;

// Custom properties of the two colour schemes of a tokens.css: light is `:root` outside any
// at-rule, dark is light overridden by `:root` inside `@media (prefers-color-scheme: dark)`,
// and darkOverrides holds those overrides alone. Each map takes a property name to
// { value, line }; the last declaration of a block wins, as in the cascade.
export function parseColorSchemes(css) {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const light = new Map();
  const darkOverrides = new Map();
  const blockStack = [];
  let buffer = '';
  let bufferStart = 0;
  const lineAt = (offset) => withoutComments.slice(0, offset).split('\n').length;
  const flushDeclaration = () => {
    const declaration = buffer.match(/^(\s*)(--[\w-]+)\s*:\s*([\s\S]*?)\s*$/);
    if (declaration !== null) {
      const entry = { value: declaration[3], line: lineAt(bufferStart + declaration[1].length) };
      if (isLightSchemeBlock(blockStack)) light.set(declaration[2], entry);
      if (isDarkSchemeBlock(blockStack)) darkOverrides.set(declaration[2], entry);
    }
  };
  for (let index = 0; index < withoutComments.length; index += 1) {
    const char = withoutComments[index];
    if (char === '{') {
      blockStack.push(buffer.trim().replace(/\s+/g, ' '));
    } else if (char === '}') {
      flushDeclaration();
      blockStack.pop();
    } else if (char === ';') {
      flushDeclaration();
    } else {
      buffer += char;
      continue;
    }
    buffer = '';
    bufferStart = index + 1;
  }
  return { light, darkOverrides, dark: new Map([...light, ...darkOverrides]) };
}

const VARIABLE_REFERENCE = /^var\(\s*(--[\w-]+)\s*\)$/;

function resolveColor(declarations, name, visitedNames) {
  const declaration = declarations.get(name);
  if (declaration === undefined || visitedNames.has(name)) return null;
  const reference = declaration.value.match(VARIABLE_REFERENCE);
  if (reference === null) return parseColor(declaration.value);
  return resolveColor(declarations, reference[1], new Set([...visitedNames, name]));
}

// Role entries of one scheme: role → { value, line, color }, `color` null when unreadable.
function rolesOfScheme(declarations) {
  const roles = new Map();
  for (const role of CONTRAST_ROLES) {
    const name = `--color-${role}`;
    const declaration = declarations.get(name);
    if (declaration === undefined) continue;
    roles.set(role, { ...declaration, color: resolveColor(declarations, name, new Set()) });
  }
  return roles;
}

export function readCssSchemeRoles(css) {
  const schemes = parseColorSchemes(css);
  return { light: rolesOfScheme(schemes.light), dark: rolesOfScheme(schemes.dark) };
}

// Role entries of one draft fixture's `color` object (role → literal value).
export function readFixtureRoles(colors) {
  const roles = new Map();
  for (const role of CONTRAST_ROLES) {
    if (!Object.hasOwn(colors, role)) continue;
    const value = colors[role];
    roles.set(role, { value: String(value), line: null, color: typeof value === 'string' ? parseColor(value) : null });
  }
  return roles;
}

const isReadable = (roleEntry) => roleEntry !== undefined && roleEntry.color !== null;

// Checks every pair of CONTRAST_PAIRS in every scheme of `rolesByScheme` ({ light, dark }).
// A foreground with alpha is composited over its pair's background, a background with alpha
// over color-bg. `measurements` holds every pair that could be computed.
export function checkContrastPairs(rolesByScheme) {
  const violations = [];
  const measurements = [];
  const schemes = Object.keys(rolesByScheme);
  for (const role of CONTRAST_ROLES) {
    if (schemes.some((scheme) => !rolesByScheme[scheme].has(role))) violations.push({ code: 'MISSING-ROLE', role });
  }
  for (const scheme of schemes) {
    const roles = rolesByScheme[scheme];
    for (const [role, roleEntry] of roles) {
      if (roleEntry.color === null) violations.push({ code: 'UNREADABLE-COLOR', scheme, role, value: roleEntry.value });
    }
    const base = roles.get('bg');
    if (!isReadable(base)) continue;
    if (base.color.a < 1) {
      violations.push({ code: 'TRANSLUCENT-BASE', scheme, value: base.value });
      continue;
    }
    for (const pair of CONTRAST_PAIRS) {
      const foreground = roles.get(pair.foreground);
      const background = roles.get(pair.background);
      if (!isReadable(foreground) || !isReadable(background)) continue;
      const backdrop = compositeOver(background.color, base.color);
      const ratio = contrastRatio(compositeOver(foreground.color, backdrop), backdrop);
      const measurement = { scheme, ...pair, ratio, line: foreground.line };
      measurements.push(measurement);
      if (ratio < pair.minimum) violations.push({ code: 'LOW-CONTRAST', ...measurement });
    }
  }
  return { violations, measurements };
}

export function describeContrastPair({ scheme, foreground, background, ratio, minimum }) {
  return `${scheme} color-${foreground} on color-${background}: ${formatContrastRatio(ratio)}:1 < ${minimum}:1`;
}

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;
const OUTLINE_REMOVAL = /^outline\s*:\s*(?:none|0|0px)\s*(?:!important)?$/i;
const FOCUS_VISIBLE_SELECTOR = /:focus-visible(?![\w-])/;

// Distinct declarations that remove the outline, when no :focus-visible rule of the same CSS
// can draw the focus back.
export function findRemovedOutlines(css) {
  const withoutComments = css.replace(CSS_COMMENT, ' ');
  if (FOCUS_VISIBLE_SELECTOR.test(withoutComments)) return [];
  const removals = withoutComments.split(/[;{}\n]/)
    .map((declaration) => declaration.trim())
    .filter((declaration) => OUTLINE_REMOVAL.test(declaration));
  return [...new Set(removals)];
}

export const TARGET_SIZE_TOKEN = '--space-target';
export const TARGET_SIZE_MINIMUM_PX = 24;
const PIXELS_PER_REM = 16;
const PIXEL_OR_REM_LENGTH = /^(\d+(?:\.\d+)?|\.\d+)(px|rem)$/i;

function lengthInPixels(value) {
  const length = value.match(PIXEL_OR_REM_LENGTH);
  if (length === null) return null;
  const amount = Number(length[1]);
  return length[2].toLowerCase() === 'rem' ? amount * PIXELS_PER_REM : amount;
}

// The target-size token of each scheme that declares it with a px or rem length:
// { scheme, value, line, pixels }. A value in any other form is left out.
export function readTargetSizes(css) {
  const schemes = parseColorSchemes(css);
  const declarations = [
    { scheme: 'light', declaration: schemes.light.get(TARGET_SIZE_TOKEN) },
    { scheme: 'dark', declaration: schemes.darkOverrides.get(TARGET_SIZE_TOKEN) },
  ];
  return declarations
    .filter(({ declaration }) => declaration !== undefined)
    .map(({ scheme, declaration }) => ({ scheme, ...declaration, pixels: lengthInPixels(declaration.value) }))
    .filter(({ pixels }) => pixels !== null);
}
