#!/usr/bin/env node
//
// Behavior + anchor test for the TOKEN-LINE / RUN-COST machinery (spec-session-tokens,
// spec-run-cost).
//
// BEHAVIOR part (--behavior, and always): drives the REAL plugin/scripts/session-tokens.mjs
// against fixtures GENERATED into the OS tmpdir (never into the repo tree), asserting every
// degradation, the incremental byte-offset cache, the message.id dedup, the window-model and
// denominator rules and the mark/delta run-cost modes:
//   (1) normal tail → the literal menu line with correct window, denominator and percent;
//   (2) transcript with no usage anywhere → «окно: н/д — пустой usage»;
//   (3) missing transcript dir → «окно: н/д — транскрипт не найден»;
//   (4) two jsonl with mtimes ≤300s apart → «окно: н/д — две активные сессии», and the
//       positive control (>300s apart) → the normal line (the freshest file wins);
//   (5) cold run == hot run (sums identical, so the cache never skews the numbers);
//   (6) an appended fixture is read FROM THE OFFSET (cache offset === file size after run);
//   (7) a truncated fixture triggers a full recompute (numbers match the new content);
//   (8) duplicate lines of one message.id count ONCE (delta shows deduped out and turns);
//   (9) the LAST usage record sets the window — a tail record of another model is the CURRENT
//       model, and the majority-by-count model must not freeze the line on a stale usage;
//  (10) an unknown model prints the window with NO denominator (honest degradation);
//  (11) --mark is silent; a later --delta prints exactly the marked-to-now differences;
//  (12) subagents/agent-*.jsonl output is deduped and reported as its own figure;
//  (13) a v1-schema cache (no schema field) and (13b) a v2-schema cache both trigger a cold
//       recompute, never a failure;
//  (14) --label signs the delta line; (15) --label signs the degradation base too;
//  (16) no --label keeps the historic «прогон» prefix byte for byte;
//  (17) an AMBIGUOUS model (claude-opus-5: 200k and 1M variants, indistinguishable in the
//       transcript) prints the window with NO denominator;
//  (18) the same fixture with MNEME_CONTEXT_WINDOW declared prints denominator and percent;
//  (19) a declaration SMALLER than the observed window is disproved and dropped;
//  (20) a CONFIRMED table limit contradicted by an observed window above it is dropped too;
//  (21) a model switch mid-transcript: the denominator follows the TAIL model, not the majority;
//  (22) a mark under one model and a delta under another keep turns NON-NEGATIVE (turns count
//       unique records of ANY real model, not of the window model);
//  (23) S1 REFUSE: --agent opencode prints «окно: н/д — OpenCode: расход токенов не читается»
//       where the same cwd holds a transcript that prints the normal line without the flag;
//  (24) S2 SILENT-COST: --agent opencode with --mark and with --delta prints nothing, and the
//       mark Claude Code took under the same key stays as it was;
//  (25) S3 UNKNOWN-AGENT: --agent other, and --agent with no name, print nothing in menu mode
//       and in a RUN-COST mode alike;
//  (26) TREE-CALLS: every form of the call the OpenCode tree (opencode/command, opencode/skills)
//       carries, its script path in double quotes, runs as written, only the project root filled
//       in: a menu form prints the refusal,
//       a --delta form prints nothing, a --mark form prints nothing and leaves the mark Claude
//       Code took under the same key.
// S4 DEFAULT is cases (1)-(22): they run without the flag and stay as they were.
// The exit code of the script under test must be 0 in EVERY case — fail-open is the contract.
// runScript SCRUBS MNEME_CONTEXT_WINDOW from the child env (a developer's global declaration
// would poison every case); runScriptWithDeclaredWindow is the only door that sets it.
//
// ANCHOR part (default mode only): greps over the REAL SKILL.md files — the norm in dev, the
// replicas (plan, fix, migrate, setup, design, grill-agent, map, diary), the Bash carve-out and
// frontmatter grant in each replica skill, shared anchor lines that must not diverge between norm
// and replicas, the RUN-COST bearers (dev, grill-agent, map) with their literal call anchors, and a
// negation guard: text that weakens fail-open («задержать меню», «троттлинг»/throttling) fails.
// The search corpus is the norm and the replica SKILL.md files ONLY — never this checker, its
// fixtures, or the docs/ specs (the self-match trap: the spec legitimately DISCUSSES the rejected
// throttling).
//
// Dev tooling: lives at the repo ROOT, never inside plugin/ (same rule as the other check-*).
//
// Usage: node scripts/check-session-tokens.mjs [--behavior]

import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ADAPTER_DIRECTORY, readAdapterTree } from './build-opencode.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scriptUnderTest = join(repoRoot, 'plugin', 'scripts', 'session-tokens.mjs');
const fixtureRoot = join(tmpdir(), `mneme-session-tokens-check-${process.pid}-${Date.now()}`);
const uniq = `${process.pid}-${Date.now()}`;

const TREE_CALL_FORM = /session-tokens\.mjs" ((?:[^\s`]+ )*[^\s`]+)/g;
const TREE_PROJECT_ROOT_PLACEHOLDER = '<корень-проекта>';

const failures = [];

function usageLine(messageId, model, input, output, cacheRead, cacheCreation) {
  return `${JSON.stringify({
    type: 'assistant',
    message: {
      id: messageId,
      model,
      usage: {
        input_tokens: input,
        output_tokens: output,
        cache_read_input_tokens: cacheRead,
        cache_creation_input_tokens: cacheCreation,
      },
    },
  })}\n`;
}

const FABLE = 'claude-fable-5';
const OPUS = 'claude-opus-5';
const SONNET = 'claude-sonnet-5';
const noUsageLine = `${JSON.stringify({ type: 'user', message: { content: 'hi' } })}\n`;

let fixtureCounter = 0;
function makeProject(name) {
  fixtureCounter += 1;
  const cwd = `/fixture/${name}-${process.pid}-${Date.now()}-${fixtureCounter}`;
  const transcriptDir = join(fixtureRoot, cwd.replace(/[/.]/g, '-'));
  mkdirSync(transcriptDir, { recursive: true });
  return { cwd, transcriptDir };
}

// The script under test reads MNEME_CONTEXT_WINDOW from its env, and spawnSync INHERITS the
// checker's env: a developer who declared the variable globally would silently poison EVERY case.
// So the default runner scrubs it, and a declaration is supplied only through the explicit wrapper.
function runScriptArguments(declaredWindow, scriptArguments) {
  const childEnv = { ...process.env };
  delete childEnv.MNEME_CONTEXT_WINDOW;
  if (declaredWindow !== null) childEnv.MNEME_CONTEXT_WINDOW = declaredWindow;
  const result = spawnSync('node', [scriptUnderTest, ...scriptArguments], { encoding: 'utf8', env: childEnv });
  if (result.status !== 0) {
    failures.push(`fail-open broken: exit ${result.status} for ${scriptArguments.join(' ')} (stderr: ${result.stderr.trim()})`);
  }
  return result.stdout.trim();
}

function runScriptWithDeclaredWindow(declaredWindow, cwd, ...extraArgs) {
  return runScriptArguments(declaredWindow, ['--cwd', cwd, '--projects-dir', fixtureRoot, ...extraArgs]);
}

function runScript(cwd, ...extraArgs) {
  return runScriptWithDeclaredWindow(null, cwd, ...extraArgs);
}

function expect(caseName, actual, expected) {
  if (actual !== expected) {
    failures.push(`${caseName}: expected "${expected}", got "${actual}"`);
  }
}

function setMtime(path, msAgo) {
  const seconds = (Date.now() - msAgo) / 1000;
  utimesSync(path, seconds, seconds);
}

// (1) normal tail: window = the tail record's lastUsage input+cache_read+cache_creation, /limit · %
{
  const { cwd, transcriptDir } = makeProject('normal');
  const transcript = join(transcriptDir, `session-normal-${uniq}.jsonl`);
  writeFileSync(
    transcript,
    noUsageLine +
      usageLine('msg-n1', FABLE, 40_000, 5_000, 0, 0) +
      usageLine('msg-n2', FABLE, 12_000, 4_000, 100_000, 2_000) +
      usageLine('msg-n3', FABLE, 2, 255, 150_000, 18_000),
  );
  expect('normal-tail', runScript(cwd), 'контекст ≈168k/1M · 17%');
}

// (2) transcript with no usage anywhere
{
  const { cwd, transcriptDir } = makeProject('no-usage');
  writeFileSync(join(transcriptDir, `session-empty-${uniq}.jsonl`), noUsageLine + noUsageLine);
  expect('empty-usage', runScript(cwd), 'окно: н/д — пустой usage');
}

// (3) missing transcript dir
{
  expect('missing-transcript', runScript(`/fixture/never-created-${process.pid}`), 'окно: н/д — транскрипт не найден');
}

// (4) two active sessions (mtimes ≤300s apart) degrade; >300s apart → freshest wins
{
  const { cwd, transcriptDir } = makeProject('parallel');
  const fresh = join(transcriptDir, `session-fresh-${uniq}.jsonl`);
  const stale = join(transcriptDir, `session-stale-${uniq}.jsonl`);
  writeFileSync(fresh, usageLine('msg-p1', FABLE, 1_000, 2_000, 3_000, 0));
  writeFileSync(stale, usageLine('msg-p2', FABLE, 9_000_000, 9_000_000, 0, 0));
  setMtime(fresh, 0);
  setMtime(stale, 100_000);
  expect('two-active-sessions', runScript(cwd), 'окно: н/д — две активные сессии');
  setMtime(stale, 400_000);
  expect('freshest-wins', runScript(cwd), 'контекст ≈4k/1M · 0%');
}

// (5) cold run == hot run
{
  const { cwd, transcriptDir } = makeProject('cold-hot');
  writeFileSync(join(transcriptDir, `session-coldhot-${uniq}.jsonl`), usageLine('msg-c1', FABLE, 30_000, 7_000, 60_000, 1_000));
  const cold = runScript(cwd);
  const hot = runScript(cwd);
  expect('cold-equals-hot', hot, cold);
  expect('cold-run-format', cold, 'контекст ≈91k/1M · 9%');
}

// (6) appended fixture is read from the offset; cache offset lands on the file size
{
  const { cwd, transcriptDir } = makeProject('append');
  const transcript = join(transcriptDir, `session-append-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-a1', FABLE, 10_000, 3_000, 20_000, 0));
  expect('append-before', runScript(cwd), 'контекст ≈30k/1M · 3%');
  appendFileSync(transcript, usageLine('msg-a2', FABLE, 5_000, 2_000, 40_000, 1_000));
  expect('append-after', runScript(cwd), 'контекст ≈46k/1M · 5%');
  const cache = JSON.parse(readFileSync(join(tmpdir(), `mneme-session-tokens-session-append-${uniq}.jsonl.json`), 'utf8'));
  const fileSize = readFileSync(transcript, 'utf8').length;
  if (cache.offset !== fileSize) {
    failures.push(`append-offset: cache offset ${cache.offset} != file size ${fileSize} — increment was not consumed from the offset`);
  }
}

// (7) truncated fixture (size < offset) triggers a full recompute
{
  const { cwd, transcriptDir } = makeProject('truncate');
  const transcript = join(transcriptDir, `session-truncate-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-t1', FABLE, 50_000, 9_000, 0, 0) + usageLine('msg-t2', FABLE, 50_000, 9_000, 0, 0));
  runScript(cwd);
  writeFileSync(transcript, usageLine('msg-t3', FABLE, 1_000, 500, 2_000, 0));
  expect('truncate-recompute', runScript(cwd), 'контекст ≈3k/1M · 0%');
}

// (8) message.id dedup: duplicate streaming lines of one message count ONCE (out AND turns)
{
  const { cwd, transcriptDir } = makeProject('dedup');
  const duplicated = usageLine('msg-d1', FABLE, 2, 4_000, 10_000, 0);
  writeFileSync(
    join(transcriptDir, `session-dedup-${uniq}.jsonl`),
    duplicated + duplicated + duplicated + usageLine('msg-d2', FABLE, 2, 1_000, 15_000, 0),
  );
  expect('dedup-delta', runScript(cwd, '--delta', 'run-none'), 'прогон (с начала текущей сессии) ~5k out · 2 турн');
}

// (9) the LAST record sets the window: a tail record of another model is the CURRENT model, so it
// provides lastUsage — the majority-by-count model must not freeze the window on a stale usage
{
  const { cwd, transcriptDir } = makeProject('last-record');
  writeFileSync(
    join(transcriptDir, `session-lastrecord-${uniq}.jsonl`),
    usageLine('msg-m1', FABLE, 2, 3_000, 100_000, 5_000) +
      usageLine('msg-m2', FABLE, 2, 4_000, 500_000, 74_000) +
      usageLine('msg-m3', OPUS, 2, 641, 24_606, 50_266),
  );
  expect('last-record-window', runScript(cwd), 'контекст ≈75k');
}

// (10) unknown model: window with NO denominator — a degradation, never a guessed limit
{
  const { cwd, transcriptDir } = makeProject('unknown-model');
  writeFileSync(join(transcriptDir, `session-unknown-${uniq}.jsonl`), usageLine('msg-u1', 'mystery-model-9', 1_000, 500, 3_000, 0));
  expect('unknown-model', runScript(cwd), 'контекст ≈4k');
}

// (11) mark → append → delta: --mark is silent, --delta prints the differences since the mark
{
  const { cwd, transcriptDir } = makeProject('mark-delta');
  const transcript = join(transcriptDir, `session-markdelta-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-k1', FABLE, 2, 3_000, 10_000, 0));
  expect('mark-silent', runScript(cwd, '--mark', 'run-x'), '');
  appendFileSync(transcript, usageLine('msg-k2', FABLE, 2, 2_000, 20_000, 0));
  expect('delta-after-mark', runScript(cwd, '--delta', 'run-x'), 'прогон ~2k out · 1 турн');
}

// (12) subagents: deduped Σoutput of <session>/subagents/agent-*.jsonl as a SEPARATE figure
{
  const { cwd, transcriptDir } = makeProject('subagents');
  const sessionName = `session-sub-${uniq}`;
  writeFileSync(join(transcriptDir, `${sessionName}.jsonl`), usageLine('msg-s1', FABLE, 2, 1_000, 5_000, 0));
  const subagentsDir = join(transcriptDir, sessionName, 'subagents');
  mkdirSync(subagentsDir, { recursive: true });
  const duplicated = usageLine('msg-sa1', FABLE, 2, 5_000, 0, 0);
  writeFileSync(join(subagentsDir, 'agent-a.jsonl'), duplicated + duplicated + usageLine('msg-sa2', FABLE, 2, 7_000, 0, 0));
  expect(
    'subagents-delta',
    runScript(cwd, '--delta', 'run-none'),
    'прогон (с начала текущей сессии) ~1k out · 1 турн · субагенты 12k out',
  );
}

// (14) --label signs the delta line: «допрос ~Xk out · N турн» after a mark
{
  const { cwd, transcriptDir } = makeProject('label-mark');
  const transcript = join(transcriptDir, `session-labelmark-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-l1', FABLE, 2, 3_000, 10_000, 0));
  expect('label-mark-silent', runScript(cwd, '--mark', 'grill-topic'), '');
  appendFileSync(transcript, usageLine('msg-l2', FABLE, 2, 2_000, 20_000, 0));
  expect('label-delta-after-mark', runScript(cwd, '--delta', 'grill-topic', '--label', 'допрос'), 'допрос ~2k out · 1 турн');
}

// (15) --label signs the degradation base too: «допрос (с начала текущей сессии) …»
{
  const { cwd, transcriptDir } = makeProject('label-nomark');
  writeFileSync(join(transcriptDir, `session-labelnomark-${uniq}.jsonl`), usageLine('msg-n1', FABLE, 2, 4_000, 10_000, 0));
  expect(
    'label-delta-without-mark',
    runScript(cwd, '--delta', 'grill-missing', '--label', 'допрос'),
    'допрос (с начала текущей сессии) ~4k out · 1 турн',
  );
}

// (16) no --label → the historic «прогон» prefix, byte for byte (regression)
{
  const { cwd, transcriptDir } = makeProject('label-absent');
  writeFileSync(join(transcriptDir, `session-labelabsent-${uniq}.jsonl`), usageLine('msg-r1', FABLE, 2, 6_000, 10_000, 0));
  expect('no-label-regression', runScript(cwd, '--delta', 'run-none'), 'прогон (с начала текущей сессии) ~6k out · 1 турн');
}

// (13) v1-schema cache (no schema field) triggers a cold recompute, never a failure
{
  const { cwd, transcriptDir } = makeProject('v1-cache');
  const transcript = join(transcriptDir, `session-v1cache-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-v1', FABLE, 1_000, 500, 2_000, 0));
  writeFileSync(
    join(tmpdir(), `mneme-session-tokens-session-v1cache-${uniq}.jsonl.json`),
    JSON.stringify({ offset: 0, input: 999_000, output: 999_000, cacheRead: 0, cacheCreation: 0, lastUsage: null }),
  );
  expect('v1-cache-recompute', runScript(cwd), 'контекст ≈3k/1M · 0%');
}

// (13b) a v2-schema cache is stale too — the schema bump must recompute it, never trust its sums
{
  const { cwd, transcriptDir } = makeProject('v2-cache');
  const transcript = join(transcriptDir, `session-v2cache-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-v2', FABLE, 1_000, 500, 2_000, 0));
  writeFileSync(
    join(tmpdir(), `mneme-session-tokens-session-v2cache-${uniq}.jsonl.json`),
    JSON.stringify({
      schema: 2,
      offset: 0,
      input: 999_000,
      output: 999_000,
      models: { [FABLE]: { count: 999, lastUsage: { input_tokens: 999_000 } } },
      seenIds: [],
      marks: {},
      subagentFiles: {},
    }),
  );
  expect('v2-cache-recompute', runScript(cwd), 'контекст ≈3k/1M · 0%');
}

// (17) an AMBIGUOUS model with no declaration: the window with NO denominator. claude-opus-5 ships
// in a 200k and a 1M variant and message.model never carries the [1m] suffix — printing 200k here
// is exactly the defect this spec fixes (a false «97%» at 19% of a real 1M window)
{
  const { cwd, transcriptDir } = makeProject('ambiguous');
  writeFileSync(join(transcriptDir, `session-ambiguous-${uniq}.jsonl`), usageLine('msg-am1', OPUS, 2, 500, 190_000, 4_000));
  expect('ambiguous-no-denominator', runScript(cwd), 'контекст ≈194k');
}

// (18) the SAME fixture with the window declared: the denominator and the percent come back, and
// they come from the user's fact rather than from a guess
{
  const { cwd, transcriptDir } = makeProject('declared');
  writeFileSync(join(transcriptDir, `session-declared-${uniq}.jsonl`), usageLine('msg-dw1', OPUS, 2, 500, 190_000, 4_000));
  expect(
    'declared-window',
    runScriptWithDeclaredWindow(`${OPUS}=1000000`, cwd),
    'контекст ≈194k/1M · 19%',
  );
}

// (19) a declaration SMALLER than the observed window is disproved by observation — the guard
// drops it exactly as it drops a stale table row; a declaration is a fact, not an override of facts
{
  const { cwd, transcriptDir } = makeProject('declared-low');
  writeFileSync(join(transcriptDir, `session-declaredlow-${uniq}.jsonl`), usageLine('msg-dl1', OPUS, 2, 500, 190_000, 4_000));
  expect('declared-below-observed', runScriptWithDeclaredWindow(`${OPUS}=100000`, cwd), 'контекст ≈194k');
}

// (20) a CONFIRMED table limit contradicted by an observed window above it: the row is disproved,
// so the denominator goes — a session physically kept working past the limit the table claims
{
  const { cwd, transcriptDir } = makeProject('contradicted');
  writeFileSync(join(transcriptDir, `session-contradicted-${uniq}.jsonl`), usageLine('msg-tc1', SONNET, 2, 300, 210_000, 0));
  expect('table-limit-contradicted', runScript(cwd), 'контекст ≈210k');
}

// (21) a model switch mid-transcript: the majority model (3 records) must NOT set the denominator —
// the tail model does, so the line neither jumps nor freezes on the stopped model's last usage
{
  const { cwd, transcriptDir } = makeProject('model-switch');
  writeFileSync(
    join(transcriptDir, `session-modelswitch-${uniq}.jsonl`),
    usageLine('msg-sw1', FABLE, 2, 1_000, 300_000, 0) +
      usageLine('msg-sw2', FABLE, 2, 1_000, 500_000, 0) +
      usageLine('msg-sw3', FABLE, 2, 1_000, 700_000, 0) +
      usageLine('msg-sw4', SONNET, 2, 300, 100_000, 0),
  );
  expect('model-switch-window', runScript(cwd), 'контекст ≈100k/200k · 50%');
}

// (22) turns across a model switch: a mark taken under one model and a delta read under another
// must stay NON-NEGATIVE — turns count unique records of ANY real model, not of the window model
{
  const { cwd, transcriptDir } = makeProject('turns-switch');
  const transcript = join(transcriptDir, `session-turnsswitch-${uniq}.jsonl`);
  writeFileSync(
    transcript,
    usageLine('msg-ts1', FABLE, 2, 1_000, 10_000, 0) +
      usageLine('msg-ts2', FABLE, 2, 1_000, 20_000, 0) +
      usageLine('msg-ts3', FABLE, 2, 1_000, 30_000, 0),
  );
  expect('turns-switch-mark-silent', runScript(cwd, '--mark', 'run-switch'), '');
  appendFileSync(
    transcript,
    usageLine('msg-ts4', OPUS, 2, 3_000, 40_000, 0) + usageLine('msg-ts5', OPUS, 2, 3_000, 50_000, 0),
  );
  expect('turns-across-model-switch', runScript(cwd, '--delta', 'run-switch'), 'прогон ~6k out · 2 турн');
}

// (23) S1 REFUSE
{
  const { cwd, transcriptDir } = makeProject('agent-opencode');
  writeFileSync(join(transcriptDir, `session-agentopencode-${uniq}.jsonl`), usageLine('msg-oc1', FABLE, 1_000, 500, 3_000, 0));
  expect('opencode-fixture-readable-without-flag', runScript(cwd), 'контекст ≈4k/1M · 0%');
  expect('opencode-refusal', runScript(cwd, '--agent', 'opencode'), 'окно: н/д — OpenCode: расход токенов не читается');
}

// (24) S2 SILENT-COST
{
  const { cwd, transcriptDir } = makeProject('agent-opencode-cost');
  const transcript = join(transcriptDir, `session-agentopencodecost-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-occ1', FABLE, 2, 3_000, 10_000, 0));
  expect('opencode-cost-claude-mark-silent', runScript(cwd, '--mark', 'run-shared'), '');
  appendFileSync(transcript, usageLine('msg-occ2', FABLE, 2, 2_000, 20_000, 0));
  expect('opencode-mark-silent', runScript(cwd, '--agent', 'opencode', '--mark', 'run-shared'), '');
  expect('opencode-delta-silent', runScript(cwd, '--agent', 'opencode', '--delta', 'run-shared'), '');
  expect('opencode-mark-leaves-claude-mark', runScript(cwd, '--delta', 'run-shared'), 'прогон ~2k out · 1 турн');
}

// (25) S3 UNKNOWN-AGENT
{
  const { cwd, transcriptDir } = makeProject('agent-unknown');
  writeFileSync(join(transcriptDir, `session-agentunknown-${uniq}.jsonl`), usageLine('msg-ua1', FABLE, 1_000, 500, 3_000, 0));
  expect('unknown-agent-fixture-readable-without-flag', runScript(cwd), 'контекст ≈4k/1M · 0%');
  expect('unknown-agent-menu-silent', runScript(cwd, '--agent', 'other'), '');
  expect('unknown-agent-delta-silent', runScript(cwd, '--agent', 'other', '--delta', 'run-none'), '');
  expect('nameless-agent-silent', runScript(cwd, '--agent'), '');
}

// (26) TREE-CALLS
{
  const { cwd, transcriptDir } = makeProject('agent-opencode-tree');
  const transcript = join(transcriptDir, `session-agentopencodetree-${uniq}.jsonl`);
  writeFileSync(transcript, usageLine('msg-oct0', FABLE, 1_000, 500, 3_000, 0));
  expect('opencode-tree-fixture-readable-without-flag', runScript(cwd), 'контекст ≈4k/1M · 0%');
  const treeCallForms = [
    ...new Set(
      [...readAdapterTree(ADAPTER_DIRECTORY).values()].flatMap((treeFileText) =>
        [...treeFileText.matchAll(TREE_CALL_FORM)].map((treeCall) => treeCall[1]),
      ),
    ),
  ];
  if (treeCallForms.length === 0) failures.push('opencode-tree-calls: the tree carries no session-tokens call');
  treeCallForms.forEach((treeCallForm, formNumber) => {
    const writtenArguments = treeCallForm.split(' ');
    const runTreeCall = () =>
      runScriptArguments(null, [
        ...writtenArguments.map((argument) => (argument === TREE_PROJECT_ROOT_PLACEHOLDER ? cwd : argument)),
        '--projects-dir',
        fixtureRoot,
      ]);
    if (writtenArguments.includes('--mark')) {
      const markedKey = writtenArguments[writtenArguments.indexOf('--mark') + 1];
      expect(`opencode-tree-claude-mark «${treeCallForm}»`, runScript(cwd, '--mark', markedKey), '');
      appendFileSync(transcript, usageLine(`msg-oct${formNumber + 1}`, FABLE, 2, 2_000, 20_000, 0));
      expect(`opencode-tree-mark-silent «${treeCallForm}»`, runTreeCall(), '');
      expect(`opencode-tree-mark-leaves-claude-mark «${treeCallForm}»`, runScript(cwd, '--delta', markedKey), 'прогон ~2k out · 1 турн');
    } else if (writtenArguments.includes('--delta')) {
      expect(`opencode-tree-delta-silent «${treeCallForm}»`, runTreeCall(), '');
    } else {
      expect(`opencode-tree-refusal «${treeCallForm}»`, runTreeCall(), 'окно: н/д — OpenCode: расход токенов не читается');
    }
  });
}

rmSync(fixtureRoot, { recursive: true, force: true });

const behaviorOnly = process.argv.includes('--behavior');
const REPLICA_SKILLS = ['plan', 'fix', 'migrate', 'setup', 'design', 'grill-agent', 'map', 'diary', 'prompt'];
if (!behaviorOnly) {
  const skillText = (name) => readFileSync(join(repoRoot, 'plugin', 'skills', name, 'SKILL.md'), 'utf8');

  // Shared anchor lines: present in the dev norm AND in every replica, byte-for-byte (the
  // diverged-replica detector, the check-skill-handoff (d) pattern).
  const SHARED_ANCHORS = [
    'scripts/session-tokens.mjs --cwd',
    'контекст ≈574k/1M · 57%',
    'окно: н/д',
  ];

  const dev = skillText('dev');
  if (!dev.includes('### TOKEN-LINE')) {
    failures.push('dev: the TOKEN-LINE norm section (### TOKEN-LINE) is missing from OUTPUT-GRAMMAR');
  }
  if (!/^- TOKEN-LINE — /m.test(dev)) {
    failures.push('dev: the TOKEN-LINE bullet is missing from the Rules section');
  }
  for (const anchor of SHARED_ANCHORS) {
    if (!dev.includes(anchor)) failures.push(`dev: norm anchor line "${anchor}" is missing`);
  }

  // RUN-COST norm: the mark/delta modes belong to the BEARERS registry — every bearer must
  // carry its own replica (section + literal call anchors), and only bearers may mention the
  // modes at all (the guard below).
  const RUN_COST_BEARERS = ['dev', 'grill-agent', 'map'];
  if (!dev.includes('### RUN-COST')) {
    failures.push('dev: the RUN-COST norm section (### RUN-COST) is missing');
  }
  if (!/^- RUN-COST — /m.test(dev)) {
    failures.push('dev: the RUN-COST bullet is missing from the Rules section');
  }
  if (!dev.includes('RUN_COST_BEARERS')) {
    failures.push('dev: the norm does not name the RUN_COST_BEARERS registry');
  }
  if (!dev.includes(`\`${RUN_COST_BEARERS.join(', ')}\``)) {
    failures.push(`dev: the norm's registry line does not list the bearers as «${RUN_COST_BEARERS.join(', ')}»`);
  }
  const RUN_COST_ANCHORS = {
    dev: [
      '--mark <run_id>',
      '--delta <run_id>',
      'прогон ~46k out · 31 турн · субагенты 12k out',
      'прогон (с начала текущей сессии)',
    ],
    'grill-agent': [
      '--mark grill-',
      '--delta grill-',
      '--label допрос',
      'раундов N · failed K',
      'допрос (с начала текущей сессии)',
    ],
    map: ['--mark map-', '--delta map-', '--label карта', 'карта (с начала текущей сессии)'],
  };
  for (const bearer of RUN_COST_BEARERS) {
    const text = skillText(bearer);
    if (!text.includes('### RUN-COST')) {
      failures.push(`${bearer}: bearer without its own ### RUN-COST replica section`);
    }
    for (const anchor of RUN_COST_ANCHORS[bearer]) {
      if (!text.includes(anchor)) failures.push(`${bearer}: RUN-COST anchor "${anchor}" is missing`);
    }
  }

  // The mark call is embedded in the dossier PROCEDURE itself, not only in the norm section
  // below it — an agent walking the numbered step list must meet the call in place (the
  // first-live-run finding: order stated in prose three times is still absent from the list).
  {
    // Heading match is LINE-ANCHORED: a backticked inline mention of the section name in
    // Permissions must not become the slice start (the retire/RETIRED word-boundary lesson).
    const ga = skillText('grill-agent');
    const heading = ga.match(/^### DOSSIER-ROUND.*$/m);
    const dossierStart = heading === null ? -1 : heading.index;
    const nextHeading = dossierStart === -1 ? null : /^### /m.exec(ga.slice(dossierStart + heading[0].length));
    const dossierEnd = nextHeading === null ? undefined : dossierStart + heading[0].length + nextHeading.index;
    const dossier = dossierStart === -1 ? '' : ga.slice(dossierStart, dossierEnd);
    if (!dossier.includes('--mark grill-')) {
      failures.push('grill-agent: the DOSSIER-ROUND step list does not carry the --mark call — mark-before-dossier lives only in prose');
    }
  }

  for (const name of REPLICA_SKILLS) {
    const text = skillText(name);
    if (!text.includes('TOKEN-LINE — compact replica')) {
      failures.push(`${name}: the TOKEN-LINE compact replica is missing`);
      continue;
    }
    for (const anchor of SHARED_ANCHORS) {
      if (!text.includes(anchor)) failures.push(`${name}: replica anchor line "${anchor}" diverged or is missing`);
    }
    const frontmatter = text.slice(0, text.indexOf('\n---', 3));
    if (!/allowed-tools:.*\bBash\b/.test(frontmatter)) {
      failures.push(`${name}: allowed-tools frontmatter carries no Bash — the replica's call is mechanically impossible`);
    }
    const permissionsStart = text.indexOf('## Permissions');
    const permissions = permissionsStart === -1 ? '' : text.slice(permissionsStart, text.indexOf('\n## ', permissionsStart + 1));
    if (permissionsStart === -1) {
      failures.push(`${name}: no ## Permissions section found`);
    } else if (!permissions.includes('session-tokens')) {
      failures.push(`${name}: Permissions carries no session-tokens carve-out — the grant lives in prose AND frontmatter, both`);
    }
  }

  // Negation guard (the check-skill-handoff (e)/(g) pattern): a replica must not weaken
  // fail-open. Word-boundary matching where morphology could false-positive (\b lesson).
  const WEAKENERS = [
    { pattern: /задержать меню|задерживает меню|может задержать/i, label: 'menu-delay wording' },
    { pattern: /троттлинг|\bthrottl/i, label: 'throttling wording' },
    { pattern: /TOKEN-LINE (опционал|optional)/i, label: 'optional-TOKEN-LINE wording' },
  ];
  for (const name of ['dev', ...REPLICA_SKILLS]) {
    const text = skillText(name);
    for (const { pattern, label } of WEAKENERS) {
      const match = text.match(pattern);
      if (match) failures.push(`${name}: negation guard — fail-open-weakening ${label} ("${match[0]}")`);
    }
  }

  // Retired-format guard: the old two-figure sample («≈Xk в окне · сессия Yk in / Zk out»)
  // must be GONE from the runtime corpus — it was the defect's carrier (a cumulative figure
  // with no decision question next to the window figure provoked misreading).
  for (const name of ['dev', ...REPLICA_SKILLS]) {
    const match = skillText(name).match(/в окне · сессия|сессия \d+k in \/ \d+k out/);
    if (match) failures.push(`${name}: retired two-figure format sample still present ("${match[0]}")`);
  }

  // RUN-COST stays with the bearers: a mark/delta mention in a NON-bearer menu skill is dead
  // text AND breaks the «read-only session-tokens call» carve-out truth (--mark writes the
  // cache). Bearers are exempt — their replicas are anchor-checked above instead.
  for (const name of REPLICA_SKILLS.filter((skill) => !RUN_COST_BEARERS.includes(skill))) {
    const match = skillText(name).match(/--mark|--delta|RUN-COST/);
    if (match) failures.push(`${name}: RUN-COST mention outside the bearers registry ("${match[0]}")`);
  }
}

if (failures.length > 0) {
  console.error('check-session-tokens FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`check-session-tokens OK (behavior: 27 cases${behaviorOnly ? '' : `, anchors: norm + RUN-COST bearers + ${REPLICA_SKILLS.length} replicas + carve-outs + negation guards`})`);
