---
name: grill-and-build
description: Scope a new application into a feature map, confirm it's complete, then for each feature interview the user until shared understanding is reached, record real decisions as glossary/ADR entries, and build it in dependency order against this project's documented conventions, self-checking each piece before moving to the next.
---

# Grill and Build

## Phase 0 — Scope the application (only when no feature map exists yet)

Trigger this phase when the user starts describing a project and `docs/FEATURES.md` doesn't exist yet, or describes something broad enough that it's clearly a new application rather than one feature of an existing one. Don't trigger it when a feature map already exists and the user is just describing the next feature to work on — go straight to Phase 1 for that.

The user will often describe the project loosely, out of order, or in a ramble. Don't ask them to restate it cleanly — listen through it, extract the distinct features they named, and reflect them back as a plain list. Don't go deep on any one feature here; this phase is breadth, not depth. A line per feature is enough ("payments — accept and track customer payments," not how payments will work).

After reflecting the list back, explicitly ask: **"Is that everything, or is there more?"** Don't assume a first pass is complete just because the user paused. If they add more, fold it in and ask again. Keep looping on this question — don't move forward on an assumption of completeness.

Push back where it's warranted, don't just take dictation: if a named feature seems to have no clear reason to exist given what else was described, or two named features sound like they're actually one thing, or something described elsewhere implies a feature the user didn't name, say so and ask — the point of this phase is to understand why the application needs what it needs, not just transcribe a list.

Once the user confirms the list is complete, write it to `docs/FEATURES.md`: each feature as one line, in the rough priority/dependency order discussed (note explicit dependencies, e.g. "billing — depends on accounts existing"). This file is the map Phase 1 draws from going forward. Confirm the written list with the user before moving to Phase 1.

## Phase 1 — Grill (one feature at a time)

Pick the next feature from `docs/FEATURES.md` in priority order (or the one the user names). Interview the user relentlessly about **that feature only** until we reach shared understanding. Map it as a design tree: every decision branches into the decisions that hang off it.

Work the tree in rounds, not one question at a time. Each round, compute the frontier — every decision whose prerequisites are already settled — and ask the whole frontier at once: number each question, give a recommended answer for it.

Facts findable in the codebase or `docs/` should be looked up, never asked. Decisions are the user's — put each one to them, and wait for an answer.

As each decision resolves:

- If it's a **term** (a name for a thing in the domain) → write it to `docs/CONTEXT.md` immediately, not batched at the end.
- If it's hard to reverse, surprising without context, **and** a genuine trade-off (see `docs/adr/ADR-FORMAT.md`) → write it as `docs/adr/NNNN-slug.md`.
- Otherwise → remember it for Phase 2. Don't create a file for every parameter.

As the user answers, settled decisions push the frontier outward and unblock whatever depended on them. Recompute the frontier and ask the next round.

Stop when the frontier is empty — every branch of this feature visited, nothing silently assumed. Confirm shared understanding with the user before moving to Phase 2.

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
9. API documentation (docs.ts fragment, registered in src/docs/registry.ts)

Present this as a short ordered list, not formal tickets. Confirm with the user before starting.

## Phase 3 — Build, one unit at a time

For each unit, in order:

1. Read the relevant file in `docs/conventions/` for this kind of unit (`di.md`, `models.md`, `controllers.md`, `middleware.md`, `background-work.md`, `infrastructure-ports.md`) before writing anything.
2. Write the code directly to the file.
3. Self-review before moving to the next unit:
   - Does it match the folder and naming convention in the relevant `docs/conventions/*.md` file — exactly, including the specific exceptions documented there (Messaging's own token file, Outbox/Inbox's shim-in-`data/models`-real-logic-in-`core/infrastructure` split, the `...Impl` suffix on infra adapters vs. no-engine-name on domain repository adapters)?
   - Any unused variables, unused functions, or dead code?
   - Did a token or registration get added somewhere module-local when it should be in the one global `IOCTokens` / `ioc-registration.ts` (and vice versa — did something that should be an exception get forced into the global files)?
   - Controllers: no business logic, no direct repository/DB/messaging calls, validation only in routes, response envelope always `{ success, message, data }`, status from `HTTP_STATUS` only.
   - If this is new middleware: does the name match the convention (`authenticateAdmin`, `requirePermissions`, etc. per `docs/conventions/middleware.md`), and does it live flat in `global/middlewares/`, not nested under a module?
   - Fix anything found. Don't ask permission to fix an obvious convention violation — fix it and say what was changed.
   - Are pure helper functions sitting at the top of a service file instead of in that module's `lib.ts`? Object literals, imports, and exports ordered shortest-to-longest where order doesn't matter?
   - Does docs.ts document the success response (schema + example) and every error outcome this unit can actually produce, in plain language — not left as a placeholder?
4. Move to the next unit.

Build one unit at a time, not as one giant diff — so the user can redirect early if something's off.

## After a feature is done

Mark it done in `docs/FEATURES.md`, then return to Phase 1 for the next feature in the map — don't wait to be re-invoked from scratch if the user clearly wants to keep going.
