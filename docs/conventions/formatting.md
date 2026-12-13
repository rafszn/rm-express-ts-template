# Formatting: Ascending Line-Length Ordering

Where order doesn't affect execution, order entries from **shortest line to longest line** — not alphabetically, not grouped by meaning. (There's no standard industry name for this; "ascending line-length ordering" is just a label for this doc, not a term you'll find elsewhere.)

Applies to:

- Import statements at the top of a file
- Export statements
- Object literals — return objects, config objects, props objects, DTO/record construction
- Any list of sibling entries where reordering them changes nothing about what the code does

```ts
// Shortest line to longest, not alphabetical, not grouped:
return {
  model,
  requestedModel,
  id: document._id.toString(),
  keyId: document.keyId.toString(),
  requestedAt: document.requestedAt,
  latencyMs: document.latencyMs ?? null,
  status: document.status as UsageStatus,
  memberId: document.memberId.toString(),
  quotaUnits: document.quotaUnits ?? null,
  httpStatus: document.httpStatus ?? null,
  totalTokens: document.totalTokens ?? null,
  completedAt: document.completedAt ?? null,
  inputTokens: document.inputTokens ?? null,
  outputTokens: document.outputTokens ?? null,
  cachedTokens: document.cachedTokens ?? null,
  reasoningTokens: document.reasoningTokens ?? null,
  routedModel: document.routedModel ?? requestedModel,
  cacheWriteTokens: document.cacheWriteTokens ?? null,
  quotaReservationId: document.quotaReservationId ?? null,
  retentionExpiresAt: document.retentionExpiresAt ?? null,
};
```

**Does not apply** where order is semantically load-bearing:

- Sequential variable declarations where a later line depends on an earlier one.
- Control flow, guard clauses, early returns — these stay in the order the logic requires.
- Constructor parameter lists where injection order matters for some other documented reason (it usually doesn't here, but if it does, that reason wins).
- Anything where reordering would silently change behavior, not just appearance.

When in doubt whether a given list is "just values" (reorder freely) or "sequential logic" (leave it), prefer leaving it as-is and ask rather than reordering something that turns out to matter.