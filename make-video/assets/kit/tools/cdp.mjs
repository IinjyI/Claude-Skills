// A small driver for a headless Edge (or Chrome) over the DevTools protocol. Nothing to install: Node 22 or newer is enough.
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto';

export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const here = (...p) => path.resolve(import.meta.dirname, '..', ...p);          // a place in the project
export const readJson = (p, or) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { if (or !== undefined && e.code === 'ENOENT') return or; throw new Error(`${p}: ${e.message}`); } };

/** addresses that only work on this PC or inside a company: no film shows them */
export const INSIDE = /^(localhost|[\d.]+|\[.*\]|[^.]*)$|\.(invalid|local|localhost|internal|intranet|lan|corp|home|test)$/i;
export const SIZES = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] };
export const sizeOf = f => SIZES[f] || (/^\d+x\d+$/.test(f) ? f.split('x').map(Number) : (() => { throw new Error(`"${f}" is no format. Take 9:16, 16:9, 1:1, or a size such as 2160x3840.`); })());
/** video.json; the first of its formats, or the one named with --format=16:9 */
export const video = () => { const v = readJson(here('video.json')), f = process.argv.find(a => a.startsWith('--format='))?.slice(9) || [].concat(v.format || '9:16')[0]; return { ...v, format: f, size: sizeOf(f) }; };
/** changes when something changes for which the site has to be filmed again */
export const madeOf = v => createHash('sha1').update(JSON.stringify([v.site, v.tour, v.fps, v.end === false ? 0 : v.end?.seconds]) + [...(v.tour || []), ...(v.site?.before || [])].map(s => /^[\w./-]+\.js$/.test(s.run) ? codeOf(s.run) : '').join('')).digest('hex').slice(0, 12);
/** the code of a "run" step: written into the step itself, or in a file of the project, "run": "driver.js" */
export const codeOf = run => /^[\w./-]+\.js$/.test(run) && fs.existsSync(here(run)) ? fs.readFileSync(here(run), 'utf8') : run;
/** a film may use several recordings of the site: video.json "takes": { "phone": { "site": {...}, "tour": [...] } }. The site of a take is laid over the common one; the take without a name is site and tour themselves */
export const takeOf = (v, name) => { if (!name) return v; const t = v.takes?.[name]; if (!t || name === 'preview') throw new Error(`video.json: there is no take called "${name}". There are: ${Object.keys(v.takes || {}).join(', ') || 'none'}.`); return { ...v, site: { ...v.site, ...t.site }, tour: t.tour || [] }; };
export const takeDir = name => name ? `take/${name}` : 'take';
/** the names of the recordings that this film shows */
export const takesOf = v => v.scenes ? [...new Set(v.scenes.filter(s => s.block === 'site' || s.take).map(s => s.take || ''))] : [''];
export const option = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) || '';
export const words = process.argv.slice(2).filter(a => !a.startsWith('--'));                 // what stands after the tool's name

const PLACES = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
export function browser() { const p = PLACES.find(p => p && fs.existsSync(p)); if (!p) throw new Error('No Edge or Chrome found. Put its full path in the BROWSER environment variable.'); return p; }
export const FLAGS = ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--ignore-gpu-blocklist',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=msEdgeFirstRunExperience,TranslateUI'];
/** Only ever stops the browser it was given, and removes that browser's own profile. Its helpers (page, graphics, network) end by themselves when it is gone. */
export function stop(proc, profile) {
  try { proc.kill('SIGKILL'); } catch {}
  for (let i = 0; i < 20; i++) { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 }); return; } catch {} }
}

/** the same without keeping anybody waiting; the program does not end before it is done */
async function wipe(proc, profile) {
  try { if (proc.exitCode === null) proc.kill('SIGKILL'); } catch {}
  for (let i = 0; i < 40; i++) { try { await fs.promises.rm(profile, { recursive: true, force: true }); return; } catch { await sleep(150); } }
}
/** what a killed run left in the temporary folder: only this tool's own profiles, and only those that are hours old */
function tidyUp() { try { for (const d of fs.readdirSync(os.tmpdir())) if (/^make-video-\w{6}$/.test(d)) { const p = path.join(os.tmpdir(), d); if (Date.now() - fs.statSync(p).mtimeMs > 3 * 3600e3) fs.promises.rm(p, { recursive: true, force: true }).catch(() => {}); } } catch {} }

let tidied = false;
export async function launch({ width = 1440, height = 900, scale = 1, mobile = false, args = [] } = {}) {
  if (!tidied) { tidied = true; tidyUp(); }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'make-video-')), proc = spawn(browser(), [...FLAGS, '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`, ...args, 'about:blank'], { stdio: 'ignore' });
  // a busy PC, or one on battery, may need half a minute to start a browser
  let port; for (const t0 = Date.now(); !port && proc.exitCode === null && Date.now() - t0 < 90000;) { await sleep(100); try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!port) { stop(proc, profile); throw new Error('The browser did not start.'); }
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(), ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('No connection to the browser.')); });
  let id = 0, session; const waiting = new Map(), listeners = [], logs = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { const [ok, no, what] = waiting.get(m.id); waiting.delete(m.id); m.error ? no(new Error(`${what}: ${m.error.message}`)) : ok(m.result); } else if (!m.sessionId || m.sessionId === session) for (const f of listeners) f(m); };
  ws.onclose = () => { for (const [, no, what] of waiting.values()) no(new Error(`${what}: the browser has gone`)); waiting.clear(); };
  const raw = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, [ok, no, method]); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank' }); session = (await raw('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  const send = (method, params) => raw(method, params, session), on = f => listeners.push(f);
  on(m => { if (m.method === 'Runtime.consoleAPICalled' && /error|warning/.test(m.params.type)) logs.push(`${m.params.type}: ` + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)); if (m.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300)); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile, screenWidth: width, screenHeight: height });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  // the page may ask whether the visitor wants less movement: a film does not
  const media = (scheme) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, ...(scheme ? [{ name: 'prefers-color-scheme', value: scheme }] : [])] }); await media();
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('in the page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 600)); return r.result.value; };
  const shot = async (quality = 92, clip, beyond = true) => Buffer.from((await send('Page.captureScreenshot', { format: quality > 100 ? 'png' : 'jpeg', ...(quality > 100 ? {} : { quality }), ...(clip ? { clip: { scale: 1, ...clip }, captureBeyondViewport: beyond } : {}) })).data, 'base64');
  const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, pointerType: 'mouse', ...more });
  const type = text => send('Input.insertText', { text });
  const key = async (k) => { const code = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, ' ': 32 }[k] || k.toUpperCase().charCodeAt(0), text = k === 'Enter' ? '\r' : k.length === 1 ? k : undefined; await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, windowsVirtualKeyCode: code, ...(text ? { text } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: code }); };
  let closed = false; const gone = new Promise(r => proc.once('exit', r)), close = async () => { if (closed) return; closed = true; raw('Browser.close').catch(() => {}); await Promise.race([gone, sleep(1500)]); try { ws.close(); } catch {} wipe(proc, profile); };
  const die = () => { if (!closed) { closed = true; stop(proc, profile); } }; process.once('exit', die); for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { die(); process.exit(1); });
  return { send, on, evaluate, shot, mouse, key, type, media, logs, close };
}

const KIND = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
export const kindOf = f => KIND[path.extname(f).toLowerCase()] || 'application/octet-stream';
/** Shows a site from its folder on this PC at its real address, so nothing has to be online and the newest files are filmed. */
export async function fromFolder(b, origin, folder) {
  const root = path.resolve(folder); if (!fs.existsSync(root)) throw new Error('No such site folder: ' + folder);
  await b.send('Fetch.enable', { patterns: [{ urlPattern: origin.replace(/\/$/, '') + '/*' }] });
  b.on(async m => {
    if (m.method !== 'Fetch.requestPaused') return; const { requestId, request } = m.params, say = (responseCode, type, body, more = []) => b.send('Fetch.fulfillRequest', { requestId, responseCode, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Cache-Control', value: 'max-age=3600' }, ...more], body: body.toString('base64') }).catch(() => {});
    let f = path.join(root, decodeURIComponent(new URL(request.url).pathname)); if (!f.startsWith(root)) return say(403, 'text/plain', Buffer.from(''));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    if (!fs.existsSync(f) && m.params.resourceType === 'Document' && !path.extname(f) && !fs.existsSync(path.join(root, '404.html')) && fs.existsSync(path.join(root, 'index.html'))) f = path.join(root, 'index.html');             // an app of one page knows its own addresses
    if (!fs.existsSync(f)) return say(404, 'text/plain', Buffer.from('not found'));
    const body = fs.readFileSync(f), range = Object.entries(request.headers).find(([k]) => k.toLowerCase() === 'range')?.[1]?.match(/bytes=(\d+)-(\d*)/);
    if (!range) return say(200, kindOf(f), body, [{ name: 'Accept-Ranges', value: 'bytes' }]);                         // videos ask for parts of the file
    const a = +range[1], z = range[2] ? +range[2] : body.length - 1; say(206, kindOf(f), body.subarray(a, z + 1), [{ name: 'Content-Range', value: `bytes ${a}-${z}/${body.length}` }, { name: 'Accept-Ranges', value: 'bytes' }]);
  });
}
/** What the page is still loading. idle(quiet, most) resolves once nothing has been loading for `quiet` ms, or after `most` ms. */
export function network(b) {
  const open = new Map(), fonts = new Set(), never = /kaspersky-labs|google-analytics|googletagmanager|doubleclick|hotjar|clarity\.ms|facebook\.com\/tr/;                  // watchers that keep a line open; nothing in the picture waits for them
  b.on(({ method, params: p }) => { if (method === 'Network.requestWillBeSent' && p.type === 'Font') fonts.add(p.request.url); if (method === 'Network.requestWillBeSent' && !/^(data|blob):/.test(p.request.url) && !never.test(p.request.url) && !/EventSource|WebSocket|Ping|Media/.test(p.type || '')) open.set(p.requestId, { at: Date.now(), talk: /XHR|Fetch/.test(p.type || '') }); if (/^Network\.(loadingFinished|loadingFailed|requestServedFromCache)$/.test(method)) open.delete(p.requestId); });
  const busy = () => { const now = Date.now(); for (const [k, r] of open) if (now - r.at > (r.talk ? 4000 : 15000)) open.delete(k); return open.size; };          // a question the server never answers is not waited for
  return { busy, fonts, idle: async (quiet = 400, most = 15000) => { const t0 = Date.now(); let since = t0; while (Date.now() - t0 < most) { if (busy()) since = Date.now(); else if (Date.now() - since >= quiet) return true; await sleep(20); } return false; } };
}
