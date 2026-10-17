# The architecture diagram

## Reproduce the client's topology

If the tender contains an architecture drawing, that drawing is a requirement. Rebuild
its topology element for element:

- the same components, in the same relationships
- the same names — if the drawing labels a box "Application Node 1", the diagram says
  Application Node 1, not "app server"
- the same groupings — if two roles sit inside one server box, they stay inside one
  server box
- any annotation the client wrote on their own drawing, preserved verbatim

A diagram that reorganises the client's architecture into a cleaner shape reads as not
having looked at theirs. Improvements to the topology are a conversation to have
explicitly, not something to slip into a picture.

Components the bid adds beyond the client's drawing go in a visually distinct band —
dashed border, separate area, a heading saying they are supporting components supplied
under other clauses of the tender. Then it is obvious at a glance what came from the
client and what the bidder added.

## Originate one when the tender has none

Most tenders don't hand you a drawing. What they hand you instead is a scope of
supply, a required-hardware-and-software table, or a technical requirements section —
a system described as a list rather than a picture. That list is still an
architecture; nobody has drawn it yet. Don't let the absence of a client drawing turn
into the absence of a diagram, and don't let a paragraph of prose stand in for one —
`references/offer-structure.md` calls for "the architecture figure" in the offer's
solution section for a reason: it's the page an evaluator actually looks at first, and
a wall of text describing layers is not what that instruction means.

**Derive the diagram from the checklist, not from a stock template.** Walk the
requirement rows that name a component or a function, and group them into the layers
the *proposed solution* actually flows through — where data or control genuinely
moves from one piece to the next. A camera and safety-monitoring system might flow
field devices → network/recording → AI processing → operator application → storage →
external integrations; a records-management system might flow client workstations →
application/web tier → database → shared storage → backup; a plant-control retrofit
might flow field instruments → PLC → SCADA → historian. There is no one correct
skeleton — the point is to draw the system being proposed, not to fill in a template
that happens to have the right number of boxes. If the bidder already has a standard
reference architecture for this kind of system (a house diagram, a product's usual
deployment picture), start from that skeleton, but replace every generic or example
device name with the actual product being supplied in this bid, exactly as if you were
never going to look at the generic version again.

**Every box should answer to a requirement.** Label boxes with the specific product
and, where the tender numbers its requirements, a small tag naming which item it
satisfies — "NVR — Dell PowerEdge R760xa (SOS #4)" rather than just "NVR." Where several
boxes answer the same requirement item, or one box answers several, that's fine and
worth showing; what isn't fine is a box with no requirement behind it, or a mandatory
line item with no box anywhere in the picture. This is the same discipline as the
compliance table, in picture form — an evaluator should be able to point at any box and
find the checklist row it came from.

**A client drawing always wins.** If a layout drawing or architecture sketch arrives
after the diagram was built — a common pattern, since some tenders promise one "for
reference" without including it — switch to reproducing that drawing exactly per the
rule above. A diagram the bidder invented is a starting position, not something to
defend once the client's own version is in hand.

The rendering mechanics below apply the same way whether the topology was copied from
the client or derived from their requirement list — the reasons to render through a
browser rather than a plotting library don't depend on where the topology came from.

## Rendering

Build the diagram as an HTML page and screenshot it with headless Chromium.
`scripts/render_diagram.py` does this; `assets/diagram_template.html` is a working
starting point with absolutely-positioned boxes and an SVG overlay for connectors.

This route exists because of text shaping. Plotting libraries generally do not shape
Arabic or other cursive scripts and do not handle right-to-left runs, so labels come
out disconnected and reversed. A browser does both correctly through HarfBuzz. It also
gives real layout control, web fonts, and CSS for styling.

Check which fonts actually exist before relying on one — `fc-list :lang=ar family` and
equivalents. Where no font for the script is installed, GNU FreeFont (`FreeSerif`)
covers a wide range and is present on most Linux images.

Set `deviceScaleFactor` to 2 or 3 so the image stays sharp when the document is
printed. Screenshot the container element rather than the viewport.

## Icon set

Boxes carry a small type icon, not just text — a camera icon, a server icon, a
database cylinder. A reader sorts a diagram by shape before they read a single label;
a page of uniform text boxes makes them do that sorting from words alone, which is
slower and, in a dense diagram, actually more error-prone than glancing at pictograms.
The icons the client's own drawing used (if there was one) are exactly this kind of
shape — reproducing their topology means reproducing that visual vocabulary too, not
just the box labels.

`assets/diagram_template.html` bundles a sprite of ready-made icons as SVG `<symbol>`
elements, hidden in the document so referencing them costs nothing in the layout. Use
one as the first child of a `.box`:

```html
<div class="box" style="left:180px; top:300px; width:420px; height:140px">
  <svg class="icon"><use href="#icon-server"/></svg>
  <div class="ar">AI Processing Server</div>
  <div class="en">Dell PowerEdge R760xa</div>
</div>
```

The icon inherits the diagram's palette automatically — `.icon { color: var(--line) }`
sets the CSS `color` the SVG's `stroke="currentColor"` reads, so no icon needs editing
to match a different document's theme.

**Catalogue** (all in `diagram_template.html`'s sprite):

| id | Use for |
|---|---|
| `icon-camera` | Cameras — CCTV, thermal, PTZ, any field-mounted imaging device |
| `icon-server` | Application servers, NVRs, AI/inference servers, general compute |
| `icon-database` | Databases, a database role inside a server box |
| `icon-storage` | Storage arrays, NAS, backup units, archive filesystems |
| `icon-switch` | Network switches, media converters |
| `icon-workstation` | Client workstations, operator terminals, HMI screens |
| `icon-plc` | PLCs, controllers, any embedded/industrial control device |
| `icon-alarm` | Sirens, beacons, alarm/notification devices |
| `icon-cloud` | External or cloud-hosted systems, remote monitoring |
| `icon-integration` | Integration points, REST APIs, SCADA/PLC handoffs |
| `icon-firewall` | Firewalls, security appliances, network boundaries |
| `icon-printer` | Printers, scanners, other peripherals |
| `icon-generic` | Anything that doesn't fit the above — a labelled box beats a wrong icon |

**Adding a new one.** A tender's scope of supply regularly names something outside this
list — a gas detector, a UPS, a radio, a boom barrier. Add a `<symbol>` to the sprite
rather than leaving the box bare or forcing a mismatched icon onto it: same `viewBox="0
0 48 48"`, same stroke-only convention (`fill="none" stroke="currentColor"
stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`, filled dots only for
small status-light accents). That convention is what makes a dozen different icons read
as one drawing instead of a clip-art collage assembled from different sources — and it's
also why this sprite is hand-drawn rather than pulled from an icon font or CDN: the
render pipeline has no network access, and a mismatched borrowed icon set is as
noticeable as a mismatched font. `icon-generic` (a plain labelled box with a center dot)
is always an acceptable fallback when a one-off doesn't justify a new symbol.

## Matching the document

Match the aspect ratio to the space in the document. When replacing an image inside an
existing `.docx`, read the existing `<wp:extent>` from the document XML and size the new
render to the same ratio, so the swap needs no repositioning. A tolerance of a fraction
of a percent is invisible.

Match the palette to the document's other figures so the set reads as one deck.

## Wire connectors from box geometry, not by eye

The boxes are positioned with `left/top/width/height`; the connectors are separate
`<path>` elements with their own hand-typed coordinates. Nothing keeps the two in sync
automatically, and a path whose numbers merely *look* plausible in the markup is easy
to ship without noticing it doesn't actually touch either box. Two ways this goes wrong,
both invisible until the render is inspected closely:

- **A straight line assumes alignment that isn't there.** A vertical path at a fixed x
  only reaches a target box if that box actually spans that x. Four source boxes spread
  across a row rarely share one x with a single narrower target below them — the two
  outer ones need a genuine diagonal to the target's edge, not a copy-pasted vertical
  line that happens to land beside the box instead of on it.
- **An endpoint is arithmetically wrong.** `top + height` for the box above has to equal
  the y a connector claims as its target's edge; typing the target box's `top` from
  memory instead of computing it is exactly how a path ends up a few dozen pixels short,
  visibly not touching the box it's supposed to reach.

Before drawing a path, write down the actual edge you're connecting to as a comment —
`<!-- switch bottom edge (y=top+height=420) -> AI server top edge (y=490) -->` — using
the real numbers from the box's own `style` attribute, not remembered or estimated ones.
If the comment's arithmetic doesn't match the path's coordinates, the path is wrong, and
that mismatch is far easier to catch in the numbers than by staring at a rendered image.
Do this for every connector, not just the ones that look risky — the switch-to-camera
case above looked like an ordinary vertical line right up until the render showed two of
the four arrows pointing at empty space beside the box.

`scripts/render_diagram.py` already prints a reminder to look at the output before using
it; treat "does every arrow visibly touch both the box it starts from and the box it
ends at" as the specific thing that reminder means, not a general glance. A crossing
line or a slightly-off angle is a style problem; an arrow that doesn't touch a box is a
diagram that misrepresents the architecture it claims to show, in a document an
evaluator will study closely.

## Layout that survives being read

- Flow top to bottom in the direction the system actually flows — users, application,
  database, storage.
- Keep connector lines short and avoid crossings; a crossing is usually a sign two
  boxes are in the wrong order.
- Where an arrow would imply a relationship that is not real, leave it out. A dashed
  management link that appears to point at storage rather than at the databases it
  manages is worse than no arrow.
- Put the technology names in the boxes. A box saying "Database Node 1" tells an
  evaluator nothing; "Database Node 1 — [product and edition]" answers their question.
- Bilingual labels work well: the local-language name for the reader, the tender's
  English term underneath so it matches their requirement list.
- Give every box an icon from the catalogue above. A diagram where some boxes have one
  and others don't reads as unfinished; when nothing fits, `icon-generic` is the
  deliberate choice, not skipping the icon.

## Keep it current

The diagram is an image, so it does not change when the text does. Whenever an edition,
product, topology or count changes anywhere in the bid, re-render the diagram. A picture
still naming last week's database edition is one of the easiest defects for an evaluator
to spot and one of the hardest for a bidder to notice.
