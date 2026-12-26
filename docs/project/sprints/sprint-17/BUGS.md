# Sprint 17 bugs (EP-43)

One row per defect, appended by each batch (never rewrite another batch's rows). Severity: P0 data loss, wrong money, security hole, cross-tenant leak, crash of a main flow; P1 a feature does not work; P2 wrong or unclear but workable; P3 cosmetic. Status: FIXED, OPEN (with reason), OWNER-DECISION.

| id | batch | where | what happens | severity | status | commit | regression test |
|---|---|---|---|---|---|---|---|
| BUG-S17-001 | B3 | counter refund API, `lib/pos-sales.ts` | two different refunds of the same item at the same moment could both be recorded: the second read the refunds before the first was saved. More money and stock went back than was sold. No button used the call yet | P0 | FIXED | 41d0b752 | `pos-sales.test.ts`: "two different refunds of the last item at the same moment" |
| BUG-S17-002 | B3 | counter refund API, `lib/pos-sales.ts` | many small refunds of a sale with a large discount could add up to more than was paid, because each discount share was rounded (Rs. 9 back on a sale of Rs. 6) | P0 | FIXED | 41d0b752 | `pos-sales.test.ts`: "the parts never add up to more than was paid" |
