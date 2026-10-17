# Technical offer structure

A skeleton that maps cleanly onto how evaluation committees read. Adapt it to the
tender — if the tender numbers its requirements, mirroring that numbering makes the
evaluator's job trivial, which is the point.

1. **Executive summary** — what is being proposed, the headline value, the commitments
   that matter. Every figure here must match the detailed tables exactly; this section
   ages fastest because it is written first and the tables change after.
2. **Current situation and constraints** — restated from the tender, showing the
   existing systems were understood. Draw the conclusions that motivate the design.
3. **Proposed solution and architecture** — the architecture figure, the layers, and a
   justification subsection for each significant technology choice. Where a choice
   deviates from something the tender named, say so here, with the reason.
4. **Functional scope** — one subsection per module, with field-level tables where the
   tender specifies fields. Tedious and load-bearing: this is where an evaluator checks
   whether their requirements were actually read.
5. **Queries, reports and statistics** — including any mandatory printing or export
   behaviour, and the response-time commitment if the tender asks for one.
6. **Administration, permissions and audit log** — user management, granular
   permissions, groups, activity logging, dashboards.
7. **Security, high availability and backup** — encryption in transit, data validation
   rules, the availability design at each layer, and the backup plan including the
   external copy and periodic restore tests.
8. **Data migration** — stages, from inventory through mapping, extraction, trial load,
   reconciliation and cutover, each with a named deliverable and a rollback plan.
9. **Hardware, licences and indicative values** — the bill of materials and licence
   tables with per-item pricing, plus a sizing calculation showing the capacity figures
   were derived rather than guessed, plus the effort estimate behind the services line.
10. **Implementation timeline** — phases against the tender's stated window.
11. **Testing and acceptance** — methodology, and a subsection per acceptance category
    the tender names.
12. **Training and documentation** — training levels and audiences; the documentation
    set enumerated against the tender's own list.
13. **Source code and ownership** — delivery milestones and ownership transfer.
14. **Warranty, service levels and maintenance** — duration and start point, coverage,
    response times per severity, post-warranty maintenance.
15. **Team and governance** — roles, headcount, responsibilities, project manager
    authority.
16. **Compliance table** — every tender condition with a compliance statement. Where a
    variant deviates, this table says so. It is the first thing many evaluators read.
17. **Signed and stamped declaration** — the statement that the conditions were studied
    and are accepted, with name, position, signature, date and company stamp.

## Where money is allowed to appear

Section 9's tables are the ones bidders get wrong, usually by treating the offer as a
second copy of the cost model. Unless the tender demands per-line pricing inside the
offer document itself, keep the detail in the model and give the offer **one** priced
table — the summary — with every other table carrying identity and justification instead
of value:

| Table | Columns |
|---|---|
| Hardware | code, item, indicative specification, **basis** |
| Software | code, item, **basis** |
| Services | code, service line, **hours** |
| Summary | item, value — the only figures in the document |

This is not about hiding the price. It is that a per-line price in the offer is a number
that has to be maintained in two documents, and the second copy is always the one that
goes stale. The model holds the arithmetic; the offer holds the commitment.

**The basis column** answers the question an evaluator actually has about a line they did
not ask for: is this an item from the tender's own hardware table, or is it supplied to
discharge a clause elsewhere in the tender? Name the clause — "the backup obligation in
8.4", "the scanning obligation in 3.3" — and an unrequested item stops reading as padding
and starts reading as compliance. Cite the tender's own numbering.

**Keep the specification column short, and keep every mandated minimum intact.** Two
lines per item is plenty: model or equivalent, then the three or four characteristics
that matter. When shortening, preserve the tender's own form of every floor — "not less
than 20TB" stays "not less than 20TB", never "20TB". A minimum silently rewritten as a
fixed value narrows what can be delivered against it, and it is a bid defect rather than
an edit.

**Label columns in both languages** when the committee reads one language and the model
is written in another — `البند (Item)`. It costs nothing and it lets one person hold both
documents open.

**When a figure leaves a table, the sentences that pointed at it break.** After stripping
prices, sweep for "the total above", "the rate shown in §X", "priced separately below",
and for claims — "every item is priced separately" — that were true only while the price
columns existed. Redirect each to the summary table or to the cost model by name. Then
prove it: grep the finished document for the currency symbol, the currency name and
comma-grouped digits, and confirm every hit falls inside the summary table. Hours,
capacities, percentages and the exchange rate are not money.

**Keep the derivation beside the only priced table.** If the local-currency figures
include clearance, FX and channel margin, the summary note has to say so. "Converted at
50.26" standing next to a figure 19% above list × 50.26 reads as padding to anyone who
checks the arithmetic, and on a bid of any size somebody always does.

## Writing notes

**Use the client's words.** Where the tender names a product, a phrase or a quantity,
reproduce it. Quote the tender's own phrasing for a requirement and then state that the
design meets it — an evaluator matching text finds a match.

**Justify, don't assert.** "Eight-core processors were chosen deliberately because the
licence counts cores" is a defensible engineering decision. "High-performance servers"
is nothing.

**Derive the numbers.** Show the storage calculation, the effort estimate, the user
counts. A capacity figure with visible arithmetic behind it survives challenge; a round
number does not.

**Reconcile the effort estimate with the team.** If the organisation chart has
seventeen people over six months, the hours must be consistent with that capacity.
Bidders routinely present an effort estimate and a team structure that cannot both be
true.

**Never leave a placeholder in a delivered document.** If a value genuinely cannot be
known, say what it is waiting on, in a sentence written for the client to read.
