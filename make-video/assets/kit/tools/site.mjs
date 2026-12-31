// The website in a browser of its own, ready for the other tools: opened by the rules of video.json "site", with the page's clock in our hands (clock.js),
// signed in if "before" says so, and cleaned of what "hide" names. record.mjs films with it, look.mjs looks around with it.
import fs from 'node:fs'; import { launch, fromFolder, network, sleep, here, readJson, takeOf, option, codeOf } from './cdp.mjs';
export const V = takeOf(readJson(here('video.json')), option('take')), M = !!V.site?.mobile, BAR = V.site?.bar === false ? 0 : M ? (V.site.bar === 'app' || V.site.bar?.app ? 47 : 91) : 90, S = { view: M ? [390, 844 - BAR] : [1440, 810], scale: M ? 2.5 : 1.5, settle: 2.5, hide: [], before: [], ...V.site };          // BAR: room for the browser's bar, which the stage paints
if (S.url && !/^\w+:\/\//.test(S.url)) S.url = 'https://' + S.url;
export const [W, H] = S.view, KINDS = ['scroll', 'point', 'click', 'drag', 'type', 'key', 'back', 'go', 'run', 'until', 'skip', 'wait', 'away'];                            // what a step can do
export const secret = t => String(t).replace(/\$([A-Z][A-Z0-9_]+)/g, (_, k) => { if (!(k in process.env)) throw new Error(`The environment variable ${k} is not set.`); return process.env[k]; });     // so that no password has to stand in video.json

// ---------- what goes into every page before its own scripts ----------
const HELP = () => { window.__rec = {
  kept: new Map(),                                            // once found, an element is kept, so a pointer never jumps to its twin in a carousel
  find(s, first) {                                             // of several, the one on the screen or nearest to it (or simply the first)
    if (!s) return null; const old = this.kept.get(s); if (old && old.isConnected) return old;
    const area = e => { const r = e.getBoundingClientRect(); return r.width * r.height; }, far = e => { const r = e.getBoundingClientRect(); return Math.max(0, -r.left, r.right - innerWidth) + Math.max(0, -r.top, r.bottom - innerHeight); }; let all;
    if (s.startsWith('card=')) {                                 // the whole card, tile or row that has these words in it: one of several alike that stand side by side
      const word = this.find('text=' + s.slice(5), first), alike = (a, b) => a.tagName === b.tagName && (!a.classList.length && !b.classList.length || [...a.classList].some(c => b.classList.contains(c))), edged = e => { const c = getComputedStyle(e); return parseFloat(c.borderTopWidth) > 0 || c.boxShadow !== 'none' || !/rgba\(.*, 0\)|transparent/.test(c.backgroundColor); }; let p = word, card = null; while (word && (p = p.parentElement) && p !== document.body && !card) { const r = p.getBoundingClientRect(); if (area(p) > area(word) * 2 && [...p.parentElement.children].some(q => { const o = q.getBoundingClientRect(); return q !== p && alike(q, p) && Math.abs(o.width - r.width) < r.width * .15 && o.height > r.height * .5 && o.height < r.height * 2; })) card = p; }
      for (let c; card && (c = [...card.children].find(c => area(c) > area(card) * .5 && (card.children.length === 1 || edged(c)))) && c.contains(word);) card = c; const e = card || word; if (e) this.kept.set(s, e); return e;
    }
    if (!s.startsWith('text=')) all = [...document.querySelectorAll(s)];
    else {
      const want = s.slice(5).trim().toLowerCase(), says = e => (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').toLowerCase(), seen = [...document.querySelectorAll('a,button,[role=button],summary,label,h1,h2,h3,h4,h5,h6,li,td,th,dt,dd,b,strong,em,small,figcaption,legend,time,span,p,div')].filter(e => getComputedStyle(e).visibility !== 'hidden'), same = seen.filter(e => says(e) === want);
      all = (same.length ? same : seen.filter(e => says(e).includes(want) && says(e).length < want.length * 3 + 24)).sort((a, b) => /^(A|BUTTON|SUMMARY)$/.test(b.tagName) - /^(A|BUTTON|SUMMARY)$/.test(a.tagName) || area(a) - area(b));
    }
    const sized = all.filter(e => area(e) > 4), e = (first ? sized[0] : sized.sort((a, b) => far(a) - far(b))[0]) || all[0] || null; if (e) this.kept.set(s, e); return e;
  },
  /** where something is: of a heading or a line of text the words themselves, not the empty room beside them */
  room(e) {
    const r = e.getBoundingClientRect(); if (!/^(H[1-6]|P|SPAN|LI|DT|DD|LABEL|STRONG|EM|B|SUMMARY)$/.test(e.tagName) || !e.textContent.trim() || e.querySelector('img,svg,canvas,video,input,button')) return r;
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), q = document.createRange(); let l = 1e9, t = 1e9, x = -1e9, y = -1e9; for (let i = 0; i < 60 && w.nextNode(); i++) { if (!w.currentNode.nodeValue.trim()) continue; q.selectNodeContents(w.currentNode); const k = q.getBoundingClientRect(); if (k.width < 1) continue; l = Math.min(l, k.left); t = Math.min(t, k.top); x = Math.max(x, k.right); y = Math.max(y, k.bottom); }
    return x - l > 4 && x - l < r.width - 2 ? { left: l, top: Math.max(t, r.top), right: x, bottom: Math.min(y, r.bottom), width: x - l, height: Math.min(y, r.bottom) - Math.max(t, r.top) } : r;
  },
  boxes(list) { return list.map(s => { let e = null; try { e = s && this.find(s); } catch {} if (!e) return null; const r = this.room(e); return r.width || r.height ? [r.left, r.top, r.width, r.height].map(x => Math.round(x * 10) / 10) : null; }); },
  /** pictures of the page that did not arrive: asked for once more (mend), and those among them that ought to be on the screen now (missing) */
  mend() { const l = [...document.images].filter(i => i.complete && !i.naturalWidth && (i.getAttribute('src') || '').length > 1); for (const i of l) { const s = i.src; i.removeAttribute('src'); i.src = s; } return l.length; },
  missing() { return [...document.images].filter(i => { if (!i.currentSrc && !i.src || i.complete && i.naturalWidth) return false; const r = i.getBoundingClientRect(); return r.width > 12 && r.height > 12 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(i).visibility !== 'hidden'; }).map(i => decodeURI((i.currentSrc || i.src).split('?')[0]).split('/').pop().slice(-60)); },
  /** what a note points at: of something taller than most of the screen, its heading; and always the part that can be seen. Nothing when it has left the screen. */
  aims(list) { return list.map(s => { let e = null; try { e = s && this.find(s); } catch {} if (!e) return null; let r = this.room(e); if (r.height > innerHeight * .6) { const h = [...e.querySelectorAll('h1,h2,h3,h4')].find(x => { const q = x.getBoundingClientRect(); return q.width > 4 && q.bottom > 0 && q.top < innerHeight; }); if (h) r = this.room(h); } const l = Math.max(0, r.left), t = Math.max(0, r.top), w = Math.min(innerWidth, r.right) - l, h = Math.min(innerHeight, r.bottom) - t; return w > 6 && h > 6 ? [l, t, w, h].map(x => Math.round(x * 10) / 10) : 'gone'; }); },
  /** what scrolls: the part asked for, or the page; and where a site keeps its page in a box of its own, that box */
  box(inside) { if (inside) return this.find(inside); if (document.documentElement.scrollHeight > innerHeight + 4) return null; if (this.big && this.big.isConnected) return this.big; const size = e => { const r = e.getBoundingClientRect(); return r.width * r.height; }; return this.big = [...document.querySelectorAll('body *')].filter(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && size(e) > innerWidth * innerHeight * .4).sort((a, b) => size(b) - size(a))[0] || null; },
  y(inside) { const e = this.box(inside); return e ? e.scrollTop : scrollY; },
  /** a site may lay its sections somewhere else than where they are seen (on a board in space, say). Then its own menu knows how far to scroll: the link is pressed, and the scrolling it asks for is only noted. */
  asked(e) { const id = (e.closest('[id]') || {}).id, a = id && [...document.querySelectorAll('a[href]')].find(a => a.hash === '#' + id && a.pathname === location.pathname); if (!a) return null; let y = null; const was = location.href; window.__probe = v => { y ??= v; }; try { a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } finally { window.__probe = null; } if (location.href !== was) history.replaceState(history.state, '', was); return y; },
  goal(to, off, inside) {
    const box = this.box(inside), y = this.y(inside), high = box ? box.clientHeight : innerHeight, most = (box || document.documentElement).scrollHeight - high; let g;
    if (typeof to === 'number') g = to; else if (to === 'top') g = 0; else if (to === 'end') g = most; else if (/^[+-]\d+$/.test(to)) g = y + +to;
    else { const e = this.find(to, true); if (!e) return null; for (let p = e; !box && p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') { const v = this.asked(e); if (v !== null) return Math.max(0, Math.min(most, Math.round(v + (off || 0)))); break; } const r = e.getBoundingClientRect(), top = box ? box.getBoundingClientRect().top : 0; g = y + r.top - top + (off ?? (r.height < high * .8 ? -(high - r.height) / 2 : -70)); }       // small things come to the middle of the screen, large ones to its top
    return Math.max(0, Math.min(most, Math.round(g)));
  },
  put(y, inside) { (this.box(inside) || window).scrollTo({ top: y, behavior: 'instant' }); },
  async next(ms, target, list, y, inside) { if (y !== null) this.put(y, inside); await __clock.step(ms); return { box: this.boxes([target])[0], aims: this.aims(list), y: Math.round(this.y(inside)) }; },          // one picture further: scrolled to y, and where the listed things are then
}; };
const RULES = S.hide.map(r => typeof r === 'string' && r !== 'contacts' ? { css: r } : r), CLOCK = fs.readFileSync(here('tools/clock.js'), 'utf8');
const EPOCH = S.date ? new Date(S.date).getTime() : Date.now(), inject = still => `window.__epoch = ${EPOCH};\n${CLOCK}\n${still ? '__clock.stop();' : ''}\n(${HELP})();\n${RULES.length ? `__hide(${JSON.stringify(RULES)});` : ''}\n${S.style ? `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(S.style)}; document.head.append(s); });` : ''}`;

// ---------- a browser with the site in it ----------
/** live: the page's clock goes on by itself (for stills); settle: false leaves out the seconds before the film starts */
export async function open(scale, { size: [w, h] = [W, H], mobile = M, live = false, settle = true } = {}) {
  if (!S.url) throw new Error('video.json: site.url is missing' + (V.project ? '. If the project is an app, start it first and put its address there' : '')); const b = await launch({ width: w, height: h, scale, mobile, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] }), net = network(b); let script = null, landed = 0, leaving = false;
  if (S.scheme) await b.media(S.scheme); if (S.folder) await fromFolder(b, new URL(S.url).origin, S.folder); if (S.agent) await b.send('Emulation.setUserAgentOverride', { userAgent: S.agent });
  b.on(m => { if (m.method === 'Page.frameStartedNavigating' && !/sameDocument/i.test(m.params.navigationType)) leaving = true; if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) { landed++; leaving = false; } });
  const still = async on => { if (script) await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script }); script = (await b.send('Page.addScriptToEvaluateOnNewDocument', { source: inject(on) })).identifier; };        // still: the next page starts with its clock stopped
  const there = async (most = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < most && !(await b.evaluate(`document.readyState === 'complete' && !!window.__clock && !!window.__rec`).catch(() => false))) await sleep(40); await net.idle(350, 9000); if (await b.evaluate('__rec.mend()').catch(() => 0)) { await sleep(300); await net.idle(350, 6000); } await b.evaluate('Promise.race([document.fonts.ready.then(() => 1), __clock.wait(4000)])').catch(() => {}); };
  /** runs `what`, and if it leads to another page, waits for that page: true when it did */
  const follow = async what => { const was = landed; await what(); await sleep(130); for (let i = 0; i < 160 && leaving && landed === was; i++) await sleep(50); if (landed === was) return false; await there(); if (!live) await b.evaluate('__clock.stop()'); return true; };
  await still(false); const r = await b.send('Page.navigate', { url: S.url }); if (r.errorText) { await b.close(); throw new Error(`${S.url} did not open: ${r.errorText}`); } await there();
  const step = s => quick(b, s, there, () => landed, () => leaving, h); for (const s of S.before) await step(s);                                         // done before the film starts: signing in, closing a banner
  // The film starts from the same moment in every browser that takes part: the page is opened anew with its clock stopped and led through `settle` seconds, picture by picture (with "intro" its opening is filmed).
  if (live) return { b, net, there, follow, ask: js => b.evaluate(js), step };
  await still(true); if (S.reload === false) { await sleep(S.settle * 1000); await b.evaluate('__clock.stop()'); } else { await b.send('Page.reload'); await sleep(250); await there(); await sleep(700); if (!S.intro && settle) for (let i = 0; i < S.settle * 60; i++) { await b.evaluate(`__clock.step(${1000 / 60})`); for (let k = 0; k < 200 && net.busy(); k++) await sleep(20); if (i < 8) await sleep(50); } }
  if (S.from) await b.evaluate(`__rec.put(${+S.from})`);
  const ask = async js => { for (let i = 0; ; i++) try { return await b.evaluate(js); } catch (e) { if (i > 3 || !/navigated|closed|context/i.test(e.message)) throw e; await sleep(200); await there(); await b.evaluate('__clock.stop()').catch(() => {}); } };          // a page that is just leaving is asked again when the next one is there
  return { b, net, there, follow, ask, step };
}
async function quick(b, s, there, landed, leaving, H) {         // a step nobody sees
  const kind = KINDS.find(k => k in s) || 'wait', was = landed(), after = async () => { await sleep(250); for (let i = 0; i < 100 && leaving() && landed() === was; i++) await sleep(50); if (landed() !== was) await there(); };
  if (kind === 'wait') return sleep((+s.wait || +s.for || 1) * 1000); if (kind === 'go') { await b.send('Page.navigate', { url: new URL(s.go, S.url).href }); return after(); } if (kind === 'run') { await b.evaluate(`(async () => { ${codeOf(s.run)}\n})()`); return after(); } if (kind === 'key') { await b.key(s.key); return after(); }
  if (kind === 'scroll') return b.evaluate(`__rec.put(__rec.goal(${JSON.stringify(s.scroll)}))`); const sel = s.click || s.in || s.point, ask = async () => (await b.evaluate(`__rec.boxes([${JSON.stringify(sel)}])`))[0]; let box = null; for (let i = 0; i < 80 && !box; i++) { box = await ask(); if (!box) await sleep(100); } if (!box) throw new Error(`site.before: nothing found for "${sel}"`);
  if (box[1] < 0 || box[1] + box[3] > H) { await b.evaluate(`__rec.put(__rec.goal(${JSON.stringify(sel)}))`); await sleep(150); box = await ask(); } const x = box[0] + box[2] / 2, y = box[1] + box[3] / 2; await b.mouse('mouseMoved', x, y); if (kind === 'point') return;
  await b.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); await b.mouse('mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: 1 }); if (kind === 'type') await b.type(secret(s.type)); return after();
}
