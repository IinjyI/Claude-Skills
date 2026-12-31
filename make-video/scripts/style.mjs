// Styles: how a film looks, talks, moves, sounds and ends, kept in one file <name>.md. A new one is made by looking at films, websites, projects and pictures the user names.
//   node style.mjs list [--entity=<website or folder>]          the styles there are; with an entity, the one that is meant for it first
//   node style.mjs new <name> --from=<reference> [--from=...]    looks at the references and begins <name>.md      [--for=<website or folder, or "all others">] [--title="..."]
//   node style.mjs look <reference> ...                          only looks: pictures and measurements
//        a reference: a film (file or address; a page with a film in it, such as YouTube) · a website · the folder of a project, or of films · a picture · another style, by its name
//   node style.mjs picture <name> "<film>@<second>" "<picture>" ...     the style's own picture, out of the best moments (6 to 12)
//   node style.mjs tone <name>                                   its outro tone as a file to listen to
//   node style.mjs check [<name>]                                is everything there, can it be read, does nobody else end on this tone
//   node style.mjs use <name> <the film's folder>                puts a film that is begun already into this style
// New styles lie on this PC only, in ~/.claude/make-video/styles (--in=<folder>: elsewhere); the skill's own in its folder styles.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { launch, sleep } from '../assets/kit/tools/cdp.mjs'; import { inspect, describe } from '../assets/kit/tools/folder.mjs';
import { SKILL, STYLES, KEYS, KINDS, VOICES, arg, args, js, read, stop, hostOf, slug, placeOf, find, styles, styleFrom, findStyle, styleFor, pretty, wear, undress, pack, tidy, notesOf, takenBy, sayTone } from './known.mjs';
process.on('uncaughtException', e => { console.log(e.message); process.exit(1); });                    // what went wrong, in one sentence
const [mode = 'list', ...words] = process.argv.slice(2).filter(a => !a.startsWith('--')), t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`, KIT = path.join(SKILL, 'assets/kit'), PY = process.platform === 'win32' ? 'python' : 'python3', slashes = p => p.replace(/\\/g, '/');
const run = (cmd, a, cwd) => new Promise((ok, no) => { const p = spawn(cmd, a, { cwd, windowsHide: true, env: { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' } }); let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d); p.on('error', no); p.on('close', c => c ? no(new Error((out.trim().split('\n').pop() + '\n' + err.trim().split('\n').slice(-3).join('\n')).trim().slice(0, 700))) : ok(out)); });
const measure = async (...a) => JSON.parse((await run(PY, ['-X', 'utf8', path.join(SKILL, 'scripts/style.py'), ...a.map(String)])).trim().split('\n').pop());
const need = s => findStyle(s ?? stop('Which style? ' + styles().map(s => s.name).join(', '))) || stop(`There is no style "${s}". There are: ${styles().map(s => s.name).join(', ') || 'none yet'}.`);

// ---------- looking at a reference ----------
const FILM = /\.(mp4|m4v|mov|webm|mkv|avi)$/i, PICTURE = /\.(png|jpe?g|webp|gif|bmp)$/i, PLAYER = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|instagram\.com|tiktok\.com|facebook\.com|fb\.watch|linkedin\.com|x\.com|twitter\.com)$/i, list = (l, n = 6) => l.slice(0, n).join(' ');
/** a page with a film in it: it cannot be measured, but it can be looked at, moment by moment. Some pages stop showing it to a program after a while; that is respected */
const ASK = 'Ask the user for the film as a file, or for a screen recording of it: then its movement and its sound can be measured too';
async function player(url, W, id) {
  const b = await launch({ width: 1280, height: 720 }), film = `(() => [...document.querySelectorAll('video')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0])()`;
  try {
    await b.send('Page.navigate', { url }); let d = null; const until = Date.now() + 30000;
    while (Date.now() < until) { await sleep(700); d = await b.evaluate(`(async () => { for (const k of document.querySelectorAll('button')) if (/^(accept|reject|alle|tout|allow|agree|ok)\\b.{0,24}$/i.test(k.innerText.trim())) { k.click(); break; } const v = ${film}; if (!v) return null; v.muted = true; await Promise.race([v.play().catch(() => {}), new Promise(r => setTimeout(r, 800))]); return { seconds: v.duration, w: v.videoWidth, h: v.videoHeight, busy: !!document.querySelector('.ad-showing') || v.readyState < 2 }; })()`).catch(() => null); if (d && d.seconds > 1 && Number.isFinite(d.seconds) && !d.busy) break; }
    if (!d || !(d.seconds > 1) || d.busy) throw new Error('no film could be opened on this page (it may want a sign-in). ' + ASK);
    const n = 24, files = [], title = await b.evaluate('document.title'); await b.evaluate(`document.head.append(Object.assign(document.createElement('style'), { textContent: '[class*="ytp-chrome"],[class*="ytp-gradient"],.ytp-pause-overlay,.ytp-ce-element,.iv-branding,[class*="ControlBar"],[class*="vp-controls"] { opacity: 0 !important }' }))`).catch(() => {});
    for (let i = 0; i < n; i++) {
      const r = await b.evaluate(`new Promise(ok => { const v = ${film}; if (!v) return ok(null); v.pause(); const done = () => setTimeout(() => { const q = v.getBoundingClientRect(), k = Math.min(q.width / v.videoWidth, q.height / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; ok(v.isConnected && w > 40 ? [q.left + (q.width - w) / 2, q.top + (q.height - h) / 2, w, h] : null); }, 350); v.onseeked = done; setTimeout(done, 5000); v.currentTime = ${(d.seconds * (i + .5) / n).toFixed(2)}; })`).catch(() => null); if (!r) break;
      const f = path.join(W, `_${id}_${String(i).padStart(2, '0')}.jpg`), p = await b.shot(90, { x: r[0], y: r[1], width: r[2], height: r[3] }, false); if (p.length < r[2] * r[3] / 90) break; fs.writeFileSync(f, p); files.push(f);                         // an empty picture: the film is gone
    }
    if (files.length < 6) { for (const f of files) fs.rmSync(f, { force: true }); throw new Error(`the page showed only ${files.length || 'no'} moment${files.length === 1 ? '' : 's'} of the film. ${ASK}`); }
    const m = await measure('stills', W, id, (d.seconds * files.length / n).toFixed(1), ...files); for (const f of files) fs.rmSync(f, { force: true }); return { ...m, seconds: Math.round(d.seconds), file: url, title, ofPage: true, ...(files.length < n && { part: files.length / n }) };
  } finally { await b.close(); }
}
/** a website, or a project in a folder: its brand, and how its pages are made */
async function pages(what, W, id) {
  const place = placeOf(what), F = place && inspect(place), e = place ? null : find(what), dir = path.join(W, '_' + id), url = place ? (F.kind === 'website' ? F.address || 'https://project.invalid/' : '') : /^\w+:\/\//.test(what) ? what : `https://${what}`; if (F && !F.count) throw new Error('the folder is empty'); if (F?.parts.length > 1) throw new Error(`it holds ${F.parts.length} projects of their own: ${F.parts.join(', ')}. Name the one that is meant`);
  fs.mkdirSync(dir, { recursive: true }); fs.cpSync(path.join(KIT, 'tools'), path.join(dir, 'tools'), { recursive: true, filter: f => !/__pycache__/.test(f) }); fs.writeFileSync(path.join(dir, 'video.json'), js({ title: id, kind: 'reel', format: '16:9', ...(place && { project: slashes(place) }), site: { ...(url && { url }), ...(place && url && { folder: F.pages }), hide: ['contacts'], ...(e?.site && hostOf(e.site.url) === hostOf(url) ? { ...e.site, url } : {}) }, tour: [] }));
  await run(process.execPath, ['tools/look.mjs', 'brand', ...(url ? ['style'] : [])], dir); const B = read(path.join(dir, 'brand/brand.json')), H = url ? read(path.join(dir, 'brand/style.json')) : null, sheet = `${id}_brand.jpg`; fs.copyFileSync(path.join(dir, 'brand/brand.jpg'), path.join(W, sheet));
  const m = H ? await measure('pictures', W, id, ...H.files.map(f => path.join(dir, f))) : {}; fs.rmSync(dir, { recursive: true, force: true }); return { ...m, kind: place ? 'project' : 'website', file: place ? slashes(place) : url, brand: B, how: H, about: F ? describe(F) : B.about, pictures: [sheet, ...(m.pictures || [])] };
}
/** what a word on the command line means: one or several things to look at */
function meant(ref) {
  const other = !/[\\/.:]/.test(ref) && findStyle(ref); if (other) return [{ kind: 'style', ref, style: other }]; const p = placeOf(ref); if (!p) { const u = new URL(/^\w+:\/\//.test(ref) ? ref : `https://${ref}`); return [{ kind: FILM.test(u.pathname) ? 'load' : PLAYER.test(u.host) ? 'player' : 'pages', ref }]; }
  if (!fs.existsSync(p)) stop(`There is nothing at ${p}.`); if (!fs.statSync(p).isDirectory()) return FILM.test(p) ? [{ kind: 'film', ref: p }] : PICTURE.test(p) ? [{ kind: 'picture', ref: p }] : /\.md$/i.test(p) && styleFrom(p).hasSettings ? [{ kind: 'style', ref: p, style: styleFrom(p) }] : [{ kind: 'read', ref: p }];
  const made = read(path.join(p, 'video.json')), films = fs.readdirSync(p).filter(f => FILM.test(f)).map(f => [fs.statSync(path.join(p, f)).mtimeMs, f]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  if (made?.scenes || made?.tour) { const out = path.join(p, 'out'), film = [made.folder && path.join(made.folder, `${made.name}.mp4`), path.join(out, 'draft.mp4')].find(f => f && fs.existsSync(f)); return [{ kind: 'made', ref: p, video: made }, ...(film ? [{ kind: 'film', ref: film }] : [])]; }
  if (films.length) return films.slice(0, 5).map((f, i) => ({ kind: 'film', ref: path.join(p, f), ...(i === 4 && films.length > 5 && { left: films.slice(5) }) })); return [{ kind: 'pages', ref: p }];
}
async function lookAt(refs, W) {
  fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true }); const jobs = refs.flatMap(meant), pics = jobs.filter(j => j.kind === 'picture'), todo = [...jobs.filter(j => j.kind !== 'picture'), ...(pics.length ? [{ kind: 'pictures', ref: pics.map(p => p.ref).join(', '), files: pics.map(p => p.ref) }] : [])], out = [];
  const one = async (j, i) => {
    const id = `${i + 1}_${slug(path.basename(j.files ? 'pictures' : hostOf(j.ref).includes('/') || placeOf(j.ref) ? j.ref : hostOf(j.ref)).replace(FILM, '')).slice(0, 28)}`;
    try {
      if (j.kind === 'film') return { ...j, ...await measure('film', j.ref, W, id) }; if (j.kind === 'player') return { ...j, ...await player(j.ref, W, id) }; if (j.kind === 'pages') return { ...j, ...await pages(j.ref, W, id) }; if (j.kind === 'pictures') return { ...j, ...await measure('pictures', W, id, ...j.files) };
      if (j.kind === 'load') { const r = await fetch(j.ref); if (!r.ok) throw new Error(`the address answers ${r.status}`); const f = path.join(W, `_${id}${path.extname(new URL(j.ref).pathname)}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); const m = await measure('film', f, W, id); fs.rmSync(f, { force: true }); return { ...j, ...m, file: j.ref }; } return j;
    } catch (e) { return { ...j, failed: e.message.trim() }; }
  };
  const queue = todo.map((j, i) => [j, i]); await Promise.all(Array.from({ length: 3 }, async () => { for (let q; (q = queue.shift());) out[q[1]] = await one(...q); }));                // three at a time: each of them starts programs of its own
  fs.writeFileSync(path.join(W, 'seen.json'), js(out)); return out;
}
/** what was found, in words */
const letters = l => l && `${l.family} ${l.size} px, weight ${l.weight}${l.slanted ? ', slanted' : ''}${l.width ? `, width ${l.width}` : ''}${l.capitals ? ', capitals' : ''}${l.spacing ? `, spacing ${l.spacing}` : ''}`, share = x => `${Math.round(x * 100)} %`;
function tell(s) {
  if (s.failed) return [`could not be looked at: ${s.failed}`]; if (s.kind === 'style') return [`the style "${s.style.name}": ${s.style.line}`, `its settings are the beginning; outro tone ${sayTone(s.style.settings.outro)} stays its own`]; if (s.kind === 'read') return ['read it yourself (Read)']; if (s.kind === 'made') { const v = s.video; return [`a film made with this skill: ${v.kind}${v.style ? `, style ${v.style}` : ''}${v.look ? `, look ${v.look}` : ''}, sound ${JSON.stringify(v.sound)}`, `colours ${JSON.stringify(v.colors || {})}, letters ${JSON.stringify(v.fonts || {})}, grounds ${JSON.stringify(v.tones || [])}, outro tone ${sayTone(v.outro)}`, `last card ${JSON.stringify(v.end)}`]; }
  const l = []; if (s.kind === 'film') l.push(`a film: ${s.seconds} s, ${s.size.join(' x ')}${s.title ? `, "${s.title}"` : ''}`); if (s.kind === 'pictures') l.push(`${s.files.length} pictures`); if (s.brand) l.push(`${s.brand.name}${s.brand.host ? ` (${s.brand.host})` : ''}: ${(s.about || '').split('\n')[0].slice(0, 200)}`, `brand: ${Object.entries(s.brand.colors || {}).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (s.ground) l.push(`ground ${s.ground.map(([c, p]) => `${c} ${share(p)}`).join(', ')}; writing ${s.ink}; colours ${list(s.vivid)}`);
  if (s.how) { const h = s.how; l.push(`headline ${letters(h.headline) || '-'}; second ${letters(h.second) || '-'}; text ${letters(h.text) || '-'}`, `corners ${h.corners} px, buttons ${h.buttons} px; ${share(h.shadows)} of the boxes have shadows, ${share(h.lines)} lines, ${h.gradients} gradients; ${h.moving} running animations, ${h.canvas} canvas`, `it says: ${h.headings.slice(0, 7).join(' | ')}`); if (h.film?.share > .25) l.push(`a film of ${h.film.seconds} s stands on the page: ${h.film.src.startsWith('blob:') ? 'it cannot be taken from there' : `node style.mjs look "${h.film.src}"`}`); }
  if (s.scenes) l.push(`${s.scenes} scenes, a scene stays ${s.scene[0]} s (the longest ${s.scene[1]} s); something moves ${share(s.moving)} of the time, it stands still for at most ${s.still} s`); if (s.sound?.silent || s.kind === 'film' && !s.sound && !s.ofPage) l.push('no sound'); else if (s.sound) l.push(`music: ${s.sound.tempo} beats a minute (or half, or double), key ${s.sound.key}, ${s.sound.loudness} LUFS`, `after the last card (${s.sound.card} s) these notes begin: ${s.sound.closing.map(([n, t, g]) => `${n} ${t >= 0 ? '+' : ''}${t} s${g >= .6 ? ' strong' : ''}`).join(', ') || 'none'}`); if (s.ofPage) l.push(`${s.part ? `only its first ${share(s.part)} could be seen, ` : ''}in the browser: how scenes change and how it sounds is not known. ${ASK}`);
  if (s.words?.length) l.push(`it says: ${s.words.slice(0, 12).join(' | ')}`); if (s.left) l.push(`not looked at, older: ${s.left.join(', ')}`); return l;
}
const report = (seen, W) => { console.log(seen.map((s, i) => `${i + 1}  ${s.kind === 'pictures' && s.files ? s.files.map(f => path.basename(f)).join(', ') : s.ref}\n${tell(s).map(l => '     ' + l).join('\n')}${s.pictures ? `\n     look at: ${s.pictures.join(', ')}` : ''}`).join('\n')); console.log(`\nThe pictures and seen.json (everything that was measured) lie in ${slashes(W)}  (${took()})`); };

// ---------- the first version of the file ----------
/** one value out of many: the one most references agree on */
const most = l => { const n = new Map(); for (const x of l.filter(x => x !== undefined && x !== null)) n.set(js(x), (n.get(js(x)) || 0) + 1); const best = [...n].sort((a, b) => b[1] - a[1])[0]; return best && JSON.parse(best[0]); };
function begin(name, title, whom, seen, dir) {
  const ok = seen.filter(s => !s.failed), films = ok.filter(s => s.kind === 'film'), base = ok.find(s => s.style)?.style, made = ok.filter(s => s.video).map(s => s.video), looks = ok.filter(s => s.ground), sites = ok.filter(s => s.brand), dark = most(looks.map(s => s.dark)) ?? true, shade = looks.find(s => s.dark === dark), brand = sites[0]?.brand, music = films.map(s => s.sound).filter(s => s && !s.silent), tempo = music.map(m => m.tempo).sort((a, b) => a - b)[music.length >> 1], minor = most(music.map(m => /m$/.test(m.key))), vivid = looks.map(s => s.vivid?.[0]).filter(Boolean);
  const mood = !tempo ? undefined : minor ? (tempo > 108 ? 'drive' : 'cinematic') : tempo > 104 ? 'bright' : tempo < 94 ? 'calm' : 'warm', { outro, engine, ...taken } = structuredClone(base?.settings || {}), colour = brand?.colors || {}, near = c => Object.values(colour).find(b => /^#[\da-f]{6}$/i.test(b) && [1, 3, 5].every(i => Math.abs(parseInt(b.slice(i, i + 2), 16) - parseInt(c.slice(i, i + 2), 16)) < 9)) || c, end = made.map(v => v.end).find(Boolean);
  const settings = { ...taken, ...(made[0]?.look && { look: made[0].look }), colors: { ...(taken.colors || {}), ...(shade && (dark ? { deep: near(shade.ground[0][0]) } : { paper: near(shade.ground[0][0]), ink: colour.ink && near(shade.ground[0][0]) === colour.paper ? colour.ink : near(shade.ink) })), ...(colour.main || vivid[0] ? { main: colour.main || vivid[0], accent: colour.accent || vivid[0] } : {}) }, ...((made.find(v => v.fonts) || brand)?.fonts && { fonts: (made.find(v => v.fonts) || brand).fonts }), tones: taken.tones || (dark ? ['dark'] : ['white', 'paper']), ...(made.find(v => v.turns) && { turns: made.find(v => v.turns).turns }), sound: taken.sound || (mood ? { mood, tempo } : 'calm'), outro: { notes: 'TODO', at: [0], voice: 'bell', chord: 'TODO', bass: 'TODO' }, end: taken.end || (end ? { style: end.style } : { style: 'contact' }) };
  for (const f of taken.fontFiles || []) { const from = path.resolve(path.dirname(base.file), f.file); f.file = `${name}/${path.basename(f.file)}`; fs.copyFileSync(from, path.join(dir, f.file)); }                    // the other style's letters come along: their path is only right from where that style lies
  const facts = (f, l = ok) => l.map(s => { const x = f(s); return x && `- ${s.kind === 'pictures' ? `${s.files.length} pictures` : path.basename(s.ref).slice(0, 60)}: ${x}`; }).filter(Boolean).join('\n') || '- nothing was measured';
  return `---
title: ${title}
for:${whom.length ? whom.map(w => `\n - ${w}`).join('') : ' []'}
made-from:${seen.filter(s => !s.failed).flatMap(s => s.kind === 'pictures' ? s.files : s.ref).map(f => `\n - ${slashes(f)}`).join('')}
made: ${new Date().toLocaleDateString('sv')}
---

# ${title}

> TODO One or two sentences: what everybody notices who has seen two of these films.

![What it looks like](${name}/look.jpg)

## Picture

TODO The ground. Which colour is for what. The letters: family, weight, width, slant, capitals, how large the main line is and where it stands. How much is on screen at a time. How real screens and pictures are shown.

${facts(s => s.ground && `ground ${s.ground.map(([c, p]) => `${c} ${share(p)}`).join(', ')}; writing ${s.ink}; colours ${list(s.vivid)}${s.how ? `; headline ${letters(s.how.headline)}; corners ${s.how.corners} px` : ''}`)}

## Movement

TODO How one scene becomes the next. What moves within a scene, and what stands still. The camera. How long a scene stays.

${facts(s => s.scenes && `a scene stays ${s.scene[0]} s, the longest ${s.scene[1]} s; something moves ${share(s.moving)} of the time`)}

## Words

TODO How the lines are built: length, person, tone, what they never say. Two or three real examples.

${facts(s => s.words?.length ? s.words.slice(0, 5).join(' | ') : s.how && s.how.headings.slice(0, 5).join(' | '))}

## Music

TODO Mood, tempo, what leads, which sounds accompany the picture.

${facts(s => s.sound && !s.sound.silent && `${s.sound.tempo} beats a minute, key ${s.sound.key}`)}

## Outro tone

TODO What it is, in words, and why it belongs to this style. It is the same in every film.

${facts(s => s.sound?.closing?.length && `after the last card begin ${s.sound.closing.slice(0, 8).map(([n, t]) => `${n} ${t < 0 ? '' : '+'}${t}`).join(', ')}`)}

## Last card

TODO What stands on it, how large, in which order it arrives.

## Not in this style

TODO What would look, sound or read wrong at once.

## Settings

The tools read these. Whatever a single film needs otherwise stands in its own \`video.json\`.

\`\`\`json
${pretty(settings)}
\`\`\`
`;
}

// ---------- is a style complete ----------
const CHAPTERS = ['Picture', 'Movement', 'Words', 'Music', 'Outro tone', 'Last card', 'Not in this style', 'Settings'], light = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function faults(s) {
  const bad = [], c = s.settings, all = [c, ...KINDS.map(k => c[k] || {})], o = c.outro, col = c.colors || {}; for (const h of CHAPTERS) if (!s.part(h)) bad.push(`the chapter "${h}" is missing or empty`); if (!s.line) bad.push('the one sentence about it ("> ...") is missing');
  if (/\bTODO\b/.test(s.text)) bad.push(`still to be written: ${CHAPTERS.filter(h => /\bTODO\b/.test(s.part(h))).join(', ') || 'the sentence at the top'}`); if (!s.hasSettings) return [...bad, 'there is no block of settings (```json) under "Settings"']; if (!s.for.length && !s.others) bad.push('"for" is empty: it is never recommended for anybody (a website, a folder, or "all others")');
  const odd = Object.keys(c).filter(k => !KEYS.includes(k)); if (odd.length) bad.push(`settings nobody reads: ${odd.join(', ')}. There are: ${KEYS.join(', ')}`); for (const f of all.flatMap(a => a.fontFiles || [])) if (!fs.existsSync(path.resolve(path.dirname(s.file), f.file))) bad.push(`letters that are not there: ${f.file} (the path starts at the folder of ${path.basename(s.file)})`); if (c.engine) for (const f of ['', ...[].concat(c.engine.read || [])]) if (!fs.existsSync(path.join(c.engine.folder || '?', f))) bad.push(`the engine lacks ${path.join(c.engine.folder || '(no folder named)', f)}`);
  const hard = (a, b, what) => /^#[\da-f]{6}$/i.test(a || '') && /^#[\da-f]{6}$/i.test(b || '') && contrast(a, b) < 7 && bad.push(`${what}: contrast ${contrast(a, b).toFixed(1)}; 7 is good`); hard(col.ink || '#16171b', col.paper, `"ink" is the writing on the light ground "paper" and is hard to read there`); hard('#ffffff', col.deep, 'white writing is hard to read on the dark ground "deep"');
  for (const k of KINDS) if (c[k]?.outro) bad.push(`"${k}" has an outro tone of its own: a style has one, the same in every kind of film`);
  if (!o?.notes) return [...bad, 'it has no outro tone ("outro")']; const n = notesOf(o.notes), at = o.at || n.map((_, i) => i * .3), end = Math.max(...at, o.lands || 0), whose = takenBy(o, s.name), bell = s.part('Outro tone');
  if (n.includes(null) || notesOf(o.chord).includes(null) || notesOf(o.bass).includes(null)) return [...bad, 'the outro tone has notes that do not exist: they are written like C5, F#4, Bb3']; if (n.length < 2 || n.length > 7) bad.push(`an outro tone of ${n.length} notes: three to six can be remembered`); if (at.length !== n.length || (o.force || at).length !== n.length) bad.push('the outro tone needs as many times ("at") and strengths ("force") as notes');
  if (end > 1.6) bad.push(`the outro tone is over only after ${end} s: a last card stays 3.6 s, so its last note should come within 1.6 s`); if (Math.min(...n) < 60 || Math.max(...n) > 88) bad.push('the outro tone leaves the middle of the keyboard (C4 to E6): a phone does not play it well'); if (!VOICES.includes(o.voice || 'bell')) bad.push(`there is no voice "${o.voice}": ${VOICES.join(', ')}`); if (whose) bad.push(`this outro tone belongs to ${whose}: every style has one of its own`); if (o.chord && !notesOf(o.chord).some(x => (x - n[n.length - 1]) % 12 === 0) && ![3, 4, 7, 0].includes((((n[n.length - 1] - notesOf(o.bass || o.chord)[0]) % 12) + 12) % 12)) bad.push('the last note does not belong to the chord below it: it sounds unfinished');
  return bad;
}
const soft = s => [[!fs.existsSync(path.join(s.folder, 'look.jpg')), `no picture yet: node style.mjs picture ${s.name} "<film>@<second>" ...`], [!fs.existsSync(path.join(s.folder, 'tone.mp3')) || read(path.join(s.folder, 'tone.json')) && js(read(path.join(s.folder, 'tone.json'))) !== js(s.settings.outro), `its tone has changed or was never written: node style.mjs tone ${s.name}`]].filter(x => x[0]).map(x => x[1]);

// ---------- what can be asked for ----------
if (mode === 'list') {
  const who = arg('entity'), mine = who && styleFor(who), all = styles().sort((a, b) => (b.name === mine?.name) - (a.name === mine?.name)); if (!all.length) stop('There are no styles yet: node style.mjs new <name> --from=<reference>');
  for (const s of all) console.log(`${s.name}${mine?.name === s.name ? `   <- meant for ${who}` : ''}\n  ${s.line || '(not described yet)'}\n  for ${[...s.for, ...(s.others ? ['all others'] : [])].join(', ') || 'nobody in particular'}; outro tone ${sayTone(s.settings.outro)}${soft(s).length || faults(s).length ? '; not finished: node style.mjs check ' + s.name : ''}\n  ${slashes(s.file)}`); if (who && !mine) console.log(`None of them is meant for ${who}.`);
} else if (mode === 'look') {
  if (!words.length) stop('Look at what? node style.mjs look <film, website, folder or picture> ...'); const W = path.join(os.tmpdir(), 'make-video-style', 'look'); report(await lookAt(words, W), W);
} else if (mode === 'new') {
  const refs = [...args('from').filter(x => x !== true), ...words.slice(1)], title = arg('title') || words[0], name = String(words[0] || '').replace(/\.md$/i, '').replace(/[\\/:*?"<>|\s]+/g, '-'); if (!name) stop('What is the style called? node style.mjs new <name> --from=<reference>'); if (!refs.length) stop('What is it taken from? --from=<film, website, folder or picture>, as often as needed'); const there = styles().find(s => s.name.toLowerCase() === name.toLowerCase()); if (there) stop(`There is a style "${there.name}" already: ${slashes(there.file)}. Change that file (node style.mjs look <reference> shows something new), or take another name.`);
  const W = path.join(os.tmpdir(), 'make-video-style', name), seen = await lookAt(refs, W), dir = path.resolve(arg('in') || STYLES[0]), file = path.join(dir, name + '.md'); report(seen, W); if (seen.every(s => s.failed)) stop('Nothing could be looked at, so no file was written.'); fs.mkdirSync(path.join(dir, name), { recursive: true }); fs.writeFileSync(file, begin(name, title, args('for').filter(x => x !== true), seen, dir));
  console.log(`\nBegun: ${slashes(file)}\n1. Open the pictures above and look at them. 2. Write what is marked TODO; the lines of measurements below each TODO are for you and go. 3. Compose the outro tone (references/style.md). 4. node style.mjs picture ${name} ... · tone ${name} · check ${name}`);
} else if (mode === 'picture') {
  const s = need(words[0]); if (words.length < 3) stop('Which moments? "<film>@<second>" or a picture, 6 to 12 of them'); fs.mkdirSync(s.folder, { recursive: true }); const r = await measure('look', path.join(s.folder, 'look.jpg'), ...words.slice(1).map(w => { const m = /^(.*)@([\d.]+)$/.exec(w); return m ? `${placeOf(m[1]) || m[1]}@${m[2]}` : placeOf(w) || w; })); console.log(`${r.pictures} moments: ${r.file}  (${(fs.statSync(r.file).size / 1024).toFixed(0)} kB)`);
} else if (mode === 'tone') {
  const s = need(words[0]), o = s.settings.outro; if (!o?.notes || notesOf(o.notes).includes(null)) stop(`${s.name} has no outro tone yet: write "outro" into its settings (references/style.md).`); fs.mkdirSync(s.folder, { recursive: true }); const spec = path.join(s.folder, 'tone.json'), wav = path.join(s.folder, 'tone.wav'), out = path.join(s.folder, 'tone.mp3'); fs.writeFileSync(spec, js(o));
  await run(PY, ['-X', 'utf8', path.join(KIT, 'tools/sound.py'), 'outro', spec, wav]); await run('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', 'volume=-1.5dB', '-ar', '48000', '-b:a', '192k', out]); fs.rmSync(wav); console.log(`${s.name}: ${sayTone(o)}${o.says ? `, ${o.says}` : ''}\nTo listen to: ${out}`);
} else if (mode === 'check') {
  const all = words[0] ? [need(words[0])] : styles(); let n = 0; for (const s of all) { const bad = [...faults(s), ...soft(s)]; n += bad.length; console.log(`${s.name}: ${bad.length ? bad.map(b => '\n  - ' + b).join('') : `complete. Outro tone ${sayTone(s.settings.outro)}`}`); } process.exitCode = n ? 1 : 0;
} else if (mode === 'use') {
  const s = need(words[0]), dir = placeOf(words[1] || '.') || path.resolve(words[1]), v = read(path.join(dir, 'video.json')) || stop(`There is no video.json in ${dir}.`), worn = path.join(dir, 'style.md'), old = fs.existsSync(worn) ? styleFrom(worn) : null; const now = tidy(wear(old ? undress(v, old) : v, s)); pack(s, dir); fs.writeFileSync(path.join(dir, 'video.json'), js(now)); console.log(`${v.name || path.basename(dir)} is in the style ${s.name} now${v.style && v.style !== s.name ? `, no longer in ${v.style}` : ''}. Read style.md there; words, scenes and turns are still those of before. Outro tone ${sayTone(now.outro)}.`);
} else stop('Say list, new, look, picture, tone, check or use.');
