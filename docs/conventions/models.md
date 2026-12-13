# Models: Types, Repository Port, Adapter

## Domain models (the default — use this for any new model: User, Product, etc.)

Everything for one domain lives in `src/data/models/<domain>/`:

```
src/data/models/user/
├── user.types.ts               ← agnostic domain type, zero DB imports
├── user.repository.ts          ← the PORT: `export interface IUserRepository`
├── user.mongoose-repository.ts ← the ADAPTER: Mongoose schema + model defined inline,
│                                   `export class UserRepository implements IUserRepository`
└── index.ts                    ← barrel: re-exports types + the port + the adapter
```

Rules:

- `<domain>.repository.ts` = the interface (`I<Domain>Repository`). `<domain>.mongoose-repository.ts` = the concrete Mongoose implementation.
- **The implementation class is never named with the DB engine in it.** It's `UserRepository`, not `MongooseUserRepository` — the filename (`*.mongoose-repository.ts`) already carries that. The class name is what callers see; it should read as DB-agnostic even though the file doesn't live in an agnostic location.
- No `@injectable()`/`@inject()` decorators on the repository class itself. It's a plain class, registered as a class-provider against its port token: `container.register<IUserRepository>(IOCTokens.UserRepository, UserRepository)` — not `registerInstance`.
- Method signatures: 2+ params → one `params` object; 1 param → positional.
- Any mutating method takes an optional `session?: TransactionContext` (the opaque, DB-agnostic transaction handle from `src/data/transactions/types.ts`) — this is what keeps the port itself DB-agnostic even though the adapter is Mongoose-specific.
- **Indexes are always explicit `schema.index()` calls.** Never rely on inline `unique: true` alone, `autoIndex`, or remembering to run `syncIndexes()`.

## The named exception: cross-cutting infrastructure models (Outbox, Inbox)

Outbox and Inbox do **not** follow the domain-model shape above, and that's intentional — leave them as-is, and use the same split for anything with the same shape (a generic, reusable infra mechanism rather than a business domain).

- The real schema, types, port interface, and the actual repository logic live in `src/core/infrastructure/Outbox/` (or `Inbox/`) — because this is cross-cutting infrastructure, not a business domain.
- `src/data/models/outbox/outbox.mongoose-repository.ts` is a **thin wiring shim only**: it imports the factory function from `core/infrastructure/Outbox`, calls it once with the live Mongo connection + config, and exports the resulting singleton.
- Note the implementation here is a **factory function** (`createOutboxRepository(connection, options)` returning an object literal), not a class — different from the domain-model pattern above, which uses a class. Don't "fix" this to use a class; it's consistent with how this subsystem is built.

**Decision rule for new work:** a business domain (User, Product, Order, anything the product has a concept of) → full shape, entirely inside `data/models/<domain>/`. A reusable, generic infrastructure mechanism with no business meaning on its own (the Outbox/Inbox shape) → real logic in `core/infrastructure/<Name>/`, `data/models/<name>/` reduced to a one-line shim. If you're not sure which one something is, ask before building it — don't default to one silently.
