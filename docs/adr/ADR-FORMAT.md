# ADR Format

File: `docs/adr/NNNN-slug.md`, numbered sequentially.

Only write one when **all three** are true:

1. **Hard to reverse** — the cost of changing your mind later is meaningful.
2. **Surprising without context** — a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off** — there were genuine alternatives and you picked one for specific reasons.

If any of the three is missing, skip the ADR — most decisions in a grilling session don't clear this bar, and that's expected, not a gap to fill.

## Template

```md
# NNNN: <short decision title>

## Status
Accepted

## Context
<What question was on the table, and why it needed deciding now.>

## Decision
<What was decided, stated plainly.>

## Rationale
<Why — the specific reasons, not a restatement of the decision.>

## Consequences
<What this commits you to, what it rules out, what has to be revisited if this
decision is ever reversed.>
```