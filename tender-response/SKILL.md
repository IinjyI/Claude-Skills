---
name: "tender-response"
description: "Build a complete bid response from a tender document — an RFI, RFQ, ITT, or statement of requirements — producing a requirement compliance checklist, the technical offer document, an architecture diagram, a priced cost model with every unit price traced to an official manufacturer source, a vendor quotation pack, and an adversarial compliance audit. Use this whenever someone shares a tender, RFI, RFQ, ITT, \"كراسة شروط\", scope-of-work document, or bid pack and wants any part of a response built, priced, reviewed, or corrected — including narrower asks like \"check this offer against the tender\", \"price this bill of materials\", \"does our proposal comply\", \"draft the vendor RFQ emails\", or \"the client changed the required architecture, update the offer\". Also use it when revising an existing bid, producing solution variants at different price points, or hunting for licensing and compliance traps before submission."
---

# Tender response

A bid is a legal document that someone will read line by line against their own
requirements list, looking for reasons to disqualify you. Everything in this skill
serves one goal: when that person checks a claim, it holds.

Two failure modes destroy bids, and both are quiet. The first is a requirement that
was never noticed — a printer buried in a table, a mandated software product, a
signature block. The second is a number or a technical claim that does not survive
contact with the vendor's actual price list or the actual licence terms. The workflow
below is built to surface both before the client does.

## Before starting

Ask the user three things, unless the answer is already obvious from context:

1. **Which language should the deliverables be in?** Tenders are frequently written
   in a language the evaluation committee reads but the hardware distributors do not.
   The usual split is: client-facing documents in the tender's language, vendor and
   purchasing documents in English. Confirm rather than assume — some clients want
   bilingual, some want everything in English.
2. **Which deliverables do they want?** The full set is: compliance checklist,
   technical offer, cost model, vendor RFQ pack, audit report. Many requests only need
   two or three. The architecture diagram is not a separate pick on this list — treat
   it as part of the technical offer rather than something to opt into. Any tender
   specific enough to need a technical offer is specific enough to need a real rendered
   diagram behind its architecture section, whether the tender handed you a drawing to
   reproduce or only a scope-of-supply list to build one from (see step 2). Draw it
   without waiting to be asked; skip it only if the user explicitly says no diagram, or
   the request is narrow enough that no offer is being written at all (e.g. "just price
   this BOM"). This answer scopes the run; it is not standing permission to
   write the files. Each deliverable is confirmed separately at the moment it is about
   to be created — see "Confirm before each file" below.
3. **Is this one solution or several?** Many tenders contain a clause requiring a
   single technical solution and reserving the right to reject a bid that offers
   alternatives. If the user wants variants at different price points, each variant
   must be a **separate, complete, self-contained file set** — never options inside
   one document. Establish which variant is the compliance reference; the others are
   measured against it and must each state which requirements they give up.

Then set up a task list, because this workflow has many steps and the user will want
to see where it stands.

## Confirm before each file

Produce the deliverables **one file at a time**, and ask the user before creating each
one. Never generate the set in a single uninterrupted run.

Immediately before creating a file, tell the user in two or three lines what that file
will contain and what it is based on, then ask whether to create it now. Wait for an
answer. A useful prompt names the file, its format, and the one or two decisions baked
into it — for example: "Next is the cost model (xlsx): hardware at Dell's published
prices, licences at Microsoft ERP, 8 lines awaiting quotation. Create it now?" Use an
interactive options tool for the yes/no if one is available, otherwise ask in prose.

This matters because each file costs real time to build and inherits assumptions from
the ones before it. A user who sees the cost model's basis before it is written can
redirect it for free; a user who sees it afterwards pays for a rebuild. It also lets
someone take only the two deliverables they actually need without sitting through the
other three.

How to handle the answers:

- **Yes** — build that one file, present it, and summarise what it contains and what is
  still open. Then move to the gate for the next file.
- **No, skip it** — skip it and go to the next gate. Note anything downstream that
  becomes weaker without it (the audit is thinner without the checklist, for instance),
  but do not argue the point twice.
- **Change something first** — apply the change, restate the basis in one line, and ask
  again before building.
- **"Just do them all" / "stop asking"** — that is a standing instruction for the rest
  of the run. Respect it, build the remainder in order, and still present each file as
  it is finished rather than dumping them at the end.

Keep the gates in dependency order: checklist, then diagram and offer, then cost model,
then RFQ pack, then audit. Later files read earlier ones, so a skipped file changes what
the next gate should say.

Revisions to a file that already exists follow the same rule: confirm the change and its
consequences before rewriting, particularly when a figure moves and the other documents
will need regenerating to match.

## The workflow

Each numbered step below produces a deliverable. Run its gate first (see "Confirm before
each file"), then do the work.

### 1. Extract every requirement before writing anything

Read the tender end to end — the whole document, not the headline sections. Mandatory
items hide in general conditions, delivery terms, warranty clauses, acceptance
criteria and documentation lists, not just the technical scope.

Build a checklist where every row is one atomic, checkable requirement with a stable
ID. This checklist is the spine of everything downstream: the offer is written against
it, the cost model prices against it, the audit verifies against it.

`scripts/extract_tender.py` pulls text and page images out of PDF or DOCX. Read the
page images too — tender tables and architecture diagrams frequently survive extraction
as garbage text but are perfectly legible as pictures, and those tables are usually
where the mandatory hardware and software lists live.

`references/requirement-extraction.md` covers what to look for and where it hides.

### 2. Sketch and render the architecture

Do this right after the checklist exists, before pricing or writing — the topology
decided here is what step 3 prices and step 4 describes, not the other way round.
Pricing a database licence forces you to decide the edition, the metric and the CPU
core count; writing the offer forces you to describe the layers and justify each
technology choice. Both go more smoothly with a real diagram already in front of you
than with an architecture still living only in your head.

**If the tender contains its own architecture drawing, reproduce its topology element
for element** — same servers, same names, same boxes, same relationships, using the
tender's own labels. Deviating from a diagram the client drew reads as not having read
it. Additions are fine, but they belong in a visually distinct band so they read as
additions rather than substitutions.

**If it doesn't — the common case for a scope-of-supply-style tender with no drawing
of its own — build one anyway, derived from the requirement checklist.** A tender that
lists required components (a table of hardware/software line items, a scope of supply,
a list of integration points) without ever drawing them is still specifying an
architecture; it's just specifying it as a list instead of a picture. Group the listed
items into the layers the *proposed solution* actually flows through — field devices,
network/aggregation, processing, application/user-facing, storage, external
integrations, or whatever grouping matches this system rather than a fixed template —
and label each box with the specific product being supplied, not a generic role name.
Do not settle for prose instead: "the system has an edge layer and an application
layer" in a paragraph is not what an evaluator checking the offer's architecture
section is looking for, and it is not what `references/offer-structure.md` means by
"the architecture figure." An evaluator should be able to point at any box in the
picture and find the checklist line it answers.

Either way, give every box a type icon — camera, server, database, switch, and so on —
not just text; a shape sorts faster than a label does. `assets/diagram_template.html`
bundles a ready-made icon sprite along with a working box/connector layout, and
`scripts/render_diagram.py` renders the result to PNG through headless Chromium, which
handles right-to-left text and Arabic shaping correctly where plotting libraries do not.
`references/architecture-diagram.md` covers both cases in detail, plus the icon
catalogue and the layout and rendering conventions.

### 3. Build the cost model before the offer

Counterintuitive but load-bearing: the offer quotes numbers, so the numbers must exist
first, and the act of pricing surfaces technical decisions the offer then has to
describe. With the architecture already sketched in step 2, this is mostly a matter of
pricing what's already in the picture rather than making fresh design decisions mid-BOM.

**The pricing rule that matters more than any other: every unit price comes from the
manufacturer's own published price list, with the URL recorded next to it. If no
official price is published, the line is marked as awaiting a quotation, contributes
zero to the total, and the total is labelled a floor rather than a complete cost.
Never invent, estimate, or interpolate a unit price.**

This feels unhelpful in the moment and is the single most valuable discipline here.
An invented price that is wrong by 40% destroys credibility permanently; a line marked
"quotation required" is a normal, professional thing for a bid to contain. Estimates
are acceptable only for things no manufacturer publishes — freight, clearance, channel
margin, FX — and each must be visibly labelled as an estimate with its range.

`references/cost-model.md` has the workbook structure, the landed-cost build-up, and
the reconciliation checks.

#### Workbook conventions

- **First column is the offer's line code, not a serial number.** HW-01, SW-03, SV-07 —
  the same codes the offer uses, so the two documents can be read side by side. Where
  pricing forces a split the offer does not make (a rack and its PDUs have separate list
  prices but are one offer line), both rows carry the same code and a note says why.
- **One row per item, with a quantity column.** Three identical servers are one row at
  quantity 3, never three rows. Whatever differs between them (one runs the management
  tool only) belongs in that row's specification text.
- **Every lever is a cell on the Assumptions sheet**, including the labour rate. Service
  lines cost `hours × the rate cell`, so re-rating the whole bid is one edit and the
  offer's hours never drift from the model's money.
- **Sheets: Assumptions, Hardware, Software, Services, Summary, Sources.** Summary pulls
  from the others by formula; nothing is typed twice.
- **Freight from published weights, not a percentage of value.** A percentage is an
  invented number wearing a rate's clothing; a datasheet weight is a fact with a URL.
  The pricing rule applies to weights too — no published weight, no number.
- **Embed cached values before delivering**, with `scripts/embed_values.py`. openpyxl
  leaves formulas with no cached result, and Excel in Protected View — how a file that
  arrived by email first opens — does not calculate, so the recipient sees a column of
  zeros and reports the model as broken. LibreOffice always recalculates, which is why
  this defect survives every check that goes through it.
- **Look at the delivered file, not just the data.** Convert it to PDF or screenshot the
  sheets. A subtitle wrapped in an unmerged narrow column grows row 2 tall enough to hide
  the whole sheet; a code column too narrow for `HW-01` makes the first thing a reader
  sees the first thing that looks wrong. Both are invisible in the cell values.

`scripts/costmodel.py` scaffolds a workbook with these conventions already in place —
assumption references, the blue-input / black-formula / green-cross-sheet colour
convention, and a save that embeds cached values.

### 4. Write the technical offer

The offer answers the checklist in the client's own vocabulary. When a tender names a
product, a quantity or a phrase, use that product, quantity and phrase verbatim — an
evaluator matching line by line should find their own words. The architecture section
embeds the diagram rendered in step 2 — never a description of it in place of it.

`references/offer-structure.md` has the section skeleton and what belongs in each.

Two things bidders routinely omit that tenders routinely require: every item priced
separately (including training, which people bury inside services), and a signed and
stamped declaration that the bidder studied and accepts the conditions.

#### Where money is allowed to appear

Unless the tender demands per-line pricing inside the offer itself, keep the detail in
the cost model and give the offer **one** priced table — the summary — with every other
table carrying identity and justification instead of value:

| Table | Columns |
|---|---|
| Hardware | code, item, indicative specification, **basis** |
| Software | code, item, **basis** |
| Services | code, service line, **hours** |
| Summary | item, value — the only figures in the document |

The **basis** column is what an evaluator actually wants to know about a line they did
not ask for: is this an item from the tender's own hardware table, or is it supplied to
discharge a clause elsewhere in the tender ("the backup obligation in 8.4", "the
scanning obligation in 3.3")? Naming the clause turns an unrequested item from padding
into compliance. Cite the tender's own clause numbers.

Rules that go with this split:

- **Brevity must not weaken a commitment.** When shortening a specification, keep every
  mandated minimum in the tender's own form — "not less than 20TB" stays "not less
  than 20TB", never "20TB". A floor silently rewritten as a fixed value is a bid defect.
- **Bilingual column headers** when the committee reads one language and the model is
  written in another: `البند (Item)`. It costs nothing and lets one reader hold both
  documents open.
- **Removing a figure breaks the sentences that pointed at it.** After stripping prices,
  sweep for "the total above", "the rate shown in §X", "priced separately below", and
  for claims like "every item is priced separately" that were true only while the price
  columns existed. Redirect each to the summary table or the cost model by name.
- **Prove it, don't assume it.** Grep the finished offer for currency symbols, the
  currency name and comma-grouped digits, and confirm every hit falls inside the summary
  table. Hours, capacities, percentages and the exchange rate are not money.
- **Keep the derivation next to the only priced table.** If landed EGP figures include
  clearance, FX and channel margin, the summary note must say so. "Converted at 50.26"
  alone, next to a figure that is 19% higher than list × 50.26, reads as padding to
  anyone who checks the arithmetic — and someone always does.

### 5. Build the vendor RFQ pack

Three documents: a technical specification for distributors, an internal purchasing
letter, and ready-to-send vendor emails. Their job is to convert every "quotation
required" line into a real number, and to get written confirmation of licensing
assumptions the bid depends on. `references/rfq-pack.md` has the structure.

### 6. Audit adversarially, then fix

This step catches what the other five miss, and skipping it is how bad bids ship.

Spawn a subagent whose instructions are to **attack** the documents — not to review
them charitably. Give it the tender, the offer, the cost model, and the checklist, and
tell it to report only concrete defects it can quote or cite. Ask specifically for
contradictions between documents, claims the priced hardware cannot deliver, licensing
statements that are wrong, and requirements addressed nowhere.

`references/audit.md` is the standing defect checklist — the classes of error that
recur across bids. Run through it explicitly rather than trusting a general reading.

Then fix everything confirmed, and re-verify. A finding that gets acknowledged but not
fixed is worse than one never found. Re-run the audit after any restructuring, not only
after the first draft: moving columns and deleting sections creates fresh dangling
cross-references, and those are exactly what the audit is good at finding.

## Cross-document reconciliation

When a late change makes other finished documents stale, say which ones and ask before
regenerating each — the same gate as any other file. Leaving a set silently inconsistent
is worse than either answer.


Every figure that appears in more than one place must tie exactly. Before delivering,
grep each headline number across every document and confirm the counts make sense —
totals, subtotals, VAT, quantities, hours, and the count of items awaiting a quotation.
A cost model saying three items need quotations while the offer says two is exactly the
kind of small inconsistency an evaluator treats as evidence of carelessness.

When a column in the offer aggregates what the model splits per line, check it sums:
a weight column showing unit weights under a total that sums line weights is wrong even
though both numbers came from the model.

When the client changes something mid-flight — a new architecture, a different server
count — the change propagates into every document, including the ones that feel
peripheral. Search for the old value everywhere, including inside cached
table-of-contents entries and figure captions, which do not update themselves.

## Working with existing documents

When editing a `.docx` the user already has, edit the file rather than regenerating it,
so their formatting, styles and headers survive. `scripts/docx_surgery.py` provides
helpers for unpacking, merging split runs, setting table cell values, cloning rows,
repacking and validating. Regenerate from scratch only for genuinely new documents.
Keep each edit as a small re-runnable script over an untouched backup of
`word/document.xml`, so a layout change means editing one line and re-running the chain
rather than unpicking half-applied edits.

Word splits a single sentence across multiple runs unpredictably, so a
search-and-replace that works on one paragraph fails on the next. Merge runs first, and
when a replacement fails, look at the raw XML around the target before assuming the
text is absent. A page break Word inserted mid-sentence is a common cause: replace each
half in the two runs Word actually stores.

**Reshaping a table** is where this goes wrong most often, because the column count
lives in two places: `<w:tblGrid>` and one `<w:tc>` per row. Word renders cells the grid
does not describe, so both have to move. The helpers cover the three shapes this takes:
`Docx.keep_columns()` drops trailing columns — how a priced table becomes an unpriced
one — `Docx.rebuild_table()` replaces the contents while cloning the table's own cells so
fonts, shading and RTL settings survive, and `Docx.label_headers()` rewrites header
labels across every table at once, which is how bilingual headers get added. Beyond that:

- Clone rows from a **data** row, never a totals row — a totals row usually carries only
  two cells, and every value past the second is silently dropped.
- Keep data rows whole with `cantSplit`; a priced or specified line broken across a page
  reads as a truncated line. Both table helpers do this by default.
- Judge the result from the rendered PDF, not the XML. A header wrapping mid-word
  (`الكمي / ة`) means the column is too narrow; a table that gained columns usually
  needs a smaller font for that table alone.
- The contents page is cached text plus cached page numbers and does not update itself.
  Drop the entries of headings you removed with `Docx.drop_paragraph()`, fix the text of
  headings you renamed, and call `Docx.refresh_toc()` so Word rebuilds the page numbers
  when the file opens.

## Reference files

- `references/requirement-extraction.md` — building the checklist; where requirements hide
- `references/cost-model.md` — workbook structure, landed cost, official-source rule
- `references/offer-structure.md` — offer section skeleton
- `references/architecture-diagram.md` — reproducing the client's topology, or
  originating one from the requirement checklist when there isn't one; rendering
- `references/rfq-pack.md` — vendor specification, purchasing letter, emails
- `references/audit.md` — the standing adversarial defect checklist
- `references/licensing-traps.md` — software licensing traps that move six-figure sums

## Scripts

- `scripts/extract_tender.py` — PDF/DOCX to text plus page images
- `scripts/docx_surgery.py` — surgical DOCX editing helpers
- `scripts/render_diagram.py` — HTML to PNG via headless Chromium
- `scripts/recalc.py` — recalculate an XLSX through LibreOffice and dump computed values
- `scripts/embed_values.py` — write cached results into a formula workbook so Excel shows
  real numbers on open; run it on every workbook before delivery
- `scripts/costmodel.py` — workbook scaffolding: assumption references, the colour
  convention, and a save that embeds cached values