// What the three laptop looks are made of. Colours of things and lights are linear; lin() takes the usual 0 to 255.
//   far, views   how far away the camera stands (cm), and from which sides it looks: az round the laptop, el up, roll tilted (degrees)
//   ink, back    the writing, and roughly what it stands on; card: a slip under the notes, so that they can be read over anything
const lin = (r, g, b) => [r, g, b].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const glsl = (c) => `vec3(${c.map(x => x.toFixed(5)).join(', ')})`;

export const STYLES = {
	desk: {
		open: 110, far: 120, lens: 0.32, ink: '#2b221c', back: '#d9c7b4', card: ['rgba(250,244,236,.94)', 'rgba(80,60,40,.10)'],
		views: [{ az: 24, el: 19, roll: -4.5 }, { az: -24, el: 13, roll: 3.5 }, { az: 24, el: 12, roll: -3 }, { az: -24, el: 24, roll: 4 }, { az: 24, el: 31, roll: -4.5 }, { az: -24, el: 8, roll: 3 }], slide: 1.6,
		bright: 1.0, glare: 0.55, screenLight: 0.5,
		metal: { alb: [0.078, 0.074, 0.077], rough: 0.42, gain: 0.40 },
		keys: { alb: [0.020, 0.019, 0.021], alb2: [0.62, 0.62, 0.64], rough: 0.5, gain: 0 },
		table: { x: [-140, 140], z: [-34, 90], alb: [0.81, 0.70, 0.60], rough: 0.5 },
		key: { dir: [-0.55, 0.8, -0.35], size: [0.42, 0.42], col: [0.60, 0.575, 0.54] },
		dome: (d) => { const k = 0.32 + 0.16 * d.y - 0.10 * d.x; return [k * 1.0, k * 0.985, k * 0.96]; },
		bounce: [0.30, 0.26, 0.21],
		env: { sky: lin(205, 188, 168), horizon: lin(176, 155, 130), ground: lin(196, 178, 158), boxes: [{ dir: [-0.6, 0.75, -0.3], half: [0.5, 0.4], col: [1.6, 1.5, 1.35] }] },
		wall: `float up = smoothstep(-.35, .30, d.y), side = smoothstep(-.9, .2, d.x); vec3 c = mix(${glsl(lin(152, 134, 114))}, ${glsl(lin(192, 170, 146))}, up * .8 + side * .2);`,
		grade: { expo: 1, glow: 0.02, haze: 0.02, grain: 0.010, vig: 0.10 }, shutter: 0.5
	},
	studio: {
		open: 91.5, far: 210, lens: 0, level: true, scale: 0.86, ink: '#26282b', back: '#e4e4e2',
		views: [{ az: 0, el: -2.4 }], slide: 0,
		bright: 0.98, glare: 0.25, screenLight: 0.3,
		metal: { alb: [0.80, 0.80, 0.80], rough: 0.36, gain: 0.25 },
		keys: { alb: [0.012, 0.012, 0.013], alb2: [0.5, 0.5, 0.5], rough: 0.5, gain: 0 },
		table: { x: [-400, 400], z: [-250, 280], alb: lin(240, 240, 238), rough: 0.0 },
		key: { dir: [0.0, 1.0, 0.25], size: [0.7, 0.5], col: [0.34, 0.34, 0.34] },
		dome: () => [0.575, 0.575, 0.572],
		bounce: [0.35, 0.35, 0.35],
		env: { sky: [0.95, 0.95, 0.95], horizon: [0.62, 0.62, 0.62], ground: [0.72, 0.72, 0.72], boxes: [{ dir: [0, 0.7, 0.7], half: [0.9, 0.25], col: [0.9, 0.9, 0.9] }] },
		wall: `vec3 c = mix(${glsl(lin(230, 230, 228))}, ${glsl(lin(223, 223, 221))}, smoothstep(-.02, .16, d.y));`,
		grade: { expo: 1, glow: 0, haze: 0, grain: 0.004, vig: 0.0 }, shutter: 0.5
	},
	night: {
		open: 98, far: 61, lens: 0.40, hand: 1, ink: '#ffffff', back: '#1a1412', card: ['rgba(17,13,14,.80)', 'rgba(255,255,255,.16)'],
		views: [{ az: -17.9, el: -1.5, roll: 0.8 }], slide: 0,
		bright: 1.4, glare: 0.4, screenLight: 2.2, screenShadow: true,
		metal: { alb: [0.62, 0.61, 0.60], rough: 0.40, gain: 0.35 },
		keys: { alb: [0.016, 0.016, 0.017], alb2: [0.55, 0.55, 0.55], rough: 0.5, gain: 0.10 },
		table: { x: [-160, 160], z: [-60, 34], alb: [0.030, 0.022, 0.019], rough: 0.35, mirror: true, gain: 3.0, dull: 5 },
		key: { dir: [-0.9, 0.5, 0.2], size: [0.4, 0.4], col: [0.010, 0.007, 0.014] },
		dome: () => [0.016, 0.0115, 0.0105],
		bounce: [0.004, 0.003, 0.003],
		env: { sky: [0.030, 0.022, 0.020], horizon: [0.022, 0.016, 0.016], ground: [0.010, 0.008, 0.008], boxes: [] },
		wall: `float up = smoothstep(-.25, .45, d.y); vec3 c = mix(vec3(.013, .0085, .008), vec3(.030, .0185, .0155), up); c += vec3(.010, .004, .022) * smoothstep(-.35, -.75, d.x);`,
		grade: { expo: 1.0, glow: 0.05, haze: 0.07, grain: 0.030, vig: 0.25, lift: 0.004 }, shutter: 0.8
	}
};
