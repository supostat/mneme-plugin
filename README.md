<div align="center">

# mneme

**Your agent forgets. The canon doesn't.**

Persistent cross-project memory and a phase-workflow engine for Claude Code —
human-gated, local-first, event-sourced. Installed as a plugin.

[![ci](https://github.com/supostat/mneme-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/supostat/mneme-plugin/actions/workflows/ci.yml)
[![pages](https://github.com/supostat/mneme-plugin/actions/workflows/pages.yml/badge.svg)](https://github.com/supostat/mneme-plugin/actions/workflows/pages.yml)
[![release](https://img.shields.io/github/v/tag/supostat/mneme-plugin?label=release&color=b8860b)](https://github.com/supostat/mneme-plugin/tags)

**[→ See it in action: supostat.github.io/mneme-plugin](https://supostat.github.io/mneme-plugin/)**

</div>

---

## What is mneme

Two halves, one MCP server:

- **Memory** — `remember` / `recall` over a file-based note corpus. Nothing is
  ever auto-published: every note passes a **human staging gate** before it can
  surface in recall. Notes anchor to real files in your repos, and recall
  ranks by those anchors — memory that answers where you actually work.
- **Workflow engine** — phases with dependencies, machine-run `done-when`
  gates, bounded retries and an append-only event log. The engine issues
  directives; the agent executes them; the harvest of every phase flows back
  into memory — through the same human gate.

## Why not CLAUDE.md, or the built-in memory

There are already several ways for an agent to remember things, and each answers
a different question than mneme does.

**`CLAUDE.md` holds what you decide to write down.** It is the right home for
conventions, commands and architecture notes — instructions that change rarely
and that you author deliberately. It does not accumulate: nothing you learn
mid-session ends up there unless you stop and write it. mneme does not replace
it — the `/mneme:setup` skill inserts a criteria block into yours.

**Built-in auto memory writes notes on its own.** That is the convenience and
the problem: the thing summarising your session is a language model, and a
compressor that paraphrases will occasionally record a discarded idea as a
decision, or invert the reason behind a choice. The result reads authoritative
and arrives at the top of your next session, where the agent trusts it more
than it should. You did not approve it, and you will not notice until it argues
for the wrong thing.

**Auto Dream consolidates that memory while you are away.** As Anthropic
documents it at the time of writing (September 2026), a background agent runs
between sessions: it merges duplicate notes, turns relative dates into absolute
ones, drops notes about files that no longer exist — and when two notes
disagree, deletes the one it judges outdated. The judge is a model, the
deletion is silent, and nothing keeps the losing version: no queue to review,
no history to read back. mneme takes the opposite bet, below: a note is never
deleted on a model's opinion — a replacement passes the same gate as the note it
replaces and the old file stays as history, and staleness is measured against
git, not guessed.

**Auto-capture memory servers scale that same bet.** They add embeddings and a
larger store, but the write path stays automatic: the agent decides what is
worth remembering, and the corpus grows with paraphrase nobody reviewed.

**mneme moves the gate.** The agent proposes; nothing enters the corpus until
you accept it. A staged note shows its type, its body and its anchors before
you decide — accept, reject or supersede it — and `staging_resolve` is the
only way in. What you accept is what recall can ever surface — the corpus is
a record of decisions you signed, not of what a summariser thought you meant.

Three consequences follow from that one design choice:

- **Retrieval is auditable.** Every recall logs its candidates and scores to an
  append-only event log, so you can replay offline why a note surfaced and
  another did not. Ranking you cannot inspect is ranking you cannot fix.
- **Knowledge rots visibly.** Notes anchor to real files. When an anchor is
  deleted or drifts from HEAD, the note sinks in ranking instead of quietly
  outliving the code it described — and the staging list warns you before you
  accept an anchor git does not track.
- **Nothing is injected raw.** Note bodies are sanitised on the way in *and* on
  the way into a bundle, fail-closed. Stored text that reaches a model is text
  a human accepted and the server re-checked.

**When you do not need mneme:** short, well-scoped work where pointing the agent
at the right files is enough, or a project whose conventions fit in a
`CLAUDE.md` you keep tidy. Memory layers earn their keep on long, exploratory
work — where the expensive knowledge is the dead ends, the rejected options and
the reasons, and where re-deriving them costs more than curating them.

**And memory is only half of it.** The other half is the engine: phases with
dependencies, machine-run gates, an append-only run log and resume across
sessions. Memory is delivered as a pipeline step — the bundle arrives before a
phase starts, the harvest is staged when it closes — so recall is not a habit
the agent has to remember to practise. That loop is the part `CLAUDE.md` and a
memory store cannot assemble between them.

## Key features

- **Human-gated, on the record** — the agent proposes each note with a reason;
  you accept, reject or supersede it, and every accepted note, replacement and
  retirement is a commit in the corpus's own git history. Nothing is deleted and
  nothing enters recall unsigned. On our corpora (2026-09-03) the human sided
  with the agent's recommendation in 520 of 522 decisions and still rejected 26
  notes and superseded 19; a sitting took about ten seconds at the median,
  because what gets read is the queue — type, essence, anchors and the reason
  behind the recommendation. The gate earns its keep as a veto and a record, not
  as a refusal count. Run `stats` on your corpus to see your own numbers.
- **Consolidation with a gate** — the corpus is tidied the same way it is
  written: by proposal and decision, never by deletion. A near-duplicate is
  offered as a replacement at intake with its similarity shown; a superseded
  note leaves recall the moment its replacement is accepted, and its file stays
  as history; a dead anchor is traced through git renames by `anchor_sweep` and
  re-anchored, retagged or retired by your digit — the note stays on disk,
  flagged, not erased. By 2026-09-03 the gate had resolved 45 retag, 50
  re-anchor and 2 retire requests across our corpora, and 19 notes had been
  superseded; `stats` prints the same counters for yours.
- **Local-first** — the corpus lives in `~/.mneme/`, embeddings come from your
  local Ollama; nothing leaves the machine; the optional judge is the one
  exception, and you enable it yourself.
- **Event-sourced** — runs are rebuilt from an append-only JSONL log; a new
  session resumes exactly where the last one stopped.
- **Machine-verified phases** — `done-when` gates are real commands run by the
  engine, not checkbox prose.
- **Thirteen bundled skills** — `/mneme:prompt`, `/mneme:setup`, `/mneme:grill`,
  `/mneme:grill-agent`, `/mneme:arch`, `/mneme:plan`, `/mneme:design`, `/mneme:fix`,
  `/mneme:migrate`, `/mneme:dev`, `/mneme:resume`, `/mneme:map`, `/mneme:diary`: a
  composer the agent invokes on its own to turn your words into the right command
  in that command's form, a one-run onboarding checkup as the entry, then raw idea
  → interrogated protocol (asked of you, or of a code-grounded respondent) → spec
  → UI etalons where a page is involved → phases → gated execution, a diagnosis
  entry for bugs whose gate is the regression test, a project map of domains and
  flows that narrows every recall, and a diary that turns a finished run or this session's memory gaps
  into staged notes. `/mneme:design` has one optional companion,
  `/mneme:design-server` — a launcher for the Melete design server,
  infrastructure of that verb rather than a fourteenth verb of its own.

## Quick start

**Prerequisites:** Claude Code (CLI, desktop or IDE extension) on macOS or
Linux, arm64/x64, `curl` available. That is all — recall works out of the box
in full-text (FTS) mode. Vector recall is an optional upgrade: run
**[Ollama](https://ollama.com)** locally, or point `.mneme.json` at any
OpenAI-compatible embedding endpoint; `/mneme:setup` offers the switch.

**Design server (optional):** only for `/mneme:design-server`, which brings the
Melete design server up for the current project and hands back its chat URL.
It needs `bun` on `PATH` (Melete pins the version it expects in its own
`.bun-version`) and a local Melete checkout: pass the path once, as
`/mneme:design-server start <path-to-checkout>`, and the launcher remembers it
for every later start. Nothing else in mneme depends on either.

From any Claude Code session:

```
claude plugin marketplace add supostat/mneme-plugin
claude plugin install mneme@mneme-marketplace
```

Verify with `/mcp`: the `mneme` server should list its tools (`remember`,
`recall`, `staging_list`, `staging_resolve`, `stats`, `workflow_start`,
`workflow_step`).

Then, inside your project, run `/mneme:setup` — a one-time checkup that
diagnoses the wiring, offers digit-gated fixes and walks your first note
through the staging gate.

Update later with `/plugin update` — every engine release bumps the plugin
version automatically, so updates are always visible.

## How the server starts

The plugin ships no binary. A small POSIX-sh launcher downloads the pinned
engine build for your platform from this repo's GitHub Releases into
`~/.mneme/bin/`, verifies its SHA256 against the committed release pin
**before** making it executable, and reuses the cache afterwards; a
SessionStart hook pre-warms the cache so the first real start does not wait.
Bundle internals: [plugin/README.md](plugin/README.md).

## Troubleshooting

The launcher never fails silently: every failure is a named line on stderr,
and `/mcp` shows the server as failed with that message.

| Error line | Meaning | What to do |
| --- | --- | --- |
| `no local build and no release pin` | Installed from GitHub before the engine published its first release — there is nothing to download yet. | Wait for the first engine release, then `/plugin update`. |
| `download failed (no network or missing release asset)` | No connectivity, or the pinned release asset is unavailable. | Check the network and retry; the cache fills on the next start. |
| `checksum mismatch` | The downloaded binary does not match the pinned SHA256. The file is deleted and **nothing is installed or executed**. | Retry; if it persists, the release is corrupt — open an issue. |
| `unsupported platform` / `unsupported architecture` | Not macOS/Linux on arm64/x64. | These four targets are the supported set. |

If the server is up but `recall` answers in degraded mode, that is legitimate:
full-text search works without an embedder. Run `/mneme:setup` for the full
checkup — it names the mode and offers the vector upgrade (Ollama or an
OpenAI-compatible endpoint) without pushing it.

If the context line above a menu prints without a percentage — `контекст ≈194k`
instead of `контекст ≈194k/1M · 19%` — that is honest degradation, not a fault.
The denominator is a fact or it is absent: it drops either because the model
ships in several context-window sizes the transcript cannot tell apart
(`claude-opus-5` exists as a 200k and a 1M variant, and the `[1m]` suffix never
reaches the transcript), or because the table's limit was disproved by a window
observed above it. Declare the real window once to get the percentage back, in
`~/.claude/settings.json`:

```json
"env": { "MNEME_CONTEXT_WINDOW": "claude-opus-5=1000000" }
```

Several models are comma-separated and names must match exactly. A declaration
is still checked against observation — one smaller than a window actually seen
is dropped. The reverse is not detectable: declare 1M and then switch to a 200k
model, and the percentage will understate how full the context is.

The dedup judge is optional and off until you give it a key. It reads each
staged note against its nearest accepted neighbour and may recommend replacing
that older note: the staging card then carries a judge line under the
similarity line, and the replacement stays your digit. The key goes into
`MNEME_JUDGE_API_KEY` in the same `env` block of the user-level
`~/.claude/settings.json` — never the project's `.claude/settings.json`, which
may be committed:

```json
"env": { "MNEME_JUDGE_API_KEY": "<your provider key>" }
```

With the key set, the body of every staged note and of its nearest neighbour
is sent to the judge's provider, and so is every note a corpus adopt merges,
in every repository on this machine; setting the key is that consent. The
default gateway is TypeSafe; put `judge { base_url, model }` in `.mneme.json`
only for another gateway, such as OpenRouter. The engine refuses
`judge.api_key` in that file. `/mneme:setup` explains the switch and offers
the config without ever asking for the key. Restart Claude Code after adding
it: the engine reads its environment when it starts.

## OpenCode

mneme also runs in [OpenCode](https://opencode.ai) 1.19.x, through its plugin
API v1. There is no package to install: the adapter is the `opencode/`
directory of a clone of this repository. Keep the clone whole — the adapter
starts the launcher and the scripts of the `plugin/` bundle next to it.

```
git clone https://github.com/supostat/mneme-plugin
```

Add one line to the `opencode.json` of your project, with the absolute path of
the clone:

```json
{
  "plugin": ["/absolute/path/to/mneme-plugin/opencode/plugin.js"]
}
```

Verify with `opencode mcp list`: the `mneme` server should show as connected.
The plugin registers the server, the commands and the skills itself, so
nothing else goes into the config.

Every mneme verb is a slash command named `/mneme-<name>` — `/mneme-setup`,
`/mneme-plan`, `/mneme-dev` and the rest, a hyphen where Claude Code writes a
colon. `mneme-diary` and `mneme-prompt` are also skills the model may load on
its own, as in Claude Code.

The context line above a menu is not read in OpenCode: where Claude Code
shows a figure, it prints `окно: н/д — OpenCode: расход токенов не читается`.

## figura

figura is the second plugin of this marketplace. It builds technical A4 PDF
documents from one HTML source: text, tables, callouts, code and diagrams in
D2 of six types (architecture, sequence, mapping, ERD, flowchart and state),
all in one theme for the page and the diagrams. Every build checks each
diagram against the page and renders a preview of every page, so Claude looks
at the pages before it hands over the PDF.

**Prerequisites:** Node.js 22 or newer, Chromium 131 or newer (Google Chrome
qualifies) and poppler for the page previews; `psql` only for an ERD read
from a live PostgreSQL. d2 downloads itself on first use into `~/.figura/bin/`,
pinned and checked against its SHA256.

From any Claude Code session:

```
claude plugin marketplace add supostat/mneme-plugin
claude plugin install figura@mneme-marketplace
```

Ask for a PDF, a document, a spec with flowcharts or sequence diagrams, or an
ERD, or call `/figura:document` directly: Claude writes the source, builds it
with the bundled `figura` CLI, reads every page that holds a diagram and fixes
what it sees before it hands over the PDF. An ERD comes from the real schema:
Prisma, TypeORM entities, `db/schema.rb`, or a live database through
`DATABASE_URL`. Bundle internals: [figura/README.md](figura/README.md).

### figura troubleshooting

Before it builds, figura checks every dependency and names all the missing
ones at once, each on its own line under `figura: <document> FAILED:`.

| Error line | Meaning | What to do |
| --- | --- | --- |
| `figura: error: node 22+ not found — install Node.js 22 or newer (https://nodejs.org)` | Node.js is missing or older than 22. | Install Node.js 22 or newer. |
| `CHROMIUM-NOT-FOUND: no Chromium in FIGURA_CHROME, on PATH (google-chrome, google-chrome-stable, chromium, chromium-browser) or in /Applications — install Chromium 131 or newer: brew install --cask google-chrome (macOS) or apt install chromium (Debian/Ubuntu), or point FIGURA_CHROME at a Chromium binary` | No browser to measure the diagrams and print the PDF. | Install Chrome or Chromium, or set `FIGURA_CHROME`. |
| `CHROMIUM-TOO-OLD: … — upgrade it: brew upgrade --cask google-chrome (macOS) or apt install --only-upgrade chromium (Debian/Ubuntu), or point FIGURA_CHROME at a Chromium 131 or newer` | The browser is older than 131 and cannot print the page footer. | Upgrade it as the line says. |
| `PDFTOPPM-NOT-FOUND: pdftoppm is not on PATH — install poppler: brew install poppler (macOS) or apt install poppler-utils (Debian/Ubuntu)` | No poppler to render the page previews. | Install poppler. |
| `PSQL-NOT-FOUND: psql is not on PATH — install the PostgreSQL client: brew install libpq && brew link --force libpq (macOS) or apt install postgresql-client (Debian/Ubuntu)` | Only `figura erd --source psql` needs psql. | Install the PostgreSQL client. |
| `D2-UNAVAILABLE: … — figura-launch: error: download failed (no network or missing release asset): …` | The pinned d2 could not be downloaded. | Check the network; the next build retries. |
| `D2-UNAVAILABLE: … — figura-launch: error: checksum mismatch for …` | The downloaded d2 does not match the pin. The archive is removed and **nothing is executed**. | Retry; if it persists, open an issue. |
| `D2-UNAVAILABLE: … — figura-launch: error: unsupported platform: …` / `figura-launch: error: unsupported architecture: …` | d2 has no build for this system. | macOS and Linux on arm64/x64 are the supported set. |
