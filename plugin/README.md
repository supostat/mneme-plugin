# mneme plugin bundle

Distribution half of a two-repo setup. This repo holds only hand-written
packaging — manifests, skills, hooks, the launcher; the mneme **code** repo
holds the source and drops the compiled server binary into `plugin/bin/`,
where it stays gitignored and is never committed. User-facing install,
update and troubleshooting docs live in the repo-root `README.md`.

## Bundle layout

```
plugin/                # ← the installable bundle; the marketplace source points here
  .claude-plugin/
    plugin.json        # MCP server declaration: command → bin/launch.sh
  skills/              # /mneme:prompt, /mneme:setup, /mneme:grill, /mneme:grill-agent, /mneme:arch, /mneme:plan, /mneme:design, /mneme:design-server, /mneme:fix, /mneme:migrate, /mneme:dev, /mneme:resume, /mneme:map, /mneme:diary
  hooks/
    hooks.json         # SessionStart → launch.sh --warm (cache pre-warm) + session-orient.sh (orientation line); UserPromptSubmit → diary-due.sh (diary line); PostToolUse (Edit|Write|MultiEdit) and Stop → design-lint-hook.sh (design advisory)
  scripts/             # hook wrappers, design-lint and the design checkers, project-graph.mjs, session-tokens.mjs, design-server.sh — run by hooks and skills
  commands/            # reserved, empty
  bin/
    launch.sh          # POSIX sh launcher: local dev build → cached pinned release
    release.json       # machine-generated release pin (appears with the first engine release)
    mneme              # compiled server — generated, gitignored, NOT in git
```

Repo internals (`docs`, `site`, root `scripts/`, `CLAUDE.md`, dot-directories)
stay outside `plugin/`, so the marketplace source `./plugin` bundles only what
an install needs.

## How the server starts

`plugin.json` points at `${CLAUDE_PLUGIN_ROOT}/bin/launch.sh`, never at the raw
binary — an install from GitHub carries no binary at all. The launcher prefers
a local dev build (`bin/mneme` next to it, present after a local build or
`npm run reinstall`); otherwise it resolves the platform target, reads the
machine-generated `bin/release.json` pin, and serves the engine from
`~/.mneme/bin/<engine_version>/`, downloading it from the pinned GitHub Release
on a cache miss — SHA256 is verified **before** `chmod +x`, installs are atomic
`mv`. `launch.sh --warm` walks the same path but never execs; the SessionStart
hook uses it to pre-fill the cache. Any other arguments are forwarded to the
binary as they are. Every failure is a named stderr line.

A second SessionStart command prints the orientation line: guarded by a
corpus manifest, `$HOME/.mneme/*/manifest.json`, so a machine without a mneme
corpus spawns nothing — the engine cache `$HOME/.mneme/bin` alone does not
count — `scripts/session-orient.sh` runs `launch.sh survey --brief` and wraps
the engine's one-line survey of the current branch — byte for byte — into
`additionalContext` (for the agent) and `systemMessage` (for you). No
unfinished run on this branch, a detached HEAD, no corpus, no pin or any other
failure means silence: empty stdout, exit 0, the session never waits.

A UserPromptSubmit command, behind the same guard, runs `scripts/diary-due.sh`
→ `launch.sh diary --brief` on every prompt and hands the engine's diary line
— the branch's last finished run that has no diary entry yet, and the memory
gaps left open since the session's last note — to the agent as
`additionalContext` only. Nothing is shown to you: the line is a cue for the
agent to offer `/mneme:diary` at a natural pause, and what you see is the agent
acting on it. Nothing to note, an engine without the subcommand, no corpus, no
pin or any other failure means silence: empty stdout, exit 0, the prompt never
waits.

PostToolUse (after Edit, Write or MultiEdit) and Stop run
`scripts/design-lint-hook.sh`, and through it `design-lint.mjs --hook`, only
in a project that has a `design/`
directory. The findings reach the agent as `additionalContext` — an advisory,
never a block — and a finding already shown in the session is not repeated.
Without node on PATH the hook prints a one-time `systemMessage` instead,
remembered by the marker `$HOME/.mneme/design-lint-no-node`.

## Versioning

The `version` field in `plugin.json` is maintained by automation: the
release-sync workflow patch-bumps it on every engine release, and CI
auto-bumps it when `plugin/` changes land on main without a manual bump.
The pin's `plugin_version` must equal `plugin.json`'s version —
`validate-manifests` enforces the pair, and
`scripts/generate-release-pin.mjs --restamp` repairs a drift.

## Verifying

`npm test` at the repo root runs the whole dependency-free gate chain, listed
step by step in `scripts/run-gates.mjs` and stopped at the first red step:
manifest validation, skill-name rules, release-pin rules, workflow structure,
README invariants, the launcher's fourteen mocked scenarios and the orientation
hook's and the diary hook's guard, JSON and real-launcher chain. During local
iteration `npm run reinstall` re-copies the working tree into the installed
plugin; `/reload-plugins` picks it up in-session.

Landing: site/ → GitHub Pages — `site/index.html` is the self-contained product
landing page (with `site/og.svg` and its raster card `site/og.png` alongside);
it stays outside the plugin bundle and is published to
<https://supostat.github.io/mneme-plugin/> by `.github/workflows/pages.yml`.
