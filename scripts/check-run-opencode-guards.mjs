#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GATE_STEPS } from './run-gates.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RUNNER_NAME = 'run-opencode-guards.sh';
const RUNNER_FILE = join(repoRoot, 'scripts', RUNNER_NAME);
const NPM_TEST_STEP = `sh scripts/${RUNNER_NAME}`;
const NPM_TEST_COMMAND = 'node scripts/run-gates.mjs';
const SKIP_LINE = 'run-opencode-guards: пропущено — opencode не найден на PATH';
const GUARD_NAMES = ['check-opencode-contract', 'check-opencode-live'];
const SYSTEM_PATH = '/usr/bin:/bin';

const temporaryRoot = mkdtempSync(join(tmpdir(), 'mneme-run-opencode-guards-'));
const nodeDirectory = join(temporaryRoot, 'node-bin');
const opencodeDirectory = join(temporaryRoot, 'opencode-bin');
mkdirSync(nodeDirectory);
mkdirSync(opencodeDirectory);
symlinkSync(process.execPath, join(nodeDirectory, 'node'));
writeFileSync(join(opencodeDirectory, 'opencode'), '#!/bin/sh\nexit 0\n');
chmodSync(join(opencodeDirectory, 'opencode'), 0o755);

const fakeGuardSource = (guardName) => `import { appendFileSync } from 'node:fs';
appendFileSync(process.env.GUARD_TRACE, '${guardName}\\n');
console.log('${guardName} ran');
process.exit(process.env.FAILING_GUARD === '${guardName}' ? 1 : 0);
`;

let caseCount = 0;
function runRunner({ opencodeOnPath, failingGuard = '' }) {
  caseCount += 1;
  const caseDirectory = join(temporaryRoot, `case-${caseCount}`);
  const scriptsDirectory = join(caseDirectory, 'scripts');
  mkdirSync(scriptsDirectory, { recursive: true });
  copyFileSync(RUNNER_FILE, join(scriptsDirectory, RUNNER_NAME));
  for (const guardName of GUARD_NAMES) writeFileSync(join(scriptsDirectory, `${guardName}.mjs`), fakeGuardSource(guardName));
  const traceFile = join(caseDirectory, 'trace');
  const searchPath = [nodeDirectory, ...(opencodeOnPath ? [opencodeDirectory] : []), SYSTEM_PATH].join(':');
  const finished = spawnSync('/bin/sh', [join(scriptsDirectory, RUNNER_NAME)], {
    cwd: caseDirectory,
    encoding: 'utf8',
    env: { PATH: searchPath, GUARD_TRACE: traceFile, FAILING_GUARD: failingGuard },
  });
  const ranGuards = existsSync(traceFile) ? readFileSync(traceFile, 'utf8').trim().split('\n') : [];
  return { exitCode: finished.status, printed: finished.stdout.trim(), ranGuards };
}

const failures = [];
const expectRun = (caseName, observed, expected) => {
  for (const [field, expectedValue] of Object.entries(expected)) {
    const observedValue = JSON.stringify(observed[field]);
    if (observedValue !== JSON.stringify(expectedValue)) {
      failures.push(`${caseName}: ${field} is ${observedValue}, expected ${JSON.stringify(expectedValue)}`);
    }
  }
};

try {
  expectRun('SKIP without opencode', runRunner({ opencodeOnPath: false }), { exitCode: 0, printed: SKIP_LINE, ranGuards: [] });
  expectRun('RUN-BOTH with opencode', runRunner({ opencodeOnPath: true }), { exitCode: 0, ranGuards: GUARD_NAMES });
  expectRun('FIRST-FAIL-STOPS', runRunner({ opencodeOnPath: true, failingGuard: GUARD_NAMES[0] }), {
    exitCode: 1,
    ranGuards: [GUARD_NAMES[0]],
  });
  expectRun('SECOND-FAIL-FAILS', runRunner({ opencodeOnPath: true, failingGuard: GUARD_NAMES[1] }), {
    exitCode: 1,
    ranGuards: GUARD_NAMES,
  });
  const npmTest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).scripts.test;
  if (npmTest !== NPM_TEST_COMMAND) {
    failures.push(`WIRED: npm test runs «${npmTest}», not «${NPM_TEST_COMMAND}», so the gate chain that holds the OpenCode guards is not what npm test runs`);
  }
  if (!GATE_STEPS.includes(NPM_TEST_STEP)) {
    failures.push(`WIRED: npm test does not run «${NPM_TEST_STEP}», so the OpenCode guards would go stale unnoticed`);
  }
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('check-run-opencode-guards FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `check-run-opencode-guards OK: ${caseCount} runs — skipped without opencode, both guards run with it, the first failure stops the run and fails it, and npm test runs the runner.`,
);
