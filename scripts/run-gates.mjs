#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const GATE_STEPS = Object.freeze([
  'node scripts/validate-manifests.mjs',
  'node scripts/check-skill-names.mjs',
  'node scripts/check-skill-handoff.mjs',
  'node scripts/check-contract-snapshots.mjs',
  'node scripts/check-prove-guard-mutations.mjs',
  'node scripts/check-snapshot-guard.mjs',
  'node scripts/check-anchor-rules.mjs',
  'node scripts/check-used-notes.mjs',
  'node scripts/check-design-checker.mjs',
  'node scripts/check-design-lint.mjs',
  'node scripts/check-design-contrast.mjs',
  'node scripts/check-orient-hook.mjs',
  'node scripts/check-diary-hook.mjs',
  'node scripts/check-opencode-adapter.mjs',
  'node scripts/check-opencode-plugin.mjs',
  'node scripts/check-opencode-corpus-guard.mjs',
  'node scripts/check-run-opencode-guards.mjs',
  'sh scripts/run-opencode-guards.sh',
  'node scripts/check-session-tokens.mjs',
  'node scripts/check-map.mjs',
  'node scripts/check-map-handoff-flow.mjs',
  'node scripts/check-release-pin.mjs',
  'node scripts/check-manifest-bundles.mjs',
  'node scripts/check-auto-bump.mjs',
  'node scripts/check-figura-theme.mjs',
  'node scripts/check-figura-browser.mjs',
  'node scripts/check-figura-render.mjs',
  'node scripts/check-figura-checks.mjs',
  'node scripts/check-figura-pdf.mjs',
  'node scripts/check-figura-erd.mjs',
  'node scripts/check-figura-erd-sources.mjs',
  'node scripts/check-figura-skill.mjs',
  'node scripts/check-figura-wire.mjs',
  'node scripts/check-workflows.mjs',
  'node scripts/check-readme.mjs',
  'node scripts/check-skill-roster.mjs',
  'node scripts/check-landing.mjs',
  'sh scripts/check-launcher.sh',
  'sh scripts/check-figura-launcher.sh',
  'sh scripts/check-figura-entry.sh',
  'sh scripts/check-design-server.sh',
]);

const modulePath = fileURLToPath(import.meta.url);
const repositoryRoot = resolve(dirname(modulePath), '..');
const invokedAsScript = process.argv[1] !== undefined && realpathSync(process.argv[1]) === modulePath;

function runChain() {
  for (const step of GATE_STEPS) {
    console.log(`run-gates: ${step}`);
    const result = spawnSync('sh', ['-c', step], { cwd: repositoryRoot, stdio: 'inherit' });
    if (result.status !== 0) {
      console.error(`run-gates: stopped at «${step}» (exit ${result.status ?? result.signal})`);
      process.exit(result.status ?? 1);
    }
  }
  console.log(`run-gates: all ${GATE_STEPS.length} steps green`);
}

if (invokedAsScript) runChain();
