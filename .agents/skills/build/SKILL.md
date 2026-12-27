---
name: build
description: Build one named feature end to end — check it's grilled (grilling it first if not), order its build units, build them one at a time against docs/conventions/* with a self-review pass after each, then run a capped 3-pass self-improvement loop before marking it done. Invoke manually (e.g. $build payments).
---

# Build (sequential, one feature)

Invoked with a feature name (e.g. `$build payments`). Builds exactly one feature, start to finish.

## Step 0 — Check state in docs/FEATURES.md

- Feature not listed at all → tell the user it isn't in the feature map and ask whether to add and grill it now (don't silently invent scope).
- Listed but not `grilled` → invoke the `grill` skill on this feature first (don't guess its decisions yourself). Once grilling reaches shared understanding and the feature is marked `grilled`, continue below in the same run.
- Already `grilled` (or `in progress`, e.g. resuming) → continue below directly.
- Already `done` → tell the user it's already built and ask if they want to rebuild/extend it rather than silently redoing work.

## Step 1 — Order the work (Phase 2)

Break this one feature into build units, in this fixed dependency order, only including units this feature actually needs. Before ordering, decide for each new model whether it's a **business domain** (full shape, in `data/models/<name>/`) or **cross-cutting infrastructure** (real logic in `core/infrastructure/<Name>/`, `data/models/<name>/` reduced to a shim) — see `docs/conventions/models.md`. If genuinely unsure which, ask, don't default silently.

1. Types (agnostic domain type)
2. Repository interface (the port — domain: `<name>.repository.ts`; infra: `contracts/<name>.contract.ts`, see `docs/conventions/models.md` / `infrastructure-ports.md`)
3. Repository/adapter implementation
4. Service layer
5. Controller + DTO
6. Routes
7. Middleware (only if new middleware is genuinely needed — check `docs/conventions/middleware.md` for naming before inventing a name)
8. Background work (outbox-produced events / a new worker / cron), only if the feature has anything that shouldn't block the response
9. API documentation (`docs.ts` fragment, registered in `src/docs/registry.ts`)

Separately, flag which units touch a **shared/global file**: `global/constants/ioc-tokens.ts`, `core/ext/ioc-registration.ts`, `src/Routes.ts`, `src/docs/registry.ts`.

Present the ordered list as a short list, not formal tickets. Confirm with the user before starting.

## Step 2 — Build, one unit at a time (Phase 3)

For each unit, in order:

1. Read the relevant file in `docs/conventions/` for this kind of unit before writing anything.
2. Write the code directly to the file.
3. Self-review before moving to the next unit — folder/naming convention match (including documented exceptions), no unused variables/dead code, token/registration placed correctly, controllers thin, new middleware named correctly and placed flat, `docs.ts` covering the success response and every real error outcome in plain language. Fix what's found; ask only when genuinely ambiguous.
4. Move to the next unit.

Build one unit at a time, not as one giant diff — so the user can redirect early if something's off.

After writing or changing code, build it and start it (the dev command) to confirm it actually boots. Fix and retry on failure. This is about confirming it runs, not writing tests.

Mark the feature `in progress` in `docs/FEATURES.md` when this step starts.

**Mid-build interruptions.** If the user brings up something that sounds like a new feature while this one is mid-build, don't silently add it to `docs/FEATURES.md`, and don't stop to go grill it. Surface it plainly — "that sounds like a new feature, want me to add it to the feature map for later, or is it part of what we're building right now?" — and keep building the current feature unless told otherwise.

## Step 3 — Self-improvement loop (Phase 4, runs once, after all units are built)

This is separate from, and comes after, the per-unit convention self-review in Step 2. This is a judgment pass on the feature as a whole:

1. **Completeness check** — go back through every decision recorded during grilling and confirm the built code actually satisfies each one. Anything missed gets fixed now, not left for the user to catch.
2. **Quality pass** — reason honestly about whether this is genuinely the best version of this implementation: more efficient, faster, more extensible, simpler? Don't just confirm it's correct and convention-compliant — judge whether it's good.
3. If the quality pass finds something worth improving, **make the change**, then repeat the quality pass on the result.

Capped at **3 passes, hard limit**. If pass 3 still finds something, stop anyway. Report to the user, in a line or two: what was improved across the passes, and anything noticed on the final pass but not chased further because of the cap.

Mark the feature `done` in `docs/FEATURES.md` once this finishes.