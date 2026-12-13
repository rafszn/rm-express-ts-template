# Middleware

All middleware lives in `src/global/middlewares/`. There is no per-module middleware folder — even auth/admin-specific middleware goes here, flat, named by what it does.

## Existing, already built

- **`authenticate`** — generic client/user auth check. what ever verification is agreed upon is done here, sets `req.user`. This is the only auth middleware that exists today; there is no admin model yet, so there's nothing for an admin variant to do yet.
- `validate(schema, target?)` — the one global validator, see `controllers.md`.
- `rate-limiter.ts` — factory `createRateLimiter(options)` plus presets (`globalRateLimiter`, `authRateLimiter`, `sensitiveRateLimiter`, `publicRateLimiter`). **Check preset numbers before reusing one** — e.g. `authRateLimiter` is currently 10 attempts / 15 min; if a feature's grilling session settles on a different number (10 / 10 min, say), call `createRateLimiter({...})` directly with those numbers rather than silently reusing a preset that doesn't match the agreed decision.
- `request-guard.ts` — hardening (blocks scanner UAs, suspicious paths). Not auth-related.

## Not built yet — naming to use when they are

These don't exist yet because there's no admin model in the template. Build them the first time a feature actually needs them, following this naming:

- **`authenticateAdmin`** — the admin equivalent of `authenticate`. Admin is its own model, never a `role` on the User model — there is no "user with role admin." If a feature introduces an Admin model, its session/token check is a separate middleware under this name, not a branch inside `authenticate`.
- **`requirePermissions`** — RBAC enforcement. Accepts either a single permission or an array of permissions. Provide both a sync and an async variant (the async variant for permission checks that need a DB/cache lookup, e.g. resolving a role's permission set at request time). Don't build two differently-named middlewares for "one permission" vs "many" — one function, overloaded or typed to accept either.

Both of these, once built, go in `src/global/middlewares/` flat, same as `authenticate` — not nested under a module or an `admin/` subfolder.

## Global type augmentation

`req.user` is typed in `src/global/types/index.d.ts` (ambient `Express.Request` augmentation). It currently only has `{ id: string }`. Extend this one file — don't add a second, module-local `.d.ts` for request augmentation — when a feature needs more on `req.user` (e.g. `permissions`, `roles`).