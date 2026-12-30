// The engine, the crowd, the rain and the wheel guns: the site's own sound (assets/js/sound.js, "the same graph on any audio context"), played along with the speeds that are seen in the film.
//   node engine.mjs        writes sound/engine.wav; tools/sound.py mixes it under the music (video.json: "sound": { "add": [...] })
// Every build runs it ("make": "engine.mjs"), because it follows the scenes, times and recordings. "engine" of a scene in video.json: how loud (1), "phone": true sounds like a small loudspeaker.
import fs from 'node:fs'; import { launch, fromFolder, here, readJson, video, sleep } from './tools/cdp.mjs';
const V = video(), FPS = 60, origin = new URL(V.site.url).origin, takes = {}, take = name => takes[name] ||= [`take/${name}`, `take/${name}/preview`].map(d => readJson(here(d, 'timeline.json'), null)).find(Boolean);
let a = 0; const parts = [], L = V.scenes.map(s => { const q = { ...s, a, z: a + s.for }; a = q.z; return q; }), D = a;
const seen = (name, part, u) => { const k = take(name), p = k.steps.find(q => q.name === part), x = Math.min(p.z - .5 / k.fps, Math.max(p.a, p.a + u)) * k.fps, i = Math.floor(x), f = k.kept.frames, one = f[i], two = f[Math.min(i + 1, Math.ceil(p.z * k.fps) - 1)] || one; return { ...one, kmh: one.kmh + (two.kmh - one.kmh) * (x - i) }; };
const play = (s, from, to, part, skip = 0, more = {}) => { const list = []; for (let T = Math.max(0, from - .9); T < to + .06; T += 1 / FPS) { const f = seen(s.take, part, skip + Math.max(0, T - from) * (s.rate || 1)); list.push([+T.toFixed(4), f.kmh, f.lap, f.pit ?? -1, f.wet || 0]); } parts.push({ from, to, list, gain: s.engine ?? 1, phone: !!s.phone, ...more }); };
for (const s of L) {
  if (s.block === 'start') { play(s, s.a, s.z, s.part, s.from); const p = parts.at(-1), n = s.rows.join('|').split('|').length * (s.gap || .5) - (s.gap || .5); for (const f of p.list) { const u = f[0] - s.a; f[1] = 3.2 + 2.2 * Math.max(0, Math.sin(u * 4.2)) + 37 * Math.max(0, (u - n) / (s.for - n)) ** 1.6; } }          // on the grid: the revs rise while the last light is on
  else if (s.block === 'sky') s.parts.forEach((part, i) => play(s, s.a + s.for * i / s.parts.length, s.a + s.for * (i + 1) / s.parts.length, part));
  else if (s.block === 'cameras') { const u = (s.at || [0, .25, .5])[1]; play(s, s.a, s.a + u, s.parts[0], s.starts[0]); play(s, s.a + u, s.z, s.parts[1], s.starts[1], { gain: 2 }); }
  else if (s.block !== 'end') play(s, s.a, s.z, s.part, s.from);
}
const b = await launch({ width: 400, height: 300 }); await fromFolder(b, origin, V.site.folder); await b.send('Page.navigate', { url: origin + '/assets/js/sound.js' }); await sleep(500);
const text = await b.evaluate(`(async () => {
  const { buildSound } = await import('/assets/js/sound.js'), SR = 48000, D = ${D}, ctx = new OfflineAudioContext(2, Math.round(SR * D), SR), parts = ${JSON.stringify(parts)};
  for (const p of parts) {
    const out = ctx.createGain(); out.gain.setValueAtTime(0, 0); const on = Math.max(0, p.from - .02), end = Math.min(D, p.to + .05); if (on > 0) out.gain.setValueAtTime(0, on); out.gain.linearRampToValueAtTime(p.gain, on + .05); out.gain.setValueAtTime(p.gain, Math.max(on + .06, p.to - .03)); out.gain.linearRampToValueAtTime(0, end);
    let last = out; if (p.phone) { const lo = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 620; hi.type = 'lowpass'; hi.frequency.value = 4200; out.connect(lo); lo.connect(hi); last = hi; } last.connect(ctx.destination);
    const own = new Proxy(ctx, { get(t, k) { if (k === 'destination') return out; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } }), s = buildSound(own); s.master.gain.value = .8; let before = null;
    for (const [at, kmh, lap, pit, wet] of p.list) { s.frame({ kmh, lap, pit, wet, rough: 0, dt: before === null ? ${1 / FPS} : at - before, at }); before = at; }
  }
  const r = await ctx.startRendering(), l = r.getChannelData(0), q = r.getChannelData(1), n = l.length, o = new Int16Array(2 * n); let most = 0; for (let i = 0; i < n; i++) most = Math.max(most, Math.abs(l[i]), Math.abs(q[i])); const k = .9 / Math.max(.05, most); for (let i = 0; i < n; i++) { o[2 * i] = l[i] * k * 32767; o[2 * i + 1] = q[i] * k * 32767; }
  const u = new Uint8Array(o.buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); })()`);
await b.close(); const pcm = Buffer.from(text, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.mkdirSync(here('sound'), { recursive: true }); fs.writeFileSync(here('sound/engine.wav'), Buffer.concat([h, pcm])); console.log(`sound/engine.wav: ${(pcm.length / 192000).toFixed(2)} s in ${parts.length} parts`); process.exit(0);
