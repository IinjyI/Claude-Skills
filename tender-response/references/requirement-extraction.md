# Building the requirement checklist

The checklist is the spine of the whole response. Every downstream document is written
against it, and the audit verifies against it. If a requirement is missing here, it is
missing everywhere, and nobody notices until the evaluation committee does.

## Read the whole document

Requirements are not confined to the section labelled technical requirements. In
practice they are scattered across:

- **Scope / technical requirements** — the obvious place
- **Required hardware and required software tables** — often the single most binding
  content in the tender, and often a plain table with four or five rows. Every row is
  mandatory and every quantity is mandatory.
- **The client's own architecture drawing** — a picture is a requirement. Server
  counts, node placement, what shares storage, which component is dedicated to what.
- **General conditions** — country of origin, brand requirements, catalogues, sample
  inspection, single-solution clauses, source code ownership, security approvals
- **Delivery and SLA terms** — implementation window, fault response times, uptime
- **Warranty and maintenance** — warranty duration and start point, what it covers,
  post-warranty maintenance percentage and term
- **Acceptance criteria** — testing methodology, the categories the work is judged on
- **Documentation list** — often twenty or more named documents, each a deliverable
- **Pricing instructions** — frequently a requirement that every item is priced
  separately, sometimes naming categories explicitly (hardware / equipment / licences /
  training). Training buried inside a services line fails this.
- **Declarations** — a signed and stamped statement that the bidder studied and accepts
  the conditions is a common, commonly-missed requirement.

## Read the page images, not only the extracted text

PDF text extraction mangles tables and destroys diagrams, and right-to-left scripts
extract particularly badly — reversed, with broken glyph joins. The mandatory hardware
table and the architecture drawing are exactly the content most likely to be damaged.

Render the pages to images and look at them. `scripts/extract_tender.py` does both.
For any page that contains a table or a figure, trust the image over the text.

## One row per atomic requirement

Split compound sentences. "Encrypt network traffic with TLS and validate national ID
numbers" is two requirements with two different implementations and two different
places in the offer.

Give each row a stable ID and keep these columns:

| Field | Purpose |
|---|---|
| ID | Stable reference used by every other document |
| Source | Section or page in the tender, so it can be checked |
| Requirement | Quoted or closely paraphrased, in the tender's own words |
| Type | Mandatory / evaluated / informational |
| Status | MET / PARTIAL / NOT MET |
| Where addressed | Section of the offer, or line of the cost model |
| Note | How it is met, or why it is not |

## Quote the client's vocabulary

If the tender says "Reporting Tool" as a distinct software line, the offer should
contain a line called Reporting Tool licensing a named product — not a paragraph
explaining that a feature of the database covers that need. That substitution may be
technically sound and commercially sensible, but it is a deviation, and a deviation
that goes undeclared is the kind of thing that loses bids. Declare it, or comply.

The same applies to quantities. If the table says three servers, one storage array, one
rack and one printer, the bill of materials contains exactly those, with those names, in
those quantities. Extra items are usually allowed — most tenders carry a clause
obliging the bidder to supply whatever the system needs to work — but they belong in a
clearly separate group, with the clause cited.

## Mark deviations honestly, in the compliance table

When a variant knowingly does not meet a requirement, the compliance table must say
NOT MET with a one-line reason. A compliance table where every row says "fully
compliant" while the cost model records two requirements as unmet is not a compliance
table, it is a liability — the committee reads the table.

## Watch for the single-solution clause

Many tenders state that the bidder submits one technical solution and that offering
several entitles the committee to pick one and reject the rest without explanation.
Under such a clause:

- Alternatives inside a document are a defect. "Storage array or equivalent tape
  library" is two solutions.
- Pricing metric comparisons are acceptable if framed explicitly as financial
  information about one solution rather than as a choice between two.
- Genuine variants belong in separate complete file sets, offered to the client as a
  commercial conversation, not stacked inside one submission.
