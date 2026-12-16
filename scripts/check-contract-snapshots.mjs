#!/usr/bin/env node
// Holds every registered contract item of a plugin skill whole: each snapshot under
// scripts/fixtures/contract-items/<skill>/<item>.md names a place in plugin/skills/<skill>/SKILL.md
// and carries that place's text, and any change to the text — a clause dropped, a grant added, an
// item inserted — turns the guard red until the snapshot is rewritten on purpose. Run from the
// repository root:
//
//   node scripts/check-contract-snapshots.mjs                      compare every snapshot
//   node scripts/check-contract-snapshots.mjs --update=<ids>        rewrite the bodies of these
//   node scripts/check-contract-snapshots.mjs --changed-only=<ids>  compare, and every snapshot
//                                                                   changed against HEAD is named
//
// A snapshot file is a header — `section: <heading>`, an optional `item: <list item opener>`,
// `why: <what the item holds>` — then a `---` line and the body. The heading and the opener are
// literals at a line start, followed by neither a letter, a digit nor a dash; the heading stands
// once in the skill, the opener once in that section. Without `item:` the unit is the whole
// section, with it the one list item. Texts compare after whitespace is collapsed; a hidden
// entry of the registry (a name opening with a dot, such as Finder's .DS_Store) is no snapshot,
// in the tree or at HEAD. Ids are <skill>/<item>, comma-separated, lowercase letters, digits and
// dashes. --update locates every id before it writes anything and keeps each header byte for
// byte. --changed-only= with an empty value says no snapshot changes.
//
// Exit 0 — every snapshot matches (and every change is named); 1 — a text differs, a place is not
// found or found twice, a skill is missing, the registry is empty, a change is not named; 2 — a
// malformed call or snapshot: an unknown flag, a flag without ids, an id outside the grammar or
// unknown, --update together with --changed-only, --changed-only outside a git repository or
// without a commit.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { listItemOpenedBy, normalize, sectionOf } from './skill-text.mjs';

const REGISTRY_DIRECTORY = 'scripts/fixtures/contract-items';
const GUARD_COMMAND = 'node scripts/check-contract-snapshots.mjs';
const ID_PART = /^[a-z0-9-]+$/;
const ID = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const BODY_SEPARATOR = '---';
const HEADER_LINE = /^(section|item|why): (.*\S.*)$/;
const HEADER_ORDERS = ['section,why', 'section,item,why'];
const HEADING = /^#{1,6} \S/;
const WORDS_SHOWN = 6;

const exitWith = (code, heading, lines) => {
  const print = code === 0 ? console.log : console.error;
  print(heading);
  for (const line of lines) print(`  - ${line}`);
  process.exit(code);
};
const refuseCall = (lines) => exitWith(2, 'Contract snapshot check cannot run:', lines);
const failWith = (lines) => exitWith(1, 'Contract snapshot check FAILED:', lines);

const requestOf = (commandArguments) => {
  if (commandArguments.length > 1) {
    refuseCall([`the guard takes one flag at most, got «${commandArguments.join(' ')}» — --update and --changed-only never run together`]);
  }
  const [flag] = commandArguments;
  if (flag === undefined) return { mode: 'check', ids: [] };
  const flagParts = /^(--update|--changed-only)(?:=(.*))?$/s.exec(flag);
  if (flagParts === null) refuseCall([`unknown flag «${flag}» — the guard knows --update=<ids> and --changed-only=<ids>`]);
  const [, name, value] = flagParts;
  if (value === undefined) refuseCall([`${name} needs =<ids>: comma-separated <skill>/<item> ids`]);
  const ids = value === '' ? [] : value.split(',');
  const malformedIds = ids.filter((id) => !ID.test(id));
  if (malformedIds.length > 0) {
    refuseCall(malformedIds.map((id) => `«${id}» is not an id: <skill>/<item>, lowercase letters, digits and dashes`));
  }
  if (name === '--update' && ids.length === 0) refuseCall(['--update= names no item — name the ids whose bodies to rewrite']);
  return { mode: name === '--update' ? 'update' : 'changed-only', ids: [...new Set(ids)] };
};

const headerProblemOf = (headerLines) => {
  const fields = new Map();
  for (const line of headerLines) {
    const headerParts = HEADER_LINE.exec(line);
    if (headerParts === null) return `the header line «${line}» is none of section:, item:, why: with a value`;
    if (fields.has(headerParts[1])) return `the header names ${headerParts[1]}: twice`;
    fields.set(headerParts[1], headerParts[2].trim());
  }
  if (!fields.has('section')) return 'no section: line names the heading';
  if (!fields.has('why')) return 'no why: line says what the item holds';
  if (!HEADER_ORDERS.includes([...fields.keys()].join(','))) return 'the header reads section:, then item: when the unit is a list item, then why:';
  if (!HEADING.test(fields.get('section'))) return `section: «${fields.get('section')}» is not a markdown heading`;
  return null;
};

const snapshotOf = (content) => {
  const lines = content.split('\n');
  const separatorIndex = lines.indexOf(BODY_SEPARATOR);
  if (separatorIndex === -1) return { problem: `no ${BODY_SEPARATOR} line ends the header` };
  const headerLines = lines.slice(0, separatorIndex);
  const problem = headerProblemOf(headerLines);
  if (problem !== null) return { problem };
  const field = (name) => headerLines.find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2).trim();
  return {
    section: field('section'),
    item: field('item'),
    why: field('why'),
    header: `${lines.slice(0, separatorIndex + 1).join('\n')}\n`,
    body: lines.slice(separatorIndex + 1).join('\n'),
  };
};

const isHiddenName = (name) => name.startsWith('.');
const entriesOf = (directory) =>
  readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !isHiddenName(entry.name))
    .sort((left, right) => left.name.localeCompare(right.name));

const readRegistry = () => {
  if (!existsSync(REGISTRY_DIRECTORY)) return [];
  const snapshots = [];
  const problems = [];
  for (const skillEntry of entriesOf(REGISTRY_DIRECTORY)) {
    const skillPath = `${REGISTRY_DIRECTORY}/${skillEntry.name}`;
    if (!skillEntry.isDirectory() || !ID_PART.test(skillEntry.name)) {
      problems.push(`${skillPath}: the registry holds one directory per skill, named in lowercase letters, digits and dashes`);
      continue;
    }
    for (const itemEntry of entriesOf(skillPath)) {
      const path = `${skillPath}/${itemEntry.name}`;
      const itemName = itemEntry.name.replace(/\.md$/, '');
      if (!itemEntry.isFile() || itemName === itemEntry.name || !ID_PART.test(itemName)) {
        problems.push(`${path}: a snapshot is a file <item>.md, the item named in lowercase letters, digits and dashes`);
        continue;
      }
      const snapshot = snapshotOf(readFileSync(path, 'utf8'));
      if (snapshot.problem === undefined) snapshots.push({ id: `${skillEntry.name}/${itemName}`, skill: skillEntry.name, path, ...snapshot });
      else problems.push(`${path}: ${snapshot.problem}`);
    }
  }
  if (problems.length > 0) refuseCall(problems);
  return snapshots;
};

const escapedForPattern = (literal) => literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const linePattern = (literal, flags) => new RegExp(`^${escapedForPattern(literal)}(?![\\p{L}\\p{N}-])`, flags);
const occurrencesOf = (text, literal) => [...text.matchAll(linePattern(literal, 'gmu'))].length;
const placeProblemOf = (place, count, where) =>
  count === 0 ? `${place} is not found in ${where}` : `${place} is found ${count} times in ${where} — a locator names one place`;

const placeOf = (snapshot) => {
  const skillPath = `plugin/skills/${snapshot.skill}/SKILL.md`;
  if (!existsSync(skillPath)) return { problem: `${skillPath} does not exist`, repair: `restore the skill or remove ${snapshot.path}` };
  const repair = `restore the place in ${skillPath} or correct the locator in ${snapshot.path}`;
  const text = readFileSync(skillPath, 'utf8');
  const sectionCount = occurrencesOf(text, snapshot.section);
  if (sectionCount !== 1) return { problem: placeProblemOf(`the section «${snapshot.section}»`, sectionCount, skillPath), repair };
  const section = sectionOf(text, linePattern(snapshot.section, 'mu'));
  if (snapshot.item === undefined) return { text: section };
  const itemCount = occurrencesOf(section, snapshot.item);
  if (itemCount !== 1) return { problem: placeProblemOf(`the item «${snapshot.item}»`, itemCount, `its section of ${skillPath}`), repair };
  return { text: listItemOpenedBy(section, linePattern(snapshot.item, 'mu')) };
};

const wordsOf = (text) => normalize(text).trim().split(' ').filter((word) => word !== '');
const quoted = (words) => `«${words.slice(0, WORDS_SHOWN).join(' ')}»`;

const differenceOf = (text, body) => {
  const textWords = wordsOf(text);
  const snapshotWords = wordsOf(body);
  const longest = Math.max(textWords.length, snapshotWords.length);
  const index = Array.from({ length: longest }, (_, position) => position)
    .find((position) => textWords[position] !== snapshotWords[position]);
  if (index === undefined) return null;
  if (index >= textWords.length) return `the text ends before its snapshot, which goes on ${quoted(snapshotWords.slice(index))}`;
  if (index >= snapshotWords.length) return `the text goes on past its snapshot with ${quoted(textWords.slice(index))}`;
  return `the text differs from its snapshot at ${quoted(textWords.slice(index))} where the snapshot says ${quoted(snapshotWords.slice(index))}`;
};

const meantChangeRepair = (id) =>
  `if the change is meant, run ${GUARD_COMMAND} --update=${id} and name ${id} in the spec's --changed-only list`;

const comparisonFailuresOf = (snapshots) =>
  snapshots.flatMap((snapshot) => {
    const place = placeOf(snapshot);
    if (place.problem !== undefined) return [`${snapshot.id}: ${place.problem} — ${snapshot.why}; ${place.repair}`];
    const difference = differenceOf(place.text, snapshot.body);
    return difference === null ? [] : [`${snapshot.id}: ${difference} — ${snapshot.why}; ${meantChangeRepair(snapshot.id)}`];
  });

const updateBodies = (snapshots, ids) => {
  const snapshotsById = new Map(snapshots.map((snapshot) => [snapshot.id, snapshot]));
  const unknownIds = ids.filter((id) => !snapshotsById.has(id));
  if (unknownIds.length > 0) {
    refuseCall(unknownIds.map((id) => `--update names ${id}, which no snapshot under ${REGISTRY_DIRECTORY} registers — write its header first: section:, item: when the unit is a list item, why: and a ${BODY_SEPARATOR} line`));
  }
  const updates = ids.map((id) => ({ snapshot: snapshotsById.get(id), place: placeOf(snapshotsById.get(id)) }));
  const unlocated = updates.filter(({ place }) => place.problem !== undefined);
  if (unlocated.length > 0) {
    failWith(unlocated.map(({ snapshot, place }) =>
      `${snapshot.id}: ${place.problem} — ${snapshot.why}; ${place.repair}. Nothing was written: --update rewrites every named snapshot or none`));
  }
  for (const { snapshot, place } of updates) writeFileSync(snapshot.path, `${snapshot.header}${place.text.trimEnd()}\n`);
  exitWith(0, `Contract snapshots rewritten from the skill texts: ${ids.join(', ')} — name them in the spec's --changed-only list`, []);
};

const git = (...gitArguments) => execFileSync('git', gitArguments, { stdio: ['ignore', 'pipe', 'pipe'] });
const liesUnderHiddenEntry = (registryPath) => registryPath.split('/').some(isHiddenName);

const headContentsById = () => {
  try {
    git('rev-parse', '--is-inside-work-tree');
  } catch {
    refuseCall(['--changed-only compares the snapshots with HEAD, and the current directory is not inside a git repository']);
  }
  try {
    git('rev-parse', '--verify', '--quiet', 'HEAD^{commit}');
  } catch {
    refuseCall(['--changed-only compares the snapshots with HEAD, and the repository has no commit yet']);
  }
  const registryPaths = git('ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', REGISTRY_DIRECTORY)
    .toString('utf8').split('\0').filter((path) => path !== '')
    .map((path) => path.slice(REGISTRY_DIRECTORY.length + 1))
    .filter((registryPath) => !liesUnderHiddenEntry(registryPath));
  return new Map(registryPaths.map((registryPath) =>
    [registryPath.replace(/\.md$/, ''), git('show', `HEAD:${REGISTRY_DIRECTORY}/${registryPath}`)]));
};

const changesOf = (snapshots, headContents) => {
  const currentContents = new Map(snapshots.map((snapshot) => [snapshot.id, readFileSync(snapshot.path)]));
  const changedInTree = [...currentContents].flatMap(([id, content]) => {
    if (!headContents.has(id)) return [{ id, kind: 'added' }];
    return headContents.get(id).equals(content) ? [] : [{ id, kind: 'modified' }];
  });
  const deleted = [...headContents.keys()].filter((id) => !currentContents.has(id)).map((id) => ({ id, kind: 'deleted' }));
  return [...changedInTree, ...deleted];
};

const undoOf = ({ id, kind }) =>
  kind === 'added' ? `remove ${REGISTRY_DIRECTORY}/${id}.md` : `restore ${REGISTRY_DIRECTORY}/${id}.md from HEAD`;
const unnamedChangeFailureOf = (change, whyOf) =>
  `${change.id}: its snapshot is ${change.kind} against HEAD and --changed-only does not name it — ${whyOf(change.id)}; a contract item changed outside the list the spec approved: name ${change.id} in the spec's --changed-only list or ${undoOf(change)}`;

const changeSummaryOf = (count) => {
  if (count === 0) return ', and no snapshot changed against HEAD';
  if (count === 1) return ', and the one snapshot changed against HEAD is named';
  return `, and the ${count} snapshots changed against HEAD are all named`;
};

const request = requestOf(process.argv.slice(2));
const snapshots = readRegistry();
if (request.mode === 'update') updateBodies(snapshots, request.ids);

const failures = snapshots.length === 0
  ? [`no contract item is registered under ${REGISTRY_DIRECTORY} — a guard that checks nothing must not pass; register the items a skill's contract rests on`]
  : comparisonFailuresOf(snapshots);
let changeSummary = '';
if (request.mode === 'changed-only') {
  const headContents = headContentsById();
  const unknownIds = request.ids.filter((id) => !headContents.has(id) && !snapshots.some((snapshot) => snapshot.id === id));
  if (unknownIds.length > 0) {
    refuseCall(unknownIds.map((id) => `--changed-only names ${id}, which no snapshot registers, here or at HEAD`));
  }
  const whyById = new Map([
    ...[...headContents].map(([id, content]) => [id, snapshotOf(content.toString('utf8')).why]),
    ...snapshots.map((snapshot) => [snapshot.id, snapshot.why]),
  ]);
  const whyOf = (id) => whyById.get(id) ?? 'the snapshot at HEAD names no why';
  const changes = changesOf(snapshots, headContents);
  failures.push(...changes.filter(({ id }) => !request.ids.includes(id)).map((change) => unnamedChangeFailureOf(change, whyOf)));
  changeSummary = changeSummaryOf(changes.length);
}

if (failures.length > 0) failWith(failures);
exitWith(0, `Contract snapshot check passed: ${snapshots.length} items match their snapshots${changeSummary}`, []);
