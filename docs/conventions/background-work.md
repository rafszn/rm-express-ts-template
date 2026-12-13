# Background Work: Outbox, Inbox, Workers, Cron

A request path does only the core state change and **records an event** — it never performs secondary effects inline. Any reaction that doesn't need to finish before the response (notifications, emails/SMS/push, activity/audit records, webhooks, third-party or slow calls, cross-module sync, anything retryable or whose failure must not fail the request) moves to the background through `core/infrastructure/Messaging`. Never use ad hoc `setTimeout`, fire-and-forget promises, or in-process queues for this.

## Producing (Outbox)

Save an outbox record in the **same transaction/`session`** as the state change:

```ts
outboxRepository.save(createOutboxRecord({ ... }), session);
```

— so both commit or neither does. `createOutboxRecord()` (`core/infrastructure/Outbox/create-outbox-record.ts`) is the only sanctioned way to build an outbox row. A background outbox publisher in `core/ext` relays it to the broker. The service never publishes directly or calls the side-effect code itself.

The Outbox's own schema/logic lives in `core/infrastructure/Outbox/`, not `data/models/outbox/` — see `models.md` for why; this is the deliberate exception, leave it as-is.

## Events

Named as facts in the past tense: `<aggregate>.<event>`, typed in the shared `EventMap` (`core/infrastructure/Messaging/contracts/event-map.ts`). The payload carries everything the consumer needs — a consumer never calls back into the producer to get more data.

Keep the event name consistent with the handler name you give it.

## Consuming (Inbox)

The module that owns the side effect gets its own worker: `workers/<name>.worker.ts`, instantiated in `workers/index.ts`'s `initializeWorkers()`, which is called from `Bootstrap.ts`. It subscribes via the messaging consumer with retry config. Its handlers live in that module's own service, wrapped in the inbox claim:

```ts
await inboxRepository.tryClaim(record, session);
// ... do the work ...
await inboxRepository.markProcessed(...) // or markFailed(...), rethrow on failure
```

so redelivery is idempotent. The Inbox's real logic also lives in `core/infrastructure/Inbox/`, same exception as Outbox.

**Known gap, not yet fixed:** if a worker crashes mid-processing after `tryClaim` but before `markProcessed`/`markFailed`, the record is stuck at "received" forever — there's no reaper yet. Don't build new background work assuming this is handled; if a feature is sensitive to stuck records, flag it rather than assuming redelivery will recover it.

## Cron vs. workers

- **Workers** (`src/workers/`) are event-driven — they react to something that happened.
- **Cron jobs** (`src/cron-jobs/`) are time-driven, via `node-cron`'s `cron.schedule(...)` — for things that run on a schedule regardless of events.

Don't use a cron job to poll for events that could instead be published, and don't use a worker for something that's genuinely just "run this every hour."

## Dependency rule

Application and domain code depend only on the messaging abstractions (publisher/consumer ports in `contracts/`), never on a specific broker. The in-memory adapter is the default, initialized in `core/ext/messaging.ts`.