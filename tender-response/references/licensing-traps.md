# Licensing traps

Software licensing is where bids lose money quietly. The pattern is always the same: an
assumption that sounds obviously true, is not verified, and is worth a large sum.

**Verify current terms before relying on any of this.** Vendors change licensing, and a
rule that held for one release often does not hold for the next. Search the vendor's own
documentation and price list, cite what you find, and get the distributor to confirm in
writing the assumptions the bid depends on.

## The general traps

**Editions differ in features, not just price.** A capability available in a premium
edition frequently does not exist in a cheaper one, and a design that assumes it does is
technically unbuildable. Check the feature against the edition explicitly rather than
against the product name.

**Features get withdrawn between releases.** A capability included in one release can be
removed from a cheaper edition in the next, so a design carried over from an older
project can be silently invalid. Check the licensing document for the specific release
being proposed.

**Restricted-use licences are narrow.** Management, monitoring and backup tools often
ship with a bundled licence for a component they need — a repository database, an
embedded engine. That grant covers that use only. Running anything else on it — a test
instance, a staging copy, a migration target, a second application — is unlicensed, and
it is a natural mistake because the server appears to already have a licence.

**Core-based metrics make CPU choice a licensing decision.** Where licences count cores
rather than sockets, a processor with four times the cores costs four times the licence.
The hardware difference may be a few thousand; the licence difference can be millions.
When this applies, say so in the offer, and flag it as a decision that must survive to
the purchase order — a well-meaning upgrade at ordering time is catastrophic.

**Metric minimums are floors, not break-even points.** A per-user metric with a minimum
of N users costs the same for one user as for N. Break-even against a per-processor
metric is where per-user cost equals per-processor cost, usually a much larger number.
Compute both and label them correctly.

**Passive nodes may or may not be free.** Failover rules that allow an unlicensed
standby are conditional — on how many days a year it runs, on whether storage is shared,
on the cluster technology. Get it in writing; it is the price of a second full licence
set.

**Support year one is not the warranty period.** Support usually starts at licence
delivery; warranty usually starts at acceptance, months later. If the warranty obliges
the bidder to supply product updates, it needs active support for its whole span, which
outlasts year one. Either price the second year or disclose the gap explicitly.

**Socket, core and thread caps.** Cheaper editions cap the hardware they may run on.
Specifying a machine that exceeds the cap is a licensing breach, and specifying one
whose capacity the edition cannot use is money wasted. Both are worth catching.

**End-of-support releases.** Choosing an old release to obtain a feature withdrawn later
is sometimes commercially rational, but it means no security patches. Disclose the
lifecycle position prominently, and confirm with the distributor that installation media
are still obtainable — vendors remove old releases from public download.

**Zero-cost claims need citations.** "Included with the licence" is a claim like any
other. Find the vendor page that says so, cite it, and have the distributor confirm.

## Recording licensing in the cost model

For each licence line, write out the metric and the counting rule in words —
"processors = total cores × core factor; 2 sockets × 8 cores × 0.5 = 8 per server, 16
across the cluster" — so an auditor can check the arithmetic without knowing the
product. Include zero-cost lines explicitly with their sources, because the absence of a
line is indistinguishable from an oversight.
