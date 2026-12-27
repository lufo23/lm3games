// Los lugares famosos de Lima, modelados a nuestro estilo: Miraflores, Gamarra, Barranco y el Cerro San Cristóbal.
import * as THREE from 'three';
import { Builder, rng } from './builder';
import { palm } from './house';
import { BAJADA, bajadaY, CERRO, cerroH, cerroP, cerroR, OVALO } from './grid';
import { puesto, type Sign } from './lima';

const PI = Math.PI;

// ---------- Gente, gatos y faroles ----------
const ROPA = ['#ff2e88', '#ffd23f', '#35d6ff', '#7ae04b', '#ff7a2b', '#ffffff', '#2f5fb8', '#8d5bc1'], PIEL = ['#c98a5e', '#a86d45', '#e0a77c', '#8a5535'];
/** Persona quieta y barata: para armar gentío sin cargar el celular. */
export function gente(b: Builder, x: number, z: number, ry: number, i: number) {
  b.at(x, z, ry, () => {
    const c = ROPA[(i * 5) % 8], s = PIEL[i % 4], h = 0.94 + ((i * 7) % 5) * 0.03, J = ['#27424f', '#3b3f8f', '#2b2b30'][i % 3], S = 8;
    for (const k of [-0.095, 0.095]) { b.cyl(0.092, 0.062, 0.8 * h, k, 0.05, k * 0.4, J, { seg: S }); b.ball(0.08, k, 0.05, 0.05 + k * 0.4, i % 2 ? '#f2f2f2' : '#2a1d17', { seg: 7, s: [0.85, 0.7, 1.55] }); }
    b.cyl(0.21, 0.165, 0.46 * h, 0, 0.8 * h, 0, c, { seg: 10 }); b.ball(0.212, 0, 1.26 * h, 0, c, { seg: 10, s: [1, 0.5, 0.72] }); b.cyl(0.05, 0.06, 0.14, 0, 1.32 * h, 0, s, { seg: 7 });
    for (const k of [-0.25, 0.25]) { const f = i % 3 ? 0 : -0.6; b.cyl(0.062, 0.055, 0.28, k, 1.0 * h, 0, c, { seg: 7, rx: f, rz: k * 0.5 }); b.cyl(0.042, 0.036, 0.3, k * 1.1, 0.78 * h, f ? 0.16 : 0.02, s, { seg: 7, rx: f * 1.5 }); }
    b.ball(0.142, 0, 1.55 * h, 0, s, { seg: 10, s: [0.95, 1.12, 1] }); b.ball(0.158, 0, 1.6 * h, -0.025, i % 4 === 3 ? '#d8d8d8' : '#1f1612', { seg: 9, s: [0.98, 0.95, 0.96] }); if (i % 5 === 1) b.cyl(0.16, 0.165, 0.08, 0, 1.68 * h, 0, ROPA[(i + 3) % 8], { seg: 10 });
    if (i % 3 === 0) b.box(0.34, 0.4, 0.2, 0.36, 0.3, 0.05, ROPA[(i * 3 + 2) % 8]); b.block(0.5, 1.7, 0.4, 0, 0, 0, false);
  });
}
function maniqui(b: Builder, x: number, z: number, i: number) { b.cyl(0.16, 0.18, 0.05, x, 0, z, '#2b2b30', { seg: 8 }); for (const k of [-0.09, 0.09]) b.box(0.15, 0.8, 0.17, x + k, 0.1, z, ['#2f5fb8', '#20386b', '#6f97cf'][i % 3]); b.box(0.36, 0.5, 0.2, x, 0.9, z, ROPA[(i * 3) % 8], { r: 0.06 }); }
function gato(b: Builder, x: number, z: number, ry: number, c: string) { b.at(x, z, ry, () => { b.ball(0.17, 0, 0.17, 0, c, { seg: 8, s: [0.8, 0.95, 1.2] }); b.ball(0.11, 0, 0.38, 0.14, c, { seg: 8 }); for (const k of [-0.06, 0.06]) b.cyl(0, 0.045, 0.09, k, 0.45, 0.13, c, { seg: 4 }); b.cyl(0.025, 0.03, 0.36, 0.05, 0.14, -0.24, c, { seg: 5, rx: -0.5 }); }); }
/** Farol de globos blancos, como los de la Bajada de los Baños. */
function farol(b: Builder, x: number, z: number, y = 0) { b.cyl(0.05, 0.1, 2.7, x, y, z, '#1f4a44', { seg: 7 }); b.box(0.9, 0.06, 0.06, x, y + 2.35, z, '#1f4a44'); for (const [k, h] of [[-0.42, 2.55], [0.42, 2.55], [0, 2.9]]) b.ball(0.19, x + k, y + h, z, '#fff6da', { mat: 'glow', seg: 9 }); }
const flores = (b: Builder, x: number, z: number, w: number, d: number, c: string, n: number, r: () => number) => { b.box(w, 0.14, d, x, 0, z, '#4c7a35', { r: 0.06 }); const q = Math.round(w / 0.42), m = Math.round(d / 0.42); for (let i = 0; i < q; i++) for (let k = 0; k < m; k++) if (r() < n / 38) b.ball(0.15 + r() * 0.06, x - w / 2 + (i + 0.35 + r() * 0.3) * (w / q), 0.2, z - d / 2 + (k + 0.35 + r() * 0.3) * (d / m), (i + k) % 7 ? c : '#ffe27a', { seg: 4 }); };
/** Arco de medio punto pegado a una fachada que mira a +z. */
function arco(b: Builder, w: number, h: number, x: number, y: number, z: number, c: string, mat: 'matte' | 'glow' | 'gloss' = 'matte') { b.box(w, h - w / 2, 0.12, x, y, z, c, { mat }); b.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.12, 14, 1, false, -PI / 2, PI).rotateX(-PI / 2), c, x, y + h - w / 2, z, { mat }); }

// ---------- Miraflores ----------
/** Iglesia de piedra con dos torres, frente al parque. El frente mira a +z. */
export function iglesia(b: Builder) {
  const C = '#b7a893', W = '#d6cbb8', D = '#4a3a2c'; b.box(12.6, 8.4, 9.5, 0, 0, -0.6, '#d8bd8c', { solid: true }); b.gable(9.5, 2.2, 12.8, 0, 8.4, -0.6, '#a8573f', '#d8bd8c');
  b.box(13.4, 9.2, 1.4, 0, 0, 4.2, C); b.box(13.8, 0.35, 1.8, 0, 4.7, 4.2, W); b.box(13.8, 0.35, 1.8, 0, 9.2, 4.2, W); arco(b, 2.6, 4.2, 0, 0, 4.95, W); arco(b, 2, 3.7, 0, 0, 5.03, D); arco(b, 2.2, 2.9, 0, 5.4, 4.95, '#2f4a63', 'gloss'); b.gable(5, 1.8, 1.5, 0, 9.5, 4.2, W, C);
  for (const k of [-1, 1]) {
    const x = k * 5; b.box(3.8, 10, 3.8, x, 0, 3.8, C, { solid: true }); arco(b, 1.3, 2.6, x, 0.4, 5.75, D); arco(b, 1.1, 2.2, x, 5.6, 5.75, '#2f4a63', 'gloss'); for (const e of [-1.7, 1.7]) b.box(0.3, 9.4, 0.3, x + e, 0, 5.72, W);
    let y = 10; for (const [w, h] of [[3.5, 3.2], [2.9, 2.7]]) { b.box(w + 0.7, 0.35, w + 0.7, x, y, 3.8, W); y += 0.35; b.box(w - 0.5, h, w - 0.5, x, y, 3.8, C); for (let q = 0; q < 4; q++) b.at(x, 3.8, (q * PI) / 2, () => { arco(b, w * 0.42, h * 0.8, 0, y + 0.2, w / 2 - 0.22, D); for (const e of [-1, 1]) b.cyl(0.16, 0.18, h, (e * w) / 2 - e * 0.16, y, w / 2 - 0.16, W, { seg: 7 }); }); y += h; }
    b.box(3, 0.3, 3, x, y, 3.8, W); b.ball(1.15, x, y + 0.3, 3.8, C, { seg: 12, s: [1, 1.1, 1] }); b.cyl(0.25, 0.35, 0.9, x, y + 1.4, 3.8, W, { seg: 7 }); b.box(0.09, 1.1, 0.09, x, y + 2.2, 3.8, '#d8a93a'); b.box(0.6, 0.09, 0.09, x, y + 2.85, 3.8, '#d8a93a');
  }
  b.box(14, 0.2, 2.4, 0, 0, 6.2, '#cfc6b4');
}
/** Palacio municipal color crema, con arcos iluminados. */
export function municipal(b: Builder) {
  const C = '#eedfb8', W = '#fffaf0', F = 5.5; b.box(17, 11, 11, 0, 0, 0, C, { solid: true }); for (const y of [4, 7.4, 11]) b.box(17.5, 0.35, 11.5, 0, y, 0, W); b.box(17.1, 0.8, 11.1, 0, 0, 0, '#a89878');
  for (let i = -2; i <= 2; i++) { arco(b, 1.3, 2.4, i * 2, 8, F + 0.05, ['#ff5a4a', '#fff0c4', '#fff0c4', '#fff0c4', '#5a8bff'][i + 2], 'glow'); arco(b, 1.5, 3, i * 2.1, 0.2, F + 0.05, '#4a3a2c'); arco(b, 1.2, 2.3, i * 2.1, 4.6, F + 0.05, '#4a3a2c'); }
  for (const x of [-6.8, 6.8]) for (const y of [1, 5, 8.3]) { b.box(1.5, 1.9, 0.1, x, y, F + 0.05, W); b.box(1.1, 1.5, 0.1, x, y + 0.2, F + 0.1, '#2f4a63', { mat: 'gloss' }); }
  b.box(11, 0.22, 1.2, 0, 4.2, F + 0.6, W); for (let i = 0; i <= 14; i++) b.box(0.08, 0.8, 0.08, -5.4 + i * 0.771, 4.4, F + 1.1, '#3b3a40'); b.box(11, 0.1, 0.12, 0, 5.2, F + 1.1, '#3b3a40');
  for (const k of [-1, 0, 1]) { b.cyl(0.04, 0.05, 2.6, k * 3, 11.3, F - 0.4, '#e2e5ea', { seg: 6 }); for (let i = 0; i < 3; i++) b.box(0.45, 0.85, 0.04, k * 3 + 0.25 + i * 0.45, 13, F - 0.4, k ? (i === 1 ? '#ffffff' : '#d3122a') : '#1f8a4c'); }
}
/** El Parque Kennedy: iglesia y municipalidad a un lado; flores, pintores y gatos al otro. */
export function parqueKennedy(b: Builder, sign: Sign, tree: (x: number, z: number, k?: number, s?: number) => void, bench: (b: Builder) => void, chicken: (b: Builder) => void) {
  const r = rng(1821); b.floor(46, 46, 0, 0.008, 0, '#6fb84c', { mat: 'grass', tex: 6 }); const P = (w: number, d: number, x: number, z: number, ry = 0) => b.at(x, z, ry, () => b.floor(w, d, 0, 0.02, 0, '#c9a594', { mat: 'tile', tex: 1.6 }));
  P(4, 46, -7.4, 0); P(33, 3.4, 9, 0); P(3.4, 46, 0, 0); P(3, 30, 13, 12, PI / 4); P(3, 30, 13, -12, -PI / 4);
  b.at(-16.6, -12, PI / 2, () => iglesia(b)); b.at(-17, 9, PI / 2, () => municipal(b));
  // Fuente con el monumento al pollo a la brasa
  const ring = new THREE.RingGeometry(3.6, 6.4, 36); ring.rotateX(-PI / 2); b.add(ring, '#c9a594', 6, 0.026, 0, { mat: 'tile', tex: 1.6 });
  b.cyl(3.4, 3.6, 0.5, 6, 0, 0, '#efe6d6', { seg: 28, solid: true, cam: false }); b.cyl(3.15, 3.15, 0.04, 6, 0.44, 0, '#3db7dd', { mat: 'pool', seg: 28 }); b.cyl(0.3, 0.5, 1.8, 6, 0.3, 0, '#efe6d6'); b.cyl(1.5, 0.4, 0.35, 6, 1.6, 0, '#efe6d6', { seg: 20 }); b.at(6, 0, 0.7, () => chicken(b), 1.95);
  // Jardines de flores en manchas
  for (const [x, z, w, d, c, n] of [[4.5, 11, 4.5, 3, '#ff7a1f', 34], [17, 8, 5, 3, '#e8262e', 34], [9, 18.5, 6, 2.6, '#ff8fc7', 34], [4.5, -10, 4.5, 3, '#e8262e', 34], [17, -8, 5, 3, '#ff7a1f', 34], [9.5, -19, 6, 2.6, '#ffd23f', 30], [-3.7, 15, 2.6, 7, '#ff7a1f', 34], [-3.7, -14, 2.6, 7, '#ff8fc7', 34]] as const) flores(b, x, z, w, d, c, n, r);
  for (const [x, z, k, s] of [[8, 7.4, 0, 1.5], [18.5, 16, 0, 1.5], [15.5, 3.6, 1, 1.3], [8, -7.4, 0, 1.5], [18.5, -17.5, 0, 1.5], [15.5, -3.6, 1, 1.3], [3.4, 19, 0, 1.3], [3.4, -19.5, 0, 1.4], [20.5, 11.5, 1, 1.2], [20.5, -11.5, 0, 1.3]] as const) tree(x, z, k, s);
  for (const z of [-20, 20]) b.at(-4, z, z, () => palm(b, 9)); for (const [x, z] of [[11.4, 5.2], [11.4, -5.2]]) b.at(x, z, 1, () => palm(b, 8));
  // Los pintores y sus cuadros en el paseo
  for (let i = 0; i < 5; i++) { const z = -9 + i * 4.4 + (i > 1 ? 3 : 0); for (const k of [-0.35, 0.35]) b.box(0.06, 1.7, 0.06, -4.7, 0, z + k, '#8a5a35'); b.box(0.07, 0.9, 1.1, -4.78, 0.7, z, '#f7f2e6'); b.box(0.08, 0.4, 0.94, -4.8, 0.76, z, ['#2f7fd1', '#1f8a4c', '#ff7a2b', '#8d5bc1', '#d8433a'][i]); b.box(0.08, 0.34, 0.94, -4.8, 1.17, z, ['#ffd98a', '#8fd0e0', '#ffd23f', '#ffb3d4', '#f3dca6'][i]); b.block(0.3, 1.6, 1.1, -4.78, 0, z, false); if (i % 2) gente(b, -3.9, z + 0.9, -PI / 2, i + 3); }
  for (const [x, z, a] of [[-5, -4.2, -PI / 2], [-5, 4.6, -PI / 2], [10.8, 1.9, PI], [10.8, -1.9, 0], [14.2, 14.4, -2.3], [14.2, -14.4, -0.8]] as const) b.at(x, z, a, () => bench(b));
  // Los gatos, dueños verdaderos del parque
  const G = ['#e9a13b', '#2b2b30', '#f4f1ea', '#8a8580', '#c9803a']; for (const [i, [x, z]] of ([[10.6, 3.1], [2.6, 7.6], [16.3, 12], [13, -10.6], [2.4, -6.4], [19, -5.4], [7, 15.4], [-5.8, 1.6], [12.4, 19.6]] as const).entries()) gato(b, x, z, i * 2.1, G[i % 5]);
  for (const z of [-3, 3]) farol(b, 21.6, z); farol(b, -9.8, -1.8);
  sign('PARQUE KENNEDY', '#1f4a3a', '#ffe7a0', 5.4, 1, 21.9, 1.5, 6.6, PI / 2, 'Prohibido molestar a los gatos'); for (const z of [4.6, 8.6]) b.box(0.12, 2, 0.12, 21.8, 0, z, '#1f4a3a');
}
/** La isla del óvalo: palmeras, flores y un gato de bronce. */
export function ovalo(b: Builder, sign: Sign) {
  const { x, z, isle } = OVALO, r = rng(33); b.cyl(isle, isle + 0.06, 0.16, x, -0.12, z, '#ffd23f', { seg: 36 }); b.cyl(isle - 0.28, isle - 0.28, 0.02, x, 0.04, z, '#6fb84c', { seg: 32 });
  for (let i = 0; i < 120; i++) { const a = r() * 6.28, d = 1.7 + r() * 2.2; b.ball(0.15 + r() * 0.07, x + Math.cos(a) * d, 0.2, z + Math.sin(a) * d, i % 3 ? '#ff6a1f' : i % 2 ? '#f4f1ea' : '#e8262e', { seg: 4 }); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.at(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, a, () => palm(b, 7.5 + i * 0.7)); } b.cyl(0.85, 1.05, 1.1, x, 0, z, '#d6cbb8', { seg: 10, solid: true, cam: false });
  b.at(x, z, PI * 0.75, () => { const B = '#a8782f', o = { mat: 'gloss' as const }; b.ball(0.7, 0, 0.62, 0, B, { ...o, s: [0.85, 1, 1.2] }); b.ball(0.46, 0, 1.5, 0.5, B, o); for (const k of [-0.25, 0.25]) { b.cyl(0, 0.17, 0.36, k, 1.82, 0.48, B, { ...o, seg: 4 }); b.box(0.2, 0.5, 0.24, k, 0, 0.72, B, { r: 0.05 }); b.ball(0.06, k * 0.7, 1.56, 0.93, '#d6ff3f', { mat: 'glow', seg: 6 }); } b.cyl(0.08, 0.1, 1.3, 0.2, 0.5, -0.9, B, { ...o, rx: -0.4 }); }, 1.1);
  for (const [t, a] of [['ÓVALO DE MIRAFLORES', 0], ['ÓVALO DE MIRAFLORES', PI]] as const) sign(t, '#1f4a3a', '#ffffff', 2.6, 0.42, x + Math.sin(a) * 1.1, 0.72, z + Math.cos(a) * 1.1, a);
}
/** Edificio gris de concreto con costillas que se abren al llegar al piso. */
export function torreGris(b: Builder, w: number, h: number, d: number) {
  const C = '#9a9184'; b.box(w - 1, h, d - 1, 0, 0, 0, '#3a4750', { solid: true, mat: 'gloss' }); b.block(w + 0.6, 4, d + 0.6, 0, 0, 0); for (let y = 5; y < h; y += 3) b.box(w - 0.7, 0.9, d - 0.7, 0, y, 0, '#7f776b');
  for (let q = 0; q < 4; q++) b.at(0, 0, (q * PI) / 2, () => { const W = q % 2 ? d : w, D = q % 2 ? w : d, n = 6; for (let i = 0; i <= n; i++) { const x = -W / 2 + 0.35 + (i * (W - 0.7)) / n; b.box(0.55, h - 4, 0.9, x, 4, D / 2 - 0.35, C); b.box(0.6, 4.4, 0.7, x, 0, D / 2 + 0.1, C, { rx: -0.2 }); } b.box(W - 1, 2.4, 0.1, 0, 0.3, D / 2 - 0.2, '#ffe9c8', { mat: 'shop' }); });
  b.box(w + 0.2, 1.2, d + 0.2, 0, h, 0, C); b.box(w * 0.5, 2.4, d * 0.5, 0, h + 1.2, 0, '#7f776b');
}

// ---------- Gamarra ----------
/** Cruza la manzana a pie: galerías a los dos lados, puestos al medio y banderines encima. */
export function jiron(b: Builder, cx: number, cz: number, sign: Sign, seed: number) {
  b.floor(9.4, 52, cx, 0.012, cz, '#b9aea0', { mat: 'tile', tex: 1.4 }); b.floor(3.2, 52, cx, 0.016, cz, '#8f8a86', { mat: 'tile', tex: 1.4 });
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; puesto(b, cx + s * 2.75, cz - 18 + i * 7.2, (s * -PI) / 2, i + seed); gente(b, cx + s * 2.7, cz - 15.6 + i * 7.2, i * 1.7, i + seed * 3); gente(b, cx - s * 2.9, cz - 16.6 + i * 7.2, i * 2.3, i * 3 + seed); maniqui(b, cx - s * 3.7, cz - 19.4 + i * 7.2, i + seed); maniqui(b, cx - s * 3.7, cz - 18.7 + i * 7.2, i + seed + 1); }
  for (let k = 0; k < 6; k++) { const z = cz - 20 + k * 8, y = 6.4 + (k % 2) * 0.7; b.box(9.2, 0.03, 0.03, cx, y + 0.55, z, '#222'); for (let i = 0; i < 9; i++) b.box(0.6, 0.55, 0.03, cx - 4.1 + i * 1.02, y, z, ROPA[(i + k * 2) % 7]); }
  for (const s of [1, -1]) { for (const x of [-4.5, 4.5]) b.box(0.3, 4.6, 0.3, cx + x, 0, cz + s * 21.6, '#1f8a4c', { solid: true, cam: false }); b.box(9.6, 1.15, 0.2, cx, 4.1, cz + s * 21.6, '#1f8a4c'); sign('JIRÓN GAMARRA', '#1f8a4c', '#ffffff', 9, 1, cx, 4.68, cz + s * 21.72, s > 0 ? 0 : PI, 'Entras por medias, sales con maleta'); }
}
/** Alrededores de la estación: tótems verdes, rejas y ambulantes debajo del cartel que los prohíbe. */
export function estacionGamarra(b: Builder, x: number, cz: number, sign: Sign) {
  for (const s of [-1, 1]) {
    const px = x + s * 9.6; b.box(0.5, 4.4, 1.2, px, 0, cz + s * 15, '#1f8a4c', { solid: true, cam: false }); b.box(0.52, 1, 1.22, px, 3.4, cz + s * 15, '#ffffff'); sign('LÍNEA 1 Y MEDIA', '#1f8a4c', '#ffffff', 1.1, 0.4, px - s * 0.3, 2.6, cz + s * 15, (-s * PI) / 2);
    for (const t of [-3, 3]) b.box(0.08, 2.9, 0.08, px, 0, cz + s * 4 + t * 0.6, '#6d747b'); sign('PROHIBIDA LA VENTA AMBULATORIA', '#2f5fb8', '#ffd23f', 3.9, 1.1, px - s * 0.06, 2.4, cz + s * 4, (-s * PI) / 2, 'Excepto Doña Rosa'); b.box(0.06, 1.2, 4, px, 1.8, cz + s * 4, '#20386b');
    for (let i = 0; i < 3; i++) { puesto(b, px + s * 0.7, cz + s * 4 - 3 + i * 3, (-s * PI) / 2, i + (s > 0 ? 3 : 0)); gente(b, px - s * 0.7, cz + s * 4 - 1.7 + i * 3, i * 2, i * 3 + s + 1); }
    for (let i = 0; i < 4; i++) { const z = cz - s * 7 - s * i * 2.1; for (const y of [0.15, 1]) b.box(0.05, 0.05, 2, px - s * 1.6, y, z, '#c9ced2'); for (let k = -4; k <= 4; k++) b.box(0.03, 0.85, 0.03, px - s * 1.6, 0.15, z + k * 0.24, '#c9ced2'); b.block(0.2, 1, 2, px - s * 1.6, 0, z, false); if (i % 2) gente(b, px, z, i, i * 5 + s + 2); }
  }
}
/** Planta baja de galería vista desde la calle: puertas enrollables, toldos y ropa colgada. */
export function lados(b: Builder, w: number, d: number, seed: number) {
  for (const q of [1, 2, 3]) b.at(0, 0, (q * PI) / 2, () => { const W = q % 2 ? d : w, D = q % 2 ? w : d, n = Math.round(W / 3.2); for (let i = 0; i < n; i++) { const x = -W / 2 + ((i + 0.5) * W) / n, shut = (i + q + seed) % 4 === 0; b.box(W / n - 0.35, 2.5, 0.1, x, 0.1, D / 2 + 0.03, shut ? '#8b9299' : '#ffe2b0', { mat: shut ? 'matte' : 'glow' }); b.box(W / n - 0.25, 0.08, 1.1, x, 2.75, D / 2 + 0.5, ROPA[(i * 3 + q + seed) % 7], { rx: 0.3 }); if (!shut) for (let k = 0; k < 3; k++) b.box(0.34, 0.8, 0.18, x - 0.6 + k * 0.6, 1.35, D / 2 + 0.16, ROPA[(i + k * 2 + q) % 7]); } });
}

// ---------- Barranco ----------
/** Casona de Barranco: ventanas altas y balcón corrido de madera. El frente mira a +z. */
function casonaB(b: Builder, w: number, d: number, c: string, trim: string, balcon = true) {
  const F = d / 2; b.box(w, 7.6, d, 0, 0, 0, c, { solid: true }); b.box(w + 0.9, 0.3, d + 0.9, 0, 7.6, 0, trim); b.box(w + 0.1, 0.7, d + 0.1, 0, 0, 0, '#8d8478'); b.box(w + 0.1, 0.22, d + 0.1, 0, 3.7, 0, trim);
  for (let q = 0; q < 4; q++) b.at(0, 0, (q * PI) / 2, () => { const W = q % 2 ? d : w, D = (q % 2 ? w : d) / 2, n = Math.max(2, Math.round(W / 2.9)); for (let i = 0; i < n; i++) { const x = -W / 2 + ((i + 0.5) * W) / n; for (const y of [0.15, 4]) { const door = !y || y > 1 || i % 2; b.box(1.35, door ? 2.7 : 2, 0.1, x, door ? y : 1, D + 0.03, '#fffaf0'); b.box(1, door ? 2.5 : 1.7, 0.1, x, door ? y : 1.1, D + 0.08, i % 3 ? '#5a3320' : trim); b.box(0.05, door ? 2.5 : 1.7, 0.05, x, door ? y : 1.1, D + 0.14, '#2c1a10'); } } });
  if (balcon) { b.box(w + 0.6, 0.18, 1.5, 0, 3.75, F + 0.7, trim); b.box(w + 0.9, 0.16, 1.7, 0, 7.15, F + 0.7, trim); b.box(w + 0.5, 0.08, 0.08, 0, 4.85, F + 1.38, trim); const n = Math.round(w / 0.42); for (let i = 0; i <= n; i++) b.box(0.05, 0.95, 0.05, -w / 2 - 0.2 + (i * (w + 0.4)) / n, 3.9, F + 1.38, trim); for (let i = 0; i <= 4; i++) b.box(0.14, 7.1, 0.14, -w / 2 - 0.2 + (i * (w + 0.4)) / 4, 0.1, F + 1.38, trim); }
}
/** La ermita amarilla de los pescadores. */
function ermita(b: Builder) {
  const C = '#eab53e', W = '#fff6df'; b.box(9, 6.4, 11.4, 0, 0, 0, C, { solid: true }); b.gable(11.4, 2, 9.3, 0, 6.4, 0, '#8d5a3f', C); b.box(10.4, 7.4, 1, 0, 0, 5.6, C); b.box(10.8, 0.3, 1.4, 0, 4.4, 5.6, W); b.box(10.8, 0.3, 1.4, 0, 7.4, 5.6, W); arco(b, 2.6, 3.9, 0, 0, 6.12, W); arco(b, 2, 3.4, 0, 0, 6.18, '#4a2e1c'); arco(b, 1.2, 1.9, 0, 5, 6.12, '#2f4a63', 'gloss');
  for (const k of [-1, 1]) { b.box(2.6, 9.4, 2.6, k * 4.2, 0, 5.4, C, { solid: true }); b.box(3, 0.3, 3, k * 4.2, 9.4, 5.4, W); arco(b, 1.1, 2, k * 4.2, 7.2, 6.74, '#4a2e1c'); b.cyl(0.1, 1.7, 1.9, k * 4.2, 9.7, 5.4, W, { seg: 4, ry: PI / 4 }); for (const e of [-1.1, 1.1]) b.box(0.22, 9.2, 0.12, k * 4.2 + e, 0, 6.72, W); } b.box(0.12, 1.4, 0.12, 0, 7.7, 5.6, W); b.box(0.8, 0.12, 0.12, 0, 8.6, 5.6, W);
}
/** El Puente de los Suspiros sobre la Bajada de los Baños, con sus casonas alrededor. */
export function barranco(b: Builder, sign: Sign, tree: (x: number, z: number, k?: number, s?: number) => void, bench: (b: Builder) => void) {
  const { x, z, half, w } = BAJADA, S = '#8f8574', r = rng(1876);
  // Quebrada: piso empedrado que baja y sube, y muros de piedra
  const g = new THREE.PlaneGeometry(half * 2, w * 2 + 0.6, 40, 1); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, bajadaY(x + p.getX(i)) + 0.004); g.computeVertexNormals(); b.add(g, '#b8a791', x, 0, z, { mat: 'tile', tex: 1.7 });
  const D = BAJADA.depth + 0.3, gap = BAJADA.deckW + 0.05, L = half - gap; for (const s of [-1, 1]) { const zz = z + s * (w + 0.2); for (const e of [-1, 1]) { b.box(L, D + 0.8, 0.4, x + e * (gap + L / 2), -D, zz, S, { solid: true }); b.box(L, 0.14, 0.54, x + e * (gap + L / 2), 0.78, zz, '#6f8a58'); } b.box(gap * 2, D - 0.3, 0.4, x, -D, zz, S, { solid: true }); for (let i = 0; i < 46; i++) b.box(0.5 + r() * 0.5, 0.25 + r() * 0.2, 0.08, x - 13 + r() * 26, -2.6 + r() * 2.9, zz - s * 0.2, ['#7d7364', '#a3988a', '#6b6255'][i % 3]); }
  // Mural en el muro del fondo
  for (let i = 0; i < 12; i++) b.box(0.95, 1.5, 0.06, x + 4 + i * 0.95, -1.4 + Math.abs(i - 4) * 0.12, z - w + 0.04, ['#ff8fc7', '#35d6ff', '#ffd23f', '#8d5bc1', '#7ae04b', '#ff7a2b'][(i * 5) % 6]);
  for (const [k, h] of [[-8, 1], [8, -1], [13, 1], [-13, -1]]) farol(b, x + k, z + h * (w - 0.5), bajadaY(x + k)); for (const [k, h] of [[-10.5, 1], [10.5, -1]]) b.at(x + k, z + h * (w - 0.7), h > 0 ? PI : 0, () => bench(b), bajadaY(x + k));
  // El puente de madera
  const K = '#4a3222', T = '#5d4030', { deckW: dw, deckL: dl } = BAJADA; b.box(dw * 2 + 0.1, 0.2, dl * 2 + 0.6, x, -0.1, z, T); b.block(dw * 2, 0.3, dl * 2, x, -0.28, z); for (let i = 0; i < 27; i++) b.box(dw * 2 + 0.3, 0.05, 0.34, x, 0.09, z - dl + 0.1 + i * 0.4, i % 3 ? '#7a563c' : '#6a4931'); b.box(0.2, 0.3, dl * 2 + 0.4, x - dw + 0.1, -0.32, z, K); b.box(0.2, 0.3, dl * 2 + 0.4, x + dw - 0.1, -0.32, z, K);
  for (const s of [-1, 1]) {
    const px = x + s * dw; b.box(0.13, 0.12, dl * 2, px, 1.12, z, K); b.box(0.1, 0.1, dl * 2, px, 0.22, z, K); b.block(0.16, 1.2, dl * 2, px, 0, z, false);
    for (let i = 0; i <= 8; i++) b.box(0.14, 1.25, 0.14, px, 0, z - dl + (i * dl) / 4, K); for (let i = 0; i < 8; i++) for (const q of [-1, 1]) b.box(0.07, 1.42, 0.08, px, 0.0, z - dl + ((i + 0.5) * dl) / 4, K, { rx: q * 0.92 });
    for (const q of [-1, 1]) { b.box(0.24, D, 0.24, x + s * (dw - 0.2), -D, z + q * (w - 0.35), K); b.box(0.18, 2.6, 0.18, x + s * (dw - 0.2), -2.4, z + q * (w - 1.15), K, { rx: -q * 0.62 }); farol(b, x + s * (dw + 0.7), z + q * (dl + 0.7)); }
  }
  // Casonas: roja con balcón verde, azul, ermita amarilla y crema con mural
  const pave = (ww: number, dd: number, px: number, pz: number) => b.floor(ww, dd, px, 0.012, pz, '#b98a78', { mat: 'tile', tex: 1.5 }); pave(44, 4.4, x, z + 7.2); pave(44, 4.4, x, z - 7.2); pave(4.6, 17, x, z + 17.4); pave(4.6, 17, x, z - 17.4);
  b.at(x + 12.6, z + 15.6, PI, () => casonaB(b, 19, 11, '#c2505a', '#2f6f63')); b.at(x + 12.6, z - 15.6, 0, () => casonaB(b, 19, 11, '#4f7fd6', '#7a4a2e', false)); b.at(x - 8.2, z - 15.4, 0, () => ermita(b)); b.at(x - 18, z - 15.6, 0, () => casonaB(b, 7.6, 11, '#f2ede0', '#8a3b2a', false)); b.at(x - 12.6, z + 15.6, 0, () => casonaB(b, 19, 11, '#f4c95d', '#ffffff'));
  sign('PUENTE DE LOS SUSPIROS', '#4a3222', '#ffe7a0', 4.2, 0.8, x, 3.7, z + 22.1, 0, 'Crúzalo sin respirar y pide un deseo'); sign('PUENTE DE LOS SUSPIROS', '#4a3222', '#ffe7a0', 4.2, 0.8, x, 3.7, z - 22.1, PI, 'Crúzalo sin respirar y pide un deseo'); for (const s of [-1, 1]) for (const e of [-2.2, 2.2]) b.box(0.16, 4.2, 0.16, x + e, 0, z + s * 22, '#4a3222', { solid: true, cam: false }); for (const s of [-1, 1]) b.box(4.5, 0.12, 0.14, x, 4.15, z + s * 22, '#4a3222');
  sign('BAJADA DE LOS BAÑOS', '#2f6f63', '#ffffff', 3.2, 0.6, x + 22.6, 1.9, z + 5.4, PI / 2); b.box(0.1, 2.1, 0.1, x + 22.5, 0, z + 5.4, '#1f4a44'); sign('EL SUSPIRO DEL LIMEÑO', '#c2505a', '#ffffff', 6, 0.8, x + 12, 3.4, z + 8.36, PI, 'Postres con sentimiento');
  for (const [k, h] of [[-20, 6.4], [-6, 7.6], [20, -6.6], [6, -7.6]]) tree(x + k, z + h, 1, 0.75); for (const [k, h, i] of [[-3, 7, 1], [3.6, -6.8, 4], [-14, 6.6, 6], [14, 6.6, 8]]) gente(b, x + k, z + h, i * 1.3, i); for (const k of [-16, 16]) b.at(x + k, z - 6.2, 0, () => bench(b));
}

// ---------- Cerro San Cristóbal ----------
/** El cerro de verdad: pista en espiral, casitas de colores apiñadas y la cruz arriba. */
export function cerroReal(b: Builder, sign: Sign) {
  const { x, z, R, U, top, h: H, a0 } = CERRO, TAU = PI * 2, C = ['#ff8a7a', '#ffd98a', '#6fc3dc', '#a9dc9a', '#f0a8cc', '#f7f2e6', '#ffb27a', '#b9a3e0', '#c9774f', '#7fa8dc'];
  /** Radio exterior y altura de cada anillo de la pista en un ángulo. */
  const laps = (q: number) => { const l: { r: number; y: number }[] = []; for (let u = q; u <= U + 0.2; u += TAU) if (u > -0.3) l.push({ r: cerroR(u), y: cerroH(u) }); return l; };
  const hy = (q: number, r: number) => { // perfil del cerro en ese ángulo
    if (r < top) return H - 0.12; let pr = top + 0.3, py = H; const ls = laps(q).reverse(); for (const l of ls) { const i = l.r - 2.5, o = l.r + 2.5; if (r < i) return pr >= i ? l.y : py + ((l.y - py) * (r - pr)) / (i - pr); if (r <= o) return l.y - 0.12; pr = o; py = l.y; } return py * Math.max(0, 1 - (r - pr) / Math.max(0.4, R - pr)) - 0.05;
  };
  const N = 132, M = 34, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= M; i++) for (let k = 0; k <= N; k++) { const r = (i / M) * R, q = ((k % N) / N) * TAU; pos.push(Math.cos(a0 - q) * r, hy(q, r), Math.sin(a0 - q) * r); } for (let i = 0; i < M; i++) for (let k = 0; k < N; k++) { const p = i * (N + 1) + k; idx.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); t.setIndex(idx); t.computeVertexNormals(); b.add(t, '#9c8569', x, 0, z);
  // Pista y sardinel
  const K = 150, rp: number[] = [], ri: number[] = []; for (let i = 0; i <= K; i++) { const u = -0.45 + ((U + 0.45) * i) / K; for (const e of [-2.4, 2.4]) { const [px, pz] = cerroP(u, cerroR(u) + e); rp.push(px, cerroH(u) + 0.02, pz); } if (i < K) { const p = i * 2; ri.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } }
  const rd = new THREE.BufferGeometry(); rd.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rd.setIndex(ri); rd.computeVertexNormals(); b.add(rd, '#777a80', 0, 0, 0, { mat: 'asphalt', tex: 9 });
  b.at(x - 23, z - 15.5, 0.53, () => b.floor(8, 4.8, 0, 0.018, 0, '#777a80', { mat: 'asphalt', tex: 9 }));
  for (let u = 0.6, i = 0; u < U - 0.1; i++) { const r = cerroR(u) + 2.36, [px, pz] = cerroP(u, r); b.box(1.15, 0.5, 0.2, px, cerroH(u) - 0.05, pz, i % 2 ? '#ffffff' : '#ffd23f', { ry: u - a0 + PI / 2 }); if (i % 9 === 4) { b.cyl(0.05, 0.08, 4.2, px, cerroH(u), pz, '#9b958a', { seg: 6 }); b.box(0.24, 0.12, 0.24, px, cerroH(u) + 4.1, pz, '#ffe7b0', { mat: 'glow' }); } u += 1.2 / r; }
  // Casitas: de cara a la pista de abajo, unas encima de otras
  let n = 0; const casa = (u: number, r: number, y: number, h: number, w: number) => {
    const [px, pz] = cerroP(u, r), c = C[(n * 7 + (n >> 2)) % 10]; n++; b.at(px, pz, u - a0 + PI / 2, () => {
      b.box(w, h, 2.3, 0, 0, 0, c); if (n % 3 === 0) b.box(w + 0.04, 0.2, 2.34, 0, h, 0, '#a7a29a'); else b.box(w + 0.2, 0.1, 2.6, 0, h, 0, ['#8b9299', '#7a4a35', '#5f86a8'][n % 3]);
      b.box(0.62, Math.min(1.7, h - 0.3), 0.06, -w * 0.24, 0.05, 1.17, ['#2f6f6a', '#8a3b2a', '#27424f', '#d8433a'][n % 4]); if (h > 1.7) b.box(0.8, 0.7, 0.06, w * 0.22, Math.min(1, h - 1.1), 1.17, n % 5 ? '#34505e' : '#ffe2a0', { mat: n % 5 ? 'gloss' : 'glow' }); if (n % 5 === 0) b.cyl(0.36, 0.4, 0.8, w * 0.2, h + 0.1, -0.2, '#1d1f22', { seg: 8 }); if (n % 6 === 2) for (let k = 0; k < 4; k++) b.box(0.3, 0.42, 0.03, -w / 2 + 0.4 + k * 0.6, h + 0.5, 0.9, ROPA[(k + n) % 7]);
    }, y);
  };
  for (let u = 1.1; u < U; ) { // entre una vuelta y la siguiente
    const r = cerroR(u) - 3.55, y = cerroH(u), up = u + TAU <= U + 0.1 ? cerroH(u + TAU) : r > top ? H : 0; if (up && r - 1 > top - 0.4) { const w = 2.5 + (n % 3) * 0.35, k = up - y; if (k > 4.4) casa(u, r - 0.6, y + k * 0.48, k * 0.5 + (n % 3) * 0.12, w); casa(u, r + 0.1, y - 0.1, (k > 4.4 ? k * 0.5 : Math.max(1.6, k * 0.9)) - (n % 2) * 0.25, w); u += (w + 0.12) / r; } else u += 0.1;
  }
  for (let u = 0.9; u < TAU - 0.12; ) { // falda del cerro, mirando a la calle
    const room = R - 0.9 - (cerroR(u) + 2.6), H0 = cerroH(u), w = 2.7 + (n % 4) * 0.3, tiers = Math.max(1, Math.floor(room / 2.1)); if (room > 1.2) for (let k = 0; k < tiers; k++) { const y = (H0 / tiers) * k; casa(u + k * 0.05, R - 1.2 - k * ((room - 1.6) / tiers), y - 0.15, Math.max(1.5, H0 / tiers + 0.1 - (n % 3) * 0.2), w); } u += (w + 0.1) / (R - 1.2);
  }
  // Mirador: la cruz sobre su base verde
  b.cyl(top + 0.25, top + 0.25, 0.14, x, H - 0.12, z, '#d6cbb8', { seg: 40 }); const V = '#2f7f66'; for (const [w, h, y] of [[4, 0.7, 0], [3.2, 0.8, 0.7], [2.3, 1.5, 1.5], [1.5, 0.9, 3]]) b.box(w, h, w, x, H + y, z, V, { ry: 0.4 }); b.at(x, z, 0.4, () => { b.box(0.7, 8, 0.7, 0, 3.8, 0, '#efe9da'); b.box(4.4, 0.7, 0.7, 0, 8.9, 0, '#efe9da'); for (const [k, h] of [[-2.2, 9.25], [2.2, 9.25], [0, 11.8]]) b.ball(0.46, k, h, 0, '#fff6da', { mat: 'glow', seg: 8 }); }, H);
  b.block(3.6, 4, 3.6, x, H, z); for (let k = 0; k < 40; k++) { const q = (k / 40) * TAU, near = Math.abs(((q - (U % TAU) + PI + TAU) % TAU) - PI) < 0.62; if (near) continue; const [px, pz] = cerroP(q, top); b.box(0.16, 0.9, 0.16, px, H, pz, '#f7f5ee'); b.box(1.14, 0.12, 0.14, px, H + 0.85, pz, '#f7f5ee', { ry: q - a0 + PI / 2 }); }
  { const [px, pz] = cerroP(U + 2.6, 5.4); b.box(1.6, 1, 0.9, px, H, pz, '#d8433a', { ry: 0.5 }); b.cyl(0.1, 1.5, 0.6, px, H + 2.2, pz, '#ffd23f', { seg: 8 }); b.cyl(0.04, 0.04, 2.3, px, H, pz, '#ffffff', { seg: 6 }); }
  sign('CERRO SAN CRISTÓBAL', '#2f7f66', '#ffffff', 6, 1.2, x - 22, 3.2, z - 22.2, PI, 'Subida brava. Acá nomás'); for (const [px, pz] of [[x - 23, z - 22.1], [x - 19.4, z - 22.1]]) b.box(0.16, 3.8, 0.16, px, 0, pz, '#1f4a3a', { solid: true, cam: false });
}
