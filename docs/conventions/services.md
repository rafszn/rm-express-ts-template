# Services: Keep the Class to Methods That Use `this`

A service file should contain the `@injectable()` class and nothing else pure. Standalone helper functions that don't touch `this` (hashing, formatting, type guards, error-shape checks, DTO-to-record mapping, etc.) do **not** live at the top of the service file — they move into that module's own `lib.ts`.

```
src/core/Modules/Auth/v1/
├── lib.ts        ← pure helper functions: etc.
├── service.ts     ← only the @injectable() class
├── controller.ts
├── dto.ts
├── docs.ts
├── routes.ts
└── types.d.ts
```

Rule of thumb: if a function doesn't reference `this` and doesn't need a constructor-injected dependency, it belongs in `lib.ts`, imported into `service.ts` — not declared inline above the class. This applies to things like `hashSecret`, `isDuplicateKeyError`, `effectiveStatus`, `toCountryCode`, `toExternalMediaAsset`, `displayName`, `duplicateKeyFields` — all of these are pure functions with no dependency on the service's injected members, so none of them belong inside the service file itself.

If a module already has crypto-specific helpers that deserve their own file (e.g. `otp-crypto.ts` for OTP hashing/sealing), that's fine as a sibling to `lib.ts` — `lib.ts` is the default catch-all for a module's small pure helpers, not the only acceptable file name for every kind of helper. Only pull a helper out of `lib.ts` into its own named file when it's substantial enough to deserve one on its own (an OTP crypto module is; a two-line `displayName` formatter is not).

The class itself keeps only: the constructor (injected deps), public service methods, and private methods that use an injected dependency (`this.users`, `this.outbox`, etc.) or that are part of this service's orchestration logic specifically (e.g. `createPendingAccount`, `assertAuthCryptoConfigured` — these stay as private class methods because they're part of the service's own flow, not standalone pure utilities).