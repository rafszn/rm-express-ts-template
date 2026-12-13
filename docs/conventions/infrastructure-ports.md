# Infrastructure Ports and Adapters (Cache, Mail, Storage, Messaging)

Swappable infrastructure (anything with more than one possible backing implementation — cache driver, mail provider, storage provider, message broker) follows this shape, consistently across `Cache/`, `Mail/`, `Storage/`, `Messaging/`:

```
src/core/infrastructure/<Name>/
├── contracts/<name>.contract.ts   ← the port interface (e.g. `CacheService`, `StorageContract`)
├── adapters/<impl>.adapter.ts     ← concrete adapters, one file per backend,
│                                     class suffixed `...Impl` (e.g. `MemoryCacheAdapterImpl`,
│                                     `RedisCacheAdapterImpl`, `CloudinaryAdapterImpl`)
├── service.ts  (or init.ts)       ← factory that picks the adapter based on config/env
├── config.ts                      ← env-driven driver selection
└── types.ts                       ← shared DTOs for this subsystem
```

Naming notes (use exactly these, not "port"/"ports"):

- The folder is **`contracts/`**, not `ports/`. The port file itself is `<name>.contract.ts`.
- The folder is **`adapters/`**. Adapter files are `<backend>.adapter.ts`. The adapter **class** name carries an **`Impl`** suffix (`MemoryCacheAdapterImpl`), distinct from how domain-model adapters are named (`models.md` — those classes are named without the engine at all, e.g. `UserRepository`). Don't mix the two conventions: cross-cutting infra adapters get the `...Impl` suffix; domain repository adapters don't.
- The factory function selects the adapter from config, with graceful fallback where it makes sense (e.g. Cache's factory falls back to the memory adapter if no Redis URL is configured).

Application and domain code depend only on the contract (the port), never on a specific adapter directly.

## Token exception: Messaging

Everything above applies to Messaging too — **except** its token file. Messaging keeps its own local `tokens.ts` (`MessagingTokens`) rather than using the global `IOCTokens`. See `di.md` for why, and don't extend this exception to Cache, Mail, or Storage — those three register their ports through the global `IOCTokens` / `ioc-registration.ts` as normal.
