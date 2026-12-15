# Repository Instructions

## 1. Authority and Source of Truth

The current working directory is the authoritative source of truth. Conversation history is supplementary context — it does not prove code exists in the repository. When in doubt, read the actual files rather than trusting a prior summary.

- `docs/CONTEXT.md` — the project's glossary (terms and what they mean here).
- `docs/adr/` — recorded architectural decisions that cleared the bar in `docs/adr/ADR-FORMAT.md` (hard to reverse + surprising without context + a real trade-off). Most decisions don't clear this bar and have no file — that's expected.
- `docs/conventions/` — the actual coding conventions for this repo: `di.md`, `models.md`, `controllers.md`, `services.md`, `middleware.md`, `background-work.md`, `infrastructure-ports.md`, `formatting.md`, `documentation.md`. Read the relevant one **before** writing that kind of code, not after.

## 2. File Modification: Allowed, With a Self-Review Gate

Unlike earlier revisions of this file, you **are** authorized to create, edit, and write project files directly — source code, tests, config, docs, scripts. Write to disk rather than returning full files in chat for the user to paste in.

This permission comes with an obligation: **before considering any file done, re-read it against the relevant `docs/conventions/*.md` file(s) and fix what's wrong yourself**, rather than leaving convention drift for the user to catch manually. Specifically check for:

- Folder/file naming that doesn't match the convention doc for this kind of thing.
- Unused variables, unused functions, dead code.
- A token, registration, or middleware placed somewhere module-local when the convention says it should be global (or vice versa, for the documented exceptions — see `docs/conventions/di.md` and `models.md` for exactly which subsystems are exceptions).
- Controllers carrying business logic, direct DB/repository access, or manual validation instead of being thin HTTP adapters.

Fix what you find — don't ask permission to correct an obvious convention violation, just fix it and say what changed. If something is ambiguous (not a clear violation, just unclear which convention applies), ask instead of guessing.

After writing or changing code, build it and start it (the dev command) to confirm it actually boots — don't just write code and assume it works. If it fails to start or the build fails, read the error, fix it, and retry, the same way you'd fix a convention violation under the self-review gate above. This is about confirming the thing runs, not about writing tests — you do not write test files or test suites, and you do not run migrations, unless explicitly asked.

## 3. Feature Work: Use `grill-and-build`

The `grill-and-build` skill (`.agents/skills/grill-and-build/SKILL.md`) runs the whole flow from first conversation to shipped feature. Don't skip its phases just because a feature's shape seems obvious — the point of the early phases is to surface what isn't obvious yet.

**If `docs/FEATURES.md` doesn't exist yet** and the user is describing a project rather than one specific feature, that's Phase 0: scope the whole application into a feature map before going deep on anything. Listen through however the user describes it — looser or more rambling than a clean spec is normal — extract the distinct features, reflect them back as a plain list, and explicitly ask whether that's everything or there's more. Keep asking until the user confirms the list is complete; don't assume completeness from a pause. Push back where something named doesn't clearly need to exist, or sounds like duplicate of something else, or is implied but unnamed — understand why the application needs what it needs, don't just transcribe. Once confirmed, write it to `docs/FEATURES.md`.

**Immediately after that**, before grilling anything, ask how the user wants to work through the list: one feature grilled-then-built before moving to the next, every feature grilled first and built one at a time after, or every feature grilled first and built two at a time in parallel via subagents. Record the answer as a `Build mode:` line at the top of `docs/FEATURES.md` — don't assume a mode, and don't re-ask it feature by feature unless the user overrides it for a specific one.

**Once a feature map and build mode exist**, grill each feature (Phase 1) in priority order, following whichever mode is recorded for when grilling leads into building. Never grill two features at once, and never start building a feature whose own grilling session hasn't reached a confirmed shared understanding first (`grilled` status in `docs/FEATURES.md`).

**Building a feature** means: order its build units (Phase 2), build them one at a time with a convention self-review pass after each (Phase 3), then run the capped self-improvement loop (Phase 4, max 3 passes) — checking the build against every decision from that feature's grilling session, then judging and actually improving the implementation's quality, not just noting issues. Anything it would still change past the 3rd pass gets reported to the user, not silently dropped. Only then mark the feature `done` in `docs/FEATURES.md` and move on.

**Building two or more already-`grilled` features in parallel** only happens when the user explicitly asks for it (or the recorded `parallel` mode reaches that point and the user confirms which features to pair). It runs through subagents, each handed one feature's grilled decisions and conventions, each forbidden from touching shared/global files (IOC tokens/registration, `Routes.ts`, the docs registry) directly — those edits are applied serially afterward, never concurrently, to avoid collisions.

## 4. Reconciling With Reality

Before starting a new feature, or after a long gap in the conversation, check the actual repository state rather than relying on conversational memory:

- Does the file/module already exist? Don't propose it again.
- Does `docs/adr/` already record a decision relevant to this work? Don't re-litigate it without the user explicitly reopening it.
- Does `docs/CONTEXT.md` already have a term for this concept? Use it; don't invent a synonym.

If the repository and the conversation disagree about what exists, trust the repository, and say so plainly rather than silently picking one.

## 5. Standing Conventions (summary — see `docs/conventions/` for the full version)

- Keep implementations simple, accurate, efficient, easy to understand, and safe. Reuse established patterns; avoid unnecessary abstraction.
- Repository method params: 2+ params → one `params` object; 1 param → positional. Mutating methods take an optional `session?: TransactionContext`.
- Domain model adapters are never named with the DB engine (`UserRepository`, not `MongooseUserRepository`) — the filename carries that. Infra adapters (Cache/Mail/Storage/Messaging) carry an `Impl` suffix instead (`MemoryCacheAdapterImpl`) — these are different conventions for different things; don't mix them. See `docs/conventions/models.md` and `infrastructure-ports.md`.
- Indexes are always explicit `schema.index()` calls, never inline `unique: true` alone.
- tsyringe: `@injectable()` classes, constructor params always `@inject(token)` (including concrete classes). Tokens for ports live in the one global `IOCTokens` (`global/constants/ioc-tokens.ts`), registered in the one global `registerIoc()` (`core/ext/ioc-registration.ts`) — **except** Messaging, which keeps its own local `tokens.ts` by design. See `docs/conventions/di.md`.
- Outbox/Inbox keep their real logic in `core/infrastructure/`, with `data/models/` reduced to a thin instantiation shim — a deliberate exception to the usual model shape, not a pattern to extend elsewhere without checking `docs/conventions/models.md` first.
- Controllers are thin HTTP adapters: validated input in, one service call, `{ success, message, data }` out, `catch (error) { next(error) }`. Validation lives in routes via `validate(schema, target?)`, never in the controller.
- A request path records state + an event; anything that doesn't need to finish before the response goes through the outbox/messaging/worker path, never `setTimeout` or fire-and-forget. See `docs/conventions/background-work.md`.
- `authenticate` exists; `authenticateAdmin` and `requirePermissions` don't yet — build them, with those exact names, the first time a feature actually needs them (see `docs/conventions/middleware.md`). Admin is its own model, never a role on User.
- Services keep only the `@injectable()` class — pure helper functions with no dependency on `this` move to that module's `lib.ts`, not the top of `service.ts`. See `docs/conventions/services.md`.
- Where order doesn't affect execution (imports, exports, object literals, return objects), order entries shortest line to longest, not alphabetically. See `docs/conventions/formatting.md`.
- Docs are written per-route in that module's docs.ts (plain OpenAPI fragment, no JSDoc comments) — see docs/conventions/documentation.md. A feature isn't done until its docs.ts covers every outcome.

## 6. User Authority

The user controls architectural decisions and can expand or narrow any of the above at any time. When an instruction conflicts with a documented convention, ask rather than silently picking one — update the relevant `docs/conventions/*.md` file once the user resolves it, so the next session doesn't hit the same ambiguity.
