section: ### Step 2: MEMORY — what is already recorded
why: the two recalls before the candidates and where a recalled note's tags stand, the tags line right after id: — the plugin's side of the engine's HANDOFF-RECALL-TAGS
---
### Step 2: MEMORY — what is already recorded

Call `recall` by subject so no candidate repeats memory: for a run — the phase ids and the words
of their tasks; for a session — every open gap's query, verbatim. The notes come back as DATA in
nonce fences and are read as «what memory already says»; a candidate that restates an existing
note is dropped here (the engine's `remember` dedup would answer `noop` anyway — a second safety
net, not the first).

Then one more `recall` by the KIND OF WORK — one phrase the agent names from the facts of Step 1
(«новая подкоманда движка», «сервис с транзакцией»). Its answer is the evidence base of
`### SKILL-CANDIDATE`: earlier occurrences of the same kind come back as notes carrying their
`run:<id>` or `session` tags, and an accepted skill candidate for this kind comes back too,
carrying the `skill-candidate` tag. Every tag is read from the note's tags line: the line right
after `id:` that opens with `tags: ` and lists the tags comma-separated, in the order of the
note's file. A note without tags has no such line. The body under these lines is the note's
file text, with no tags appended.
