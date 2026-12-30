// A small 3D stage for the canvas films: rounded solids, live screens, soft shadows and a studio light, drawn with WebGL 2.
// One unit is one pixel of the picture at depth 0. The camera stands DIST in front of the middle of the picture.
//   begin3(view)      a new, empty 3D picture (view: how the whole world is turned, or nothing)
//   slab(M, {...})    a rounded solid: a phone, a card, a pillar      plane(M, w, h, {...})   a flat picture, a shadow, a ring
//   end3()            lays the 3D picture over what is already painted on the stage
const SS = W * H > 2.2e6 ? 1.5 : 2, DIST = 2400 * U0, NEAR = 80 * U0, FAR = 16000 * U0;
const GLC = new OffscreenCanvas(W * SS, H * SS), gl = GLC.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
const ANI = gl.getExtension('EXT_texture_filter_anisotropic');

// ---- places and turns: 4 x 4, column by column
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const chain = (...m) => m.reduce(mul), I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const TR = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], SC = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const deg = Math.PI / 180;
const put = (sx, sy, z = 0) => { const k = (DIST - z) / DIST; return TR((sx - W / 2) * k, (H / 2 - sy) * k, z); };              // seen at this place of the picture, whatever its depth
/** x, y on the picture; s: size; rx, ry, rz in degrees; z: towards the camera */
const pose = ({ x = W / 2, y = H / 2, z = 0, s = 1, rx = 0, ry = 0, rz = 0 }) => chain(put(x, y, z), RY(ry * deg), RX(rx * deg), RZ(rz * deg), SC(s));
let VIEW = I4, CAM = I4;                                       // CAM: where the camera is when a scene does not say; a film may let it drift
const spot = (M, x = 0, y = 0, z = 0) => { const A = mul(VIEW, M), w = [0, 1, 2].map(i => A[i] * x + A[4 + i] * y + A[8 + i] * z + A[12 + i]), k = DIST / (DIST - w[2]); return [W / 2 + w[0] * k, H / 2 - w[1] * k, k]; };     // where a point of a solid is seen, and how much larger

// ---- the shaders
const VS = `#version 300 es
in vec3 p; in vec3 s; in vec3 n; in float f; uniform mat4 M, V; uniform vec3 grow; uniform vec2 half2; uniform float D, near, far; out vec3 vN, vW, vL; flat out int vF;
void main() { vec3 q = p + s * grow; vL = q; vec4 c = V * (M * vec4(q, 1.)); vW = c.xyz; vN = mat3(V) * (mat3(M) * n); vF = int(f + .5); float w = D - c.z;
  gl_Position = vec4(c.x * D / half2.x, c.y * D / half2.y, w * (far + near) / (far - near) - 2. * far * near / (far - near), w); }`;
const v3 = c => rgb(c).map(x => x.toFixed(4)).join(', ');
const FS = `#version 300 es
precision highp float; precision highp int; in vec3 vN, vW, vL; flat in int vF; out vec4 o;
uniform int mode; uniform sampler2D T, T2; uniform vec4 c0, c1, c2; uniform vec4 scr; uniform vec4 size; uniform float alpha, D, gloss, blur, light, fog; uniform vec2 hr; uniform vec4 fogc; uniform vec2 slide;
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 env(vec3 r) {                        // the studio: a wide soft light above on the left, a tall strip on the right, a pale floor
  float a = smoothstep(.12, .42, r.y) * smoothstep(1.02, .72, r.y) * smoothstep(-.98, -.62, r.x) * smoothstep(.16, -.22, r.x);
  float b = smoothstep(.50, .60, r.x) * smoothstep(.86, .74, r.x) * smoothstep(-.75, -.2, r.y); float u = smoothstep(-.2, 1., r.y);
  return vec3(.93, .97, 1.) * a * 1.15 + vec3(1., .95, .99) * b * .95 + vec3(.20, .22, .28) * u + vec3(.05) + vec3(.16, .15, .18) * smoothstep(-.3, -1., r.y); }
vec3 day(float h) { vec3 a = vec3(${v3(C.main)}), b = vec3(${v3(C.second)}), c = vec3(${v3(C.third)}); return h < 13.2 ? mix(a, b, clamp((h - 7.2) / 6., 0., 1.)) : mix(b, c, clamp((h - 13.2) / 5.6, 0., 1.)); }
void main() {
  vec3 N = normalize(vN), E = normalize(vec3(0., 0., D) - vW), R = reflect(-E, N); if (dot(N, E) < 0.) N = -N; float fres = pow(1. - max(dot(N, E), 0.), 4.), dif = .5 + .5 * dot(N, normalize(vec3(-.35, .75, .6)));
  vec3 L = env(R); vec4 c = vec4(1.);
  if (mode == 0) {                        // a device: metal round it, glass in front with the screen in it, a plain back with a mark on it
    if (vF == 1) { float d = box(vL.xy, scr.xy * .5, scr.z), aa = fwidth(d) * .75 + 1e-4; vec2 u = vL.xy / scr.xy + .5; vec3 t = texture(T, u, -.6).rgb * scr.w, g = vec3(.028, .030, .040); c.rgb = mix(t, g, smoothstep(-aa, aa, d)) + L * (.030 + .5 * fres) * gloss; }
    else if (vF == 2) { vec2 u = vec2(-vL.x, vL.y) / size.zw + .5; vec4 m = vec4(0.); if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) m = texture(T2, u, -.6); vec3 b = c1.rgb * (.80 + .20 * dif) + L * .06 * gloss; c.rgb = b * (1. - m.a) + m.rgb; }
    else c.rgb = c0.rgb * (.22 + .55 * dif + .95 * L) + fres * .25;
  } else if (mode == 1) {                 // a card: a picture on its face
    if (vF == 1) { vec2 u = vL.xy / size.xy + .5; vec4 t = texture(T, u + slide, -.6); c.rgb = mix(c0.rgb, t.rgb, t.a) * (1. - light * .16 * (1. - dif)) + L * .025 * gloss; }
    else if (vF == 2 && size.z > 0.) { vec2 u = vec2(-vL.x, vL.y) / size.zw + .5; vec4 m = vec4(0.); if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) m = texture(T2, u, -.6); c.rgb = c0.rgb * (.86 + .14 * dif) * (1. - m.a) + m.rgb; }                       // the back of a card may carry a mark
    else c.rgb = c1.rgb * (.55 + .5 * dif) + L * .10 * gloss;
  } else if (mode == 2) {                 // a pillar: a stretch of the day, coloured by its hours; or hatched
    float k = vL.y / size.y + .5, h = mix(hr.y, hr.x, k); vec3 b = day(h); if (c2.a > .5) { float z = fract((vL.y + vL.x * .9 + vL.z * .9) / c2.g), w = fwidth((vL.y + vL.x * .9 + vL.z * .9) / c2.g); b = mix(c0.rgb, c1.rgb, smoothstep(.5 - w, .5 + w, abs(z - .5) * 2.)); } else if (c0.a > .5) b = mix(c0.rgb, c1.rgb, clamp(1. - k, 0., 1.));
    b = mix(b, fogc.rgb, fog); c.rgb = b * (.60 + .46 * dif) + L * .20 * gloss + b * fres * .5 + b * c2.r;
  } else if (mode == 3) c = vec4(c0.rgb * (.55 + .5 * dif) + L * .16 * gloss + fres * .1, 1.);
  else if (mode == 10) { vec2 u = vL.xy / size.xy + .5; o = texture(T, u, -.5) * alpha; return; }                          // a flat picture, see-through where it is empty
  else if (mode == 11) { float d = box(vL.xy, scr.xy * .5, scr.z); float a = 1. - smoothstep(-blur, blur, d); a = a * a * (3. - 2. * a); o = vec4(c0.rgb, 1.) * a * alpha * c0.a; return; }           // a soft shadow, or a glow
  else if (mode == 12) { float r = length(vL.xy), d = abs(r - scr.x) - scr.y, aa = fwidth(r) + 1e-4; float a = 1. - smoothstep(-aa, aa, d); o = vec4(c0.rgb, 1.) * a * alpha; return; }                            // a ring
  else if (mode == 13) { float d = box(vL.xy, size.xy * .5, scr.z), aa = fwidth(d) + 1e-4, a = 1. - smoothstep(-aa, aa, d); float e = 1. - smoothstep(0., scr.w, -d); o = vec4(c0.rgb, 1.) * a * alpha * (c0.a + e * c1.a); return; }  // a sheet of glass: brighter at its edge
  o = vec4(c.rgb * alpha, alpha);
}`;
const PRG = (() => {
  const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram();
  gl.attachShader(P, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, FS)); ['p', 's', 'n', 'f'].forEach((a, i) => gl.bindAttribLocation(P, i, a)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(P));
  const U = {}; for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(P, i).name; U[n] = gl.getUniformLocation(P, n); } return { P, U };
})(), U = PRG.U;

// ---- shapes: a rounded solid is only its corners; the shader pulls them apart to the size wanted
const MESH = new Map();
function mesh(key, make) { let m = MESH.get(key); if (m) return m; const { v, i } = make(), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [3, 3, 3, 1].reduce((o, n, k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, o); return o + n * 4; }, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(i), gl.STATIC_DRAW); m = { a, n: i.length }; MESH.set(key, m); return m; }
const solid = (r, e, seg = r > 20 ? 14 : 7, bev = e > 3 ? 5 : 3) => mesh(`${r}|${e}`, () => {
  const v = [], idx = [], N = 4 * (seg + 1), ring = (rad, z, sz, nr, nz, f) => { for (let q = 0; q < 4; q++) for (let k = 0; k <= seg; k++) { const a = (q + k / seg) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; v.push(rad * c, rad * s, z, sx, sy, sz, c * nr, s * nr, nz, f); } };
  let rings = 0; for (const side of [-1, 1]) for (let k = 0; k <= bev; k++) { const b = (side < 0 ? bev - k : k) / bev * Math.PI / 2; ring(r - e + e * Math.cos(b), side * e * Math.sin(b), side, Math.cos(b), side * Math.sin(b), 0); rings++; }
  for (let j = 0; j < rings - 1; j++) for (let k = 0; k < N; k++) { const a = j * N + k, b = j * N + (k + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  for (const side of [1, -1]) { const at = v.length / 10; v.push(0, 0, side * e, 0, 0, side, 0, 0, side, side > 0 ? 1 : 2); ring(r - e, side * e, side, 0, side, side > 0 ? 1 : 2); for (let k = 0; k < N; k++) side > 0 ? idx.push(at, at + 1 + k, at + 1 + (k + 1) % N) : idx.push(at, at + 1 + (k + 1) % N, at + 1 + k); } return { v, i: idx };
});
const flat = () => mesh('flat', () => { const v = []; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(0, 0, 0, x, y, 0, 0, 0, 1, 1); return { v, i: [0, 1, 2, 0, 2, 3] }; });

// ---- pictures on the solids
const TEX = new Map();
function texture(key, src, live = false) {                 // live: painted anew for every frame
  let t = TEX.get(key); if (t && !live) return t; if (!t) { t = gl.createTexture(); TEX.set(key, t); } gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (ANI) gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 16); return t;
}
/** a drawing made once and kept as a picture: draw paints w x h on g, k times as sharp */
async function drawn(key, w, h, draw, k = 2) { if (TEX.has(key)) return TEX.get(key); const c = sheet(Math.round(w * k), Math.round(h * k)); await onto(c, async () => { g.scale(k, k); await draw(); }); return texture(key, c); }
const DROPS = ['T', 'T2']; let BLANK = null;
function bind(t, t2) { if (!BLANK) { const c = sheet(1, 1); c.getContext('2d').clearRect(0, 0, 1, 1); BLANK = texture('blank', c); } [t || BLANK, t2 || BLANK].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(U[DROPS[i]], i); }); gl.activeTexture(gl.TEXTURE0); }

function begin3(view = CAM) { VIEW = view; gl.viewport(0, 0, W * SS, H * SS); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.useProgram(PRG.P); gl.uniformMatrix4fv(U.V, false, VIEW); gl.uniform1f(U.D, DIST); gl.uniform1f(U.near, NEAR); gl.uniform1f(U.far, FAR); gl.uniform2f(U.half2, W / 2, H / 2); }
const end3 = (a = 1) => { gl.flush(); g.save(); g.globalAlpha *= a; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(GLC, 0, 0, W, H); g.restore(); };
const clear3 = () => gl.clear(gl.DEPTH_BUFFER_BIT);          // what comes now stands in front of everything before it
const four = (u, c, a = 1) => { const v = rgb(c); gl.uniform4f(u, v[0], v[1], v[2], v[3] ?? a); };
/** kind: 'device' (tex: the screen, back: the mark), 'card' (tex), 'pillar' (hours), 'plain' */
function slab(M, { w, h, d = 10, r = 12, e = 2, kind = 'card', tex = null, back = null, side = '#d9dde6', face = '#ffffff', rear = '#f4f1f8', screen = null, bright = 1, mark = [200, 155], alpha = 1, gloss = 1, light = 1, hours = [8, 16], colors = null, hatch = 0, glow = 0, fog = 0, fogc = '#e9e4f1', slide = [0, 0] }) {
  if (alpha <= 0 || w <= 0 || h <= 0) return; const m = solid(r, e); gl.bindVertexArray(m.a); gl.uniformMatrix4fv(U.M, false, M); gl.uniform3f(U.grow, Math.max(0, w / 2 - r), Math.max(0, h / 2 - r), Math.max(0, d / 2 - e)); gl.uniform1i(U.mode, { device: 0, card: 1, pillar: 2, plain: 3 }[kind]); gl.uniform1f(U.alpha, alpha); gl.uniform1f(U.gloss, gloss); gl.uniform1f(U.light, light); gl.uniform1f(U.fog, fog); four(U.fogc, fogc); gl.uniform2f(U.slide, ...slide);
  if (kind === 'device') { four(U.c0, side); four(U.c1, rear); gl.uniform4f(U.scr, screen[0], screen[1], screen[2], bright); gl.uniform4f(U.size, w, h, mark[0], mark[1]); }
  else if (kind === 'pillar') { four(U.c0, colors ? colors[0] : '#000000', colors ? 1 : 0); four(U.c1, colors ? colors[1] : '#000000'); gl.uniform4f(U.c2, glow, hatch || 1, 0, hatch ? 1 : 0); gl.uniform4f(U.size, w, h, 0, 0); gl.uniform2f(U.hr, hours[0], hours[1]); }
  else { four(U.c0, face); four(U.c1, side); gl.uniform4f(U.size, w, h, back ? mark[0] : 0, back ? mark[1] : 0); }
  bind(tex, back); gl.depthMask(alpha >= 1); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.depthMask(true);
}
/** kind: 'picture' (tex), 'shadow' (a blurred rounded box: size bw x bh, corner r), 'ring' (radius r, half its width t), 'glass' */
function plane(M, w, h, { kind = 'picture', tex = null, color = '#000000', alpha = 1, r = 20, blur = 40, bw = w - 2 * blur, bh = h - 2 * blur, t = 4, body = .10, edge = .5, rim = 3, test = true } = {}) {
  if (alpha <= 0) return; const m = flat(); gl.bindVertexArray(m.a); gl.uniformMatrix4fv(U.M, false, M); gl.uniform3f(U.grow, w / 2, h / 2, 0); gl.uniform1i(U.mode, { picture: 10, shadow: 11, ring: 12, glass: 13 }[kind]); gl.uniform1f(U.alpha, alpha); gl.uniform4f(U.size, w, h, 0, 0); four(U.c0, color, kind === 'glass' ? body : 1); if (kind === 'glass') four(U.c1, color, edge); gl.uniform1f(U.blur, blur);
  if (kind === 'shadow') gl.uniform4f(U.scr, bw, bh, r, 0); else if (kind === 'ring') gl.uniform4f(U.scr, r, t, 0, 0); else gl.uniform4f(U.scr, w, h, r, rim); bind(tex, null); gl.depthMask(false); if (!test) gl.disable(gl.DEPTH_TEST); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}
/** a ribbon of light along points [[x, y, z], ...] of the world, always facing the camera; it thins out towards its first point */
let RIB = null;
function ribbon(pts, wide, color, alpha = 1) {
  if (pts.length < 2 || alpha <= 0) return; const v = [], idx = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], q = spot(TR(0, 0, 0), ...a), s = spot(TR(0, 0, 0), ...b); let nx = -(s[1] - q[1]), ny = s[0] - q[0]; const l = Math.hypot(nx, ny) || 1, k = wide / 2 * (i / (pts.length - 1)); nx = nx / l * k; ny = -ny / l * k; v.push(p[0] + nx, p[1] + ny, p[2], 0, 0, 0, 0, 0, 1, 1, p[0] - nx, p[1] - ny, p[2], 0, 0, 0, 0, 0, 1, 1); if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
  if (!RIB) { RIB = { a: gl.createVertexArray(), b: gl.createBuffer(), i: gl.createBuffer() }; gl.bindVertexArray(RIB.a); gl.bindBuffer(gl.ARRAY_BUFFER, RIB.b); [3, 3, 3, 1].reduce((o, n, k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, o); return o + n * 4; }, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, RIB.i); }
  gl.bindVertexArray(RIB.a); gl.bindBuffer(gl.ARRAY_BUFFER, RIB.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, RIB.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(U.M, false, I4); gl.uniform3f(U.grow, 0, 0, 0); gl.uniform1i(U.mode, 11); gl.uniform1f(U.alpha, alpha); four(U.c0, color); gl.uniform4f(U.scr, 1e6, 1e6, 0, 0); gl.uniform1f(U.blur, 1); bind(null, null); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0); gl.depthMask(true);
}
