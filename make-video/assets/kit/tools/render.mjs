// Draws the film. Everything happens on this PC: a small server at 127.0.0.1 and headless browsers of its own.
//   node tools/render.mjs stills 1.5,4,9          out/still_1.5.jpg ...            what the film looks like at those seconds
//   node tools/render.mjs draft                   out/draft/*.jpg                  10 pictures a second, to see the movement and the order
//   node tools/render.mjs film [browsers]         out/frames/*.jpg                 every picture (2 browsers)
//   node tools/render.mjs part <from> <to>        redoes the pictures from..to of the film
//   node tools/render.mjs words                   out/words.json                   every word that is drawn: when, where, how large
// --format=16:9 draws another format than the first one of video.json.
// It also writes out/film.json: how long the film is, where scenes change, and what the music has to know.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { browser, FLAGS, stop, here, readJson, kindOf, video, madeOf, takeOf, takeDir, takesOf, words as args } from './cdp.mjs';
const [mode = 'stills', ...rest] = args, V = video(), BRAND = readJson(here('brand/brand.json'), {}), OUT = here('out'), FPS = mode === 'draft' ? 10 : V.fps || 60;
const dir = mode === 'film' || mode === 'part' ? `${OUT}/frames` : mode === 'draft' ? `${OUT}/draft` : OUT; if (mode === 'film' || mode === 'draft') fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const LOOKS = { paper: ['solid.js', 'looks/window.js'], colour: ['solid.js', 'looks/window.js'], desk: ['looks/laptop.js'], studio: ['looks/laptop.js'], night: ['looks/laptop.js'] }, own = fs.existsSync(here('film.js')) || V.scenes, wanted = own ? ['solid.js', 'blocks.js', ...(fs.existsSync(here('film.js')) ? ['../film.js'] : [])] : LOOKS[V.look || 'paper']; if (!wanted) throw new Error(`video.json: there is no look called "${V.look}". Take one of: ${Object.keys(LOOKS).join(', ')}.`);
// which recording of the site is used: the full one; for stills and drafts also the quick one of `record.mjs preview`, if that is newer
const TAKENS = Object.fromEntries(takesOf(V).map(name => { const v = takeOf(V, name), d = takeDir(name), made = madeOf(v), full = readJson(here(d, 'timeline.json'), {}).made, quick = readJson(here(d, 'preview/timeline.json'), {}).made, dir = full === made ? d : quick === made && /stills|draft/.test(mode) ? d + '/preview' : full || !quick ? d : d + '/preview'; if (v.tour?.length && readJson(here(dir, 'timeline.json'), {}).made !== made) console.log((name ? `${name}: ` : '') + (full || quick ? 'Mind: the tour was changed after this recording was made. New one: node tools/record.mjs preview' : 'The site is not filmed yet; a picture of it takes its place. Quick recording: node tools/record.mjs preview')); return [name, dir]; }));
const fonts = [...(BRAND.fontFiles || []), ...(V.fontFiles || [])].map(f => `@font-face{font-family:"${f.family}";src:url(/${f.file});font-weight:${f.weight || '100 900'};font-style:${f.style || 'normal'}${f.stretch ? `;font-stretch:${f.stretch}` : ''}${f.range ? `;unicode-range:${f.range}` : ''}}`).join('');
const page = fs.readFileSync(here('stage/index.html'), 'utf8').replace('/*FONTS*/', () => fonts).replace('/*DATA*/', () => `const VIDEO = ${JSON.stringify(V)}, BRAND = ${JSON.stringify(BRAND)}, TAKENS = ${JSON.stringify(TAKENS)}; let TAKEN = TAKENS[''] || 'take';`).replace('<!--SHOW-->', () => wanted.map(s => `<script ${/laptop/.test(s) ? 'type="module" ' : ''}src="/${s.startsWith('../') ? s.slice(3) : 'stage/' + s}"></script>`).join('') + (own && !fs.existsSync(here('film.js')) ? '<script>showScenes();</script>' : ''));
let open = 0, drawn = 0, film = null, next = null, share = null; const spent = {}; const kids = new Set(), t0 = Date.now(), words = [];
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') {
    const parts = []; q.on('data', d => parts.push(d)); q.on('end', () => {
      const body = Buffer.concat(parts); s.end('ok');
      if (url.startsWith('/frame/')) { fs.writeFileSync(path.join(dir, path.basename(url) + '.jpg'), body); drawn++; } else if (url === '/film') film = JSON.parse(body); else if (url === '/words') words.push(...JSON.parse(body));
      else if (url === '/error') end(1, 'THE PAGE FAILED: ' + body.toString().slice(0, 900)); else if (url === '/done') { const o = JSON.parse(body); for (const k in o) spent[k] = (spent[k] || 0) + o[k]; if (--open === 0) next(); }
    }); return;
  }
  if (url.startsWith('/job/')) { s.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); s.end(share(+url.slice(5))); return; }
  if (url === '/stage/index.html') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); s.end(page); return; }
  const f = path.normalize(here('.' + url)); if (!f.startsWith(here()) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': kindOf(f), 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
});
const sweep = () => { for (const k of kids) try { k.proc.kill('SIGKILL'); } catch {} for (const k of kids) stop(k.proc, k.profile); kids.clear(); };
const end = (code, say) => { sweep(); if (say) console.log(say); process.exit(code); }; process.once('SIGINT', () => end(1)); setTimeout(() => end(1, 'Gave up waiting after 40 minutes.'), 2400000).unref();
/** opens each address in a browser of its own and waits until all of them are done */
const see = async queries => { open = queries.length; const done = new Promise(r => { next = r; }); for (const q of queries) { const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'make-video-')); kids.add({ profile, proc: spawn(browser(), [...FLAGS, `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/stage/index.html?${q}`], { stdio: 'ignore' }) }); } await done; sweep(); };
await new Promise(r => server.listen(0, '127.0.0.1', r));
if (mode === 'stills') await see([`at=${rest[0] || '1'}`]); else if (mode === 'part') await see([`fps=${FPS}&from=${+rest[0]}&to=${+rest[1]}`]);
else {
  const k = Math.max(1, Math.min(4, +rest[0] || 2)), fps = mode === 'draft' || mode === 'words' ? 10 : FPS;
  share = i => { const n = Math.round(film.seconds * fps), cut = j => Math.floor(n * j / k); return mode === 'words' ? `words=${fps}&from=${cut(i) / fps}&to=${cut(i + 1) / fps}` : `fps=${fps}&from=${cut(i)}&to=${cut(i + 1)}${mode === 'draft' ? '&small=1' : ''}`; };
  await see(Array.from({ length: k }, (_, i) => `job=${i}`));                     // each browser says how long the film is and then asks for its share of it
  if (mode === 'words') fs.writeFileSync(`${OUT}/words.json`, JSON.stringify(words.sort((a, b) => a[0] - b[0])));
}
if (mode === 'film') fs.writeFileSync(`${dir}/made.json`, JSON.stringify({ format: V.format, fps: FPS, pictures: drawn }));                    // build.mjs join needs to know what these pictures are
fs.writeFileSync(`${OUT}/film.json`, JSON.stringify(film)); end(0, `${mode}: ${mode === 'words' ? words.length + ' moments' : drawn + ' pictures'} of a film of ${film.seconds} s, in ${((Date.now() - t0) / 1000).toFixed(0)} s${spent.n ? ` (each ${Math.round(spent.draw / spent.n)} ms to draw, ${Math.round(spent.save / spent.n)} ms to save)` : ''}`);
