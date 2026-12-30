// A laptop of no particular make, in centimetres: x to the right, y up from the
// table, z towards whoever sits at it. Everything is laid out in place, so the
// parts are plain lists of triangles.
import * as THREE from 'three';

export const L = {
	w: 31.4, d: 22.2, top: 1.27, foot: 0.12, r: 1.05,
	lidH: 20.9, lidT: 0.42,
	scrW: 30.24, scrH: 18.9, scrV: 1.2,        // the picture, 16:10, and how far up the lid it starts
	keys: { x: 0, z: -3.85, w: 27.6, d: 10.88, gap: 0.28, deep: 0.14 },
	pad: { z: 6.55, w: 13.4, d: 8.3, r: 0.45 },
	hingeZ: -10.62
};

class Mesh {
	constructor() { this.p = []; this.n = []; this.l = []; this.i = []; }
	vert(x, y, z, nx, ny, nz, lx = 0, ly = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.l.push(lx, ly); return this.p.length / 3 - 1; }
	tri(a, b, c) { this.i.push(a, b, c); }
	quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
	geometry() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('local', new THREE.Float32BufferAttribute(this.l, 2));
		g.setIndex(this.i);
		return g;
	}
}

// a rounded rectangle about (0, 0): points round it, each with the way out;
// a radius for each corner, starting at +a +b and going round by -a
function outline(ha, hb, r, arc = 10) {
	const R = Array.isArray(r) ? r : [r, r, r, r];
	const pts = [];
	[[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sa, sb], k) => {
		for (let i = 0; i <= arc; i++) {
			const t = (k + i / arc) * Math.PI / 2;
			const na = Math.cos(t), nb = Math.sin(t);
			pts.push({ a: sa * (ha - R[k]) + na * R[k], b: sb * (hb - R[k]) + nb * R[k], na, nb });
		}
	});
	return pts;
}

// a wall round an outline, following a profile from its top down. Each step of
// the profile: how far in from the outline, how high, and which way it faces
// (out, up). put turns (a, b, height) into a place, dir does it for directions
function wall(m, pts, profile, put, dir) {
	const start = [];
	for (const s of profile) {
		start.push(m.p.length / 3);
		for (const q of pts) {
			const at = put(q.a - q.na * s.in, q.b - q.nb * s.in, s.h);
			const n = dir(q.na * s.out, q.nb * s.out, s.up);
			const k = Math.hypot(...n) || 1;
			m.vert(at[0], at[1], at[2], n[0] / k, n[1] / k, n[2] / k, q.a, q.b);
		}
	}
	for (let j = 0; j < profile.length - 1; j++) {
		for (let i = 0; i < pts.length; i++) {
			const k = (i + 1) % pts.length;
			m.quad(start[j] + i, start[j] + k, start[j + 1] + k, start[j + 1] + i);
		}
	}
}

// a flat face inside an outline, with holes
function face(m, pts, holes, h, inset, put, n) {
	const move = (list, by) => list.map(q => new THREE.Vector2(q.a - q.na * by, q.b - q.nb * by));
	const clean = (list) => list.filter((v, i) => v.distanceTo(list[(i + 1) % list.length]) > 1e-6);
	const rim = clean(move(pts, inset));
	const cut = holes.map(o => clean(move(o, 0)));
	const tris = THREE.ShapeUtils.triangulateShape(rim, cut);
	const all = [rim, ...cut].flat();
	const from = m.p.length / 3;
	for (const v of all) m.vert(...put(v.x, v.y, h), ...n, v.x, v.y);
	for (const t of tris) m.tri(from + t[0], from + t[1], from + t[2]);
}

// a quarter round from facing up to facing out, and one from out to down
const roundTop = (r, h, steps = 5) => Array.from({ length: steps + 1 }, (_, i) => {
	const t = (1 - i / steps) * Math.PI / 2;
	return { in: r * (1 - Math.cos(t)), h: h - r + r * Math.sin(t), out: Math.cos(t), up: Math.sin(t) };
});
const roundFoot = (rh, rv, h, steps = 8) => Array.from({ length: steps + 1 }, (_, i) => {
	const t = (i / steps) * Math.PI / 2;
	return { in: rh * (1 - Math.cos(t)), h: h + rv - rv * Math.sin(t), out: Math.cos(t) / rh, up: -Math.sin(t) / rv };
});

const flat = (dz = 0, dx = 0) => (a, b, h) => [a + dx, h, b + dz];
const up3 = (a, b, h) => [a, h, b];

// the rows of keys: what is on each, and how wide
const u = 1.62;
const letters = (s) => [...s].map(c => ({ w: u, big: c }));
export const ROWS = [
	[{ w: 2.9, low: 'esc', side: 'l' }, ...Array.from({ length: 12 }, (_, i) => ({ w: u, low: 'F' + (i + 1), side: 'c' })), { w: u }],
	[...['~`', '!1', '@2', '#3', '$4', '%5', '^6', '&7', '*8', '(9', ')0', '_-', '+='].map(s => ({ w: u, two: s })), { w: 2.9, low: 'delete', side: 'r' }],
	[{ w: 2.9, low: 'tab', side: 'l' }, ...letters('QWERTYUIOP'), ...['{[', '}]', '|\\'].map(s => ({ w: u, two: s }))],
	[{ w: 3.4, low: 'caps lock', side: 'l' }, ...letters('ASDFGHJKL'), ...[':;', '"\''].map(s => ({ w: u, two: s })), { w: 3.02, low: 'return', side: 'r' }],
	[{ w: 4.35, low: 'shift', side: 'l' }, ...letters('ZXCVBNM'), ...['<,', '>.', '?/'].map(s => ({ w: u, two: s })), { w: 3.97, low: 'shift', side: 'r' }],
	[{ w: u, low: 'fn', side: 'l' }, { w: u, low: 'ctrl', side: 'l' }, { w: u, low: 'alt', side: 'l' }, { w: 2.1, low: 'meta', side: 'l' }, { w: 9.54 },
		{ w: 2.1, low: 'meta', side: 'r' }, { w: u, low: 'alt', side: 'r' }, { w: u, arrow: 'left', half: 1 }, { w: u, arrow: 'updown', half: 2 }, { w: u, arrow: 'right', half: 1 }]
];

export function keyList() {
	const K = L.keys, list = [];
	const deep = (K.d - 5 * K.gap) / 6;
	ROWS.forEach((row, j) => {
		let x = -K.w / 2;
		const z = -K.d / 2 + j * (deep + K.gap) + deep / 2;
		for (const k of row) {
			const at = { ...k, x: x + k.w / 2, z, d: deep };
			const low = (deep - 0.06) / 2;
			if (k.half === 1) list.push({ ...at, z: z + deep / 2 - low / 2, d: low });
			else if (k.half === 2) list.push({ ...at, arrow: 'up', z: z - deep / 2 + low / 2, d: low }, { ...at, arrow: 'down', z: z + deep / 2 - low / 2, d: low });
			else list.push(at);
			x += k.w + K.gap;
		}
	});
	return list;
}

// what is printed on the keys, as one picture the size of the keyboard
export function legends(perCm = 150) {
	const K = L.keys, c = document.createElement('canvas');
	c.width = Math.round(K.w * perCm); c.height = Math.round(K.d * perCm);
	const g = c.getContext('2d');
	g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
	g.scale(perCm, perCm); g.translate(K.w / 2, K.d / 2);
	g.fillStyle = '#fff'; g.strokeStyle = '#fff';
	const type = (size, weight = 400) => { g.font = `${weight} ${size}px "Segoe UI", sans-serif`; };
	for (const k of keyList()) {
		const { x, z, w, d } = k;
		g.textBaseline = 'middle'; g.textAlign = 'center';
		if (k.big) { type(0.6); g.fillText(k.big, x, z + 0.02); }
		if (k.two) { type(0.46); g.fillText(k.two[0], x, z - 0.32); g.fillText(k.two[1], x, z + 0.34); }
		if (k.low) {
			type(k.low[0] === 'F' ? 0.27 : 0.31);
			g.textBaseline = 'alphabetic';
			g.textAlign = k.side === 'l' ? 'left' : k.side === 'r' ? 'right' : 'center';
			g.fillText(k.low, k.side === 'l' ? x - w / 2 + 0.2 : k.side === 'r' ? x + w / 2 - 0.2 : x, z + d / 2 - 0.24);
		}
		if (k.arrow) {
			const s = 0.13, [dx, dz] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k.arrow];
			g.beginPath(); g.moveTo(x + dx * s, z + dz * s); g.lineTo(x - dx * s + dz * s, z - dz * s + dx * s); g.lineTo(x - dx * s - dz * s, z - dz * s - dx * s); g.fill();
		}
		if (k.low === 'caps lock') { g.beginPath(); g.arc(x - w / 2 + 0.28, z - d / 2 + 0.3, 0.05, 0, 7); g.fill(); }
	}
	return c;
}

export function buildLaptop(open = 110 * Math.PI / 180) {
	const { w, d, top, foot, r } = L, K = L.keys, P = L.pad;
	const parts = {};

	// ---- the base: one piece of metal, its top edge just broken, its foot round
	const rim = outline(w / 2, d / 2, r, 14);
	const body = new Mesh();
	const edge = 0.07;
	wall(body, rim, [...roundTop(edge, top), ...roundFoot(0.8, 0.62, foot)], flat(), up3);
	const well = outline(K.w / 2 + 0.16, K.d / 2 + 0.16, 0.42, 8).map(q => ({ ...q, b: q.b + K.z }));
	const hole = outline(P.w / 2, P.d / 2, P.r, 8).map(q => ({ ...q, b: q.b + P.z }));
	face(body, rim, [well, hole], top, edge, flat(), [0, 1, 0]);
	// the trackpad, a hair lower than the metal round it, in the same metal
	const pad = outline(P.w / 2 - 0.035, P.d / 2 - 0.035, P.r - 0.03, 8).map(q => ({ ...q, b: q.b + P.z }));
	face(body, pad, [], top - 0.012, 0, flat(), [0, 1, 0]);
	parts.body = body.geometry();

	// ---- what is black: the well the keys stand in, the slot round the
	// trackpad, the hinge, and under the base
	const dark = new Mesh();
	wall(dark, well, [{ in: 0, h: top, out: -1, up: 0 }, { in: 0, h: top - K.deep, out: -1, up: 0 }], flat(), up3);
	face(dark, well, [], top - K.deep, 0, flat(), [0, 1, 0]);
	face(dark, hole, [], top - 0.09, 0, flat(), [0, 1, 0]);
	face(dark, rim, [], foot + 0.002, 0.78, flat(), [0, -1, 0]);
	const hr = 0.36, hw = 13.6;
	for (let i = 0; i <= 20; i++) {
		const t = (i / 20) * Math.PI * 2, y = Math.sin(t), z = Math.cos(t);
		dark.vert(-hw, top - 0.02 + y * hr, L.hingeZ + z * hr, 0, y, z); dark.vert(hw, top - 0.02 + y * hr, L.hingeZ + z * hr, 0, y, z);
		if (i) { const e = dark.p.length / 3; dark.quad(e - 4, e - 3, e - 1, e - 2); }
	}
	parts.dark = dark.geometry();

	// ---- the keys
	const keys = new Mesh();
	for (const k of keyList()) {
		const o = outline(k.w / 2, k.d / 2, 0.2, 5);
		const put = (a, b, h) => [a + k.x + K.x, h, b + k.z + K.z];
		const h = top - 0.005;
		wall(keys, o, [...roundTop(0.055, h, 3), { in: -0.02, h: top - K.deep, out: 1, up: 0.1 }], put, up3);
		face(keys, o, [], h, 0.055, put, [0, 1, 0]);
	}
	parts.keys = keys.geometry();

	// ---- the lid, turned about the hinge: along it (v) and out of its front (n)
	const O = new THREE.Vector3(0, top + 0.02, L.hingeZ);
	const V = new THREE.Vector3(0, Math.sin(open), Math.cos(open));
	const N = new THREE.Vector3(0, -Math.cos(open), Math.sin(open));
	const at = (a, b, n) => [a, O.y + V.y * b + N.y * n, O.z + V.z * b + N.z * n];
	const way = (a, b, n) => [a, V.y * b + N.y * n, V.z * b + N.z * n];
	const mid = L.lidH / 2 + 0.06;
	const lidRim = outline(w / 2, L.lidH / 2, [r, r, 0.55, 0.55], 14).map(q => ({ ...q, b: q.b + mid }));
	const shell = new Mesh();
	wall(shell, lidRim, [...roundTop(0.05, 0, 4), { in: 0, h: -0.2, out: 1, up: 0 }, ...roundFoot(0.22, 0.22, -L.lidT, 6)], at, way);
	face(shell, lidRim, [], -L.lidT, 0.22, at, way(0, 0, -1));
	parts.shell = shell.geometry();
	// the seal round the glass, and the glass: its own (x, v) goes along, so the
	// picture is laid on it when it is drawn
	const seal = new Mesh();
	face(seal, lidRim, [], -0.004, 0.05, at, way(0, 0, 1));
	parts.seal = seal.geometry();
	const glass = new Mesh();
	face(glass, lidRim, [], 0.012, 0.13, at, way(0, 0, 1));
	parts.glass = glass.geometry();

	// ---- the sockets on its right side, and the dip for a thumb in front
	const holes = new Mesh();
	const side = (z, long, high, rr) => {
		const o = outline(long / 2, high / 2, rr, 6);
		face(holes, o, [], 0, 0, (a, b) => [w / 2 + 0.004, top - 0.52 + b, a + z], [1, 0, 0]);
	};
	side(-8.6, 0.36, 0.36, 0.179); side(-6.9, 0.92, 0.3, 0.148); side(-5.2, 0.92, 0.3, 0.148); side(-2.9, 1.5, 0.46, 0.1);
	parts.holes = holes.geometry();
	const dip = new Mesh();
	const o = outline(2.7, 0.16, [0.02, 0.02, 0.15, 0.15], 6);
	face(dip, o, [], 0, 0, (a, b) => [a, top - 0.2 + b, d / 2 + 0.004], [0, 0.2, 0.98]);
	parts.dip = dip.geometry();

	return { parts, lid: { O, V, N } };
}
