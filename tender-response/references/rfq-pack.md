# The vendor RFQ pack

Three documents whose job is to turn every "quotation required" line into a real number,
and to get licensing assumptions confirmed in writing before the bid is committed.

Write these in the language the distributors work in, which is often not the language of
the tender. English is the usual answer; confirm with the user.

## 1. Technical specification for distributors

The document attached to every vendor email. Numbered items, each with the
specification, the quantity and any constraint that decides compliance.

- Separate the tender-mandated items from supporting items, so a distributor
  understands which quantities are negotiable and which are not.
- State every constraint that could disqualify a substitution: country of manufacture,
  interface type, capacity measured as usable rather than raw, form factor, socket count
  where licensing depends on it.
- Ask for a response schedule: unit price, lead time, country of manufacture, and
  whether the model is scheduled for end of sale.
- Include the licensing questions that need written answers, each phrased so the answer
  is a yes, a no, or a citation.

## 2. Internal purchasing letter

Addressed to the purchasing department, explaining what is needed and why it is urgent.
Distinct from the vendor documents because it can be candid: it can say the internal
estimates were wrong, that a line dominates the bid, that a decision is blocked.

- Which items need quotations, grouped by distributor
- The commercial basis: currency, incoterms, tax shown separately, validity period
  matched to the bid's own validity
- Deadline, and what is blocked until the quotations arrive
- The documentary requirements the tender imposes — certificates of origin,
  manufacturer catalogues, licences issued in the client's name

## 3. Vendor emails

Ready to send, one draft per distributor, with bracketed fields for names and dates.

Each should carry:

- A short summary of the scope so it can be routed internally without opening the
  attachment
- The two or three constraints that decide whether the quotation is usable at all
- Any correction to an assumption the vendor might otherwise make — if earlier
  correspondence named a technology the bid has since changed, say so explicitly
- A request to acknowledge within a stated period, so a silent non-response is caught
  while there is still time

## What to ask for in writing

Bids depend on licensing assumptions that are usually correct and occasionally
expensive. Get each confirmed by the distributor, in writing, with a citation:

- That a component claimed as included at no cost genuinely is, and on which releases
- The exact scope of any restricted-use licence the bid relies on
- The minimum licence count that applies under a per-user metric, and how the minimum is
  counted — per server, per processor, per deployment
- Whether a passive node in a failover configuration needs licensing
- Which release is required for a feature the design depends on
- Renewal cost for support years beyond the first, and the annual uplift

## Commercial basis to state every time

- Prices in the tender's currency, inclusive of duty, clearance, freight and delivery,
  with tax on a separate line and the exchange rate stated with its date
- Validity at least matching the bid's own validity to the client
- Firm lead times per line, flagging anything that threatens the implementation window
- Best commercial price rather than list — published list pricing is rarely where this
  equipment transacts, and a bid built on list is uncompetitive
- Alternatives welcome, but quoted alongside the specified item rather than instead of
  it, so the comparison stays visible
