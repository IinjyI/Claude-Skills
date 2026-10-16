# The adversarial audit

Run this before delivery, every time. The point is not reassurance — it is to find the
thing that would have been found by the evaluation committee instead.

## How to run it

Spawn a subagent and instruct it to **attack** the documents. A reviewer asked to
"check the proposal" produces praise; a reviewer told its job is to find defects and
report only what it can quote or cite produces findings.

Give it the tender, the offer, the cost model and the checklist, and require every
finding to carry a quoted phrase, a line number, or a cell reference. Tell it to say
nothing about anything compliant, and nothing about style. Ask explicitly for:

1. Requirements addressed nowhere
2. Statements that contradict another document, or contradict themselves
3. Technical or licensing claims that are wrong
4. Arithmetic that does not tie between documents
5. Placeholder text where a value should now appear

Where several variants exist, audit each separately, and tell the auditor what makes
that variant different — its edition, its constraints, what it deliberately gives up.
An auditor that does not know a variant is deliberately non-compliant on two points
will either miss them or drown the report in noise.

## The standing checklist

These recur across bids. Work through them explicitly.

### Internal contradiction
- A cached table-of-contents entry still naming the old product or section title.
- A figure caption describing something the figure no longer shows.
- An embedded diagram image still labelled with a superseded product or edition. Images
  do not update when text does, and nobody re-reads pictures.
- An executive summary carrying figures the detailed tables have since changed.
- The same fact stated three ways in three sections.

### Claims the money cannot buy
- Specified capacity exceeding what the priced configuration delivers — the usable
  versus raw trap.
- A specified memory, CPU or drive configuration whose upgrade cost sits on a separate
  line marked "quote", so the specified machine is never actually priced.
- A capability promised with no device in the bill of materials to provide it — load
  balancing with no load balancer and no named mechanism is the classic.
- Redundancy claimed at one layer and single-sourced at another: dual power feeds from
  one uninterruptible supply, dual controllers behind one switch.

### Licensing
- Any technology named as delivering a capability that its licensed edition does not
  include. Check the edition against the feature, every time.
- A restricted-use licence relied on beyond its scope. Management tools frequently ship
  with a database licence restricted to their own repository; running anything else —
  a test instance, a staging copy, a migration target — on that licence is unlicensed.
- Free-of-charge claims without a citation.
- Metric floors presented as break-even points.
- Socket-limited or core-limited editions specified on hardware that exceeds the limit.
- End-of-support releases proposed without disclosing the lifecycle position, and
  without confirming installation media are still obtainable.

### Requirements not met
- Every item in the tender's named hardware and software tables present, in the stated
  quantity, under a recognisable name.
- Compatibility lists that drop an entry the tender named explicitly.
- A management or monitoring tool scoped narrower than the tender requires.
- Pricing granularity — every category the tender names priced separately, training
  included.
- The signed and stamped declaration block.
- Warranty duration, start point, and what it covers.
- Post-warranty maintenance percentage and term, described as mandatory if the tender
  makes it mandatory rather than as an optional extra.
- Fault response times, per severity, matching the tender's own bands.

### Single solution
- Alternatives offered inside one document — "X or equivalent Y" for a major component.
- Two licensing metrics presented as a choice rather than as information.

### Timing
- Warranty running past the priced support window.
- Support engineers in the organisation chart with no corresponding cost anywhere.
- Delivery lead times that do not fit the implementation window.

### Placeholders
- Any remaining "to be completed" marker where a value now exists.
- Notes saying a figure will be filled in once quotations arrive, in a document whose
  quotations have arrived.

### Numbers that cannot be reproduced
- A stated derivation that does not reproduce the figure beside it. "Converted at 50.26"
  next to a number 19% higher than list × 50.26 is the classic: the loadings are real
  but undisclosed, and the reader who checks finds unexplained margin. Recompute every
  stated derivation from the numbers actually shown.
- "No estimated values were used" alongside estimated clearance, freight and margin
  percentages. The claim is usually meant about unit prices; write it that way.
- A rate or figure the text cross-references to a table that no longer contains it.
- A total presented as the sum of a column that does not sum to it — usually unit values
  under a line-value total.

### Damage from restructuring
Run these after any reshaping pass, not only on the first draft. Moving columns and
deleting sections is what creates them.
- Contents entries for headings that were deleted or renamed, and page numbers that no
  longer correspond to anything.
- A heading whose old and new wording both survive, on both sides of the dash.
- A shortened specification that quietly turned a "not less than X" into "X".
- A brief rewrite that dropped a caveat the model still carries — an undisclosed capacity
  tier, a weight or price awaiting quotation.
- A renamed item whose new name contradicts its own specification cell.

## Triage

Not every finding is worth acting on, but each needs an explicit decision:

- **Fix** — wrong, contradictory, or unmet. Most findings.
- **Disclose** — true, unavoidable, and better stated than discovered. An unpriced line
  with no published price belongs here.
- **Reject** — the auditor misread something. Say why, briefly, so the reasoning is on
  record and the next audit does not re-raise it.

Then re-verify. Confirm each fix landed, and re-run the reconciliation checks, because
fixing one figure usually moves another.
