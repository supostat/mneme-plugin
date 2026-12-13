const runner = 'scripts/run-opencode-guards.sh';

export const guard = ['node', 'scripts/check-run-opencode-guards.mjs'];

export const mutations = [
  {
    label: 'the runner fails where opencode is missing',
    file: runner,
    find: "  echo 'run-opencode-guards: пропущено — opencode не найден на PATH'\n  exit 0",
    replace: "  echo 'run-opencode-guards: пропущено — opencode не найден на PATH'\n  exit 1",
    expect: 'SKIP without opencode: exitCode is 1, expected 0',
  },
  {
    label: 'the runner skips even with opencode on PATH',
    file: runner,
    find: 'if ! command -v opencode >/dev/null 2>&1; then',
    replace: 'if true; then',
    expect: 'RUN-BOTH with opencode: ranGuards is []',
  },
  {
    label: 'the runner drops the live guard',
    file: runner,
    find: 'node "$scripts_dir/check-opencode-live.mjs"',
    replace: 'true',
    expect: 'RUN-BOTH with opencode: ranGuards is ["check-opencode-contract"]',
  },
  {
    label: 'the runner goes on after a failing guard',
    file: runner,
    find: 'set -eu',
    replace: 'set -u',
    expect: 'FIRST-FAIL-STOPS: exitCode is 0, expected 1',
  },
  {
    label: 'npm test stops running the runner',
    file: 'package.json',
    find: ' && sh scripts/run-opencode-guards.sh',
    replace: '',
    expect: 'WIRED: npm test does not run «sh scripts/run-opencode-guards.sh»',
  },
];
