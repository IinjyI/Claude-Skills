// Put into every page before its own scripts: the page's time belongs to the recorder. Timers, animation frames, dates, CSS animations, videos and
// smooth scrolling run live while the page loads (__clock.live) and then move only when __clock.step(ms) says so, however long a picture takes to save.
(() => {
  if (window.__clock) return;
  const real = { raf: window.requestAnimationFrame.bind(window), now: performance.now.bind(performance), set: window.setTimeout.bind(window), Date: window.Date };
  let v = 0, live = true, last = real.now(), id = 1; const epoch = window.__epoch || real.Date.now(), frames = new Map(), timers = new Map(), oops = e => console.error('[page] ' + (e && e.stack || e));
  let seed = 0x5eed; Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };     // the same numbers in every take
  performance.now = () => v;
  window.Date = new Proxy(real.Date, { construct: (T, a, N) => Reflect.construct(T, a.length ? a : [epoch + v], N === window.Date ? T : N), apply: T => new T(epoch + v).toString(), get: (T, k) => k === 'now' ? () => Math.floor(epoch + v) : Reflect.get(T, k) });
  try { Object.defineProperty(document.timeline, 'currentTime', { get: () => v }); } catch {}
  window.requestAnimationFrame = f => { frames.set(++id, f); return id; }; window.cancelAnimationFrame = i => { frames.delete(i); };
  const timer = (f, ms, a, every) => { timers.set(++id, { at: v + Math.max(every ? 4 : 0, +ms || 0), f, a, every: every ? Math.max(4, +ms || 0) : 0 }); return id; };
  window.setTimeout = (f, ms, ...a) => timer(f, ms, a, false); window.setInterval = (f, ms, ...a) => timer(f, ms, a, true); window.clearTimeout = window.clearInterval = i => { timers.delete(+i); };
  window.requestIdleCallback = f => timer(() => f({ didTimeout: false, timeRemaining: () => 12 }), 1, [], false); window.cancelIdleCallback = window.clearTimeout;

  // ---- CSS animations and transitions
  const held = new WeakMap(), ours = a => a.timeline === document.timeline;
  function hold(fresh) { for (const a of document.getAnimations()) { if (held.has(a) || !ours(a) || a.playState === 'paused' || a.playState === 'finished') continue; try { const at = fresh ? 0 : +a.currentTime || 0; a.pause(); held.set(a, { v0: v, at }); if (fresh) a.currentTime = at; } catch {} } }
  function move() { for (const a of document.getAnimations()) { const h = held.get(a); if (!h || a.playState !== 'paused') continue; const t = h.at + (v - h.v0) * (a.playbackRate || 1); let end = Infinity; try { end = +a.effect.getComputedTiming().endTime; } catch {} try { if (t >= end) { held.delete(a); a.finish(); } else a.currentTime = Math.max(0, t); } catch {} } }

  // ---- videos: shown picture by picture
  const films = new Map(); let seeking = [];
  function reel(ms) { for (const m of document.querySelectorAll('video')) { if (!films.has(m)) { if (m.paused && !m.autoplay) continue; films.set(m, 1); } if (!m.paused) { m.pause(); films.set(m, 1); } if (!films.get(m) || !m.duration) continue; let t = m.currentTime + ms / 1000 * (m.playbackRate || 1); if (t >= m.duration - .02) t = m.loop ? t % m.duration : m.duration - .02; seeking.push(new Promise(ok => { const done = () => { m.removeEventListener('seeked', done); ok(); }; m.addEventListener('seeked', done); real.set(done, 900); m.currentTime = t; })); } }

  // ---- smooth scrolling, which a browser would otherwise do by its own clock
  const glide = (get, set, to) => { const from = get(), far = Math.abs(to - from), d = Math.min(1300, Math.max(420, far * .55)), t0 = v; if (far < 1) return; const go = now => { const p = Math.min(1, Math.max(0, (now - t0) / d)), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; set(from + (to - from) * e); if (p < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };
  const wants = (el, o) => o && o.behavior === 'smooth' || (!o || !o.behavior || o.behavior === 'auto') && (el === window || el === document.documentElement ? window.__smooth : getComputedStyle(el).scrollBehavior === 'smooth');
  const W = { to: window.scrollTo.bind(window) }, E = { to: Element.prototype.scrollTo, view: Element.prototype.scrollIntoView };
  const page = to => window.__probe ? window.__probe(to) : glide(() => scrollY, y => W.to({ top: y, behavior: 'instant' }), Math.max(0, Math.min(to, document.documentElement.scrollHeight - innerHeight)));
  window.scrollTo = window.scroll = (x, y) => { const o = typeof x === 'object' ? x : { left: x, top: y }; if (window.__probe) return window.__probe(o.top ?? scrollY); wants(window, o) ? page(o.top ?? scrollY) : W.to({ left: o.left ?? scrollX, top: o.top ?? scrollY, behavior: 'instant' }); };
  window.scrollBy = (x, y) => { const o = typeof x === 'object' ? x : { left: x, top: y }; window.scrollTo({ ...o, left: scrollX + (o.left || 0), top: scrollY + (o.top || 0) }); };
  Element.prototype.scrollTo = Element.prototype.scroll = function (x, y) { const o = typeof x === 'object' ? x : { left: x, top: y }; if (wants(this, o) && o.top != null) glide(() => this.scrollTop, t => E.to.call(this, { top: t, behavior: 'instant' }), Math.max(0, Math.min(o.top, this.scrollHeight - this.clientHeight))); else E.to.call(this, { ...o, behavior: 'instant' }); };
  Element.prototype.scrollIntoView = function (o) { const s = typeof o === 'object' ? o : { block: o === false ? 'end' : 'start' }; if (!wants(window, s)) return E.view.call(this, { ...s, behavior: 'instant' }); const r = this.getBoundingClientRect(), m = parseFloat(getComputedStyle(this).scrollMarginTop) || 0, pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; page(scrollY + (s.block === 'center' ? r.top + r.height / 2 - innerHeight / 2 : s.block === 'end' ? r.bottom - innerHeight : r.top - m - pad)); };
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; if (a.target === '_blank') a.target = '_self'; if (e.defaultPrevented || !a.hash || a.origin + a.pathname + a.search !== location.origin + location.pathname + location.search) return; const to = a.hash === '#' || a.hash === '#top' ? document.documentElement : document.getElementById(decodeURIComponent(a.hash.slice(1))); if (to && window.__smooth) { e.preventDefault(); history.pushState(null, '', a.hash); to === document.documentElement ? page(0) : to.scrollIntoView({ behavior: 'smooth' }); } });
  window.open = u => { if (u) location.href = u; return null; };                                    // one window is filmed, so a new one opens in it
  const calm = () => { if (!document.documentElement) return; window.__smooth = getComputedStyle(document.documentElement).scrollBehavior === 'smooth'; const s = document.createElement('style'); s.dataset.recorder = ''; s.textContent = 'html{scroll-behavior:auto!important;scrollbar-width:none!important}'; (document.head || document.documentElement).append(s); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', () => real.set(calm, 0)) : calm();

  // ---- time itself
  function pass(ms) {
    const to = v + ms;
    for (let n = 0; n < 5000; n++) { let k = null, t = null; for (const [i, x] of timers) if (x.at <= to && (!t || x.at < t.at)) { t = x; k = i; } if (!t) break; v = Math.max(v, t.at); if (t.every) t.at = v + t.every; else timers.delete(k); try { typeof t.f === 'function' ? t.f(...t.a) : (0, eval)(t.f); } catch (e) { oops(e); } }
    v = to; if (!live) { move(); reel(ms); } const now = [...frames.values()]; frames.clear(); for (const f of now) try { f(v); } catch (e) { oops(e); }
  }
  const pump = () => { if (!live) return; const n = real.now(); pass(Math.min(120, n - last)); last = n; real.set(pump, 7); }; real.set(pump, 0);
  const shown = () => new Promise(r => real.raf(() => real.raf(r)));
  window.__clock = {
    now: () => v, get live() { return live; }, wait: ms => new Promise(r => real.set(r, ms)),          // wait: by the wall clock
    stop() { if (!live) return; live = false; hold(false); reel(0); },                              // from here on only step() moves the page
    async step(ms) { const n = Math.max(1, Math.round(ms / 17)); for (let i = 0; i < n; i++) pass(ms / n); await Promise.resolve(); hold(true); await shown(); hold(true); if (seeking.length) { const s = seeking; seeking = []; await Promise.all(s); } return v; },
  };

  // ---- what must not be in the film: [{ css }, { text, with }, 'contacts']; watched, because a page may write it again
  window.__hide = rules => {
    const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']), mail = /[\w.+-]+@[\w-]+\.[\w.]+/, tel = /(?:\+|00)?\d[\d\s().-]{7,}\d/;
    const blot = e => { if (e && e.style) e.style.setProperty('visibility', 'hidden', 'important'); };
    const clean = root => { for (const r of rules) { if (r.css) { if (root.matches && root.matches(r.css)) blot(root); root.querySelectorAll && root.querySelectorAll(r.css).forEach(blot); } }
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = []; if (root.nodeType === 3) found.push(root); while (w.nextNode()) found.push(w.currentNode);
      for (const n of found) { const p = n.parentElement; if (!p || skip.has(p.tagName)) continue; let s = n.nodeValue; for (const r of rules) { if (r.text) s = s.replace(new RegExp(r.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), r.with ?? ''); if (r === 'contacts' && (mail.test(s) || tel.test(s))) blot(p); } if (s !== n.nodeValue) n.nodeValue = s; } };
    const go = () => { if (!document.body) return; clean(document.body); new MutationObserver(l => { for (const m of l) { if (m.type === 'characterData') clean(m.target); for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) clean(n); } }).observe(document.body, { childList: true, subtree: true, characterData: true }); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
  };
})();
