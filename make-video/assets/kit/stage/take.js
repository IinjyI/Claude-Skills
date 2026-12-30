// The filmed website: a browser window (or a phone's screen) with the page, the pointer and its clicks, painted for a moment of the film.
// Looks put the painted window on a sheet of paper, a laptop, a phone ...   TAKE is timeline.json of the recording: what happened when. TAKEN: its folder, take, or take/preview for a draft.
// A film may use several recordings (video.json "takes"): useTake('phone') makes one of them the present TAKE, SITE and WIN.
let TAKE = null, SITE = { bar: true, pointer: 1.7, ...(VIDEO.site || {}) }; const TAKES = {}, WIN = { w: 1440, h: 900, bar: 90, c: null, k: 2 };
const useTake = (name = '') => { const q = TAKES[name]; TAKE = q.take; TAKEN = q.dir; SITE = q.site; Object.assign(WIN, q.win); };
async function takeLoad(k = 0, name = '') {
  if (TAKES[name]) return useTake(name); TAKEN = TAKENS[name] || 'take'; SITE = { bar: true, pointer: 1.7, ...(VIDEO.site || {}), ...(VIDEO.takes?.[name]?.site || {}) };
  TAKE = await json(`/${TAKEN}/timeline.json`);
  if (!TAKE) { const bar = SITE.bar === false ? 0 : SITE.mobile ? (SITE.bar === 'app' || SITE.bar?.app ? 47 : 91) : 90, view = SITE.view || (SITE.mobile ? [390, 844 - bar] : [1440, 810]), n = 600; TAKE = { empty: true, fps: 60, frames: n, seconds: 10, view, bar, back: [30, -26], mobile: !!SITE.mobile, pages: [{ title: BRAND.title || '', url: SITE.url || '' }], cursor: [], page: [], clicks: [], turns: [], y: [], steps: [{ a: 0, z: 10, kind: 'wait' }], notes: [] }; }           // before the site is filmed: a picture of it, to see the look
  Object.assign(WIN, { w: TAKE.view[0], bar: TAKE.bar, h: TAKE.view[1] + TAKE.bar, k: k || Math.min(TAKE.scale || 1, 3) }); WIN.c = sheet(WIN.w * WIN.k, WIN.h * WIN.k);
  TAKE.cut = TAKE.steps.find(s => s.end)?.a ?? TAKE.seconds; WIN.icon = await img('/' + (BRAND.icon || BRAND.logo || 'none'), true).catch(() => null); if (!TAKE.empty) for (const c of TAKE.clicks) cue('click', c); for (const s of TAKE.steps) if (s.kind === 'scroll') cue('ride', s.a, { to: s.z }); for (const c of TAKE.turns) cue('page', c); for (const n of TAKE.notes) cue('note', n.a, { to: n.z }); if (TAKE.cut < TAKE.seconds) cue('end', TAKE.cut);
  TAKES[name] = { take: TAKE, dir: TAKEN, site: SITE, win: { ...WIN } };
}
const frameAt = t => Math.max(0, Math.min(TAKE.frames - 1, Math.floor(t * TAKE.fps + 1e-4)));
/** a piece of the recording: a step of the tour that was given a "name"; without a name all of it */
const partOf = name => { const p = name && TAKE.steps.find(q => q.name === name); if (name && !p && !TAKE.empty) throw new Error(`The recording has no part called "${name}". There are: ${TAKE.steps.map(q => q.name).filter(Boolean).join(', ') || 'none: give a step of the tour a "name"'}.`); return p || { a: 0, z: TAKE.seconds }; };
/** the second of the recording that is seen t seconds into a scene. The scene says take, part, from (seconds into the part) and rate (1.5: half as fast again, -1: backwards). Never a picture of the part before or after */
const momentOf = (s, t, name = s.part) => { useTake(s.take); const p = partOf(name), f = TAKE.fps, first = Math.ceil(p.a * f - .001) / f, last = (Math.ceil(p.z * f - .001) - 1) / f; return Math.max(first, Math.min(last, p.a + (s.from || 0) + t * (s.rate || 1))); };
/** what a script on the page kept for that picture: window.__keep = { frames: [{...}, ...] }, one entry for each picture */
const keptAt = (s, t) => { const u = momentOf(s, t); return TAKE.kept?.frames?.[frameAt(u)] || {}; };
/** the part of a note's life: 0 before, up to 1, back to 0 */
const noteAt = (n, t, d = .55, e = .45) => soft(seg(t, n.a, n.a + d)) * (1 - soft(seg(t, n.z - e, n.z)));
/** where a note points at, in the page's pixels, and how surely (0 when that has left the screen): gently, so a marker never twitches */
function pointAt(n, t) { const i = (t - n.a) * TAKE.fps, l = n.points; if (!l || !l.length) return [WIN.w / 2, (WIN.h - WIN.bar) / 2, 1]; let x = 0, y = 0, s = 0, on = 0; const wide2 = Math.round(TAKE.fps / 10); for (let k = -wide2; k <= wide2; k++) { const q = l[Math.max(0, Math.min(l.length - 1, Math.round(i) + k))], w = Math.exp(-k * k / (wide2 * 2.4)); x += q[0] * w; y += q[1] * w; on += (q[2] ?? 1) * w; s += w; } return [x / s, y / s, on / s]; }
/** paints the window for time t and returns its canvas (WIN.k times the page's pixels) */
async function siteAt(t) {
  const f = frameAt(t), im = await img(TAKE.empty ? '/' + (BRAND.shot || 'none') : `/${TAKEN}/${pad(f + 1)}.jpg`).catch(() => null), q = TAKE.cursor[f], page = TAKE.pages[TAKE.page[f] ?? 0] || {};
  await onto(WIN.c, () => {
    g.scale(WIN.k, WIN.k); g.fillStyle = '#101218'; g.fillRect(0, 0, WIN.w, WIN.h); if (im) g.drawImage(im, 0, 0, im.width, Math.min(im.height, im.width * (WIN.h - WIN.bar) / WIN.w), 0, WIN.bar, WIN.w, WIN.h - WIN.bar);
    if (WIN.bar) (TAKE.mobile ? phoneBar : frame)(page, f, t); if (!q || q[2] <= 0) return; const x = q[0], y = q[1] + WIN.bar;
    for (const c of TAKE.clicks) { const p = seg(t, c, c + .5); if (p > 0 && p < 1) { const [cx, cy] = TAKE.cursor[frameAt(c)] || q; g.save(); g.globalAlpha = (1 - p) * .9; g.strokeStyle = C.accent; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy + WIN.bar, 10 + 34 * out3(p), 0, 7); g.stroke(); g.restore(); } }
    if (TAKE.mobile) { g.save(); g.globalAlpha = q[2] * (q[3] ? .55 : .32); disc(x, y, q[3] ? 17 : 20, C.accent); g.restore(); } else pointer(x, y, { size: SITE.pointer, alpha: q[2], down: q[3] });
  }); return WIN.c;
}
/** the address as a film may show it: never one that only works on this PC or inside a company */
const publicHost = url => { try { const h = new URL(url).hostname.replace(/^www\./, ''); return /^(localhost|[\d.]+|\[.*\]|[^.]*)$|\.(invalid|local|localhost|internal|intranet|lan|corp|home|test)$/i.test(h) ? '' : h; } catch { return ''; } };
/** the browser round the page. video.json: site.bar = false (none), or { title, address, light } */
function frame(page, f, t) {
  const o = typeof SITE.bar === 'object' ? SITE.bar : {}, lit = !!o.light, back2 = lit ? '#e9ebef' : '#1b1d23', tab = lit ? '#ffffff' : '#2b2e37', ink = lit ? '#2b2e37' : '#d9dce4', dim = lit ? '#7b8190' : '#8b90a0'; const host = publicHost(page.url); let path2 = ''; try { path2 = new URL(page.url).pathname.replace(/\/(index\.\w+)?$/, ''); } catch {}
  g.fillStyle = back2; g.fillRect(0, 0, WIN.w, WIN.bar); g.fillStyle = tab; rr(10, 7, 262, 40, 9); g.fill(); g.fillRect(0, 40, WIN.w, 50); const title = o.title ?? page.title ?? '', addr = o.address ?? (host && host + path2), F = 'Segoe UI';
  if (WIN.icon) { const s = 17, k = Math.min(s / WIN.icon.width, s / WIN.icon.height), w = WIN.icon.width * k, h = WIN.icon.height * k; g.drawImage(WIN.icon, 24 + (s - w) / 2, 15 + (s - h) / 2, w, h); } else { disc(32, 24, 7, C.accent); }
  g.save(); g.beginPath(); g.rect(50, 8, 190, 34); g.clip(); text(title, 50, 28.5, { size: 13, color: ink, family: F }); g.restore(); const q = g.createLinearGradient(205, 0, 240, 0); q.addColorStop(0, alpha(tab, 0)); q.addColorStop(1, tab); g.fillStyle = q; g.fillRect(205, 8, 36, 31); line([[250, 20], [258, 28]], dim, 1.4); line([[258, 20], [250, 28]], dim, 1.4);
  const press = TAKE.steps.find(s => s.kind === 'back' && t >= s.a && t < s.z), more = (TAKE.page[f] ?? 0) > 0 && !TAKE.mobile, arrow = (x, d, c) => { line([[x - 7 * d, 64], [x + 7 * d, 64]], c, 1.8); line([[x + 1 * d, 58], [x + 7 * d, 64], [x + 1 * d, 70]], c, 1.8); };
  if (press && TAKE.clicks.some(c => t >= c && t < c + .25)) disc(30, 64, 15, alpha(ink, .16)); arrow(30, -1, more ? ink : alpha(dim, .55)); arrow(68, 1, alpha(dim, .55)); g.strokeStyle = ink; g.lineWidth = 1.8; g.beginPath(); g.arc(106, 64, 6.5, -.6, 4.6); g.stroke(); line([[111.5, 55.500], [112, 60.5], [107, 60.5]], ink, 1.6);
  g.fillStyle = lit ? '#eceef2' : '#1b1d23'; rr(134, 49, WIN.w - 190, 31, 15.5); g.fill(); if (addr) { icon('lock', 152, 64, 15, dim, { w: 2 }); text(addr, 168, 69.500, { size: 14.5, color: ink, family: F }); } for (const k of [-5, 0, 5]) disc(WIN.w - 28, 64 + k, 1.6, ink);
}
/** the top of a phone's screen: the time, the camera, and the address (not with site.bar = "app") */
function phoneBar(page, f, t) {
  const o = typeof SITE.bar === 'object' ? SITE.bar : {}, lit = o.light !== false, back2 = o.color || (lit ? '#ffffff' : '#14161c'), ink = light(back2) > .3 ? '#1e2433' : '#ffffff', F = 'Segoe UI'; g.fillStyle = back2; g.fillRect(0, 0, WIN.w, WIN.bar);
  text(SITE.time || '9:41', 54, 31, { size: 15.5, weight: 600, color: ink, align: 'center', family: F }); g.fillStyle = ink; for (let i = 0; i < 4; i++) { rr(WIN.w - 86 + i * 5, 25.8 - i * 2.4, 3.2, 3.2 + i * 2.4, 1); g.fill(); } g.strokeStyle = ink; g.lineWidth = 1.3; rr(WIN.w - 54, 18.5, 23, 11.5, 3.4); g.stroke(); rr(WIN.w - 52, 20.5, 16, 7.5, 1.8); g.fill(); rr(WIN.w - 29.6, 22, 1.8, 4.6, .9); g.fill(); disc(WIN.w / 2, 24, 6.5, '#0b0c11');
  if (WIN.bar < 60) return; const addr = o.address ?? publicHost(page.url), host = addr || o.title || page.title || ''; g.fillStyle = tint(back2, ink, .08); rr(14, 48, WIN.w - 28, 34, 17); g.fill(); const w = wide(host, 14.5, 400, { family: F }); if (addr) icon('lock', WIN.w / 2 - w / 2 - 8, 65, 14, alpha(ink, .6), { w: 2 }); text(host, WIN.w / 2 + (addr ? 4 : 0), 70, { size: 14.5, color: ink, align: 'center', family: F });
}
