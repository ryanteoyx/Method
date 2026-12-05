# Draft improvement plan — not deployed

Update the partial-delivery review rule.

Proposal version 2 · Live Managed Agent

## Pilot scope
Straits Components only

Narrow partial delivery review to Straits Components only; Straits Components stays eligible while other Preferred suppliers such as Harbour Industrial are deferred.

## Potential impact
1 affected invoice · S$1,000 invoice value. These are invoice amounts considered for review and do not represent savings.

- INV-101 · Straits Components · S$1,000 · Included · ready for review — 40 accepted; 40 billed at the agreed price.
- INV-102 · Harbour Industrial · S$1,000 · Deferred by your scope — Deferred by your scope. The wider policy still applies.
- INV-103 · Meridian Packaging · S$600 · Still waiting · no receipt — No accepted delivery on record.
- INV-104 · Eastern General · S$1,000 · Control retained — The full-order receipt rule still applies.
- INV-105 · Straits Components · S$1,000 · Control retained — Duplicate control remains in force.
- INV-106 · Harbour Industrial · S$1,040 · Control retained — Invoice unit price differs from the purchase order.
- INV-107 · Meridian Packaging · S$1,250 · Control retained — Supplier verification is still required.
- INV-108 · Straits Components · S$2,500 · Completed — Completed invoice; history is unchanged.

## Assumptions
1 affected × 5 synthetic minutes per invoice = 5 estimated minutes. No measured saving. One entity, one order line per invoice, exact unit price; no tax, freight, returns or FX.

## Human feedback history
- v1 · Interpretation confirmed — The operator verified that INV-100's 40 billed units matched the 40 accepted units on PO-100-1 and confirmed the supplier's separate partial invoices arrangement before sending the full-order hold to manual review.
- v2 · Pilot feedback — Start with Straits Components only

## Implementation plan
Supplier-specific pilot

Test the proposed rule with Straits Components only. Keep other suppliers on the current process.

Limit the implementation pilot to Straits Components. Preserve all existing controls. An implementer should validate case outcomes with the process owner before enabling any change.

Acceptance example — INV-101 (Straits Components): expected Included · ready for review. 40 accepted; 40 billed at the agreed price.

---

# Your working method

Saved Gemini video analysis

## Recording evidence
- 0:00 · View INV-100 supplier invoice for 40 units on full-order hold
- 0:04 · Open PO-100-1 receipt showing 100 ordered and 40 accepted units
- 0:07 · Check SUP-STRAITS supplier record showing separate partial invoices arrangement
- 0:14 · Send INV-100 manual exception to review queue

## Operational insight from the recording
INV-100 was placed on full-order hold waiting for 100 units despite PO-100-1 having 40 accepted units and SUP-STRAITS being configured for separate partial invoices.

## Original Gemini suggestion · unapproved
Automatically release or route partial invoices for review when accepted delivery matches billed quantity and the supplier record specifies separate partial invoices.

## Allowed in this proposal · human review only
The supplied policy allows an eligible invoice to enter human review. Automatic release, approval and payment are outside this proposal. All existing controls still apply.

## Operator interpretation
Status — Confirmed by you

The operator verified that INV-100's 40 billed units matched the 40 accepted units on PO-100-1 and confirmed the supplier's separate partial invoices arrangement before sending the full-order hold to manual review.

## Approved supplier policy
Synthetic supplier policy, version 2, §4.2 (supplied synthetic policy).

Preferred suppliers may submit separate invoices for accepted partial deliveries. An invoice may enter review before the whole order arrives when its billed quantity is covered by accepted receipts that are still unallocated.

Duplicate, unit-price, supplier-verification and payment-approval controls remain in force. Standard suppliers retain the full-order requirement.
