---
name: skill-contract-change
description: Change a contract of a mneme plugin skill — a rule in plugin/skills/*/SKILL.md and its replicas in sibling skills — or any guard that reads a skill's text (the snapshot guard scripts/check-contract-snapshots.mjs with its snapshots in scripts/fixtures/contract-items, scripts/check-skill-handoff.mjs, an end-to-end check such as scripts/check-map-handoff-flow.mjs), and prove that the guards go red on the break: snapshots hold the items whole, mutations prove the checks. Use when a skill rule is added, reworded or moved, when a replica of a rule is touched, when a contract item is registered or its snapshot changes, or when a check that reads skill text is added or changed.
---

# skill-contract-change — a plugin skill's contract and its guard

A contract change lands in the owner skill, its replicas and their snapshots, and is done only
when the snapshot guard holds every item it touched and mutations prove that every check it adds
goes red on the break. The snapshot guard `scripts/check-contract-snapshots.mjs` holds each
registered item whole; a check that names a loss lives in any script that reads a skill's text:
`scripts/check-skill-handoff.mjs` first of all, and end-to-end checks such as
`scripts/check-map-handoff-flow.mjs` as well. The guards' rules live in their code and in the
notes of step 1; this recipe is the order, not a copy.

1. **Notes.** Have at hand ffe536ce (mutations with a restore in finally), dfb6b186 and c68e8146
   (a marker that also stands elsewhere keeps a flat check green), a20a8c3b (a check scoped to its
   paragraph) and af2e3efc (a prose copy of a parser is checked on probes of the real parser).
   Outside a run, `recall` the subject and recall any missing one by its words. Inside
   `/mneme:dev` recall is forbidden: look for the ids in the phase's recall bundle; a missing one
   is named by `/mneme:plan` in the spec's Knowledge, where recall is allowed.
2. **Owner and replicas.** The rule is defined once, in the skill that owns it. A sibling skill
   that needs it carries a self-sufficient replica, written from the sentences of the definition
   and compared with it line by line before the spec. A summary of the rule inside a skill — a
   step's item, a template field, a Rules line — repeats the definition's trigger word for word.
   Before changing a fact a skill states about itself — a grant, a finale class, a literal — grep
   `scripts/` for the skill's name and that literal: every guard that pins it goes into the same
   phase's tasks, and a second guard pinning the same fact is a duplicate to remove, not to edit.
   A hit under `scripts/fixtures/contract-items/` is the snapshot of an item, refreshed in step 3,
   never a duplicate. A spec that inserts a sentence into a paragraph of a skill writes that
   paragraph out whole, as it will read after the change, and before the review menu reads it for
   pronouns whose antecedent the insertion moved («one», «it», «that»): «the rest of the paragraph
   unchanged» hides them, and no mutation catches a sentence that reads two ways.
3. **Snapshot, then check.** Every contract item the change touches, in the owner and in every
   replica, is registered in `scripts/fixtures/contract-items/<skill>/<item>.md`: a `section:`
   line, an `item:` line when the unit is one list item of that section, a `why:` line naming
   what the item holds, and a `---` line; after the text is edited,
   `node scripts/check-contract-snapshots.mjs --update=<skill>/<item>` writes the body. The unit
   is the whole section where an inserted item changes the contract (a grant list, the items of
   a branch), one list item where the section is long. Every phase of the spec carries
   `node scripts/check-contract-snapshots.mjs --changed-only=<ids>`, naming every snapshot the
   spec adds, changes or removes up to that phase, the value empty when it touches none: that list
   is what the user approves, and a snapshot added, changed or removed outside it turns the gate
   red. The snapshot holds every clause of its item, so the clauses are not listed one by one. A
   check is added only for what a snapshot cannot say: an order across sections, a replica equal
   to its owner, a literal a module builds, or a failure line that must name the loss. Such a
   check lives in `scripts/check-skill-handoff.mjs`, or in an end-to-end check such as
   `scripts/check-map-handoff-flow.mjs` when the loss shows only in the output of a command the
   skill states. A check in `scripts/check-skill-handoff.mjs` carries its letter in the header
   comment, the definition matched by a regex anchored at a line start, anchors scoped to their
   paragraph or to `sectionOf`, negative checks with word boundaries, and a failure line that
   names the skill and the repair.
4. **Markers.** Every literal marker stands once in the area the check reads, inside its
   paragraph too: `grep -c` it before the spec, and count every anchor again right after the text
   is edited, before the mutation module. A check that compares after `normalize` keeps a marker
   whole across a line break; one that compares raw text needs the marker whole on one line. A
   Rules line opened like the item (`- NAME —`) is the item's twin: the check reads the item in
   its section, and the mutation carries `within`. After re-wrapping lines, `grep -n '^NAME'` for
   every name a check opens a paragraph with: no wrapped line may start with it. A marker a
   guard builds from a module, a literal joined from its argv, is matched as a whole code span,
   backticks included (`codeSpanOf` in `scripts/check-skill-handoff.mjs`): a module cut short is
   still a substring of the longer literal the skill states, so its mutation shortens the module,
   not the skill text.
5. **Mutations.** A registered item takes no mutation of its own: the self-test
   `scripts/check-snapshot-guard.mjs` proves the snapshot guard on a toy skill, and that one
   proof covers every registered item. Every self-tested guard, the snapshot guard among them,
   gets a case for every rule its code holds, a rule the spec's list does not name included: each
   failure or refusal line of its code stands in the expected output of at least one case, and
   each condition that decides what the guard finds or counts (a boundary, a filter, a mode) has
   a case whose outcome changes without it. Before the review of step 6, each new case runs once
   against a copy of the guard without the line or condition that case proves, one removal per
   run: a case that stays green there proves nothing and is rewritten or dropped. A check of
   step 3 gets `scripts/guard-mutations/<guard>-<section>.mjs` after the example
   `scripts/guard-mutations/check-skill-handoff-r4.mjs`, one mutation per break the check claims
   to catch, an end-to-end check that reads skill text included, then
   `node scripts/prove-guard-mutations.mjs scripts/guard-mutations/<guard>-<section>.mjs`
   until every mutation is PROVEN. The check's header paragraph and its success line are part of
   that claim: read them word by word before the prover, and every property they name (an order,
   a count, a binding to a place) has its check and its mutation, or the word leaves the header.
   A check that compares a replica with its owner and names where they differ gets two shapes of
   mutation: one changes a word, one cuts the replica short of its last words, its `expect`
   naming the owner's missing words. No word change reaches the branch where the replica is a
   prefix of the owner. A check of the order of items gets four shapes: two neighbours swapped,
   a copy of an item beyond each neighbour with the original kept, a neighbour renamed, and a
   neighbour moved out of the section the check reads. A swap leaves one copy of each item, so a
   check that reads the first copy alone passes every swap and stays green on a copy left on the
   wrong side; its failure line gives a reason that holds on either side. A mutation of an
   end-to-end check that runs a command keeps the command valid and changes what it prints:
   `--name-only` gains `--diff-filter=A`, it does not become `--name-status`. A command that fails
   stops the guard before its checks run, and the prover reports it as red for another reason.
6. **Review.** The reviewer gets the diff, the checklist of what the check claims and probes of
   the real module — never the recall bundle. Inside `/mneme:dev` a reviewer is spawned only for
   an agent-judged criterion of the phase (dev's REVIEW-SPAWN), so the spec gives the phase one
   that names the checklist and the probes; a phase with executable criteria alone skips this
   step without a trace. Outside a run, spawn the reviewer directly. A probe that stays green,
   the reviewer's or the prover's, is a hole in the guard, and its kind names the repair: a
   clause of an item outside the registry is closed by registering the item (step 3); a break
   that a check of step 3 misses, by repairing the check and giving the break its mutation
   (step 5); a rule of a self-tested guard that no case proves, by a case for that rule
   (step 5). When the approved spec names what the probe breaks, the phase closes the hole; when
   it does not, the hole is recorded as a decision (a harvest artifact inside `/mneme:dev`) that
   quotes the probe's label and names its `file:line`, and the spec that follows closes it.
7. **Tests.** `npm test`.
