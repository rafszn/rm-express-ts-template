# API Documentation (`docs.ts`)

Every route gets documentation in its module's `docs.ts` — written when that route is built, not deferred. A feature isn't done until its `docs.ts` is.

**Never use `@openapi` JSDoc comments.** `swagger-jsdoc` comment-scanning is gone from this project. `docs.ts` exports one plain object, `<module>OpenApiDoc` (typed `OpenApiDocFragment` from `src/docs/shared.ts`), containing only this module's `tags`, `components.schemas`, and `paths` — not `info`/`servers`/global `securitySchemes`, which live once in `src/docs/swagger.config.ts`.

Register the new fragment in `src/docs/registry.ts` by hand — one import, one array entry — the same explicit-registration spirit as the global IOC tokens file. There is no glob-scanning; an unregistered module's docs simply won't appear.

## What every documented route needs

- **Plain-language `description`** on the operation itself — what it does, in sentences a non-engineer could follow, not just a restatement of the path and method.
- **Plain-language `description` on every request field** that isn't self-evident (`components.schemas.<Name>.properties.<field>.description`) — don't rely on the field name alone to explain itself.
- **A full success response**: real `schema` (reusable via `components.schemas` when shared across methods, inline when route-specific) plus a realistic `example` — not a bare type with no example value.
- **Every error outcome the route can actually produce**, each with its own status code and a one-line `description` of the condition that causes it — not just a generic `default`. Use the shared `errorResponse(description)` helper from `src/docs/shared.ts` for the envelope/example boilerplate; write the condition-specific description yourself for each status code.
- A `default` entry (via `errorResponse`) for whatever isn't one of the named cases, so every route has a documented catch-all — but `default` is a supplement to the named error cases, never a substitute for enumerating the ones you actually know about (auth required, validation failed, not found, conflict, etc. — whatever this route can really return).

Leave no outcome undocumented — if the handler can return it, the doc should describe it.
