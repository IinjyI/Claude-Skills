// Two looks with the site in a floating window.
//   paper    drafting paper: the window casts its shadow on the sheet, a marker lands on what is being shown, and a loupe enlarges it beside a numbered note
//   colour   the entity's own colours: the same window over a deep, slowly moving background ("ground": "flat" one even colour, "night" a night outside); the notes are large words
// Filmed as a phone (site.mobile) it is a phone that floats there. Nothing ever comes nearer or goes away: the loupe gives the detail. Three layouts: upright, wide, square.
const PAPER = (VIDEO.look || 'paper') === 'paper', SHEET = PAPER ? C.paper : C.deep, INK = PAPER ? C.ink : '#ffffff', DIM = PAPER ? alpha(C.ink, .72) : 'rgba(255,255,255,.78)', FAINT = a => alpha(INK, a), BACK2 = VIDEO.ground ? tint(C.deep, '#ffffff', .06) : tint(C.deep, C.main, .3), MARKC = readable(C.accent, PAPER ? SHEET : BACK2, PAPER ? 2.6 : 4.4);
const HEAD = [].concat(VIDEO.headline || BRAND.title || '').filter(Boolean), PHONE = !!SITE.mobile, LOUPE_ON = VIDEO.loupe !== false, CROP = PHONE ? 170 : 300;                  // CROP: how many of the page's pixels the loupe shows across
const L = PHONE ? (TALL ? { win: [S(742), S(1034), S(520)], head: { x: S(66), y: S(250), size: S(132), w: W - S(132), lead: .98 }, loupe: [S(226), S(1370), S(150)], note: [S(66), S(640), S(366)], elbow: S(446), rail: [S(72), W - S(72), S(1792)], card: [S(66), S(136), W - S(132), S(330)] }
  : WIDE ? { win: [S(1452), S(540), S(436)], head: { x: S(110), y: S(214), size: S(112), w: S(960), lead: 1 }, loupe: [S(890), S(690), S(180)], note: [S(110), S(520), S(500)], elbow: S(1150), rail: [S(112), S(1110), S(988)], card: [S(110), S(500), S(900), S(330)] }
  : { win: [S(806), S(540), S(414)], head: { x: S(60), y: S(150), size: S(86), w: S(500), lead: 1 }, loupe: [S(196), S(838), S(118)], note: [S(60), S(376), S(470)], elbow: S(562), rail: [S(60), S(540), S(1012)], card: [S(60), S(400), S(490), S(330)] })
  : TALL ? { win: [W / 2, S(839), S(910)], head: { x: S(66), y: S(280), size: S(150), w: W - S(132), lead: .973 }, loupe: [S(292), S(1452), S(196)], note: [S(548), S(1318), S(462)], elbow: S(1212), rail: [S(72), W - S(72), S(1792)], card: [S(72), S(1290), W - S(144), S(330)] }
  : WIDE ? { win: [S(672), S(584), S(1092)], head: { x: S(110), y: S(150), size: S(92), w: S(1700), lead: 1, one: true }, loupe: [S(1588), S(410), S(208)], note: [S(1376), S(684), S(450)], elbow: S(1282), rail: [S(112), W - S(112), S(1000)], card: [S(1310), S(400), S(500), S(420)] }
  : { win: [W / 2, S(424), S(720)], head: { x: S(66), y: S(116), size: S(80), w: W - S(132), lead: 1, one: true }, loupe: [S(176), S(822), S(110)], note: [S(330), S(764), S(680)], elbow: S(690), rail: [S(66), W - S(66), S(994)], card: [S(66), S(724), W - S(132), S(220)] };
let BODY;                                                     // the window as a solid thing: its size on the film and its frame
const TAU = Math.PI * 2;
const hang = t => pose({ x: L.win[0], y: L.win[1] + S(4) * Math.sin(TAU * t / 6.8), rx: -4 + 1.4 * Math.sin(TAU * t / 17 + .5), ry: 6.9 * Math.sin(TAU * t / 23 - .4) + 1.7 * Math.sin(TAU * t / 9.7 + 1.1), rz: .46 * Math.sin(TAU * t / 13) });          // a slow float
const onWin = (M, x, y) => spot(M, (x / WIN.w - .5) * BODY.w, (.5 - (y + WIN.bar) / WIN.h) * BODY.h, BODY.d / 2);        // where a point of the page is seen

show({
  async load() { await takeLoad(); await cardLoad(); SHOW.dur = TAKE.empty ? VIDEO.seconds || 10 : TAKE.seconds; const w = L.win[2]; const k = w / 390; BODY = PHONE ? { w, h: w * WIN.h / WIN.w, d: 38 * k, e: 11 * k, r: 58 * k, bevel: 8 * k, glass: 47 * k } : { w, h: w * WIN.h / WIN.w, d: S(22), e: S(11), r: S(20), bevel: S(4), glass: S(11) }; },
  async draw(t) {
    const M = hang(t), shown = await siteAt(t); if (PAPER) ground(); else colours(t);
    begin3(); plane(mul(M, TR(S(26), S(-34), S(-150))), BODY.w + S(260), BODY.h + S(260), { kind: 'shadow', bw: BODY.w * 1.0, bh: BODY.h * 1.0, blur: S(80), r: S(60), alpha: PAPER ? .30 : .55, color: PAPER ? '#2a2018' : '#000000' });
    slab(M, { w: BODY.w + BODY.e * 2, h: BODY.h + BODY.e * 2, d: BODY.d, r: BODY.r, e: BODY.bevel, kind: 'device', tex: texture('win', shown, true), side: PHONE ? '#b9bcc6' : '#24262d', rear: '#24262d', screen: [BODY.w, BODY.h, BODY.glass], gloss: .85 });
    if (PHONE) { const k = BODY.w / 390; for (const [x, y, h] of [[1, 150, 74], [-1, 196, 46], [-1, 128, 46]]) slab(mul(M, TR(x * (BODY.w / 2 + BODY.e + .6 * k), y * k)), { w: 6 * k, h: h * k, d: 13 * k, r: 2.6 * k, e: 1.6 * k, kind: 'plain', face: '#b9bcc6' }); } end3();
    const leave = PHONE && TALL ? 1 - soft(seg(t, TAKE.cut - .1, TAKE.cut + .25)) : 1; if (leave > 0) { g.save(); g.globalAlpha = leave; headline(t); g.restore(); } if (PAPER) sizes(M);                    // on an upright film with a phone the last card takes the headline's place
    for (const [i, n] of TAKE.notes.entries()) { const a = noteAt(n, t); if (a > .001) annotate(n, i, a, M, pointAt(n, t), shown); }
    const j = TAKE.notes.findIndex(n => n.a + .3 > t), next = TAKE.notes[j], from = j > 0 ? TAKE.notes[j - 1].z : 0; if (next && t >= from && next.a - from > 1) waiting(next, j, soft(seg(t, from, from + .4)) * (1 - soft(seg(t, next.a, next.a + .3))), soft(seg(t, from, next.a)));
    if (t >= TAKE.cut) lastCard(t - TAKE.cut, L.card, { ink: INK, accent: MARKC, soft: DIM, back: SHEET }); if (VIDEO.rail !== false) rail(t); if (PAPER) grain(.05);
  },
});

// ---------- the sheet ----------
let GROUND = null;
function ground() { if (!GROUND) { GROUND = sheet(); const keep = g; g = GROUND.getContext('2d'); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, tint(SHEET, '#ffffff', .45)); q.addColorStop(.62, tint(SHEET, '#d8d2c4', .22)); q.addColorStop(1, tint(SHEET, '#cfc8b8', .42)); g.fillStyle = SHEET; g.fillRect(0, 0, W, H); g.save(); g.translate(L.win[0], L.win[1]); g.scale(W * .8, H * .5); g.fillStyle = q; g.fillRect(-9, -9, 18, 18); g.restore(); dots(C.ink, .16); const m = S(44), k = S(30); for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) line([[x + a * k, y], [x, y], [x, y + b * k]], alpha(C.ink, .55), S(2)); g = keep; } g.drawImage(GROUND, 0, 0); }
function colours(t) { if (VIDEO.ground === 'flat') return fill(C.deep); if (VIDEO.ground === 'night') return night(t); sky(tint(C.deep, C.main, .10), tint(C.deep, '#000000', .35), 0, 0, W * .6, H); halo(W * (.16 + .06 * Math.sin(t / 5)), H * .10, Math.max(W, H) * .62, C.main, .42); halo(W * (.96 + .05 * Math.sin(t / 6.5 + 1)), H * (.70 + .04 * Math.cos(t / 7)), Math.max(W, H) * .5, C.second, .24); halo(W * .30, H * 1.06, Math.max(W, H) * .42, C.third, .10 + .03 * Math.sin(t / 4)); dots('#ffffff', .05); }
function headline(t) {
  if (!HEAD.length) return; const o = L.head, rows = o.one ? [HEAD.join(' ')] : HEAD, size = Math.min(...rows.map(r => o.size * Math.min(1, o.w / Math.max(1, rich(r, 0, 0, { size: o.size, track: -o.size * .035, draw: false })))));
  rows.forEach((r, i) => { const p = PAPER ? 1 : out3(seg(t, -.4 + i * .08, .2 + i * .08)); if (isAr(r)) return text(r, W - o.x, o.y + i * size * 1.2, { size, weight: 700, color: INK, align: 'right' }); rich(r, o.x, o.y + i * size * o.lead + (1 - p) * S(20), { size, color: INK, accent: MARKC, track: -size * .035, alpha: p }); });
}
const LABELS = {};
function sizes(M) {                                           // the page's size, as on a drawing
  const [a, b, c] = [[-1, 1], [1, 1], [1, -1]].map(([x, y]) => spot(M, x * (BODY.w / 2 + BODY.e), y * (BODY.h / 2 + BODY.e), BODY.d / 2));
  const one = (p, q, name, turn) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = dy / l * S(34), ny = -dx / l * S(34), A = [p[0] + nx, p[1] + ny], B = [q[0] + nx, q[1] + ny]; for (const [f, to] of [[p, A], [q, B]]) line([[f[0] + nx * .25, f[1] + ny * .25], [to[0] + nx * .25, to[1] + ny * .25]], FAINT(.4), S(1.5)); line([A, B], FAINT(.55), S(1.5));
    const w = wide(name, S(17), 500, { family: FONT.mono, track: S(2) }) + S(20), im = LABELS[name] ||= (() => { const z = sheet(w * 4, S(26) * 4), k = z.getContext('2d'); k.scale(4, 4); k.fillStyle = tint(SHEET, '#ffffff', .2); k.fillRect(0, 0, w, S(26)); k.font = `500 ${S(17)}px ${FONT.mono}`; k.letterSpacing = `${S(2)}px`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = alpha(C.ink, .75); k.fillText(name, w / 2, S(14)); return z; })(); g.save(); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); g.rotate(Math.atan2(dy, dx) + turn); g.drawImage(im, -w / 2, -S(13), w, S(26)); g.restore(); };
  if (TAKE.empty) return; one(a, b, `${WIN.w} PX`, 0); one(b, c, `${WIN.h} PX`, Math.PI);
}

// ---------- a note: marker, leader, loupe, words ----------
function annotate(n, i, a, M, at, shown) {
  const [x, y] = onWin(M, at[0], at[1]), p = soft(cl(a / .3)), [lx, ly, lr] = L.loupe, el = L.elbow, sure = soft(at[2] ?? 1); g.save(); g.globalAlpha *= sure; g.strokeStyle = MARKC; g.lineWidth = S(3); g.beginPath(); g.arc(x, y, S(13) * p, 0, 7); g.stroke(); disc(x, y, S(3.2) * p, MARKC); for (let k = 0; k < 4; k++) { const q = k * Math.PI / 2; line([[x + Math.cos(q) * S(17) * p, y + Math.sin(q) * S(17) * p], [x + Math.cos(q) * S(25) * p, y + Math.sin(q) * S(25) * p]], MARKC, S(2.5)); }
  const go = soft(cl((a - .12) / .5)), la = LOUPE_ON ? soft(cl((a - .4) / .5)) : 0, nx = L.note[0]; if (PHONE) line([[x - S(26), y], [el, y], [el, LOUPE_ON ? ly : L.note[1] - S(10)], [LOUPE_ON ? lx + lr + S(22) : nx + L.note[2] * .5, LOUPE_ON ? ly : L.note[1] - S(10)]], MARKC, S(2.5), go); else if (LOUPE_ON) line(WIDE ? [[x + S(26), y], [el, y], [el, ly], [lx - lr - S(22), ly]] : [[x, y + S(26)], [x, el], [lx, el], [lx, ly - lr - S(22)]], MARKC, S(2.5), go); else line(WIDE ? [[x + S(26), y], [el, y], [el, L.note[1] - S(10)], [nx - S(20), L.note[1] - S(10)]] : [[x, y + S(26)], [x, el], [L.rail[0], el], [L.rail[0], L.note[1] - S(40)]], MARKC, S(2.5), go); g.restore();
  if (la > 0) loupe(n, la * sure, at, shown); words(n, i, a);
}
/** how many of the page's pixels the loupe shows across: enough for the whole of what the note points at, but always enlarged */
const oneLine = n => n.size && n.size[1] < n.size[0] * .3, cropOf = n => { if (n.wide) return n.wide; const most = 2 * L.loupe[2] / (1.1 * BODY.w / WIN.w), w = n.size && Math.max(n.size[0], n.size[1]) * (oneLine(n) ? 1.07 : 1.16); return Math.min(most, w && (w < CROP * 1.9 || oneLine(n)) ? Math.max(CROP * .66, w) : CROP); };
/** a line that is wider than the loupe is shown from its beginning, not from its middle */
const lookAt = (n, at, crop) => oneLine(n) && !n.wide && n.size[0] > crop ? [at[0] + (n.size[0] / 2 - crop * .44) * (isAr(n.title || '') ? 1 : -1), at[1], at[2]] : at;
function loupe(n, a, at, shown) {
  const [x, y, r0] = L.loupe, r = r0 * (.9 + .1 * a), crop = cropOf(n), half = crop / 2 * WIN.k; at = lookAt(n, at, crop); const cx = cl(at[0] * WIN.k, half, shown.width - half), cy = cl((at[1] + WIN.bar) * WIN.k, half, shown.height - half); g.save(); g.globalAlpha *= a; g.shadowColor = PAPER ? 'rgba(40,30,20,.28)' : 'rgba(0,0,0,.5)'; g.shadowBlur = S(40); g.shadowOffsetY = S(16); disc(x, y, r, '#0c0e13'); g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(shown, cx - half, cy - half, half * 2, half * 2, x - r, y - r, r * 2, r * 2); const ox = x + (at[0] * WIN.k - cx) / half * r, oy = y + ((at[1] + WIN.bar) * WIN.k - cy) / half * r; if (Math.hypot(ox - x, oy - y) > S(6)) { g.strokeStyle = MARKC; g.lineWidth = S(2.5); g.beginPath(); g.arc(ox, oy, S(16), 0, 7); g.stroke(); } g.restore();
  g.strokeStyle = PAPER ? SHEET : '#ffffff'; g.lineWidth = S(7); g.beginPath(); g.arc(x, y, r + S(1.5), 0, 7); g.stroke(); g.strokeStyle = INK; g.lineWidth = S(2); g.beginPath(); g.arc(x, y, r + S(7), 0, 7); g.stroke(); for (let k = 0; k < 4; k++) { const q = k * Math.PI / 2; line([[x + Math.cos(q) * (r + S(7)), y + Math.sin(q) * (r + S(7))], [x + Math.cos(q) * (r + S(19)), y + Math.sin(q) * (r + S(19))]], INK, S(2)); }
  const by = (2 * r0 / crop) / (BODY.w / WIN.w); if (by >= 1.3) text(`${by.toFixed(1)}×`, x + Math.cos(.8) * (r + S(36)), y + Math.sin(.8) * (r + S(36)) + S(7), { size: S(19), weight: 600, family: FONT.mono, color: INK, align: 'center' }); g.restore();
}
function words(n, i, a) {
  const p = soft(cl((a - .5) / .5)), { x, y, max, ar, align: al, big } = noteBox(n.title), off = (1 - p) * S(26) * (ar ? -1 : 1); g.save(); g.globalAlpha *= p;
  text(`${pad(i + 1, 2)}${n.tag ? ' — ' + tagged(n.tag) : ''}`, x + off, y, { size: S(20), weight: 600, family: FONT.mono, track: spaced(3.2), color: MARKC, align: al }); const rows = titled(n.title, max, big, 600); rows.forEach((r, k) => titleRow(r, x + off - S(2), y + S(70) + k * big * 1.11, { size: big, weight: 600, color: INK, accent: MARKC, track: -big * .02, align: al })); const y2 = y + S(70) + rows.length * big * 1.11 + S(18) - big * 0;
  wrap(n.body || '', max, S(28), 400, { family: FONT.text }).forEach((r, k) => text(r, x + off, y2 + k * S(40), { size: S(28), weight: 400, family: FONT.text, color: DIM, align: al })); g.restore();
}
/** where the words of a note stand, how large, and from which side */
const noteBox = title => { const [x0, y, max] = LOUPE_ON || WIDE || PHONE ? L.note : [L.rail[0], L.note[1], W - L.rail[0] * 2], ar = isAr(title || ''); return { x: ar ? x0 + max : x0, y, max, ar, align: ar ? 'right' : 'left', big: S(PHONE ? 50 : PAPER ? 54 : 58) * (LOUPE_ON || PHONE ? 1 : 1.2) }; };
/** between two notes: the place of the loupe with the next number in it, a ring that fills up until the site gets there (p: 0 to 1), and the next note's words, faint */
function waiting(n, i, a, p) {
  if (a <= 0 || PHONE) return; const [x, y, r] = L.loupe, b = noteBox(n.title), ring = r + S(7); g.save(); g.globalAlpha *= a;
  if (LOUPE_ON) { g.strokeStyle = FAINT(.35); g.lineWidth = S(2); g.setLineDash([S(2), S(10)]); g.lineCap = 'round'; g.beginPath(); g.arc(x, y, ring, 0, 7); g.stroke(); g.setLineDash([]); g.strokeStyle = MARKC; g.lineWidth = S(4); g.beginPath(); g.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + TAU * p); g.stroke(); disc(x + Math.sin(TAU * p) * ring, y - Math.cos(TAU * p) * ring, S(7), MARKC); text(pad(i + 1, 2), x, y + r * .36, { size: r * 1.12, weight: 400, family: FONT.serif, italic: true, color: FAINT(PAPER ? .14 : .2), align: 'center' }); }
  text(VIDEO.next || (RTL ? 'التالي' : tagged('Next')), b.x, b.y, { size: S(20), weight: 600, family: FONT.mono, track: spaced(3.2), color: FAINT(.45), align: b.align }); titled(n.title, b.max, b.big, 600).forEach((q, k) => titleRow(q, b.x - S(2), b.y + S(70) + k * b.big * 1.11, { size: b.big, weight: 600, track: -b.big * .02, color: FAINT(.28), accent: FAINT(.28), align: b.align })); g.restore();
}
function rail(t) {
  const [a, b, y] = L.rail, X = s => mix(a, b, cl(s / SHOW.dur)); line([[a, y], [b, y]], FAINT(.18), S(2)); if (t > 0) line([[a, y], [X(t), y]], INK, S(2.5)); TAKE.notes.forEach((n, i) => { const on = noteAt(n, t), x = X(n.a); for (const [c, d, k] of [[FAINT(.6), FAINT(.5), 1 - on], [MARKC, MARKC, on]]) { if (k <= 0) continue; g.save(); g.globalAlpha *= k; line([[x, y - S(9)], [x, y + S(9)]], c, S(2.5)); text(pad(i + 1, 2), x, y - S(22), { size: S(16), weight: 600, family: FONT.mono, color: d, align: 'center' }); g.restore(); } }); disc(X(t), y, S(5), INK);
  const time = s => `${pad(Math.floor(s / 60), 2)}:${pad(Math.floor(s) % 60, 2)}`; if (!WIDE || H - y > S(50)) { text(time(t), a, y + S(50), { size: S(18), weight: 500, family: FONT.mono, track: S(2.5), color: FAINT(.55) }); text(time(Math.round(SHOW.dur)), b, y + S(50), { size: S(18), weight: 500, family: FONT.mono, track: S(2.5), color: FAINT(.55), align: 'right' }); }
}
