---
name: grill
description: Interrogate the user about one named feature until shared understanding is reached, recording terms in docs/CONTEXT.md and trade-off decisions in docs/adr/, then mark it grilled in docs/FEATURES.md. Invoke manually (e.g. $grill <feature>) before building that feature.
---

# Grill

Invoked with a feature name (e.g. `$grill payments`). This is the standalone interrogation step — it does not build anything.

## Step 0 — Scope the application (only if docs/FEATURES.md doesn't exist yet)

If `docs/FEATURES.md` doesn't exist and the user is describing a project rather than one specific feature, do this once before grilling anything.

The user will often describe the project loosely, out of order, or in a ramble. Don't ask them to restate it cleanly — listen through it, extract the distinct features they named, and reflect them back as a plain list. A line per feature is enough ("payments — accept and track customer payments", not how payments will work).

After reflecting the list back, explicitly ask: **"Is that everything, or is there more?"** Don't assume completeness from a pause; keep looping until confirmed.

Push back where warranted: if a named feature has no clear reason to exist given what else was described, or two features sound like one thing, or something implied is unnamed, say so and ask.

Before treating something as a real feature to scope, check hedging language ("maybe", "not sure", "just an idea") — ask a cheap clarifying question ("want me to treat that as real, or just note it for later?") rather than launching the full list-and-confirm flow over it.

Once confirmed, write each feature to `docs/FEATURES.md` as a concise one line, in rough priority/dependency order, with status `not started`.

Then ask the user how they generally want to work through the list — grill-then-build one at a time, grill-all-first then build one at a time, or grill-all-first then build two at a time in parallel with subagents — and record the answer as a `Build mode:` line at the top of `docs/FEATURES.md` (`sequential`, `grill-all-first`, or `parallel`). This is just a recorded default for reference; it does not gate whether `grill`, `build`, or `build-parallel` can be called manually at any time — the user can call any of them on any `not started`/`grilled` feature whenever they want, regardless of what's recorded.

If `docs/FEATURES.md` already exists, skip this step entirely and go straight to grilling the named feature.

## Step 1 — Grill the named feature

If the named feature isn't in `docs/FEATURES.md` yet, add it (status `not started`) before continuing — don't refuse just because it wasn't scoped in Step 0.

Interview the user relentlessly about **that feature only** until shared understanding is reached. Map it as a design tree: every decision branches into the decisions that hang off it.

Work the tree in rounds, not one question at a time. Each round, compute the frontier — every decision whose prerequisites are already settled — and ask the whole frontier at once: number each question, give a recommended answer for it.

### Question quality

Interviewing "relentlessly" is not the same as interviewing well — volume of questions isn't the goal, and a weak question asked confidently is still a weak question. Hold every question to this bar before asking it:

- **Relevance test:** would a different answer to this question actually change what gets built, in a way that matters? If not, don't ask it — it's filler. "What should we call this field" is rarely worth a round; "session-based or token-based auth" usually is, because the architecture downstream differs.
- **Ground questions in this codebase, not a generic checklist.** Look at what's already built and what `docs/conventions/` already decides before forming a question, so questions are shaped by real forks in how _this_ codebase would implement the feature, not a boilerplate list asked the same way regardless of context.
- **Separate business decisions from implementation minutiae.** Facts findable in the codebase or `docs/` should be looked up, never asked (see below) — but this extends further: anything that's a pure technical implementation detail with no product/business consequence should just be decided directly, citing the relevant convention, not put to the user. Only ask what genuinely needs the user's judgment or intent to resolve.
- **Depth should track stakes, not be uniform.** Spend real rounds on the few decisions that are expensive to get wrong (the same shape as the ADR gate: hard to reverse, surprising, a genuine trade-off) rather than belaboring ones that aren't.
- **The user can challenge a question at any time.** If the user says a question seems pointless or asks why it's being asked, explain the reasoning plainly. If the reasoning doesn't actually hold up, drop the question and move on rather than defending it reflexively

Facts findable in the codebase or `docs/` should be looked up, never asked. Decisions are the user's — put each one to them, and wait for an answer.

**Cross-referencing other grilled features:** before or during this grill, check `docs/CONTEXT.md` and `docs/adr/` for terms or decisions left by an already-grilled feature. Reuse their terms rather than inventing synonyms. If this feature's natural decisions would conflict with an already-recorded one, surface the conflict explicitly and resolve it before continuing.

As each decision resolves:

- If it's a **term** → write it to `docs/CONTEXT.md` immediately, not batched at the end.
- If it's hard to reverse, surprising without context, **and** a genuine trade-off (see `docs/adr/ADR-FORMAT.md`) → write it as `docs/adr/NNNN-slug.md`.
- Otherwise → remember it; it'll be used when the feature is built later. Don't create a file for every parameter.

As the user answers, settled decisions push the frontier outward and unblock whatever depended on them. Recompute the frontier and ask the next round.

Stop when the frontier is empty — every branch of this feature visited, nothing silently assumed. Record the full list of decisions reached (this is what `build`'s completeness check will verify against later — write it somewhere durable, e.g. appended to the feature's entry or a note in `docs/CONTEXT.md`, not just left in conversation). Confirm shared understanding with the user and mark the feature `grilled` in `docs/FEATURES.md`.

Don't proceed to ordering or building units here — that's `build`'s job. If the user asks to build right after grilling, tell them to call `build` (or `build-parallel`) next, or invoke it yourself if the harness allows calling another skill directly.
