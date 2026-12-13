#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN_FILE = join(REPOSITORY_ROOT, 'opencode', 'plugin.js');
const ROOT_SESSION = 'ses_root';

const HOST_STAND_IN_SOURCE = `import { pathToFileURL } from 'node:url';

const [pluginFile, projectDirectory, designedFile] = process.argv.slice(2);
const pluginModule = await import(pathToFileURL(pluginFile).href);
const client = { session: { get: async ({ path }) => ({ data: { id: path.id } }) } };
const hooks = await pluginModule.default.server({ directory: projectDirectory, worktree: projectDirectory, client });
await hooks['tool.execute.after']({ tool: 'write', sessionID: '${ROOT_SESSION}', args: { filePath: designedFile } }, { output: '' });
await hooks['chat.message']({ sessionID: '${ROOT_SESSION}' }, { message: {}, parts: [] });
`;

const temporaryRoot = realpathSync(mkdtempSync(join(tmpdir(), 'mneme-opencode-corpus-guard-')));
const cloneDirectory = join(temporaryRoot, 'clone');
const clonedPluginFile = join(cloneDirectory, 'opencode', 'plugin.js');
const fakeLauncherFile = join(cloneDirectory, 'plugin', 'bin', 'launch.sh');
const launcherLog = join(temporaryRoot, 'launcher.log');
const homeWithoutCorpus = join(temporaryRoot, 'home');
const projectDirectory = join(temporaryRoot, 'project');
const designedFile = join(projectDirectory, 'design', 'app.css');
const pathWithoutNode = join(temporaryRoot, 'empty');
const hostStandInFile = join(temporaryRoot, 'host-stand-in.mjs');

function hostExitCode() {
  return new Promise((resolveExitCode, rejectHost) => {
    const host = spawn(process.execPath, [hostStandInFile, clonedPluginFile, projectDirectory, designedFile], {
      cwd: pathWithoutNode,
      env: { HOME: homeWithoutCorpus, PATH: pathWithoutNode, TMPDIR: temporaryRoot },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    host.on('error', rejectHost);
    host.on('close', resolveExitCode);
  });
}

let failure;
try {
  for (const directory of [dirname(clonedPluginFile), dirname(fakeLauncherFile), homeWithoutCorpus, dirname(designedFile), pathWithoutNode]) {
    mkdirSync(directory, { recursive: true });
  }
  copyFileSync(PLUGIN_FILE, clonedPluginFile);
  writeFileSync(fakeLauncherFile, `#!/bin/sh\nprintf '%s\\n' "$*" >>'${launcherLog}'\n`);
  chmodSync(fakeLauncherFile, 0o755);
  writeFileSync(hostStandInFile, HOST_STAND_IN_SOURCE);

  const exitCode = await hostExitCode();
  const launcherCalls = existsSync(launcherLog) ? readFileSync(launcherLog, 'utf8').split('\n').filter((line) => line !== '') : [];
  if (exitCode !== 0) failure = `the host stand-in ended with ${exitCode}`;
  else if (launcherCalls.length > 0) {
    failure = `a home without .mneme on a machine without node: after an edit inside design/ a root session message called the launcher ${JSON.stringify(launcherCalls)}, expected no call`;
  }
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

if (failure !== undefined) {
  console.error(`OpenCode corpus guard check FAILED: ${failure}`);
  process.exit(1);
}
console.log('OpenCode corpus guard check passed: without a corpus the no-node notice does not let the launcher run.');
