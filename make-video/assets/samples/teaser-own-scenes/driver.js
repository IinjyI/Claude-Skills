// Drives the car on iinjyi.me for the camera: it presses the same keys (or thumbs) that a visitor would press.
// The page says where the car is ("?debug" in its address). The tour in video.json talks to it: __film.aim (metres beside the
// middle of the road), __film.late (seconds after the lights), __film.at (how high the car stands on the screen), __film.t (seconds since the lights),
// __film.dark (the start lights stay off). What the page tells back is kept with the recording: the keys, the speed, the time gap, the pit stop's clock.
const T = __lap.track, { camera, scene } = T.stage, held = {}, F = window.__film = { aim: 0, late: .5, at: null, t: null, lit: 0, dark: false, car: null, out: null, frames: [] }, thumbs = matchMedia('(pointer: coarse)').matches;
const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
const touch = (type, side) => document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: side === 'left' ? 11 : 12, clientX: side === 'left' ? 60 : innerWidth - 60, clientY: innerHeight - 90 }));
const press = (what, yes) => { if (!!held[what] === yes) return; held[what] = yes; if (what === 'go') { if (!thumbs) key(yes ? 'keydown' : 'keyup', 'ArrowUp'); } else if (thumbs) touch(yes ? 'pointerdown' : 'pointerup', what); else key(yes ? 'keydown' : 'keyup', what === 'left' ? 'ArrowLeft' : 'ArrowRight'); };

// the lights: always held for the same time, so that every recording is the same
let off = null; const chance = Math.random, { setHands, lightsTo, setShift, setOpenSky } = T;
F.start = () => { Math.random = () => .5; document.querySelector('.button.js-drive').click(); };
T.lightsTo = n => { if (n) { Math.random = chance; off = null; F.t = null; for (const k in held) press(k, false); } else if (F.lit === 5) off = performance.now(); F.lit = n; lightsTo.call(T, F.dark ? 0 : n); };

// the picture: with F.at the car stands higher, and the drones keep to the sky that is left
T.setShift = (s, up, strip, closer, at, look) => setShift.call(T, s, up, strip, closer, strip && F.at !== null ? F.at : at, look);
T.frameAt = at => T.setShift(0, 0, .5, .82, at, .35);
T.setOpenSky = (x, y, across, half) => { if (F.at === null) return setOpenSky.call(T, x, y, across, half); const top = .84, low = 1 - 2 * (F.at + .25); setOpenSky.call(T, x, (top + low) / 2, across, (top - low) / 2); };
F.frame = at => { F.at = at; T.frameAt(at ?? .27); };

const frame = T.frame; T.frame = dt => (F.out = frame.call(T, dt));

// the driving
T.setHands = h => { F.car = h; setHands.call(T, h); };
const near = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const drive = now => {
  requestAnimationFrame(drive); const c = F.car; if (!c || off === null || !document.body.classList.contains('is-driving')) return; F.t = (now - off) / 1000;
  if (F.t >= F.late) press('go', true); const v = c.kmh / 3.6; if (v < 6) return;
  const grip = 22 + .0042 * v * v, most = Math.min(v / 9, grip / v), share = .95 - .6 * near(25, 75, v), bend = T.turnAt(c.lap + v * .18 / T.length), want = Math.max(-1, Math.min(1, (.34 * bend * v + (F.aim - c.off) * .10 - c.yaw * 1.5) / (most * share)));
  if (!held.right || c.steer > want + .08) press('right', false); if (!held.left || c.steer < want - .08) press('left', false);
  if (want - c.steer > .22 && want > .1) press('right', true); else if (want - c.steer < -.22 && want < -.1) press('left', true);
};
requestAnimationFrame(drive);

// for the film: on every picture the keys, the speed, the place on the lap, and where the car of light is seen
const light = () => F.light ||= scene.children.find(o => o.isGroup && o.children.length === 2 && o.children[1].material?.uniforms?.level);
const seen = (l, x, y) => { const p = l.localToWorld(l.position.clone().set(x, y, 0)).project(camera); return p.z < 1 ? [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight] : null; };
// the outline of the car of light on the screen: left, top, right, bottom
const around = l => { let b = [1e9, 1e9, -1e9, -1e9]; const v = l.position.clone(); for (const m of l.children) { const q = m.geometry?.attributes.position; if (!q) continue; for (let i = 0, n = Math.max(1, Math.floor(q.count / 1500)); i < q.count; i += n) { m.localToWorld(v.fromBufferAttribute(q, i)).project(camera); if (v.z >= 1) return []; const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; } } return b[0] < b[2] ? b.map(Math.round) : []; };
const next = __rec.next; __rec.next = async function (...a) {
  const r = await next.apply(this, a), c = F.car, l = light(), o = F.out || {}; let g = []; if (l && l.visible) { const m = seen(l, 0, .5), s = seen(l, 1, .5); if (m && s) g = [...[m[0], m[1], Math.hypot(s[0] - m[0], s[1] - m[1]) * 2].map(x => Math.round(x * 10) / 10), ...around(l)]; }
  F.frames.push({ left: held.left ? 1 : 0, right: held.right ? 1 : 0, go: held.go ? 1 : 0, kmh: Math.round(o.speed || 0), lap: +(o.lap || 0).toFixed(4), pit: o.pit && !c ? +(+o.pit.time).toFixed(3) : -1, wet: +(T.wet || 0).toFixed(2), t: +(F.t ?? -1).toFixed(2), gap: document.querySelector('.drive__gap')?.textContent || '', light: g }); return r;
};
window.__keep = { frames: F.frames, outline: T.outline(240).map(p => p.map(Math.round)), anchors: __lap.anchors.map(a => +a.toFixed(4)) };
