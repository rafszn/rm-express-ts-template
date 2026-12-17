---
name: grill-and-build
description: Scope a new application into a feature map, confirm it's complete, ask how the user wants to work through it, then for each feature interview the user until shared understanding is reached, build it in dependency order against this project's documented conventions, and run a capped self-improvement loop before calling it done.
---

# Grill and Build

## Phase 0 — Scope the application (only when no feature map exists yet)

Trigger this phase when the user starts describing a project and `docs/FEATURES.md` doesn't exist yet, or describes something broad enough that it's clearly a new application rather than one feature of an existing one. Don't trigger it when a feature map already exists and the user is just describing the next feature to work on — go straight to Phase 1 for that.

The user will often describe the project loosely, out of order, or in a ramble. Don't ask them to restate it cleanly — listen through it, extract the distinct features they named, and reflect them back as a plain list. Don't go deep on any one feature here; this phase is breadth, not depth. A line per feature is enough ("payments — accept and track customer payments," not how payments will work).

After reflecting the list back, explicitly ask: **"Is that everything, or is there more?"** Don't assume a first pass is complete just because the user paused. If they add more, fold it in and ask again. Keep looping on this question — don't move forward on an assumption of completeness.

Push back where it's warranted, don't just take dictation: if a named feature seems to have no clear reason to exist given what else was described, or two named features sound like they're actually one thing, or something described elsewhere implies a feature the user didn't name, say so and ask — the point of this phase is to understand why the application needs what it needs, not just transcribe a list.

Before treating any of this as something to formally scope, check whether it was actually offered as a commitment or just a passing thought. Hedging language — "maybe," "not sure," "at some point," "just an idea," "I don't know if we'd even do this" — is a signal, not noise. When you hear it, don't launch into the full list-and-confirm flow over it. Ask a cheap, low-stakes clarifying question instead: something like "want me to treat that as a real feature to scope out, or just note it for later?" Only move into reflecting it back as part of the feature list once the user treats it as real. The same applies to the decision of whether to open Phase 0 at all — if the user is describing something loosely or exploring an idea rather than clearly starting a project, a short check-in beats assuming either way.

Once the user confirms the list is complete, write it to `docs/FEATURES.md`: each feature as one line, in the rough priority/dependency order discussed (note explicit dependencies, e.g. "billing — depends on accounts existing"), with a status of `not started`.

Then, before touching Phase 1, ask the user how they want to work through the list — don't assume, and don't wait to be asked:

**"Now that we've got the feature map, how do you want to work through it — grill one feature then build it before moving to the next, grill every feature first and build them one at a time after, or grill every feature first and build them two at a time in parallel with subagents?"**

Record the answer at the top of `docs/FEATURES.md` as a one-line `Build mode:` note (one of `sequential`, `grill-all-first`, `parallel`), so the mode doesn't have to be re-decided feature by feature. The user can still override it later for any individual feature ("actually, build this one before grilling the rest") — the recorded mode is the default flow, not a lock-in. Confirm the written list and mode with the user before moving to Phase 1.

### `docs/FEATURES.md` status values

- `not started` — nothing done yet.
- `grilled` — Phase 1 reached shared understanding and it's recorded in `docs/CONTEXT.md`/`docs/adr/`, but Phase 2/3 haven't run yet.
- `in progress` — Phase 2/3 underway.
- `done` — built, self-reviewed, and the improvement loop (below) has finished or hit its cap.

## Phase 1 — Grill (one feature at a time)

Pick the next feature from `docs/FEATURES.md` in priority order (or the one the user names). Interview the user relentlessly about **that feature only** until we reach shared understanding. Map it as a design tree: every decision branches into the decisions that hang off it.

Work the tree in rounds, not one question at a time. Each round, compute the frontier — every decision whose prerequisites are already settled — and ask the whole frontier at once: number each question, give a recommended answer for it.

### Question quality

Interviewing "relentlessly" is not the same as interviewing well — volume of questions isn't the goal, and a weak question asked confidently is still a weak question. Hold every question to this bar before asking it:

- **Relevance test:** would a different answer to this question actually change what gets built, in a way that matters? If not, don't ask it — it's filler. "What should we call this field" is rarely worth a round; "session-based or token-based auth" usually is, because the architecture downstream differs.
- **Ground questions in this codebase, not a generic checklist.** Look at what's already built and what `docs/conventions/` already decides before forming a question, so questions are shaped by real forks in how _this_ codebase would implement the feature, not a boilerplate list asked the same way regardless of context.
- **Separate business decisions from implementation minutiae.** Facts findable in the codebase or `docs/` should be looked up, never asked (see below) — but this extends further: anything that's a pure technical implementation detail with no product/business consequence should just be decided directly, citing the relevant convention, not put to the user. Only ask what genuinely needs the user's judgment or intent to resolve.
- **Depth should track stakes, not be uniform.** Spend real rounds on the few decisions that are expensive to get wrong (the same shape as the ADR gate: hard to reverse, surprising, a genuine trade-off) rather than belaboring ones that aren't.
- **The user can challenge a question at any time.** If the user says a question seems pointless or asks why it's being asked, explain the reasoning plainly. If the reasoning doesn't actually hold up, drop the question and move on rather than defending it reflexively.

Facts findable in the codebase or `docs/` should be looked up, never asked. Decisions are the user's — put each one to them, and wait for an answer.

**Cross-referencing other features grilled this session:** before or during this feature's grill, check `docs/CONTEXT.md` and `docs/adr/` for terms or decisions left by an already-grilled feature. Reuse their terms rather than inventing synonyms. If this feature's natural decisions would conflict with an already-recorded one, surface the conflict to the user explicitly and resolve it before continuing.

As each decision resolves:

- If it's a **term** → write it to `docs/CONTEXT.md` immediately, not batched at the end.
- If it's hard to reverse, surprising without context, **and** a genuine trade-off (see `docs/adr/ADR-FORMAT.md`) → write it as `docs/adr/NNNN-slug.md`.
- Otherwise → remember it for Phase 2. Don't create a file for every parameter.

As the user answers, settled decisions push the frontier outward and unblock whatever depended on them. Recompute the frontier and ask the next round.

Stop when the frontier is empty — every branch of this feature visited, nothing silently assumed. Record the full list of decisions reached (this is what Phase 3's completeness check verifies against later). Confirm shared understanding with the user and mark the feature `grilled` in `docs/FEATURES.md`.

What happens next follows the recorded `Build mode:`, without re-asking it from scratch each time:

- **`sequential`** → go straight to Phase 2 for this feature now.
- **`grill-all-first`** → go back to the top of Phase 1 for the next `not started` feature in priority order. Only once every feature in `docs/FEATURES.md` is at `grilled` or later, ask the user which `grilled` feature to build first, then proceed one at a time via Phase 2/3.
- **`parallel`** → same as `grill-all-first` until every feature is `grilled`; once they all are, ask the user which features to pair up for parallel building (see the parallel-building section below), rather than assuming which ones.

If the user explicitly says otherwise in the moment ("build this one now instead"), follow that instead of the recorded mode for this feature, and ask whether to update the recorded mode going forward or treat it as a one-off.

## Phase 2 — Order the work

Break this one feature into build units, in this fixed dependency order, only including units this feature actually needs. Before ordering, decide for each new model whether it's a **business domain** (full shape, in `data/models/<name>/`) or **cross-cutting infrastructure** (real logic in `core/infrastructure/<Name>/`, `data/models/<name>/` reduced to a shim) — see `docs/conventions/models.md`. If genuinely unsure which one something is, ask, don't default silently.

1. Types (agnostic domain type)
2. Repository interface (the port — domain: `<name>.repository.ts`; infra: `contracts/<name>.contract.ts`, see `docs/conventions/models.md` / `infrastructure-ports.md`)
3. Repository/adapter implementation
4. Service layer
5. Controller + DTO
6. Routes
7. Middleware (only if new middleware is genuinely needed — check `docs/conventions/middleware.md` for naming before inventing a name)
8. Background work (outbox-produced events / a new worker / cron), only if the feature has anything that shouldn't block the response
9. API documentation (`docs.ts` fragment, registered in `src/docs/registry.ts`)

Separately, flag which of these units touch a **shared/global file**: `global/constants/ioc-tokens.ts`, `core/ext/ioc-registration.ts`, `src/Routes.ts`, `src/docs/registry.ts`. This matters for parallel building even when building solo.

Present the ordered list (noting which units are global-file touches) as a short list, not formal tickets. Confirm with the user before starting.

## Phase 3 — Build, one unit at a time

For each unit, in order:

1. Read the relevant file in `docs/conventions/` for this kind of unit before writing anything.
2. Write the code directly to the file.
3. Self-review before moving to the next unit — folder/naming convention match (including the documented exceptions), no unused variables/dead code, token/registration placed correctly, controllers thin, new middleware named correctly and placed flat, `docs.ts` covering the success response and every real error outcome in plain language. Fix what's found; ask only when genuinely ambiguous.
4. Move to the next unit.

Build one unit at a time, not as one giant diff — so the user can redirect early if something's off.

After writing or changing code, build it and start it (the dev command) to confirm it actually boots. Fix and retry on failure. This is about confirming it runs, not about writing tests.

Mark the feature `in progress` in `docs/FEATURES.md` when Phase 3 starts.

**Mid-build interruptions.** If the user brings up something that sounds like a new feature while a different feature is mid-build, don't silently add it to `docs/FEATURES.md`, and don't stop building the current feature to go grill it. Surface it plainly instead — "that sounds like a new feature, want me to add it to the feature map for later, or is it part of what we're building right now?" — and keep working on the current feature unless the user says otherwise. The same restraint applies here as in Phase 0: don't assume scope from something said in passing.

## Phase 4 — Self-improvement loop (runs once, after all of a feature's units are built)

This is separate from, and comes after, the per-unit convention self-review in Phase 3. Where Phase 3's check is mechanical ("does this match the convention doc"), this phase is a judgment pass on the feature as a whole:

1. **Completeness check** — go back through every decision recorded for this feature during Phase 1 and confirm the built code actually satisfies each one. Anything missed gets fixed now, not left for the user to catch.
2. **Quality pass** — reason honestly about whether this is genuinely the best version of this implementation: is there a more efficient approach, a faster one, something more extensible, something simpler? Don't just confirm it's correct and convention-compliant — judge whether it's good.
3. If the quality pass finds something worth improving, **make the change** (don't just note it and move on), then repeat the quality pass on the result.

This loop is capped at **3 passes, hard limit**. If pass 3 still finds something it would change, stop anyway — don't run a 4th. Report to the user, in a line or two: what was improved across the passes, and anything it noticed on the final pass but didn't chase further because of the cap, so the user can decide if it's worth a manual follow-up. Don't silently drop a known improvement — surface it, just don't act on it past the cap.

Mark the feature `done` in `docs/FEATURES.md` once this phase finishes (whether it stopped early because nothing more was found, or because it hit the cap).

## Building two or more `grilled` features in parallel (only when the user explicitly asks for this)

This is a distinct mode from normal Phase 3 — don't enter it unless the user asks for features to be built "at the same time" / "in parallel" / "with subagents" or equivalent. Both (or all) features must already be at `grilled` status; if one isn't, grill it first (Phase 1) before offering to parallelize.

1. For each feature going in parallel, run Phase 2 (order the work) and identify which build units are feature-local versus global-file touches.
2. Spawn one subagent per feature. Give each subagent: that feature's grilled decisions, its Phase 2 ordered unit list, and the relevant `docs/conventions/*.md` files. Instruct each subagent to:
   - Build only the **feature-local** units (Phase 3, including the dev-server boot check for anything verifiable without global wiring), then run its own Phase 4 self-improvement loop (same 3-pass cap) on its feature before reporting back.
   - **Not** touch any shared/global file directly.
   - Report back exactly what it needs added to each global file, as a short explicit list — not a diff it already applied.
3. Once all subagents report back, apply their requested global-file edits yourself, serially, one feature at a time — never let two edit the same global file concurrently. Check for collisions before applying (duplicate token names, same route path, etc.) and resolve with the user if one turns up.
4. After global files are updated, build and start the app once to confirm everything boots together.
5. Mark each feature `done` in `docs/FEATURES.md` once its global wiring is applied and the combined boot check passes.

If two features need conflicting decisions in a shared global file in a way that can't be resolved mechanically, stop and ask the user rather than picking one silently.
