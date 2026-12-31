// Films the website by the tour in video.json, picture by picture, with the page's clock in the recorder's hands (clock.js).
//   node tools/record.mjs preview          the tour in small: take/preview.jpg, the times of every step, and what does not fit yet; stills and drafts can be made from it
// --take=phone: one of several recordings (video.json "takes"); without it all of them, one after the other. They lie in take/phone.
//   node tools/record.mjs film [browsers]  take/00001.jpg ... and take/timeline.json; the browsers share the work (2 unless you say)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { sleep, here, words, madeOf, option, takeDir, codeOf } from './cdp.mjs'; import { V, S, M, W, H, BAR, KINDS, secret, open } from './site.mjs';
const [mode = 'preview', share = '2'] = words;
if (!option('take') && V.takes && !V.tour?.length) { for (const n of Object.keys(V.takes)) { console.log(`\n--- ${n}`); execFileSync(process.execPath, [process.argv[1], ...process.argv.slice(2), `--take=${n}`], { stdio: 'inherit' }); } process.exit(0); }
const TAKE = here(takeDir(option('take'))), FPS = mode === 'film' ? S.fps || V.fps || 60 : 12, DT = 1000 / FPS, BACK = M ? [30, 40 - BAR + 14] : [30, -26];
const READ = 20;                                              // letters a second that can be read beside a moving picture; tools/check.py reckons with the same

// ---------- the tour, laid out in time ----------
const USUAL = { scroll: 2, point: 1.1, click: 1.5, drag: 2, type: 1.8, key: .6, back: 1.3, go: 1, run: .5, until: 0, skip: 0, wait: 1, away: .5 };      // how long each kind takes when the step does not say
const steps = (V.tour || []).map(s => ({ ...s })), tail = V.end === false || V.scenes ? 0 : V.end?.seconds ?? 4.5;
if (tail && !steps.some(s => s.end)) steps.push({ wait: tail, end: true, away: true });                                  // the page goes on moving behind the last card
let clock = 0;
for (const s of steps) {
  s.kind = KINDS.find(k => k in s) || 'wait'; const d = +(s.for ?? (typeof s.wait === 'number' ? s.wait : USUAL[s.kind])); if (!(d >= 0)) throw new Error('This step has no sensible time: ' + JSON.stringify(s));
  s.a = clock; s.z = clock += d; s.target = s.kind === 'click' ? s.click : s.kind === 'point' ? s.point : s.kind === 'drag' ? s.drag : s.kind === 'type' ? s.in : null;
}
const LEN = +clock.toFixed(3), N = Math.round(LEN * FPS), notes = [];
{ let last = null; for (const s of steps) { if (last && (s.note !== undefined || s.end)) { last.z = s.a; last = null; } if (s.note) notes.push(last = { ...s.note, step: s, a: s.a + (s.note.wait ?? .15), z: LEN }); } }           // a note stays until the next one, until a step says "note": null, or until its page is left
const place = v => typeof v === 'string' && !/^([+-]\d+|top|end)$/.test(v) ? v : null;
for (const n of notes) n.sel = typeof n.on === 'string' ? (n.on === 'pointer' ? null : n.on) : n.on === undefined ? n.step.target || place(n.step.scroll) : null;
const label = s => s.kind + (s.kind === 'wait' || s[s.kind] === true ? '' : ' ' + String(s[s.kind]).slice(0, 46));

// ---------- filming ----------
const io = p => p <= 0 ? 0 : p >= 1 ? 1 : p * p * p * (p * (p * 6 - 15) + 10), mix = (a, b, p) => a + (b - a) * p, span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / Math.max(1e-6, b - a))), js = JSON.stringify, r1 = x => +x.toFixed(1);
/** plays the whole tour up to picture `hi` and keeps the pictures from `lo` on, every `every`-th of them */
const spent = {}, timed = async (k, p) => { const a = performance.now(), r = await p; spent[k] = (spent[k] || 0) + performance.now() - a; return r; };
async function film(lo, hi, dir, scale, quality, every, talk) {
  const { b, net, follow, ask } = await open(scale), log = { cursor: [], y: [], page: [], clicks: [], turns: [] }, points = notes.map(() => []), pages = [], pics = [], trouble = new Set();
  const which = async () => { const p = await ask('({ title: document.title, url: location.href.split("#")[0] })'), k = pages.findIndex(q => q.url === p.url); return k >= 0 ? k : pages.push(p) - 1; };
  let page = await which(), i = -1, s, P = { x: W * .62, y: H * .66, o: 0, down: false }, from, goal, y0, sent, typed, pressed, hold, aim, inside = false;            // P: the pointer
  try {
    for (let f = 0; f < hi; f++) {
      const t = f / FPS;
      while (i + 1 < steps.length && t >= steps[i + 1].a - 1e-6) {                                                         // a new step begins
        s = steps[++i]; from = null; aim = s.target ? await ask(`(__rec.kept.delete(${js(s.target)}), __rec.boxes([${js(s.target)}])[0])`) : null; goal = null; sent = typed = 0; pressed = false; hold = null;
        if (s.kind === 'scroll') { goal = await ask(`__rec.goal(${js(s.scroll)}, ${s.offset ?? 'undefined'}, ${js(s.in || '')})`); y0 = await ask(`__rec.y(${js(s.in || '')})`); if (goal === null) trouble.add(`step ${i + 1}: nothing found for "${s.scroll}"`); }
        for (const p of await ask('__rec.missing()')) trouble.add(`a picture of the page did not load: ${p}`); const pass = async ms => { await ask(`__clock.step(${ms})`); for (let q = 0; q < 200 && net.busy(); q++) await sleep(20); };                                       // time that passes on the page and is not filmed
        if (s.kind === 'skip') for (let k = 0; k < Math.round(s.skip * 5); k++) await pass(200);
        if (s.kind === 'until') { const t0 = Date.now(); while (!await ask(`!!(${s.until})`)) { if (Date.now() - t0 > (s.most || 40) * 1000) { trouble.add(`step ${i + 1}: waited ${s.most || 40} s in vain for ${s.until}`); break; } await pass(100); await sleep(25); } }
        if (s.kind === 'run') await ask(`(async () => { ${codeOf(s.run)}\n})()`); if (s.kind === 'key') await b.key(s.key); if (s.kind === 'go' && await follow(() => b.send('Page.navigate', { url: new URL(s.go, S.url).href }))) { page = await which(); log.turns.push(+t.toFixed(3)); }
      }
      const d = s.z - s.a, u = t - s.a, open = notes.map(n => t >= n.a - 1e-6 && t < n.z - 1e-6);
      let y = null; if (goal != null) { y = Math.round(mix(y0, goal, io(span(u, 0, d * .94)))); if (s.wheel) { if (y - y0 - sent) await b.mouse('mouseWheel', W / 2, H / 2, { deltaX: 0, deltaY: y - y0 - sent }); sent = y - y0; y = null; } }

      // the pointer: it glides to its target, rests there, presses; it leaves the screen while the page scrolls
      const box = s.kind === 'back' ? [...BACK, 0, 0] : aim, [ax, ay] = s.at || [.5, .5], to = box && [box[0] + box[2] * ax, box[1] + box[3] * ay];
      if (s.target && !box && !pressed) trouble.add(`step ${i + 1}: nothing found for "${s.target}"`); else if (s.target && !pressed && (to[1] > H || to[1] < 0 || to[0] < 0 || to[0] > W)) { if (!s.told) trouble.add(`step ${i + 1}: "${s.target}" is outside the screen at that moment (${Math.round(to[0])}, ${Math.round(to[1])} of ${W} x ${H}). Scroll to it first.`); s.told = true; }
      const there = Math.min(.85, d * (s.kind === 'point' ? .62 : .48)), press = /^(click|back|type)$/.test(s.kind) ? [there + .07, there + .19] : s.kind === 'drag' ? [there + .08, d - .15] : null;
      if (to) {
        if (!from) from = P.o ? [P.x, P.y] : [to[0] + (to[0] > W / 2 ? -150 : 150), Math.min(H - 20, to[1] + 170)];
        if (s.kind === 'drag' && u > press[0]) { hold ||= [P.x, P.y]; const p = io(span(u, ...press)), by = s.by || [220, 0]; P.x = hold[0] + by[0] * p; P.y = hold[1] + by[1] * p; }
        else { const p = io(span(u, 0, there)), bend = Math.sin(Math.PI * p) * Math.min(38, Math.hypot(to[0] - from[0], to[1] - from[1]) * .09); P.x = mix(from[0], to[0], p) + bend * .5; P.y = mix(from[1], to[1], p) - bend; }
      }
      const want = to ? 1 : s.away || s.end || s.kind === 'go' || s.kind === 'scroll' && !s.keep ? 0 : P.o > 0 ? 1 : 0; P.o = want > P.o ? Math.min(1, P.o + DT / 200) : Math.max(0, P.o - DT / 200);
      const onPage = P.y >= 0 && P.y < H && P.x >= 0 && P.x < W; if (want && onPage) { await b.mouse('mouseMoved', P.x, P.y, P.down ? { button: 'left', buttons: 1 } : {}); inside = true; } else if (inside) { await b.mouse('mouseMoved', W + 60, -60); inside = false; }
      if (press) {
        const now = u >= press[0] && u < press[1];
        if (now && !pressed) { P.down = pressed = true; log.clicks.push(+t.toFixed(3)); if (onPage) await b.mouse('mousePressed', P.x, P.y, { button: 'left', buttons: 1, clickCount: 1 }); }
        if (P.down && !now) { P.down = false; const nowhere = s.kind === 'back' && await ask('history.length') < 3; if (nowhere) trouble.add(`step ${i + 1}: there is no page to go back to`); const let_go = () => nowhere ? null : s.kind === 'back' ? b.send('Runtime.evaluate', { expression: 'history.back()' }).catch(() => {}) : onPage ? b.mouse('mouseReleased', P.x, P.y, { button: 'left', buttons: 0, clickCount: 1 }) : null; if (/^(click|back)$/.test(s.kind)) { if (await follow(let_go)) { page = await which(); log.turns.push(+t.toFixed(3)); } } else await let_go(); }
        if (s.kind === 'type' && u > press[1]) { const text = secret(s.type), k = Math.floor(text.length * span(u, press[1] + .1, d - .15)); if (k > typed) { await b.type(text.slice(typed, k)); typed = k; } }
      }

      // the page moves on by one picture, and whatever it asks for has to be there before the picture is taken
      const now = await timed('page', ask(`__rec.next(${DT}, ${js(s.target)}, ${js(notes.map((n, k) => open[k] ? n.sel : null))}, ${y}, ${js(s.kind === 'scroll' && s.in || '')})`)); aim = now.box; if (net.busy()) await timed('loading', (async () => { for (let k = 0; k < 80 && net.busy(); k++) await sleep(20); })());
      log.cursor.push([r1(P.x), r1(P.y), +P.o.toFixed(3), P.down ? 1 : 0]); log.y.push(now.y); log.page.push(page);
      notes.forEach((n, k) => {
        if (!open[k]) return; const q = now.aims[k], at = n.at || [.5, .5], before = points[k].at(-1) || [W / 2, H / 2, 0]; if (n.sel && !q && !n.met) trouble.add(`note "${n.title}": nothing found for "${n.sel}"`);
        const seen = Array.isArray(n.on) || Array.isArray(q) || !n.sel, p = Array.isArray(n.on) ? n.on : Array.isArray(q) ? [q[0] + q[2] * at[0], q[1] + q[3] * at[1]] : !n.sel && P.o > .3 ? [P.x, P.y] : before; if (seen) n.met = true; else if (n.met && !n.lost) { n.lost = true; if (log.turns.length && t - log.turns.at(-1) < .3) n.left = log.turns.at(-1) + .05; else if (n.z - t > .6) trouble.add(`note "${n.title}": "${n.sel}" has left the screen at ${t.toFixed(1)} s, but the note stays until ${n.z.toFixed(1)} s. Its marker goes out then; end the note there ("note": null on the next step), or point at something that stays.`); }
        points[k].push([r1(p[0]), r1(p[1]), seen ? 1 : 0]); if (Array.isArray(q)) n.size ||= [Math.round(q[2]), Math.round(q[3])];
      });
      if (s.kind === 'scroll' && goal != null && place(s.scroll) && !s.seen && t + DT / 1000 >= s.z - 1e-6) { s.seen = true; const q = (await ask(`__rec.boxes([${js(s.scroll)}])`))[0]; if (!q || q[1] > H - 20 || q[1] + q[3] < 20) trouble.add(`step ${i + 1}: "${s.scroll}" is not on the screen after scrolling to it. Give the place in pixels ("scroll": 1800; the preview shows it), or press the site's own link to it.`); }
      if (f >= lo && (f - lo) % every === 0) { const file = `${dir}/${String(f + 1).padStart(5, '0')}.jpg`; fs.writeFileSync(file, await timed('picture', b.shot(quality))); pics.push(`${t.toFixed(1)}  ${label(s)}`); }
      if (f === hi - 1) log.kept = await ask('window.__keep ?? null');
      if (talk && f % (FPS * 5) === 0) console.log(`  ${t.toFixed(0)} of ${LEN.toFixed(1)} s`);
    }
  } finally { for (const l of [...new Set(b.logs)].filter(l => !/favicon|third-party|preload|permissions policy|deprecat/i.test(l)).slice(0, 4)) trouble.add('the page itself reports ' + l.slice(0, 170)); await b.close(); }
  return { log, points, pages, pics, trouble: [...trouble] };
}
const tooFast = () => notes.map((n, i) => { if (n.quiet) return null; const head = i ? 0 : [].concat(V.headline || '').join(' ').replace(/[*_]/g, '').length, k = `${n.title || ''} ${n.body || ''}`.replace(/[*_]/g, '').trim().length, has = (n.left ?? n.z) - n.a, need = (k + head) / READ + .7; return has < need - .05 ? `note "${n.title}": it is on screen for ${has.toFixed(1)} s, but its ${k} letters${head ? ` and the headline's ${head}` : ''} take ${need.toFixed(1)} s to read. Give its steps more time, or say it shorter.` : null; }).filter(Boolean);
const python = (...a) => execFileSync(process.platform === 'win32' ? 'python' : 'python3', [here('tools/sheet.py'), ...a], { encoding: 'utf8' }).trim(), t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`, list = a => a.length ? '\nTo look at:\n- ' + a.join('\n- ') : '';

/** what happened when: the stage reads it beside the pictures */
const keep = (dir, scale, log, points, pages, kept) => fs.writeFileSync(`${dir}/timeline.json`, js({ made: madeOf(V), fps: FPS, frames: N, seconds: LEN, view: [W, H], scale, bar: BAR, back: BACK, mobile: !!S.mobile, pages, kept, ...log, steps: steps.map(({ kind, a, z, end, name }) => ({ kind, a, z, end: !!end, name })), notes: notes.map(({ a, z, left, tag, title, body, wide, size }, i) => ({ a, z: left ?? z, tag, title, body, wide, size, points: points[i] })) }));

if (mode === 'preview') {
  const dir = `${TAKE}/preview`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const scale = M ? 1.2 : Math.min(1, 960 / W), { log: { kept, ...log }, points, pages, pics, trouble } = await film(0, N, dir, scale, 84, 1, false); keep(dir, scale, log, points, pages, kept);
  fs.writeFileSync(`${dir}/labels.json`, js(pics)); python('sheet', dir, `${TAKE}/preview.jpg`, M ? '10' : '6', M ? '200' : '360', String(FPS / 2)); const bad = [...trouble, ...tooFast()];
  console.log(steps.map(s => `${s.a.toFixed(1).padStart(5)} - ${s.z.toFixed(1).padStart(4)}  ${label(s)}${s.note ? `   [note: ${s.note.title}]` : s.note === null ? '   [note ends]' : ''}${s.end ? '   [last card]' : ''}`).join('\n'));
  console.log(`\nThe tour lasts ${LEN.toFixed(1)} s${V.seconds && !V.scenes ? `; about ${V.seconds} s were asked for` : ''}. Pages: ${pages.map(p => p.title || p.url).join(' | ')}${list(bad) || '\nEverything was found, and every note can be read in its time.'}\nPicture sheet: ${TAKE}/preview.jpg  (${took()})`);
} else if (mode === 'film') {
  fs.mkdirSync(TAKE, { recursive: true }); for (const f of fs.readdirSync(TAKE)) if (/^\d{5}\.jpg$/.test(f)) fs.rmSync(`${TAKE}/${f}`); const k = Math.max(1, Math.min(4, +share || 2)), cut = i => Math.round(N * (k > 1 && i < k ? i / k * 1.0 : i / k));
  const got = await Promise.all(Array.from({ length: k }, (_, i) => film(cut(i), cut(i + 1), TAKE, S.scale, 90, 1, i === k - 1))), { log: { kept, ...log }, points, pages, trouble } = got.at(-1);                 // the last browser went through the whole tour
  const seams = Array.from({ length: k - 1 }, (_, i) => python('seam', TAKE, String(cut(i + 1)))).filter(Boolean);
  keep(TAKE, S.scale, log, points, pages, kept);
  console.log(`${N} pictures, ${LEN.toFixed(1)} s, filmed in ${took()} (${Object.entries(spent).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)} s`).join(', ')} by ${k} browser${k > 1 ? 's' : ''})${list([...trouble, ...tooFast(), ...seams])}`);
} else { console.log('Say preview or film.'); process.exitCode = 1; }
