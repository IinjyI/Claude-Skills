// The stage: every picture of the film is drawn from its time alone, so pictures can be drawn in any order and by several browsers at once.
// VIDEO (video.json) and BRAND (brand/brand.json) are put into the page by tools/render.mjs.
const [W, H] = VIDEO.size, TALL = H > W * 1.5, WIDE = W > H * 1.5, U0 = Math.min(W, H) / 1080;      // U0: 1 on a 1080-line film; sizes are multiplied by it
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
let g = canvas.getContext('2d', { alpha: false }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';                    // g: what is being drawn on now
for (const P of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) { const a = Object.getOwnPropertyDescriptor(P.prototype, 'globalAlpha'); Object.defineProperty(P.prototype, 'globalAlpha', { ...a, set(v) { a.set.call(this, v > 0 ? Math.min(1, v) : 0); } }); }          // a canvas ignores an alpha of -0.0000001 and would draw at full strength: one bright picture at the end of a fade
const sheet = (w = W, h = H) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
/** draw on another surface for a while */
async function onto(c, fn, clear = true) { const keep = g; g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; if (clear) g.clearRect(0, 0, c.width, c.height); try { await fn(); } finally { g.restore(); g = keep; } return c; }

// ---------- time and movement: p always runs from 0 to 1 ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => cl((t - a) / Math.max(1e-6, b - a)), mix = (a, b, p) => a + (b - a) * p, mixR = (a, b, p) => a.map((v, i) => mix(v, b[i], p));
const out3 = p => 1 - Math.pow(1 - p, 3), out5 = p => 1 - Math.pow(1 - p, 5), in3 = p => p * p * p, soft = p => p * p * p * (p * (p * 6 - 15) + 10), io = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;        // soft starts and stops gently
const back = p => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2), pop = (t, a, d = .45) => { const p = seg(t, a, a + d); return p <= 0 ? 0 : back(p); };        // a little past the mark, then home
const hit = (t, a, d = .3) => t < a || t > a + d ? 0 : Math.sin(Math.PI * Math.sqrt(seg(t, a, a + d)));                                 // a short bump at a
const wob = (t, ...s) => s.reduce((a, k, i) => a + Math.pow(.55, i) * Math.sin(t / k), 0), rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };          // smooth, repeatable restlessness; a repeatable random number
/** values that change at certain times: [[time, value, easing into it], ...]; numbers, lists or poses */
const kv = (t, list) => { if (list.length < 2) return list[0][1]; let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const [a, x] = list[i], [b, y, e] = list[i + 1], p = (e || soft)(seg(t, a, b)); return typeof x === 'number' ? mix(x, y, p) : Array.isArray(x) ? x.map((v, k) => mix(v, y[k], p)) : Object.fromEntries(Object.keys({ ...x, ...y }).map(k => [k, mix(x[k] ?? y[k], y[k] ?? x[k], p)])); };
/** in at a, out at b: 0..1..0 */
const span = (t, a, b = 1e9, d = .4, e = .25) => Math.min(out3(seg(t, a, a + d)), 1 - seg(t, b - e, b));

// ---------- colours ----------
const rgb = s => { if (Array.isArray(s)) return s; if (s[0] === '#') { const h = s.length < 6 ? [...s.slice(1)].map(c => c + c).join('') : s.slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); } const m = s.match(/[\d.]+/g).map(Number); return m.slice(0, 3).map(v => v / 255); };
const hex = v => '#' + v.map(x => Math.round(cl(x) * 255).toString(16).padStart(2, '0')).join(''), tint = (a, b, p) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => mix(v, y[i], p))); }, alpha = (c, a) => `rgba(${rgb(c).map(v => Math.round(v * 255))},${a})`;
const light = c => { const [r, k, b] = rgb(c).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * k + .0722 * b; }, contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }, inkOn = c => contrast(c, '#ffffff') >= 3.4 ? '#ffffff' : '#14161c';             // the writing that can be read on a colour
/** the same colour, made darker or lighter until it can be read on `back` */
const readable = (c, back, min = 4.2) => { const to = light(back) > .22 ? '#000000' : '#ffffff'; for (let p = 0; p <= 1; p += .04) { const q = tint(c, to, p); if (contrast(q, back) >= min) return q; } return to; };

/** a colour as light: the same hue, as strong as before, but bright enough to shine on a dark ground */
const glow = (c, back, least = 6) => { const v = rgb(c), hi = Math.max(...v), lo = Math.min(...v), d = hi - lo, at = v.indexOf(hi), h = d ? (at * 2 + (v[(at + 1) % 3] - v[(at + 2) % 3]) / d + 6) % 6 : 0; let l = (hi + lo) / 2; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, hex = () => { const k = s * (1 - Math.abs(2 * l - 1)), x = k * (1 - Math.abs(h % 2 - 1)), m = l - k / 2; return '#' + [[k, x, 0], [x, k, 0], [0, k, x], [0, x, k], [x, 0, k], [k, 0, x]][Math.floor(h) % 6].map(q => Math.round((q + m) * 255).toString(16).padStart(2, '0')).join(''); }; let q = hex(); while (contrast(q, back) < least && l < .9) { l += .01; q = hex(); } return q; };
// ---------- the look of this film: video.json first, then the brand, then what the style brings for what the brand leaves open ("base"), then plain values ----------
const C = (() => { const b = { ...(VIDEO.base?.colors || {}), ...(BRAND.colors || {}), ...(VIDEO.colors || {}) }; if (VIDEO.ground === 'night' && (VIDEO.scenes || /^(colour|night)$/.test(VIDEO.look))) b.accent = glow(b.accent || b.main || '#3b4a6b', b.deep || '#05080c'); const main = b.main || '#3b4a6b', ink = b.ink || '#16171b', paper = b.paper || '#f1eee8', second = b.second || tint(main, '#ffffff', .35), third = b.third || tint(second, '#ffffff', .4); return { main, second, third, accent: b.accent || main, ink, ink2: tint(ink, paper, .3), grey: tint(ink, paper, .5), paper, white: '#ffffff', deep: b.deep || tint(main, '#08060f', .72), line: tint(ink, paper, .84), ...b }; })();
const FONT = { head: 'Bahnschrift', text: '"Segoe UI Variable Text", "Segoe UI"', serif: '"Sitka Banner", "Sitka Display", Georgia', mono: '"Cascadia Mono", Consolas', arabic: 'Readex', ...(BRAND.fonts || {}), ...(VIDEO.fonts || {}) };
/** how headlines are set, if the style says so: "head": { "weight": 800, "slanted": true, "width": "expanded" } */
const HEADLINES = VIDEO.head || {};
const isAr = s => /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/.test(s), RTL = VIDEO.language === 'ar';
function font(size, weight = 600, { width = 'normal', track = 0, family = FONT.head, italic = false } = {}) { if (family === FONT.head && size > 34 * U0 && (FONT.text !== FONT.head || weight >= 600 || italic)) { weight = HEADLINES.weight || weight; italic ||= !!HEADLINES.slanted; width = HEADLINES.width || width; } g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}, sans-serif`; g.fontStretch = width; g.letterSpacing = `${track}px`; g.textBaseline = 'alphabetic'; g.direction = 'ltr'; }
const wide = (s, size, weight, o) => { g.save(); font(size, weight, isAr(s) ? { ...o, family: FONT.arabic, track: 0 } : o); const w = g.measureText(s).width; g.restore(); return w; };

// ---------- pictures: small ones are kept, of the large ones only the last few ----------
const cache = new Map(), PINNED = new Set(), KEEP = 60e6; let held = 0;
/** pin: this picture is kept in hand for the whole film, such as a logo */
async function img(url, pin = false) {
  if (pin) PINNED.add(url); let v = cache.get(url); if (v) { cache.delete(url); cache.set(url, v); return v; } const r = await fetch(url); if (!r.ok) throw new Error('There is no picture ' + url);
  if (/\.svg($|\?)/.test(url)) { const t = await r.text(), m = t.match(/viewBox="[\d.-]+[ ,]+[\d.-]+[ ,]+([\d.]+)[ ,]+([\d.]+)"/), w = m ? +m[1] : 400, h = m ? +m[2] : 400, k = 1200 / Math.max(w, h), i = new Image(); i.src = URL.createObjectURL(new Blob([t.replace(/<svg([^>]*)>/, (q, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${w * k}" height="${h * k}">`)], { type: 'image/svg+xml' })); await i.decode(); v = await createImageBitmap(i); }
  else v = await createImageBitmap(await r.blob());
  cache.set(url, v); held += v.width * v.height; for (const [k, o] of cache) { if (held <= KEEP) break; if (k === url || PINNED.has(k) || o.width * o.height < 2e5) continue; cache.delete(k); held -= o.width * o.height; o.close(); } return v;
}
const json = async url => { const r = await fetch(url); return r.ok ? r.json() : null; }, pad = (n, k = 5) => String(n).padStart(k, '0');
function fill(c) { g.fillStyle = c; g.fillRect(0, 0, W, H); }
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
/** a picture seen through a window: src is the part of it that shows, [x, y, width]; the height follows */
function view(im, [x, y, w, h], src, { r = 0, edge = null, shadow = null, alpha: a = 1 } = {}) { const [sx, sy, sw] = src || [0, 0, im.width], sh = sw * h / w; g.save(); g.globalAlpha *= a; if (shadow) { g.save(); g.shadowColor = shadow.c; g.shadowBlur = shadow.b; g.shadowOffsetY = shadow.y || 0; g.fillStyle = shadow.f || '#000'; rr(x, y, w, h, r); g.fill(); g.restore(); } rr(x, y, w, h, r); g.clip(); g.drawImage(im, sx, sy, sw, sh, x, y, w, h); g.restore(); if (edge) { g.save(); g.globalAlpha *= a; g.strokeStyle = edge; g.lineWidth = 1.5; rr(x + .75, y + .75, w - 1.5, h - 1.5, r); g.stroke(); g.restore(); } }

// ---------- the running order ----------
let SHOW = null; const CUES = [], cue = (what, t, more = {}) => CUES.push({ what, t, ...more });               // cues: what the music has to know, in the scenes' own time
function show(def) { SHOW = def; }
// Pauses while words are read: holds: [[when, seconds more, over how much of the scenes' time], ...]. The scenes keep a clock of their own that slows down there and picks up again.
const ease2 = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), filmTime = s => (SHOW.holds || []).reduce((T, [c, d, w = .3]) => T + d * ease2((s - c) / w + .5), s);
function sceneTime(T) { if (!SHOW.holds || !SHOW.holds.length) return T; let a = 0, b = T; for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (filmTime(m) < T) a = m; else b = m; } return (a + b) / 2; }
const SPENT = { draw: 0, save: 0, n: 0 };
async function paint(T) { const a = performance.now(); g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.globalAlpha = 1; await SHOW.draw(sceneTime(T), T); g.restore(); SPENT.draw += performance.now() - a; SPENT.n++; }
const post = (where, body) => fetch(where, { method: 'POST', body });
async function boot() {
  let q = new URLSearchParams(location.search); for (const f of [...document.fonts]) await f.load().catch(() => {}); await document.fonts.ready; if (SHOW.load) await SHOW.load(); const film = { seconds: SHOW.dur, cuts: (SHOW.cuts || []).map(filmTime), turns: (SHOW.turns || []).map(t => t.map(filmTime)), cues: CUES.map(c => ({ ...c, t: +filmTime(c.t).toFixed(4), ...(c.to !== undefined ? { to: +filmTime(c.to).toFixed(4) } : {}) })).sort((a, b) => a.t - b.t) }; await post('/film', JSON.stringify(film));
  if (q.has('job')) q = new URLSearchParams(await (await fetch('/job/' + q.get('job'))).text());                  // now that its length is known, the film is shared out
  // a picture is saved while the next one is drawn; never more than a few at a time
  const jobs = new Set(), save = async name => post('/frame/' + name, await new Promise(r => canvas.toBlob(r, 'image/jpeg', q.has('small') ? .85 : .97))), send = async name => { const a = performance.now(), job = save(name).finally(() => jobs.delete(job)); jobs.add(job); while (jobs.size > 3) await Promise.race(jobs); SPENT.save += performance.now() - a; }, fps = +q.get('fps') || 60;
  if (q.has('at')) for (const s of q.get('at').split(',')) { await paint(+s); await send('still_' + s); }
  else if (q.has('words')) { await listen(+q.get('words'), +q.get('from'), +q.get('to')); }
  else if (q.has('from')) for (let i = +q.get('from'); i < Math.min(+q.get('to'), Math.round(SHOW.dur * fps)); i++) { await paint(i / fps); await send(pad(i)); }
  await Promise.all(jobs); await post('/done', JSON.stringify(SPENT));
}
/** writes down every word on the picture: when, where, how large and how strong. tools/check.py reads it: [text, left, top, width, size, strength, how far it has risen, 1 for typewriter letters, 1 for a running number] */
let HEAR = null;                                              // digits() tells it a whole number at once
async function listen(fps, from, to) {
  let now; const P = CanvasRenderingContext2D.prototype, fillText = P.fillText, log = [], where = (c, s, l, y, w, size, run) => { const q = c.getTransform(), k = Math.hypot(q.a, q.b), a = c.globalAlpha * (/^rgba/.test(c.fillStyle) ? +c.fillStyle.match(/[\d.]+\)$/)[0].slice(0, -1) : 1); if (a > .02) now.push([String(s), Math.round(q.a * l + q.c * y + q.e), Math.round(q.b * l + q.d * y + q.f - size * k * .75), Math.round(w * k), Math.round(size * k), +a.toFixed(2), +(c.__up ?? 1).toFixed(2), /mono|consolas/i.test(c.font) ? 1 : 0, run]); };
  P.fillText = function (s, x, y, ...m) { if (this.canvas === canvas && !this.__quiet && String(s).trim()) { const w = this.measureText(s).width, al = { left: 0, start: this.direction === 'rtl' ? 1 : 0, center: .5, right: 1, end: this.direction === 'rtl' ? 0 : 1 }[this.textAlign] || 0; where(this, s, x - w * al, y, w, parseFloat(this.font.match(/([\d.]+)px/)[1]), 0); } return fillText.call(this, s, x, y, ...m); };
  HEAR = (s, l, y, w, size) => { if (g.canvas === canvas) where(g, s, l, y, w, size, 1); };
  for (let i = Math.round(from * fps); i < Math.round(to * fps); i++) { now = []; await paint(i / fps); log.push([+(i / fps).toFixed(3), now]); } P.fillText = fillText; HEAR = null; await post('/words', JSON.stringify(log));
}
const tellError = m => post('/error', m); addEventListener('error', e => tellError(`${e.message} ${e.error ? e.error.stack || e.error : ''} ${e.filename || ''}:${e.lineno || ''}`)); addEventListener('unhandledrejection', e => tellError(String(e.reason && e.reason.stack || e.reason)));
