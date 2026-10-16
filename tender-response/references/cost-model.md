# The cost model

## The rule

Every unit price comes from the manufacturer's own published price list, and the URL
sits in the same row. Nothing else is a price.

If a manufacturer publishes no list price for an item — and many do not, particularly
for network switches, enterprise printers, and anything sold exclusively through
channel — then:

- the unit price cell reads `quote`, not a number
- the line contributes **zero** to the total
- the sheet states how many lines are in this state
- the total is labelled a **floor**, not a complete cost

Do not fill the gap with a plausible figure from a reseller, a comparison site, or
memory. A bid built on an invented price is discovered at purchase-order time, when the
gap is the bidder's to absorb. A line marked "quotation required" is ordinary and
professional; an invented price that turns out 40% wrong is not recoverable.

Estimates are legitimate only for costs no manufacturer publishes — freight, customs
clearance, inland transport, FX and letter-of-credit cost, distributor and integrator
margin. Label each one ESTIMATE, give its plausible range, and put it in the
assumptions sheet where it can be changed in one place.

## Sheet structure

`scripts/costmodel.py` scaffolds this — assumption refs, the colour convention, and a
save that embeds cached values — so a new model starts from the conventions below rather
than from blank formatting.

**Assumptions** — every rate and lever in one place, each with its basis and source:
exchange rate with date and source, customs duty with tariff heading, VAT rate,
clearance percentage, FX cost, channel margins, negotiated discount lever, freight rate,
**and the labour hourly rate**. Everything downstream references these cells rather than
hard-coding. The test of this sheet is simple: re-rating the whole bid, or re-pricing it
at a new exchange rate, should be one edit here and nothing anywhere else.

**Hardware** — one row per item. Group the tender-mandated items first, under a heading
that says so, then supporting items under a heading explaining they are supplied under
the clause obliging the bidder to deliver a working system. Columns: **code**, item,
specification actually priced, quantity, unit, line, price status, source URL. Add
weight and freight columns where freight is computed per line (see below).

The *specification actually priced* column is what stops the most expensive class of
error. Write what the priced configuration genuinely is — "12TB raw, roughly 8TB usable
after RAID 6" — not what the offer aspires to. When these two diverge, the bid promises
capacity the money cannot buy.

**Software** — one row per licence, with the metric and the counting rule spelled out
in words. Include zero-cost components explicitly with a source proving they are free;
"included at no cost" is a claim that needs a citation like any other. Add a metric
comparison block where more than one licensing metric exists.

**Services** — one row per service line: code, service line, hours, rate, cost. The rate
cell reads from Assumptions and the cost is `hours × rate`, so the offer can quote hours
while the model owns the money and the two can never drift apart. Subtotal the groups
the tender prices separately — implementation, training, documentation — and let the
Summary pull those subtotals rather than restating them.

**Summary** — components, totals excluding tax, tax shown separately, total including
tax. Every figure is a formula pointing at another sheet; a typed number here is how a
model starts lying after the first revision. Then a compliance block mapping tender
requirements to MET / PARTIAL / NOT MET. Then anything priced but deliberately outside
the bid total, each labelled as such.

**Sources** — every URL used, with what each one establishes. This is what makes the
model auditable, and it is the first thing to check when a price is challenged.

## Row conventions

**The first column is the offer's line code, not a serial number.** HW-01, SW-03, SV-07 —
the same codes the offer's tables use. This is what lets an evaluator, or the user six
weeks later, hold the two documents side by side and check a line without hunting. When
pricing forces a split the offer does not make — a rack and its PDUs have separate list
prices but are one offer line — give both rows the same code and say why in the sheet's
note. Duplicate codes read as "these together are that line", which is true; renumbering
them reads as a discrepancy, which is not.

**One row per item, with a quantity column.** Three identical servers are one row at
quantity 3, never three rows. Whatever genuinely differs between them — one runs the
management tool only — belongs in that row's specification text. Repeated rows inflate
the line count an evaluator has to reconcile against the tender's own quantities, and
they are the first thing a reader asks you to collapse.

**Freight from published weights, not a percentage of value.** A percentage of value is
an invented number wearing a rate's clothing; a weight from the manufacturer's datasheet
is a fact with a URL. Give each line its unit weight, line weight (`qty × unit`), and
freight (`line weight × the rate cell`). Apply the pricing rule to weights too: where no
datasheet publishes one, the cell reads `quote` and the freight total is a floor. Watch
the units — a weight column showing unit weights under a total that sums line weights is
wrong even though both numbers are real.

## Landed cost build-up

Keep the chain visible, one row per step, so any single assumption can be challenged
without unpicking the model:

```
list price total
  − negotiated discount            (lever, default 0)
  = price after discount
  + clearance, port, inland transport
  + customs duty                   (may be zero — check tariff heading and any IT agreement)
  + FX / letter of credit cost
  + channel margin
  = landed cost in local currency
```

Tax is shown separately and normally excluded from the bid total unless the tender says
otherwise.

## Price every item separately

Where the tender requires it — and it usually does — the summary breaks out each
category the tender names. Training is the one people miss: it lives inside the services
estimate, so it needs pulling out onto its own line with its own value. Same for
documentation where the tender lists documents as deliverables.

## Reconcile, and prove it

Use formulas, not typed numbers, so the model recalculates. LibreOffice can evaluate
them headlessly — `scripts/recalc.py` converts and dumps computed values.

**Run `scripts/embed_values.py <workbook>` on every workbook before delivering it.**
openpyxl writes formulas with an empty cached value, so Excel shows 0 or blank in every
computed cell until it recalculates — and in Protected View, which is how a file that
arrived by email or download first opens, Excel does not calculate at all. The recipient
sees a column of zeros and reports the model as broken. LibreOffice always recalculates,
so this is invisible to every check that goes through it, including `recalc.py`.

The script computes the values with LibreOffice and injects them back into the original
file as cached values beside the untouched formulas. Do not instead round-trip the whole
workbook through LibreOffice — that rewrites number formats and column widths.

Verify with `openpyxl.load_workbook(path, data_only=True)`: it reads cached values only,
so whatever it returns is exactly what the recipient will see before any recalculation.
If it returns `None`, so will their screen.

Then check:

- per-line: unit × quantity = line total
- the priced lines sum to the stated subtotal
- the landed-cost chain arrives at the summary figure
- every figure quoted in the offer matches the model exactly
- the count of quotation-pending lines matches what the offer says

Rounding differences of a few units are normal when the offer shows rounded per-line
figures derived from unrounded source values; say so in a footnote rather than fudging
one of the numbers. Where the offer shows both an annual figure and its multiple —
maintenance at 10% for three years — decide which one governs and make both documents
agree, because a reader will multiply.

## Presentation failures that read as broken data

The model is only as good as what opens on the recipient's screen.

- **Missing cached values** (above) — the whole sheet reads as zeros.
- **A wrapped subtitle in an unmerged narrow column.** Row 2 grows tall enough to push
  the entire table out of view, and the sheet looks empty. Either merge the cell or
  leave the subtitle unwrapped.
- **A code column too narrow for its codes.** `HW-01` overflowing into the next column
  makes the first thing a reader looks at the first thing that looks wrong.
- Before delivering, convert the workbook to PDF, or screenshot each sheet, and look at
  it. Every defect in this list is invisible in the data and obvious in the picture.

## Things that quietly move large sums

- **Usable versus raw capacity.** Storage is quoted raw and consumed usable. RAID 6 on
  a small array costs roughly a third. Price the configuration that meets the promise.
- **Licence metric floors versus break-even.** A per-user metric with a minimum count
  is not cheaper up to that minimum — the minimum is a floor. Break-even is where
  per-user cost equals per-processor cost, which is usually a much higher number. State
  both, and do not label the floor as the break-even.
- **Support year one versus the warranty window.** If warranty runs a year from
  acceptance and acceptance is months into the project, the warranty outlasts year-one
  support. The gap has to be priced or explicitly disclosed.
- **CPU core counts driving licence counts.** Where licensing counts cores, the
  processor choice is a licensing decision worth more than the hardware. Record it as a
  decision that must survive to the purchase order.
