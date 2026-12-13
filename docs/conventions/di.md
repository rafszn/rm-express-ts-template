# Dependency Injection (tsyringe)

## Tokens — the general rule

- Classes are resolved by **class reference**, never a token. `container.resolve(AuthService)`, `@inject(AuthService)`. A class never gets its own symbol.
- A **port** (interface a concrete class implements, e.g. `IUserRepository`, `CacheService`) gets a `Symbol()` token in the **one global** `src/global/constants/ioc-tokens.ts`, as a property of the single `IOCTokens` object. Never create a per-module or per-service tokens file for a domain port.
- All registration for those global tokens happens in the **one global** `src/core/ext/ioc-registration.ts`, inside its single exported `registerIoc()` function, called once from `Bootstrap.ts`. Never create a per-module registration file.

## The named exception: Messaging

`src/core/infrastructure/Messaging/` keeps its **own local** `tokens.ts` (`MessagingTokens`), registered in its own `init.ts`/`core/ext/messaging.ts` — not in the global `IOCTokens` / `ioc-registration.ts`.

This is a deliberate, standing exception, not a pattern to copy. It exists because Messaging is a self-contained infrastructure subsystem that swaps its own internal driver (in-memory vs RabbitMQ) independently of the rest of the app. **Do not create a new local `tokens.ts` for anything else.** If you're building a new domain feature (even one with a port/adapter), its token goes in the global `IOCTokens`. Only an infra subsystem of Messaging's shape would ever justify its own token namespace, and that's a call to make explicitly, not by default.

## Constructor injection

- `@injectable()` on every class that is resolved through the container.
- Constructor params are **always** `@inject(token)` — including concrete classes (`@inject(ExampleService)`). `tsx`/esbuild doesn't reliably emit `design:paramtypes` metadata, so an undecorated param silently resolves `undefined` at runtime. There is no exception to this for new code.
- Services are resolved once per module, as a singleton, default-exported:
  ```ts
  const authService = container.resolve(AuthService);
  export default authService;
  ```

## Known exception, do not replicate

`OutboxPublisher` is `@injectable()` but is never actually resolved via the container — it's manually `new`'d inside `core/ext/outbox-publisher.ts`'s `OutboxWorker`. This is left as-is because it's already-scaffolded infrastructure, not something you'll be touching when building a feature. It is not a pattern to follow for new code — new classes that are `@injectable()` should actually be resolved through the container, constructor params `@inject()`-decorated as above.
