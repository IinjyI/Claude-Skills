// Three looks with the site on a laptop, as if photographed:
//   desk     a dark laptop on a pale desk by day, seen from another side at every chapter
//   studio   a silver laptop straight on, in a pale studio
//   night    filmed by hand in a dark room, low over a glossy table
// Every picture is the average of many exposures, each through another point of the lens, at another instant of the shutter, with each light standing
// at another point of its own surface: so the focus, the blur of movement, the edges and the shadows all come out as in a photograph; and as the same
// points are used for every picture, nothing in them flickers. The camera keeps one distance and one lens from the first picture to the last.
import * as THREE from 'three';
import { L, buildLaptop, legends } from './laptop-model.js';
import { STYLES } from './laptop-styles.js';

const style = STYLES[VIDEO.look] || STYLES.desk;
const PASSES = VIDEO.exposures || 32;            // more: softer shadows and blur, and more time
const FPS = VIDEO.fps || 60;
const DEG = Math.PI / 180;
const v3 = (a) => new THREE.Vector3(...a);

const GLASS = new OffscreenCanvas(W, H);
const renderer = new THREE.WebGLRenderer({ canvas: GLASS, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
const gl = renderer.getContext();
gl.getExtension('EXT_float_blend');

// ---------- what the shaders share ----------
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
const U = {
	uEye: { value: new THREE.Vector3() }, uSeed: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) },
	uKeyDir: { value: new THREE.Vector3() }, uKeyCol: { value: new THREE.Vector3() }, uKeyMat: { value: new THREE.Matrix4() }, uKeyMap: { value: null },
	uDomeDir: { value: new THREE.Vector3() }, uDomeCol: { value: new THREE.Vector3() }, uDomeMat: { value: new THREE.Matrix4() }, uDomeMap: { value: null },
	uBounce: { value: v3(style.bounce || [0, 0, 0]) },
	uFrame: { value: black }, uBright: { value: style.bright ?? 1 }, uGlare: { value: style.glare ?? 1 },
	uScrAt: { value: new THREE.Vector2() }, uScrPow: { value: style.screenLight ?? 0 }, uScrMat: { value: new THREE.Matrix4() }, uScrMap: { value: blank },
	uLidO: { value: new THREE.Vector3() }, uLidV: { value: new THREE.Vector3() }, uLidN: { value: new THREE.Vector3() },
	uSky: { value: v3(style.env.sky) }, uHor: { value: v3(style.env.horizon) }, uGnd: { value: v3(style.env.ground) },
	uBoxC: { value: [] }, uBoxU: { value: [] }, uBoxV: { value: [] }, uBoxK: { value: [] }, uBoxH: { value: [] },
	uRefl: { value: black }, uReflBy: { value: new THREE.Vector2() }
};
for (let i = 0; i < 3; i++) {
	const b = style.env.boxes[i] || { dir: [0, 1, 0], half: [0.01, 0.01], col: [0, 0, 0] };
	const c = v3(b.dir).normalize();
	const a = new THREE.Vector3().crossVectors(Math.abs(c.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), c).normalize();
	U.uBoxC.value.push(c); U.uBoxU.value.push(a); U.uBoxV.value.push(new THREE.Vector3().crossVectors(c, a));
	U.uBoxK.value.push(v3(b.col)); U.uBoxH.value.push(new THREE.Vector2(...b.half));
}

const VERT = /* glsl */`
attribute vec2 local;
varying vec3 vP; varying vec3 vN; varying vec2 vL;
void main() {
	vec4 w = modelMatrix * vec4(position, 1.0);
	vP = w.xyz; vN = mat3(modelMatrix) * normal; vL = local;
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

const f1 = (x) => Number(x).toFixed(5);
const HEAD = /* glsl */`
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec2 vL;
uniform vec3 uEye; uniform float uSeed; uniform vec2 uRes;
uniform vec3 uKeyDir, uKeyCol, uDomeDir, uDomeCol, uBounce; uniform mat4 uKeyMat, uDomeMat, uScrMat;
uniform sampler2D uKeyMap, uDomeMap, uScrMap, uFrame, uRefl, uMap; uniform float uBright, uScrPow, uGlare; uniform vec2 uScrAt, uReflBy;
uniform vec3 uLidO, uLidV, uLidN, uSky, uHor, uGnd, uBoxC[3], uBoxU[3], uBoxV[3], uBoxK[3]; uniform vec2 uBoxH[3];
uniform vec3 uAlb, uAlb2; uniform float uRough, uGain;
const float LW = ${f1(L.w)}, LH = ${f1(L.lidH)}, SW = ${f1(L.scrW)}, SH = ${f1(L.scrH)}, SV = ${f1(L.scrV)}, PI = 3.14159265;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

// how much of a light gets to a place: its depth picture looked up at a few
// points round it, turned differently at each pixel
float lit(sampler2D m, mat4 M, vec3 p, vec3 n, float r, float bias) {
	vec4 q = M * vec4(p + n * .05, 1.); vec3 c = q.xyz / q.w * .5 + .5;
	if (q.w <= 0. || c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.;
	float a = hash(gl_FragCoord.xy + uSeed * 17.) * 6.2831; vec2 d = vec2(cos(a), sin(a)) * r; float s = 0.;
	vec2 o[4]; o[0] = d; o[1] = -d * .8; o[2] = vec2(-d.y, d.x) * .55; o[3] = vec2(d.y, -d.x) * .3;
	for (int i = 0; i < 4; i++) { float z = textureLod(m, c.xy + o[i], 0.).r; s += (z > .9999 || c.z - bias <= z) ? 1. : 0.; }
	return s * .25;
}

// the room, as a surface of some roughness sees it in one direction
vec3 room(vec3 d, float rough) {
	float k = mix(.05, .75, rough);
	vec3 c = mix(uGnd, uHor, smoothstep(-k, k * .35, d.y));
	c = mix(c, uSky, smoothstep(0., .35 + k, d.y));
	for (int i = 0; i < 3; i++) {
		float z = dot(d, uBoxC[i]);
		if (z > 0.) {
			vec2 q = abs(vec2(dot(d, uBoxU[i]), dot(d, uBoxV[i])) / z); vec2 h = uBoxH[i]; float w = .015 + rough * rough * 1.9;
			vec2 e = smoothstep(h + w, h - w, q); vec2 g = min(vec2(1.), h / (h * .5 + w * .5));
			c += uBoxK[i] * e.x * e.y * g.x * g.y;
		}
	}
	return c;
}

// the open lid and its picture, as seen along a ray: a is how much of it
vec4 lidAlong(vec3 p, vec3 d, float rough) {
	float dn = dot(d, uLidN); if (dn > -.02) return vec4(0.);
	float t = dot(uLidO - p, uLidN) / dn; if (t < 0.) return vec4(0.);
	vec3 q = p + d * t - uLidO; vec2 a = vec2(q.x, dot(q, uLidV)); float soft = .03 + rough * rough * t * 1.5;
	vec2 e = smoothstep(vec2(soft), vec2(-soft), abs(a - vec2(0., LH * .5)) - vec2(LW * .5, LH * .5));
	vec2 s = smoothstep(vec2(soft), vec2(-soft), abs(a - vec2(0., SV + SH * .5)) - vec2(SW, SH) * .5);
	vec2 uv = vec2(a.x / SW + .5, 1. - (a.y - SV) / SH);
	vec3 c = textureLod(uFrame, clamp(uv, .01, .99), log2(max(1., soft * 70.))).rgb * uBright * s.x * s.y + .004;
	return vec4(c, e.x * e.y);
}

struct Light { vec3 e; float open; };
Light around(vec3 p, vec3 n) {
	Light o; float k = max(dot(n, uKeyDir), 0.), d = max(dot(n, uDomeDir), 0.);
	float ks = k > 0. ? lit(uKeyMap, uKeyMat, p, n, .004, .0006) : 0., ds = d > 0. ? lit(uDomeMap, uDomeMat, p, n, .010, .0006) : 0.;
	o.e = uKeyCol * k * ks + uDomeCol * d * ds + uBounce * (.5 - .5 * n.y);
	o.open = .35 * (k > 0. ? ks : 1.) + .65 * (d > 0. ? ds : 1.);
	return o;
}
// the picture as a light: one point of it at each exposure. x: what a dull
// surface sends back of it, y: what a shiny one does
void fromScreen(vec3 p, vec3 n, vec3 v, float rough, out vec3 dull, out vec3 shine) {
	dull = shine = vec3(0.); if (uScrPow <= 0.) return;
	vec3 S = uLidO + vec3((uScrAt.x - .5) * SW, 0., 0.) + uLidV * (SV + (1. - uScrAt.y) * SH) + uLidN * .03;
	vec3 d = S - p; float r2 = max(dot(d, d), 1.); vec3 l = d / sqrt(r2);
	float cl = max(dot(-l, uLidN), 0.), cp = max(dot(n, l), 0.); if (cl * cp <= 0.) return;
	vec3 e = textureLod(uFrame, uScrAt, 6.).rgb * uBright * uScrPow * cl * cp / r2 * SW * SH * lit(uScrMap, uScrMat, p, n, .004, .002);
	dull = e / PI;
	vec3 h = normalize(l + v); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.), nv = max(dot(n, v), .05), k = a * .5;
	float D = a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.)), G = 1. / ((nv * (1. - k) + k) * (cp * (1. - k) + k));
	shine = e * D * G * .25;
}
`;

const KINDS = {
	// metal, blasted fine and dyed: it mirrors the room dimly, and the lid
	metal: /* glsl */`
	void main() {
		vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); float nv = max(dot(n, v), 0.);
		Light a = around(vP, n); vec3 du, sh; fromScreen(vP, n, v, uRough, du, sh);
		vec3 al = uAlb * (.985 + .03 * noise(vP.xz * 1.7 + vP.y));
		vec3 f = al + (1. - al) * pow(1. - nv, 5.) * .5;
		vec3 s = room(r, uRough); vec4 q = lidAlong(vP + n * .02, r, uRough); s = mix(s, q.rgb, q.a);
		vec3 c = f * (s * mix(1., a.open, .8) * (uScrPow > 1. ? .7 : 1.) + sh * .45) + al * uGain * (a.e + du);
		// the rows of tiny holes over the speakers
		if (n.y > .95 && abs(abs(vP.x) - 14.78) < .36 && abs(vP.z + 3.85) < 5.3) { vec2 g = fract(vP.xz / .115) - .5; c *= mix(.12, 1., smoothstep(.27, .33, length(g))); }
		gl_FragColor = vec4(c, 1.);
	}`,
	// plastic: the keys, with what is printed on them, and the black parts
	plastic: /* glsl */`
	void main() {
		vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); float nv = max(dot(n, v), 0.);
		Light a = around(vP, n); vec3 du, sh; fromScreen(vP, n, v, uRough, du, sh);
		vec3 al = uAlb, glow = vec3(0.);
		#ifdef PRINTED
		vec2 uv = vec2(vP.x / ${f1(L.keys.w)} + .5, (vP.z - ${f1(L.keys.z)}) / ${f1(L.keys.d)} + .5);
		if (n.y > .9) { float t = texture2D(uMap, uv).r; al = mix(al, uAlb2, t); glow = uAlb2 * t * uGain; }
		#endif
		float f = .04 + .96 * pow(1. - nv, 5.) * .45;
		vec3 s = room(r, uRough); vec4 q = lidAlong(vP + n * .02, r, uRough); s = mix(s, q.rgb, q.a);
		gl_FragColor = vec4(al * (a.e + du) + f * (s * a.open + sh) + glow, 1.);
	}`,
	// the glass over the picture
	glass: /* glsl */`
	void main() {
		vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); float nv = max(dot(n, v), 0.);
		vec2 a = vL; vec2 uv = vec2(a.x / SW + .5, 1. - (a.y - SV) / SH);
		// the picture's own corners are a little round
		vec2 b = abs(a - vec2(0., SV + SH * .5)) - vec2(SW, SH) * .5 + .32; float out_ = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .32;
		float on = smoothstep(.012, -.012, out_);
		vec3 c = texture2D(uFrame, uv).rgb * uBright * on * mix(.82, 1., smoothstep(.15, .75, nv));
		// the camera above it
		float e = length(a - vec2(0., SV + SH + .42)); c += vec3(.010, .011, .016) * smoothstep(.13, .11, e) + vec3(.02, .03, .06) * smoothstep(.05, .02, length(a - vec2(.02, SV + SH + .45)));
		float f = .035 + .965 * pow(1. - nv, 5.);
		c += (room(r, .06) * f * uGlare) + .0022;
		gl_FragColor = vec4(c, 1.);
	}`,
	// a table, dull or like black glass
	table: /* glsl */`
	void main() {
		vec3 n = normalize(vN), v = normalize(uEye - vP); float nv = max(dot(n, v), 0.);
		Light a = around(vP, n); vec3 du, sh; fromScreen(vP, n, v, uRough, du, sh);
		float g = noise(vP.xz * .22) * .6 + noise(vP.xz * .9 + 7.) * .4, fine = noise(vP.xz * 21.) - .5;
		vec3 c = uAlb * (1. + uRough * (.10 * (g - .5) + .05 * fine)) * (a.e + du);
		#ifdef MIRROR
		float f = .045 + .955 * pow(1. - nv, 5.);
		vec2 at = gl_FragCoord.xy / uRes + uReflBy;
		c += texture2D(uRefl, at).rgb * f * uGain;
		c += room(reflect(-v, n), .2) * f * .5;
		#endif
		gl_FragColor = vec4(c, 1.);
	}`,
	// something flat that sends out its own light: lettering
	plain: /* glsl */`
	void main() { vec4 t = texture2D(uMap, vL); gl_FragColor = vec4(t.rgb * uAlb, t.a * uGain); }`,
	// the wall behind, seen only out of focus
	wall: /* glsl */`
	void main() {
		vec3 d = normalize(vP - uEye); ${style.wall}
		gl_FragColor = vec4(c, 1.);
	}`
};
const material = (kind, own = {}, defines = {}) => new THREE.ShaderMaterial({
	transparent: kind === 'plain', depthWrite: kind !== 'plain', defines, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: HEAD + KINDS[kind],
	uniforms: { ...U, uAlb: { value: v3(own.alb || [1, 1, 1]) }, uAlb2: { value: v3(own.alb2 || [1, 1, 1]) }, uRough: { value: own.rough ?? 0.5 }, uGain: { value: own.gain ?? 0 }, uMap: { value: own.map || blank } }
});

// ---------- the set ----------
// layers: 0 what the camera sees, 1 what casts a shadow, 2 what the table mirrors
const scene = new THREE.Scene();
scene.matrixWorldAutoUpdate = true;
const put = (g, m, { shadow = true, mirror = true } = {}) => {
	const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(0);
	if (shadow) o.layers.enable(1);
	if (mirror) o.layers.enable(2);
	scene.add(o); return o;
};
const { parts, lid } = buildLaptop((style.open ?? 110) * DEG);
U.uLidO.value.copy(lid.O); U.uLidV.value.copy(lid.V); U.uLidN.value.copy(lid.N);
const M = style.metal;
put(parts.body, material('metal', M));
put(parts.shell, material('metal', M));
put(parts.dark, material('plastic', { alb: [0.007, 0.007, 0.008], rough: 0.55 }));
const print = new THREE.CanvasTexture(legends()); print.flipY = false; print.anisotropy = 16; print.generateMipmaps = true; print.minFilter = THREE.LinearMipmapLinearFilter;
put(parts.keys, material('plastic', { ...style.keys, map: print }, { PRINTED: 1 }));
put(parts.seal, material('plastic', { alb: [0.006, 0.006, 0.007], rough: 0.6 }), { shadow: false });
put(parts.glass, material('glass'), { shadow: false });
put(parts.holes, material('plastic', { alb: [0.003, 0.003, 0.003], rough: 0.7 }), { shadow: false });
put(parts.dip, material('plastic', { alb: M.alb.map(c => c * 0.16), rough: 0.6 }), { shadow: false });

const quad = (a, b, c, d, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3)); g.setAttribute('local', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const T = style.table;
const table = put(quad([T.x[0], 0, T.z[0]], [T.x[1], 0, T.z[0]], [T.x[1], 0, T.z[1]], [T.x[0], 0, T.z[1]], [0, 1, 0]), material('table', T, T.mirror ? { MIRROR: 1 } : {}), { shadow: false, mirror: false });
put(quad([-900, -500, -260], [900, -500, -260], [900, 700, -260], [-900, 700, -260], [0, 0, 1]), material('wall'), { shadow: false, mirror: true });

// ---------- the pictures it is made of ----------
const depthOnly = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: true, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
const shadowOf = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; };
const keyT = shadowOf(1024), domeT = shadowOf(1024), scrT = shadowOf(1024);
U.uKeyMap.value = keyT.depthTexture; U.uDomeMap.value = domeT.depthTexture;
const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };
const once = new THREE.WebGLRenderTarget(W, H, half);
const mirror = T.mirror ? new THREE.WebGLRenderTarget(W, H, half) : null;
const sum = new THREE.WebGLRenderTarget(W, H, { ...half, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
const small = [0, 1].map(() => new THREE.WebGLRenderTarget(W >> 2, H >> 2, { ...half, depthBuffer: false }));
const tiny = [0, 1].map(() => new THREE.WebGLRenderTarget(W >> 4, H >> 4, { ...half, depthBuffer: false }));

const flatCam = new THREE.Camera(); flatCam.matrixWorldAutoUpdate = false;
const flatScene = new THREE.Scene();
const flatGeo = new THREE.BufferGeometry(); flatGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const flatMesh = new THREE.Mesh(flatGeo); flatMesh.frustumCulled = false; flatScene.add(flatMesh);
const full = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, ...extra });
const addIn = full('uniform sampler2D t; uniform float k; void main() { gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(24.)) * k, 1.); }', { t: { value: once.texture }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
const shrink = full('uniform sampler2D t; uniform vec2 px; uniform float cut; void main() { vec3 c = vec3(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) c += min(texture2D(t, vUv + (vec2(float(x), float(y)) - 1.5) * px).rgb, vec3(6.)); c /= 16.; gl_FragColor = vec4(max(c - cut, 0.), 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
const blur = full('uniform sampler2D t; uniform vec2 by; void main() { vec3 c = vec3(0.); float s = 0.; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 24.); c += texture2D(t, vUv + by * float(i)).rgb * w; s += w; } gl_FragColor = vec4(c / s, 1.); }', { t: { value: null }, by: { value: new THREE.Vector2() } });
const grade = full(/* glsl */`
	uniform sampler2D t, g1, g2; uniform float expo, glow, haze, grain, seed, vig, lift; uniform vec3 tint; uniform vec2 res; uniform float fade;
	float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
	vec3 curve(vec3 c) { vec3 h = max(c - .72, 0.); return min(c, vec3(.72)) + .28 * (1. - exp(-h / .28)); }
	void main() {
		vec3 c = texture2D(t, vUv).rgb; c += texture2D(g1, vUv).rgb * glow + texture2D(g2, vUv).rgb * haze;
		vec2 d = (vUv - .5) * vec2(res.x / res.y, 1.) / max(res.x / res.y, 1.); c *= 1. - vig * smoothstep(.12, .75, dot(d, d) * 2.2);
		c = curve(c * expo * tint); c = mix(c, vec3(1.), lift * (1. - c));
		vec3 s = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
		float n = hash(gl_FragCoord.xy + seed) + hash(gl_FragCoord.yx * 1.31 + seed * 1.7) - 1.;
		s += n * grain * (1. - .6 * dot(s, vec3(.33))); s += (hash(gl_FragCoord.xy * 1.7 + 3.1) - .5) / 255.;
		gl_FragColor = vec4(s * fade, 1.);
	}`, { t: { value: sum.texture }, g1: { value: small[0].texture }, g2: { value: tiny[0].texture }, expo: { value: 1 }, glow: { value: 0 }, haze: { value: 0 }, grain: { value: 0 }, seed: { value: 0 }, vig: { value: 0 }, lift: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, res: { value: new THREE.Vector2(W, H) }, fade: { value: 1 } });
const pass = (mat, to) => { flatMesh.material = mat; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };

// ---------- the points each exposure uses ----------
// spread evenly over the square, in an order of its own for each use, so no
// two of them go together
function points(n, seed) {
	const g = 1.32471795724, a = [];
	for (let i = 0; i < n; i++) a.push([(0.5 + (i + 1) / g) % 1, (0.5 + (i + 1) / (g * g)) % 1]);
	let s = seed * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
	for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
	return a;
}
const P = { pix: points(PASSES, 1), lens: points(PASSES, 2), key: points(PASSES, 3), dome: points(PASSES, 4), scr: points(PASSES, 5), time: points(PASSES, 6), gloss: points(PASSES, 7) };
const disk = ([a, b]) => { const r = Math.sqrt(a), t = b * Math.PI * 2; return [r * Math.cos(t), r * Math.sin(t)]; };

// ---------- the cameras ----------
const cam = new THREE.Camera(); cam.matrixWorldAutoUpdate = false;
const lamp = new THREE.Camera(); lamp.matrixWorldAutoUpdate = false; lamp.layers.set(1);
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function stand(c, eye, x, y, z) { c.matrixWorld.makeBasis(x, y, z).setPosition(eye); c.matrixWorldInverse.copy(c.matrixWorld).invert(); }
function aim(shot, lens, jx, jy) {
	E.set(...shot.eye); Z.set(...shot.eye).sub(X.set(...shot.at)); const far = Z.length(); Z.normalize();
	X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
	const a = (shot.roll || 0) * DEG, c = Math.cos(a), s = Math.sin(a);
	const x = X.clone().multiplyScalar(c).addScaledVector(Y, s), y = Y.clone().multiplyScalar(c).addScaledVector(X, -s);
	const fy = 1 / Math.tan(shot.fov * DEG / 2), fx = fy * H / W, focus = shot.focus || far;
	const lx = lens[0] * (shot.lens || 0), ly = lens[1] * (shot.lens || 0);
	E.addScaledVector(x, lx).addScaledVector(y, ly);
	const sx = fx * lx / focus + (shot.shift ? shot.shift[0] : 0) + jx * 2 / W, sy = fy * ly / focus + (shot.shift ? shot.shift[1] : 0) + jy * 2 / H;
	const n = 1, f = 1500;
	cam.projectionMatrix.set(fx, 0, -sx, 0, 0, fy, -sy, 0, 0, 0, -(f + n) / (f - n), -2 * f * n / (f - n), 0, 0, -1, 0);
	cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
	stand(cam, E, x, y, Z);
}
const MID = new THREE.Vector3(0, 7.5, -2);
function shine(dir, target, mat, R = 26) {
	Z.copy(dir).normalize(); X.crossVectors(Math.abs(Z.y) > 0.98 ? new THREE.Vector3(0, 0, 1) : UP, Z).normalize(); Y.crossVectors(Z, X);
	stand(lamp, E.copy(MID).addScaledVector(Z, 70), X, Y, Z);
	lamp.projectionMatrix.set(1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / 140, -1, 0, 0, 0, 1);
	mat.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
	scene.overrideMaterial = depthOnly; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, lamp); scene.overrideMaterial = null;
}
function shineScreen(at, target, mat) {
	const O = U.uLidO.value, V = U.uLidV.value, N = U.uLidN.value;
	E.copy(O).addScaledVector(V, L.scrV + (1 - at[1]) * L.scrH).addScaledVector(N, 0.3); E.x += (at[0] - 0.5) * L.scrW;
	Z.copy(N).multiplyScalar(-1).addScaledVector(UP, 0.75).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
	stand(lamp, E, X, Y, Z);
	const f = 1 / Math.tan(62 * DEG), n = 0.6, r = 120;
	lamp.projectionMatrix.set(f, 0, 0, 0, 0, f, 0, 0, 0, 0, -(r + n) / (r - n), -2 * r * n / (r - n), 0, 0, -1, 0);
	mat.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
	scene.overrideMaterial = depthOnly; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, lamp); scene.overrideMaterial = null;
}

// ---------- one picture ----------
const keyDir = v3(style.key.dir).normalize(), kx = new THREE.Vector3().crossVectors(UP, keyDir).normalize(), ky = new THREE.Vector3().crossVectors(keyDir, kx);
const D = new THREE.Vector3(), FL = new THREE.Matrix4().makeScale(1, -1, 1), view = new THREE.Matrix4(), world = new THREE.Matrix4();
function expose(t, shots) {
	renderer.setRenderTarget(sum); renderer.setClearColor(0x000000, 0); renderer.clear();
	addIn.uniforms.k.value = 1 / PASSES;
	for (let i = 0; i < PASSES; i++) {
		const when = t + (i + 0.5) / PASSES * (style.shutter ?? 0.5) / FPS;
		const shot = shots(when);
		U.uSeed.value = i * 1.37;
		renderer.setClearColor(0xffffff, 1);
		const [ka, kb] = P.key[i];
		D.copy(keyDir).addScaledVector(kx, (ka - 0.5) * 2 * style.key.size[0]).addScaledVector(ky, (kb - 0.5) * 2 * style.key.size[1]).normalize();
		U.uKeyDir.value.copy(D); U.uKeyCol.value.set(...style.key.col); shine(D, keyT, U.uKeyMat.value);
		const [da, db] = P.dome[i], h = da * 0.98 + 0.02, rr = Math.sqrt(1 - h * h);
		D.set(rr * Math.cos(db * 2 * Math.PI), h, rr * Math.sin(db * 2 * Math.PI));
		const c = style.dome(D); U.uDomeDir.value.copy(D); U.uDomeCol.value.set(c[0] * 2, c[1] * 2, c[2] * 2); shine(D, domeT, U.uDomeMat.value);
		U.uScrAt.value.set(...P.scr[i]);
		if (style.screenShadow) { shineScreen(P.scr[i], scrT, U.uScrMat.value); U.uScrMap.value = scrT.depthTexture; }
		renderer.setClearColor(0x000000, 1);
		aim(shot, disk(P.lens[i]), P.pix[i][0] - 0.5, P.pix[i][1] - 0.5);
		if (mirror) {
			// the same camera under the table, looking up through it
			view.copy(cam.matrixWorldInverse); world.copy(cam.matrixWorld); U.uEye.value.set(E.x, -E.y, E.z);
			const eye = E.clone();
			cam.matrixWorldInverse.multiplyMatrices(view, FL); cam.matrixWorld.multiplyMatrices(FL, world);
			cam.layers.set(2); renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, cam);
			cam.matrixWorldInverse.copy(view); cam.matrixWorld.copy(world); cam.layers.set(0); E.copy(eye);
			U.uRefl.value = mirror.texture; const g = disk(P.gloss[i]); U.uReflBy.value.set(g[0] * T.dull / W, g[1] * T.dull * 1.6 / H);
		}
		U.uEye.value.copy(E); cam.layers.set(0);
		renderer.setRenderTarget(once); renderer.clear(); renderer.render(scene, cam);
		pass(addIn, sum);
		if (i % 16 === 15) gl.flush();
	}
	// the glow round what is bright, near and wide
	const G = style.grade;
	shrink.uniforms.t.value = sum.texture; shrink.uniforms.px.value.set(1 / W, 1 / H); shrink.uniforms.cut.value = G.cut ?? 0; pass(shrink, small[0]);
	shrink.uniforms.t.value = small[0].texture; shrink.uniforms.px.value.set(4 / W, 4 / H); shrink.uniforms.cut.value = 0; pass(shrink, tiny[0]);
	for (const [set, k] of [[small, 4], [tiny, 16]]) { blur.uniforms.t.value = set[0].texture; blur.uniforms.by.value.set(k / W, 0); pass(blur, set[1]); blur.uniforms.t.value = set[1].texture; blur.uniforms.by.value.set(0, k / H); pass(blur, set[0]); }
	for (const k of ['expo', 'glow', 'haze', 'grain', 'vig', 'lift']) grade.uniforms[k].value = G[k] ?? (k === 'expo' ? 1 : 0);
	grade.uniforms.tint.value.set(...(G.tint || [1, 1, 1])); grade.uniforms.seed.value = Math.round(t * FPS) % 977 * 3.17; grade.uniforms.fade.value = 1;
	pass(grade, null);
}


// ---------- the page's picture on the laptop ----------
const wideScreen = sheet(WIN.w, WIN.w / 1.6), screen = new THREE.Texture(wideScreen); screen.colorSpace = THREE.SRGBColorSpace; screen.flipY = false; screen.generateMipmaps = true;
screen.minFilter = THREE.LinearMipmapLinearFilter; screen.magFilter = THREE.LinearFilter; screen.anisotropy = 16; U.uFrame.value = screen;
/** the painted window fills the laptop's screen (16:10); one of another shape is cut, or gets a dark strip below */
async function onScreen(t) {
	const win = await siteAt(t); if (Math.abs(win.width / win.height - 1.6) < 0.01) screen.image = win;
	else { const w = win.width, h = Math.round(w / 1.6); if (wideScreen.width !== w || wideScreen.height !== h) { wideScreen.width = w; wideScreen.height = h; } const c = wideScreen.getContext('2d'); c.fillStyle = '#0c0e13'; c.fillRect(0, 0, w, h); c.drawImage(win, 0, 0); screen.image = wideScreen; }
	screen.needsUpdate = true;
}

// ---------- the camera: from every side the screen is as large, and stands at the same place of the picture ----------
const at3 = new THREE.Matrix4(), lidAt = (x, v) => { const p = U.uLidO.value.clone().addScaledVector(U.uLidV.value, v); p.x += x; return p; };
const seenAt = (shot, p) => { aim(shot, [0, 0], 0, 0); at3.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const q = p.clone().applyMatrix4(at3); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * H]; };
const four = (shot, w, v0, v1) => [[-1, v1], [1, v1], [1, v0], [-1, v0]].map(([x, v]) => seenAt(shot, lidAt(x * w / 2, v)));
/** looks from az, el, roll. size: the square root of the screen's area on the film; [cx, cy]: where the middle of the lid is to be */
function settle({ az, el, roll = 0 }, size, [cx, cy]) {
	const a = az * DEG, e = el * DEG, mid = lidAt(0, L.lidH / 2), eye = mid.clone().addScaledVector(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), style.far), to = style.level ? new THREE.Vector3(mid.x, eye.y, mid.z) : mid;
	const shot = { eye: eye.toArray(), at: to.toArray(), roll, fov: 30, lens: style.lens, focus: style.far, shift: [0, 0] }, s = four(shot, L.scrW, L.scrV, L.scrV + L.scrH), area = Math.abs(s.reduce((n, p, i) => n + p[0] * s[(i + 1) % 4][1] - s[(i + 1) % 4][0] * p[1], 0)) / 2;
	shot.fov = 2 * Math.atan(Math.tan(15 * DEG) * Math.sqrt(area) / size) / DEG; const l = four(shot, L.w, 0, L.lidH), xs = l.map(p => p[0]), ys = l.map(p => p[1]);
	shot.shift = [(cx - (Math.min(...xs) + Math.max(...xs)) / 2) / (W / 2), ((Math.min(...ys) + Math.max(...ys)) / 2 - cy) / (H / 2)]; return shot;
}

// ---------- the film ----------
const D2 = TALL ? { size: S(752), mid: [W / 2, S(842)], head: { x: S(66), y: S(258), size: S(132), w: W - S(132), rows: true }, note: [S(106), S(1452), W - S(212)], card: [S(106), S(1440), W - S(212), S(270)] }
	: WIDE ? { size: S(690), mid: [S(690), S(556)], head: { x: S(110), y: S(136), size: S(80), w: W - S(220) }, note: [S(1352), S(430), S(458)], card: [S(1352), S(400), S(458), S(250)] }
	: { size: S(545), mid: [W / 2, S(424)], head: { x: S(60), y: S(118), size: S(78), w: W - S(120) }, note: [S(96), S(850), W - S(192)], card: [S(96), S(824), W - S(192), S(180)] };
if (!style.card && TALL) { D2.mid[1] = S(880); D2.note[1] = D2.card[1] = S(1356); }
const INK2 = style.ink, MARK2 = readable(C.accent, style.back, 3.6), FAINT2 = alpha(INK2, .74), TITLE = [].concat(VIDEO.headline || BRAND.title || '').filter(Boolean), views = VIDEO.views || style.views; let PARTS = [];
const partAt = t => { let i = 0; while (i < PARTS.length - 1 && t >= PARTS[i + 1] - 1e-6) i++; return i; };
const wave = (t, a, b, c, k) => Math.sin(t * a + k) * 0.55 + Math.sin(t * b + k * 2.3) * 0.3 + Math.sin(t * c + k * 3.7) * 0.15;
/** where the camera stands at time t: it slides a little sideways within a chapter; by hand it drifts and trembles, never nearer or farther */
function stands(t, i) {
	const v = views[i % views.length], a = PARTS[i], b = PARTS[i + 1] ?? SHOW.dur, u = (t - a) / Math.max(1, b - a) - 0.5, shot = settle({ ...v, az: v.az + (i % 2 ? -1 : 1) * style.slide * Math.min(1.6, (b - a) / 3.5) * u }, D2.size * (style.scale || 1), D2.mid);
	if (style.hand) { const x = new THREE.Vector3(1, 0, 0), k = style.hand; shot.eye = [shot.eye[0] + k * 0.55 * wave(t, 0.7, 1.7, 3.9, 1), shot.eye[1] + k * 0.40 * wave(t, 0.8, 2.1, 4.7, 2), shot.eye[2]]; shot.at = [shot.at[0] + k * 0.42 * wave(t, 0.9, 2.3, 5.1, 4), shot.at[1] + k * 0.36 * wave(t, 1.0, 2.6, 5.7, 5), shot.at[2]]; shot.roll += k * 0.45 * wave(t, 0.6, 1.6, 3.7, 6); }
	return shot;
}
const between = (a, b, p) => ({ ...a, eye: mixR(a.eye, b.eye, p), at: mixR(a.at, b.at, p), roll: mix(a.roll, b.roll, p), fov: mix(a.fov, b.fov, p), shift: mixR(a.shift, b.shift, p) });

show({
	async load() {
		await takeLoad(2); await cardLoad(); SHOW.dur = TAKE.empty ? VIDEO.seconds || 10 : TAKE.seconds;
		// it is seen from another side at every note (cuts: "none", or your own times)
		const want = VIDEO.cuts === 'none' || views.length < 2 ? [] : Array.isArray(VIDEO.cuts) ? VIDEO.cuts : [...TAKE.notes.map(n => n.a - .15), TAKE.cut]; PARTS = [0]; for (const t of want.sort((a, b) => a - b)) if (t - PARTS.at(-1) > 2.2 && SHOW.dur - t > 1.5) PARTS.push(t); SHOW.cuts = PARTS.slice(1); for (const t of SHOW.cuts) cue('cut', t);
	},
	async draw(t) {
		const i = partAt(t), a = stands(t, i), b = stands(t + style.shutter / FPS, i); await onScreen(t); expose(t, when => between(a, b, cl((when - t) * FPS / style.shutter))); g.drawImage(GLASS, 0, 0);
		for (const [k, n] of TAKE.notes.entries()) { const p = noteAt(n, t); if (p <= .001) continue; if (VIDEO.marker !== false) mark(a, n, t, p); caption(n, k, p); }
		if (TITLE.length) title(t); if (t >= TAKE.cut) { slip(soft(seg(t, TAKE.cut, TAKE.cut + .4)), D2.card); lastCard(t - TAKE.cut, D2.card, { ink: INK2, accent: MARK2, soft: FAINT2, back: style.back }); }
	}
});
function mark(shot, n, t, p) {                               // a ring on what the note speaks of
	const [x, y, sure] = pointAt(n, t), [u, v] = seenAt(shot, lidAt((x / WIN.w - 0.5) * L.scrW, L.scrV + (1 - (y + WIN.bar) / (WIN.w / 1.6)) * L.scrH)), c = [C.accent, C.third, C.second, '#ffffff'].find(q => contrast(q, '#101218') > 4), born = seg(t, n.a, n.a + .7); g.save(); g.globalAlpha *= p * soft(cl(sure)); g.strokeStyle = c; g.lineWidth = S(3.5); g.beginPath(); g.arc(u, v, S(19), 0, 7); g.stroke(); disc(u, v, S(4.5), c); g.restore(); ring(u, v, born, c, S(70), S(5));
}
function title(t) {
	const o = D2.head, rows = o.rows ? TITLE : [TITLE.join(' ')], size = Math.min(...rows.map(r => o.size * Math.min(1, o.w / Math.max(1, rich(r, 0, 0, { size: o.size, track: -o.size * .03, draw: false })))));
	rows.forEach((r, i) => { const p = out3(seg(t, -.4 + i * .08, .2 + i * .08)), y = o.y + i * size * 1.02 + (1 - p) * S(20); if (isAr(r)) return text(r, W - o.x, o.y + i * size * 1.2, { size, weight: 700, color: INK2, align: 'right', alpha: p }); rich(r, o.x, y, { size, color: INK2, accent: MARK2, track: -size * .03, alpha: p }); });
}
/** the slip of paper, or of dark glass, that the words stand on */
function slip(a, [x, y, w, h], by = S(40)) { if (!style.card || a <= 0) return; g.save(); g.globalAlpha *= a; g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = S(44); g.shadowOffsetY = S(14); g.fillStyle = style.card[0]; rr(x - by, y - by, w + by * 2, h + by * 2, S(30)); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = style.card[1]; g.lineWidth = S(1.5); g.stroke(); g.restore(); }
function caption(n, i, a) {
	const [x0, y, max] = D2.note, ar = isAr(n.title || ''), x = ar ? x0 + max : x0, al = ar ? 'right' : 'left', big = S(TALL ? 68 : WIDE ? 56 : 50), small = S(TALL ? 33 : 28), rows = wrap(n.title || '', max, big, 700), more = n.body ? wrap(n.body, max, small, 400, { family: FONT.text }) : [];
	const y1 = y + (n.tag ? S(26) + big * .92 : big * .72), y2 = y1 + (rows.length - 1) * big * 1.08 + small * 1.75, low = more.length ? y2 + (more.length - 1) * small * 1.4 + small * .25 : y1 + (rows.length - 1) * big * 1.08 + big * .2; g.save(); g.translate(0, (1 - a) * S(22)); slip(a, [x0, y - (n.tag ? S(16) : 0), max, low - y + (n.tag ? S(16) : 0)]);
	const q = k => soft(cl((a - k) / (1 - k))); g.globalAlpha *= q(.2); if (n.tag) text(isAr(n.tag) ? n.tag : n.tag.toUpperCase(), x, y, { size: S(21), weight: 600, family: FONT.mono, track: S(3.4), color: MARK2, align: al }); rows.forEach((r, k) => text(r, x - S(2), y1 + k * big * 1.08, { size: big, weight: 700, color: INK2, track: -big * .02, align: al }));
	more.forEach((r, k) => text(r, x, y2 + k * small * 1.4, { size: small, weight: 400, family: FONT.text, color: FAINT2, align: al })); g.restore();
}
