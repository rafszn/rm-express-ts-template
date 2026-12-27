---
name: build-parallel
description: Build two or more named features in parallel via subagents — grilling any that aren't grilled yet first (one at a time), building each feature's local units concurrently while routing shared/global-file edits through a serial pass to avoid collisions, then one combined boot check. Invoke manually (e.g. $build-parallel featureA featureB).
---

# Build Parallel

Invoked with two or more feature names (e.g. `$build-parallel payments invoicing`). Requires at least 2 features — for a single feature, use `build` instead.

## Step 0 — Make sure every named feature is grilled

For each named feature, check `docs/FEATURES.md`:

- Not listed → tell the user it isn't in the feature map and ask whether to add and grill it now.
- Listed, not yet `grilled` → invoke the `grill` skill on it. **Never grill two features at once** — do these one at a time, fully, even though the eventual build will be parallel.
- Already `grilled` or later → leave as is.

Only once every named feature is at `grilled` or later do you move to Step 1.

## Step 1 — Order each feature's work

For each feature going in parallel, run the same unit-ordering logic as `build`'s Step 1: break it into build units in the fixed dependency order (Types, then Repository interface, then Repository/adapter impl, then Service, then Controller+DTO, then Routes, then Middleware if needed, then Background work if needed, then API docs), only including units it actually needs, and flag which units touch a shared/global file (`global/constants/ioc-tokens.ts`, `core/ext/ioc-registration.ts`, `src/Routes.ts`, `src/docs/registry.ts`). Confirm the combined plan with the user before spawning anything.

## Step 2 — Spawn one subagent per feature

Give each subagent: that feature's grilled decisions (from `docs/CONTEXT.md` / `docs/adr/` / whatever was recorded when it was grilled), its ordered unit list, and the relevant `docs/conventions/*.md` files. Instruct each subagent to:

- Build only its **feature-local** units (same per-unit self-review and dev-server boot check as `build`'s Step 2, for whatever is verifiable without the global wiring), then run its own Phase-4-style capped 3-pass self-improvement loop on its feature before reporting back.
- **Not** touch any shared/global file directly.
- Report back exactly what it needs added to each global file, as a short explicit list — not a diff it already applied.

Launch all subagents in parallel, not one after another.

## Step 3 — Apply global-file edits serially

Once all subagents report back, apply their requested global-file edits yourself, one feature at a time — never let two edit the same global file concurrently. Check for collisions before applying (duplicate token names, same route path, conflicting registry entries, etc.). If two features need conflicting decisions in a shared global file in a way that can't be resolved mechanically, stop and ask the user rather than picking one silently.

## Step 4 — Combined boot check

After all global files are updated, build and start the app once to confirm everything boots together. Fix and retry on failure.

Mark each feature `done` in `docs/FEATURES.md` once its global wiring is applied and the combined boot check passes.