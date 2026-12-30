// The teaser for iinjyi.me: "My portfolio now has a steering wheel."
// All moving pictures are the real site, filmed by tools/record.mjs with driver.js at the wheel. The words, the order and the times stand in video.json, "scenes":
//   take, part     which recording, and which part of it (the "name" of a step of its tour)
//   from, rate     how many seconds into that part the scene begins, and how fast it runs (1.5: half as fast again; -1: backwards)
// "*word*" is written in teal.
const RED = '#ff3b2f', INK = '#f5f9f9', NIGHT = '#05070a';

// ---------- the site's own letters: Saira, slanted, heavy and wide ----------
function race(line, x, y, { size = 120, color = INK, accent = C.accent, align = 'left', weight = 800, a = 1, track = -.012, draw = true, ghost = false } = {}) {
  const parts = String(line).split('*').map((s, i) => [s, i % 2]).filter(p => p[0]); g.save(); g.globalAlpha *= a; font(size, weight, { family: 'Saira', italic: true, width: 'expanded', track: size * track }); if (ghost) g.__quiet = true;
  const w = parts.map(p => g.measureText(p[0]).width), all = w.reduce((p, q) => p + q, 0); let u = align === 'center' ? x - all / 2 : align === 'right' ? x - all : x;
  if (draw) parts.forEach(([s, hot], i) => { g.fillStyle = hot ? accent : color; g.fillText(s, u, y); u += w[i]; }); g.__quiet = undefined; g.restore(); return all;
}
const broad = (line, size, o) => race(line, 0, 0, { size, draw: false, ...o }), sized = (line, max, size, o) => Math.min(size, size * max / broad(line, size, o));             // as large as fits
/** a line that shoots in from the side and brakes hard; at b it is gone the same way */
function dash(line, t, a, { x = SAFE.x, y = 300, size = 100, b = 1e9, side = -1, d = .4, align = 'left', ...o } = {}) {
  if (t < a || t >= b) return; const place = u => (1 - out5(seg(u, a, a + d))) * W * .75 * side - in3(seg(u, b - .16, b)) * W * side, now = place(t), fast = Math.abs(now - place(t - .016)), p = out5(seg(t, a, a + d));
  const one = (dx, al, ghost) => { g.save(); g.translate(x + dx, y); g.transform(1, 0, -cl(dx / W, -.5, .5) * .5, 1, 0, 0); g.__up = p; race(line, 0, 0, { size, align, a: al, ghost, ...o }); g.__up = undefined; g.restore(); };
  if (fast > 3) for (const [back, al] of [[.05, .08], [.033, .14], [.016, .26]]) one(place(Math.max(a, t - back)), al, true); one(now, cl(p * 3), false);
}
/** darkness from y0 down (or up) to y1, for words to stand on */
const dusk = (y0, y1, a = .6) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, alpha(NIGHT, 0)); q.addColorStop(1, alpha(NIGHT, a)); g.fillStyle = q; g.fillRect(0, y1 > y0 ? y0 : 0, W, y1 > y0 ? H - y0 : y0); };
const corners = (a = .5) => { const q = g.createRadialGradient(W / 2, H * .47, H * .34, W / 2, H * .47, H * .68); q.addColorStop(0, alpha(NIGHT, 0)); q.addColorStop(1, alpha(NIGHT, a)); g.fillStyle = q; g.fillRect(0, 0, W, H); };

// ---------- the recordings ----------
// stage/take.js: momentOf(s, t) is the second of the recording that is seen t seconds into the scene; keptAt(s, t) what driver.js kept for that picture: keys, speed, the time gap, where the car of light is
/** a key as a finger moves it: 0 up, 1 down */
const held3 = (s, t, key) => { let n = 0; for (let k = 0; k < 5; k++) n += keptAt(s, t - k * .014)[key] || 0; return n / 5; };
/** how the car leans into the bend: -1 left, 1 right, slowly */
const lean = (s, t) => { let n = 0, all = 0; for (let k = -14; k <= 14; k++) { const w = 1 + Math.cos(Math.PI * k / 15); n += w * ((keptAt(s, t + k * .022).right || 0) - (keptAt(s, t + k * .022).left || 0)); all += w; } return n / all; };
const presses = (s, d, keys, from = 0, least = .24) => { const out = []; let was = {}; for (let t = 0; t < d; t += 1 / 60) for (const k of keys) { const v = keptAt(s, t)[k]; if (v && !was[k] && t >= from && t - (out.at(-1) ?? -9) > least) out.push(t); was[k] = v; } return out; };

const SMALL = [sheet(W / 4, H / 4), sheet(W / 4, H / 4)], STARS = [sheet(W / 2, H * .2), sheet(W / 2, H * .2)];
/** paints a moment into a box; x, y, w: the part of the picture that is seen, as shares of it; glow: its lights shine as in a camera */
async function film(s, t, { part, box = [0, 0, W, H], x = 0, y = 0, w = 1, glow = .5, stars = 0, a = 1 } = {}) {
  const u = momentOf(s, t, part), im = await img(`/${TAKEN}/${pad(frameAt(u) + 1)}.jpg`), [X, Y, B, Q] = box, sw = w * im.width, sh = sw * Q / B, src = [x * im.width, y * im.height, sw, sh]; g.save(); g.globalAlpha *= a; g.beginPath(); g.rect(X, Y, B, Q); g.clip(); g.drawImage(im, ...src, X, Y, B, Q);
  if (glow) { const [p, q] = SMALL, k = [0, 0, p.width, p.height]; await onto(p, () => { g.filter = 'brightness(.95) contrast(2.3)'; g.drawImage(im, ...src, ...k); }); await onto(q, () => { g.filter = 'blur(6px)'; g.drawImage(p, 0, 0); }); g.globalCompositeOperation = 'screen'; g.globalAlpha *= glow; g.drawImage(q, X, Y, B, Q); }
  if (stars) {                                                  // the drones: only what is small and bright in the sky (the picture less its own blur), so that lamps and road stay as they are
    const [p, q] = STARS, top = .40, w2 = p.width, h2 = p.height, box2 = [0, 0, im.width, im.height * top, 0, 0, w2, h2]; await onto(q, () => { g.filter = 'blur(7px)'; g.drawImage(im, ...box2); }); await onto(p, () => { g.drawImage(im, ...box2); g.globalCompositeOperation = 'difference'; g.drawImage(q, 0, 0); });
    await onto(q, () => { g.globalCompositeOperation = 'lighter'; g.filter = 'brightness(2.1) blur(1.1px)'; g.drawImage(p, 0, 0); g.filter = 'brightness(2.4) blur(5px)'; g.drawImage(p, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, h2 * .80, 0, h2 * .92); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, w2, h2); });
    g.globalCompositeOperation = 'screen'; g.globalAlpha = a * stars; g.drawImage(q, 0, 0, W, H * top);
  }
  g.restore();
}
const load = async s => { const n = CUES.length; await takeLoad(0, s.take); CUES.length = n; };

// ---------- things that several scenes need ----------
/** a key of a keyboard; down: how far it is pressed */
function keycap(x, y, z, turn, down, p = 1) {
  if (p <= 0) return; g.save(); g.globalAlpha *= cl(p * 2); g.translate(x, y); g.scale(p, p); g.save(); g.shadowColor = alpha(down > .05 ? C.accent : '#000000', .35 + .55 * down); g.shadowBlur = z * (.25 + .45 * down); g.fillStyle = tint('#0d1116', '#00655c', down); rr(-z / 2, -z / 2 + z * .05, z, z, z * .2); g.fill(); g.restore();
  const up = z * .085 * (1 - down), q = g.createLinearGradient(0, -z / 2, 0, z / 2); q.addColorStop(0, tint('#46515e', '#1af0dc', down)); q.addColorStop(1, tint('#262e38', '#00b5a4', down)); g.fillStyle = q; rr(-z * .45, -z * .45 - up, z * .9, z * .88, z * .17); g.fill(); g.strokeStyle = alpha('#ffffff', .20 + .3 * down); g.lineWidth = z * .012; rr(-z * .445, -z * .445 - up, z * .89, z * .87, z * .165); g.stroke();
  icon('arrow', 0, -z * .01 - up, z * .56, tint(INK, '#04211e', down), { w: 2.5, rot: turn }); g.restore();
}
/** paints a drawing as if it lay on the road, between the heights y1 and y2 of the picture; v: where the road ends; wide: how broad it is at y2 */
function lay(c, cw, ch, y1, y2, [vx, vy], wide) { const far = 1 / (y1 - vy), k = far - 1 / (y2 - vy), at = y => (far - 1 / (y - vy)) / k * ch; for (let y = Math.round(y1); y < y2; y++) { const s = (y + .5 - vy) / (y2 - vy), w = wide * s, a = cl(at(y), 0, ch - .5), b = cl(at(y + 1), a + .5, ch); g.drawImage(c, 0, a, cw, b - a, vx + (W / 2 - vx) * s - w / 2, y, w, 1.02); } }

// ---------- the scenes ----------
// The grid. Every start light brings the next word, painted on the road. rows: ["My portfolio", "now|has|a", "steering"]: a word (or two) for each light; gap: seconds from light to light
BLOCKS.start = {
  tone: 'dark', load, cues(s, d) { const n = s.rows.join('|').split('|').length, z = s.gap || .5; for (let i = 0; i < n; i++) { cue('thump', s.a + i * z + .01); cue('tick', s.a + i * z + .01); } cue('swell', s.a + (n - 1) * z, { to: s.a + d }); },
  async draw(s, t, d) {
    const z = s.gap || .5, n = s.rows.join('|').split('|').length, last = cl(Math.floor(t / z + 1e-6), 0, n - 1), fresh = Math.exp(-(t - last * z) / .16), out = seg(t, d - .10, d - .04), end = s.end || [540, 700]; await film(s, t, { glow: .55, stars: .45 });
    halo(end[0], end[1] - 150, 620, RED, (.035 * (last + 1) + .17 * fresh) * (1 - out)); dusk(980, 1500, .5); corners(.5);
    let y = s.top || 1112, i = 0; const Z = 210; s.rows.forEach((row, r) => {
      const groups = row.split('|'), all = groups.join(' '), cw = Math.ceil(broad(all, Z)) + 60, ch = Math.round(Z * 1.2), wide = (s.wide || [700, 640, 800])[r], high = wide / cw * ch, y2 = y + high, c = (s.sheets ||= {})[r] ||= sheet(cw, ch), keep = g;
      g = c.getContext('2d'); g.clearRect(0, 0, cw, ch); let x = 26; for (const w of groups) { const a = i++ * z; if (t >= a - 1e-6) { const f = Math.exp(-(t - a) / .13); g.save(); g.shadowColor = alpha(RED, .9 * f + .25 * (1 - out)); g.shadowBlur = 26 + 34 * f; race(w, x, Z * .86, { size: Z, color: tint(INK, '#ff8f84', f) }); g.restore(); } x += broad(w + ' ', Z); } g = keep;
      g.save(); g.globalAlpha *= .96; lay(c, cw, ch, y, y2, end, wide * (y2 - end[1]) / ((y + y2) / 2 - end[1])); g.restore(); if (HEAR) { let u = W / 2 - wide / 2; i -= groups.length; for (const w of groups) { if (t >= i++ * z) { g.save(); g.globalAlpha = 1; HEAR(w, u, y2 - high * .28, broad(w, Z) * wide / cw, Z * wide / cw); g.restore(); } u += broad(w + ' ', Z) * wide / cw; } } y = y2 + (s.space ?? 4);
    });
  },
};

// The driver's seat: the word that ends the sentence, then the arrow keys as they are really pressed
BLOCKS.wheel = {
  tone: 'dark', load, cues(s, d) { const k = s.swap || 1; cue('hit', s.a); cue('ride', s.a, { to: s.a + d }); cue('pop', s.a + k); for (const t of presses(s, d, ['left', 'right'], k + .1)) cue('click', s.a + t); },
  async draw(s, t, d) {
    const k = s.swap || 1; await film(s, t, { glow: .34 }); dusk(620, 80, .75); corners(.35); const size = sized(s.title, 960, 300), p = out5(seg(t, 0, .26)), q = in3(seg(t, k - .10, k + .06)), z = 1.45 - .45 * p;
    if (q < 1) { g.save(); g.translate(W / 2, 330 - q * 420); g.scale(z, z); g.globalAlpha *= cl(p * 2.5); g.__up = p; race(s.title, 0, size * .26, { size, align: 'center' }); g.__up = undefined; g.restore(); }
    const cap = 140, gap = 14, y = 372, at = i => pop(t, k + i * .05, .34); [[-1, 0, Math.PI, 'left'], [0, 0, Math.PI / 2, 'brake'], [1, 0, 0, 'right'], [0, -1, -Math.PI / 2, 'go']].forEach(([cx, cy, turn, key], i) => keycap(W / 2 + cx * (cap + gap), y + cy * (cap + gap), cap, turn, held3(s, t, key), at(i)));
    const f = 1 - seg(t, 0, .22); if (f > 0) { g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = alpha(C.accent, .34 * f * f); g.fillRect(0, 0, W, H); g.restore(); }
  },
};

// The phone is the car: it drives between the kerbs and leans as its thumb buttons are pressed. thumbs: where the two buttons are on the page
const GRIT = sheet(W, 1200); { const c = GRIT.getContext('2d'); c.fillStyle = '#191c20'; c.fillRect(0, 0, W, 1200); for (let i = 0; i < 5200; i++) { const l = 14 + rnd(i * 3.7) * 70; c.fillStyle = `rgba(${rnd(i) > .5 ? '255,255,255' : '0,0,0'},${.02 + .05 * rnd(i + 9)})`; c.fillRect(rnd(i * 1.3) * W, rnd(i * 2.1) * 1200 - l / 2, 2.4, l); } }
const kerb = (x, w, y, n = 150) => { for (let k = Math.floor(-y / n) - 1; k * n + y < H + n; k++) { const v = k * n + y; if (v > H || v + n < 0) continue; g.fillStyle = k % 2 ? '#e7ecee' : '#e2453a'; g.fillRect(x, v, w, n + 1); } };
BLOCKS.thumbs = {
  tone: 'dark', load, cues(s, d) { cue('swipe', s.a + .1); for (const t of presses(s, d, ['left', 'right'], .15)) cue('click', s.a + t); },
  async draw(s, t, d) {
    const run = 1900 * t, L = lean(s, t), e = out5(seg(t, -.05, .6)); for (let y = run % 1200 - 1200; y < H; y += 1200) g.drawImage(GRIT, 0, Math.round(y)); for (const k of [0, 1, 2]) { const y = (run * .72 + k * 1000) % 3000 - 520, q = g.createRadialGradient(W / 2, y, 0, W / 2, y, 760); q.addColorStop(0, 'rgba(214,236,240,.17)'); q.addColorStop(1, 'rgba(214,236,240,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    for (const x of [[0, 58], [W - 58, 58]]) kerb(x[0], x[1], run); g.fillStyle = '#dfe5e7'; g.fillRect(70, 0, 13, H); g.fillRect(W - 83, 0, 13, H); halo(W / 2, 1010, 760, C.main, .22); dusk(560, 60, .82); dusk(1500, 1900, .7);
    const k = 1.36, cx = W / 2 + 44 * L, cy = mix(H + 760, 990, e) + 5 * Math.sin(t * 3), M = pose({ x: cx, y: cy, ry: 12 * L + 2.5 * Math.sin(t * 1.3), rx: -4, rz: 5.5 * L }), u0 = momentOf(s, t), top = WIN.bar, tex = texture('thumbs', await siteAt(u0), true); begin3(); under3(M, 420 * k, 870 * k, .75); phone3(M, tex, k); end3();
    (s.thumbs || [[58, 735], [332, 735]]).forEach(([x, y], i) => { const key = i ? 'right' : 'left', v = held3(s, t, key), [u, w] = spot(M, (x - 195) * k, (422 - top - y) * k, 20 * k); let since = 9; for (let q = 0; q < 40; q++) if (!keptAt(s, t - q / 60)[key]) { since = q / 60; break; } if (v > .02) { g.save(); g.globalAlpha *= v; const q = g.createRadialGradient(u, w, 0, u, w, 92); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(.55, 'rgba(235,255,252,.34)'); q.addColorStop(1, 'rgba(120,255,240,0)'); g.fillStyle = q; g.beginPath(); g.arc(u, w, 92, 0, 7); g.fill(); g.restore(); } if (since < .5) ring(u, w, seg(since, 0, .5), C.accent, 120, 9); });
    const size = sized(s.title, 830, 130); dash(s.title, t, .12, { x: W / 2, align: 'center', y: 300, size });
  },
};

// Past the car of light: a frame follows it, and a line says what it is. gap: the page's own time gap stands beside the words
BLOCKS.pass = {
  tone: 'dark', load, cues(s, d) { cue('note', s.a + .2); cue('ride', s.a + d * .3, { to: s.a + d }); },
  async draw(s, t, d) {
    await film(s, t, { glow: .55 }); dusk(1020, 1480, .62); corners(.45); const o = keptAt(s, t), k = W / TAKE.view[0], x0 = SAFE.x, y1 = s.top || 1275, size = sized(s.title[1], W - 2 * x0, 150), y2 = y1 + size * 1.06, p = soft(seg(t, .12, .5));
    if (o.light?.length > 3 && p > 0) { const [x1, y1b, x2, y2b] = o.light.slice(3).map(v => v * k), x = (x1 + x2) / 2, y = (y1b + y2b) / 2, r = (x2 - x1) / 2 * mix(1.5, 1, p) + 16, h = (y2b - y1b) / 2 * mix(1.5, 1, p) + 16, n = Math.min(r, h) * .62, on = cl((x + r) / 90) * p; g.save(); g.globalAlpha *= on; g.strokeStyle = C.second; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x + a * r, y + b * (h - n)); g.lineTo(x + a * r, y + b * h); g.lineTo(x + a * (r - n), y + b * h); g.stroke(); }
      const foot = [x0 + 26, y1 - size * .98]; line([[Math.max(x - r * .3, foot[0]), y + h + 12], [Math.max(x - r * .3, foot[0]), y + h + (foot[1] - y - h) * .55], [foot[0], y + h + (foot[1] - y - h) * .55], foot], C.second, 4, soft(seg(t, .3, .75))); disc(...foot, 9 * soft(seg(t, .7, .85)), C.second); g.restore(); }
    dash(s.title[0], t, .08, { y: y1, size }); dash(s.title[1], t, .2, { y: y2, size });
  },
};

// Rain: the word stands over the road like a neon sign, and the wet road mirrors it. low: the height of the horizon
BLOCKS.rain = {
  tone: 'dark', load, cues(s) { cue('flood', s.a); },
  async draw(s, t, d) {
    await film(s, t, { glow: .6 }); dusk(760, 60, .55); corners(.4); const low = s.low || 960, size = sized(s.title[1], 900, 420), base = low - 150, a = .16, buzz = t < a ? 0 : t < a + .05 ? .9 : t < a + .10 ? .25 : t < a + .16 ? 1 : t < a + .19 ? .55 : 1, c = s.sheet ||= sheet(W, 620), y0 = 470;
    if (buzz) {
      await onto(c, () => { race(s.title[1], W / 2, y0, { size, align: 'center' }); });
      // the mirror picture: upside down and drawn out into long streaks, a little restless; where the car stands it is hidden
      const m = s.mirror ||= [sheet(W, 960), sheet(W, 960)], [cx, cy, cr] = s.car || [540, 1165, 200]; await onto(m[0], () => { for (let k = 0; k < 18; k++) { g.globalAlpha = .13 * (1 - k / 24); g.setTransform(1, 0, 0, -1.5, 0, y0 * 1.5 + 30 + k * 24); g.drawImage(c, 0, 0); } });
      await onto(m[1], () => { for (let y = 0; y < 960; y += 2) { const w = 2 + y * .012, dx = w * Math.sin(y * .021 + t * 5) + w * .7 * Math.sin(y * .053 - t * 8); g.drawImage(m[0], 0, y, W, 2, dx, y, W, 2.4); } g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, 0, 900); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(.16, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 960); g.globalCompositeOperation = 'destination-out'; g.translate(cx, cy - low); g.scale(1, .66); const e = g.createRadialGradient(0, 0, cr * .55, 0, 0, cr); e.addColorStop(0, 'rgba(0,0,0,.92)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(-cr, -cr, 2 * cr, 2 * cr); });
      g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha *= .9 * buzz; g.filter = 'blur(5px)'; g.drawImage(m[1], 0, low); g.restore(); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha *= buzz; g.filter = 'blur(38px)'; g.drawImage(c, 0, base - y0); g.drawImage(c, 0, base - y0); g.restore();
      g.save(); g.shadowColor = alpha(C.accent, .9); g.shadowBlur = 30; race(s.title[1], W / 2, base, { size, align: 'center', a: buzz, accent: '#3cf5e2' }); g.restore();
    }
    dash(s.title[0], t, .04, { x: W / 2, align: 'center', y: base - size * .86, size: 118 });
  },
};

// The drone show: one picture after another in the sky, the words down on the road
BLOCKS.sky = {
  tone: 'dark', load, cues(s, d) { s.parts.forEach((_, i) => cue('pop', s.a + d * i / s.parts.length + .02)); cue('swell', s.a, { to: s.a + d * .33 }); },
  async draw(s, t, d) {
    const n = s.parts.length, i = cl(Math.floor(t / d * n + 1e-6), 0, n - 1), u = t - d * i / n; await film(s, u, { part: s.parts[i], glow: .4, stars: .75 + .25 * Math.exp(-u / .14) }); dusk(1020, 1480, .66); corners(.35);
    const y = s.top || 1330, size = sized(s.title, W - 2 * SAFE.x, 230), small = sized(s.text, W - 2 * SAFE.x, 60, { weight: 600 }), p = out5(seg(t, .06, .5)); g.save(); g.beginPath(); g.rect(0, y - size * .9, W, size * 1.2); g.clip(); g.__up = p; race(s.title, SAFE.x - size * .03, y + (1 - p) * size * 1.15, { size }); g.__up = undefined; g.restore(); const low = y + size * .30 + small * .9, e = out5(seg(t, .28, .72)); if (e > 0) { g.save(); g.beginPath(); g.rect(0, low - small, W, small * 1.35); g.clip(); g.__up = e; race(s.text, SAFE.x, low + (1 - e) * small * 1.3, { size: small, weight: 600 }); g.__up = undefined; g.restore(); }
  },
};

// The lap as television shows it: three cameras, one above the other. parts: which moments; under: the scene before, still seen where no strip has arrived yet
BLOCKS.cameras = {
  tone: 'dark', load, cues(s, d) { for (const a of s.at || [0, .25, .5]) cue('swipe', s.a + a + .08); cue('hit', s.a + .5); },
  async draw(s, t, d) {
    const q = SCENES[SCENES.indexOf(s) - 1], sl = 36, y = [0, 505, 800, 1345, H], at = s.at || [0, .25, .5]; if (t < at[2] + .5 && q?.parts) { await film(q, q.d / q.parts.length + t, { part: q.parts.at(-1), glow: .8 }); g.fillStyle = alpha(NIGHT, .25 + .6 * seg(t, 0, .4)); g.fillRect(0, 0, W, H); } else fill(NIGHT);
    const strip = async (i, y1, y2, from) => { const p = out5(seg(t, at[i], at[i] + .42)); if (p <= 0) return; const dx = (1 - p) * (W + 80) * from, last = i === 2, first = i === 0, a = first ? -sl : y1 + sl, b = first ? -sl : y1 - sl, c = last ? H + 9 : y2 - sl, e = last ? H + 9 : y2 + sl; g.save(); g.translate(dx, 0); g.beginPath(); g.moveTo(-90, a); g.lineTo(W + 90, b); g.lineTo(W + 90, c); g.lineTo(-90, e); g.closePath(); g.save(); g.clip(); const m = (y1 + y2) / 2, high = 640; await film({ ...s, from: s.starts?.[i] ?? 0 }, Math.max(0, t - at[i]), { part: s.parts[i], box: [0, m - high / 2 + (s.shift?.[i] || 0), W, high], x: s.left?.[i] ?? .125, w: .75, glow: .3 }); g.restore(); g.strokeStyle = C.accent; g.lineWidth = 7; g.beginPath(); if (!first) { g.moveTo(-90, a); g.lineTo(W + 90, b); } if (!last) { g.moveTo(-90, e); g.lineTo(W + 90, c); } g.stroke(); g.restore(); };
    await strip(0, y[0], y[1], 1); const p = out5(seg(t, .02, .4)); g.save(); g.fillStyle = NIGHT; g.beginPath(); g.moveTo(0, y[1] + sl + 4); g.lineTo(W, y[1] - sl + 4); g.lineTo(W, mix(y[1] - sl, y[2] - sl, p)); g.lineTo(0, mix(y[1] + sl, y[2] + sl, p)); g.fill(); g.restore(); await strip(1, y[2], y[3], -1); await strip(2, y[3], y[4], 1);
    const size = sized(s.title, W - 2 * SAFE.x, 150), small = 58; g.save(); g.transform(1, -2 * sl / W, 0, 1, 0, sl); dash(s.title, t, .1, { y: y[1] + 148, size }); dash(s.text, t, .5, { y: y[1] + 232, size: small, weight: 600, side: 1 }); g.restore();
  },
};

// The card: the empty grid at night. The recording runs backwards, so that its last picture is the first one of the film and the film can go round and round
BLOCKS.end = {
  tone: 'dark', async load(s) { await load(s); await cardLoad(); }, cues(s) { cue('end', s.a); },
  async draw(s, t, d) {
    await film(s, t, { glow: .55, stars: .45 }); const leave = 1 - seg(t, d - .12, d - .02); dusk(960, 1420, .72 * leave + .001); corners(.5); g.save(); g.globalAlpha *= leave;
    const y = s.top || 1150, rise = (a, fn) => { const p = out3(seg(t, a, a + .4)); if (p <= 0) return; g.save(); g.globalAlpha *= p; g.translate(0, (1 - p) * 34); fn(); g.restore(); }, x = W / 2, size = sized(END.name, W - 2 * SAFE.x, 110), line2 = sized(END.line, 760, 150), h = 118, lw = ENDLOGO ? h * ENDLOGO.width / ENDLOGO.height : 0, all = lw + (lw ? 30 : 0) + broad(END.line, line2);
    rise(.04, () => race(END.label, x, y, { size: 50, weight: 600, color: C.second, align: 'center', track: .01 })); rise(.08, () => race(END.name, x, y + 112, { size, align: 'center' })); const w = broad(END.name, size); line([[x - w / 2, y + 150], [x + w / 2, y + 150]], C.accent, 6, soft(seg(t, .3, .8))); rise(.14, () => { logoIn(x - all / 2, y + 196, h, 1, 1e9, '#0c0f13'); race(END.line, x - all / 2 + lw + (lw ? 30 : 0), y + 196 + h / 2 + line2 * .27, { size: line2, color: C.accent }); }); g.restore();
  },
};

// ---------- from scene to scene ----------
/** a kerb sweeps across */
TURN.kerb = async (u, prev, next) => { const band = 430, sl = 260, p = soft(seg(u, 0, .46)), x = mix(-band - sl, W + band, p); if (p >= 1) return next(); await prev(); g.save(); g.beginPath(); g.moveTo(-10, -5); g.lineTo(x + sl, -5); g.lineTo(x, H + 5); g.lineTo(-10, H + 5); g.closePath(); g.clip(); await next(); g.restore(); const n = 9, h = H / n; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#e7ecee' : '#e2453a'; const a = x + sl * (1 - i / n), b = x + sl * (1 - (i + 1) / n); g.beginPath(); g.moveTo(a, i * h - .5); g.lineTo(a + band, i * h - .5); g.lineTo(b + band, (i + 1) * h + .5); g.lineTo(b, (i + 1) * h + .5); g.fill(); } };
/** a chequered flag runs over the picture */
TURN.flag = async (u, prev, next) => {
  const n = 8, z = W / n, m = Math.ceil(H / z), stay = .24, at = (i, j) => .036 * i + .016 * j + .02 * Math.sin(j * 1.1), end = .036 * n + .016 * m + stay + .14; if (u >= end) return next(); await prev(); const all = f => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) f(i, j, at(i, j)); };
  g.save(); g.beginPath(); all((i, j, a) => { if (u > a + .1) g.rect(i * z - .5, j * z - .5, z + 1, z + 1); }); g.clip(); await next(); g.restore(); all((i, j, a) => { const p = Math.min(soft(seg(u, a, a + .1)), 1 - soft(seg(u, a + stay, a + stay + .12))); if (p <= 0) return; g.fillStyle = (i + j) % 2 ? '#f2f6f6' : '#0a0d11'; const k = z * p + (p >= 1 ? 1 : 0); g.fillRect(i * z + (z - k) / 2, j * z + (z - k) / 2, k, k); });
};

showScenes();
for (const s of SCENES) if (s.block === 'sky') s.parts.slice(1).forEach((_, i) => SHOW.cuts.push(s.a + s.d * (i + 1) / s.parts.length)); SHOW.cuts.sort((a, b) => a - b);          // the drone pictures change with a cut, too
