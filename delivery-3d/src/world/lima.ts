// Piezas de Lima: casonas con balcones, ladrillo sin tarrajear, galerías, catedral, huaca, grifo, faro y cables.
import * as THREE from 'three';
import { Builder } from './builder';

export type Sign = (text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry: number, sub?: string) => void;
/** Letrero en coordenadas locales del edificio que se está dibujando. */
export const localSign = (b: Builder, sign: Sign, ry: number) => (text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, sub?: string) => { const p = b.world(x, y, z); sign(text, bg, fg, w, h, p.x, p.y, p.z, ry, sub); };

/** Casona del centro: portón, cornisas blancas y balcones de cajón. El frente mira a +z. */
export function casona(b: Builder, w: number, d: number, color: string, wood = '#5a3320', floors = 2) {
  const F = d / 2, h = floors * 4; b.box(w, h, d, 0, 0, 0, color, { solid: true });
  for (let i = 1; i <= floors; i++) b.box(w + 0.35, 0.3, d + 0.35, 0, i * 4 - 0.2, 0, '#fffaf0'); b.box(w + 0.1, 0.8, d + 0.1, 0, h, 0, color); b.box(w + 0.4, 0.18, d + 0.4, 0, h + 0.75, 0, '#fffaf0'); b.box(w + 0.1, 0.7, d + 0.1, 0, 0, 0, '#8d8478');
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) b.box(0.5, h, 0.2, x, 0, F + 0.06, '#fffaf0');
  b.box(2.5, 3.3, 0.16, 0, 0, F + 0.05, '#fffaf0'); b.box(1.9, 2.9, 0.12, 0, 0, F + 0.12, wood); b.box(0.06, 2.8, 0.06, 0, 0, F + 0.2, '#2c1a10');
  const n = Math.max(1, Math.floor((w / 2 - 2) / 2.6)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = s * (2.9 + i * 2.6); b.box(1.5, 2.1, 0.1, x, 0.9, F + 0.05, '#fffaf0'); b.box(1.1, 1.75, 0.1, x, 1.05, F + 0.1, '#2b3a45', { mat: 'gloss' }); for (let k = -1; k <= 1; k++) b.box(0.04, 1.75, 0.05, x + k * 0.3, 1.05, F + 0.18, '#1c1c20'); }
  for (let f = 1; f < floors; f++) {
    const m = w > 13 ? 2 : 1; for (let i = 0; i < m; i++) {
      const x = m === 1 ? 0 : (i ? 1 : -1) * w * 0.25, y = f * 4 + 0.15, bw = m === 1 ? Math.min(6, w * 0.6) : w * 0.36;
      b.box(bw, 0.95, 1.05, x, y, F + 0.5, wood); b.box(bw + 0.14, 0.14, 1.2, x, y - 0.1, F + 0.5, '#3d2114'); b.box(bw + 0.14, 0.14, 1.2, x, y + 2.75, F + 0.5, '#3d2114'); b.box(bw - 0.1, 1.75, 0.9, x, y + 0.98, F + 0.48, '#ffd9a0', { mat: 'glow' });
      const c = Math.round(bw / 0.75); for (let k = 0; k <= c; k++) b.box(0.1, 1.85, 0.1, x - bw / 2 + (k * bw) / c, y + 0.92, F + 1.0, wood); for (const q of [0.5, 1.2]) b.box(bw, 0.06, 0.06, x, y + 0.95 + q, F + 1.0, wood);
      for (let k = 0; k < c; k++) b.box((bw / c) * 0.6, 0.6, 0.04, x - bw / 2 + ((k + 0.5) * bw) / c, y + 0.18, F + 1.04, '#74472e');
    }
  }
}

/** Casa de barrio popular: ladrillo a la vista, fachada pintada y fierros esperando el siguiente piso. */
export function ladrillo(b: Builder, w: number, d: number, floors: number, front: string, seed = 0) {
  const F = d / 2, h = floors * 2.9, B = '#b8623c'; b.box(w, h, d, 0, 0, 0, B, { solid: true, mat: 'brick' }); b.box(w, h, 0.1, 0, 0, F + 0.03, front); for (let i = 1; i <= floors; i++) b.box(w + 0.06, 0.24, d + 0.06, 0, i * 2.9 - 0.24, 0, '#a7a29a');
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) for (const z of [-F + 0.16, F - 0.12]) { b.box(0.34, h + 1.1, 0.34, x, 0, z, '#a7a29a'); for (const [i, k] of [[-0.09, -0.09], [0.09, 0.09], [-0.09, 0.09], [0.09, -0.09]]) b.box(0.03, 0.9, 0.03, x + i, h + 1.1, z + k, '#7a3f26'); }
  const g = seed % 3 === 0; b.box(g ? 3 : 1.1, 2.3, 0.1, -w * 0.2, 0, F + 0.08, g ? '#8b9299' : ['#2f6f6a', '#8a3b2a', '#27424f'][seed % 3]); if (g) for (let i = 1; i < 7; i++) b.box(3, 0.03, 0.04, -w * 0.2, i * 0.33, F + 0.14, '#6d747b');
  for (let f = 0; f < floors; f++) for (const x of f ? [-w * 0.24, w * 0.24] : [w * 0.27]) { b.box(1.5, 1.2, 0.08, x, f * 2.9 + 1.05, F + 0.08, '#34505e', { mat: 'gloss' }); b.box(1.66, 0.1, 0.16, x, f * 2.9 + 0.95, F + 0.1, '#e9e4da'); for (let k = -2; k <= 2; k++) b.box(0.03, 1.2, 0.03, x + k * 0.3, f * 2.9 + 1.05, F + 0.17, '#ffffff'); }
  // Azotea: tanque, muro a medias y ropa tendida
  b.cyl(0.62, 0.68, 1.35, w * 0.22, h + 0.35, -d * 0.2, '#1d1f22', { seg: 12 }); b.cyl(0.25, 0.5, 0.2, w * 0.22, h + 1.7, -d * 0.2, '#1d1f22', { seg: 10 }); b.box(1.5, 0.35, 1.5, w * 0.22, h, -d * 0.2, '#a7a29a'); b.box(w * 0.45, 1.3, 0.16, -w * 0.2, h, -F + 0.2, B, { mat: 'brick' });
  // Medidor de luz, bajada de agua, cables, antena y segundo piso volado
  b.box(0.34, 0.46, 0.14, w * 0.46 - 0.5, 1.25, F + 0.12, '#c9ced2'); b.box(0.2, 0.2, 0.02, w * 0.46 - 0.5, 1.4, F + 0.2, '#34505e', { mat: 'gloss' }); b.cyl(0.05, 0.05, h - 0.2, -w / 2 + 0.55, 0.1, F + 0.14, '#d8d4c8', { seg: 7 }); b.cyl(0.02, 0.02, 1.7, -w * 0.3, h, -1, '#8b9096', { seg: 5 }); for (let i = 0; i < 4; i++) b.box(0.8 - i * 0.12, 0.02, 0.02, -w * 0.3, h + 1.2 + i * 0.14, -1, '#8b9096');
  if (seed % 2) b.add(new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, 0, 0.9), '#d5d8da', w * 0.3, h + 0.9, F - 0.9, { rx: 1.9 });
  if (floors > 1) { b.box(w - 0.5, 0.16, 0.8, 0, 2.78, F + 0.4, '#a7a29a'); for (let i = 0; i <= Math.round(w / 0.4); i++) b.box(0.03, 0.75, 0.03, -w / 2 + 0.35 + (i * (w - 0.7)) / Math.round(w / 0.4), 2.94, F + 0.76, seed % 2 ? '#1c1c20' : '#ffffff'); b.box(w - 0.5, 0.05, 0.06, 0, 3.68, F + 0.76, seed % 2 ? '#1c1c20' : '#ffffff'); }
  b.box(w * 0.98, 0.55, 0.03, 0, 0, F + 0.09, '#' + new THREE.Color(front).multiplyScalar(0.55).getHexString());
  b.box(w - 0.5, 0.02, 0.02, 0, h + 1.35, F - 0.5, '#d8d8d8'); ['#ffcf2e', '#2f7fd1', '#ffffff', '#d8433a', '#ff2e88'].forEach((c, i) => { if ((i + seed) % 4) b.box(0.5, 0.65, 0.03, -w / 2 + 1 + (i * (w - 2)) / 5, h + 0.7, F - 0.5, c); });
}

/** Galería comercial tipo Gamarra: vidrio, banderolas y letreros encimados. */
export function galeria(b: Builder, w: number, d: number, floors: number, color: string, names: [string, string, string][], put: ReturnType<typeof localSign>) {
  const F = d / 2, h = 3.8 + (floors - 1) * 3.2; b.box(w, 3.8, d, 0, 0, 0, '#5d5a66', { solid: true }); b.tower(w - 0.02, h - 3.8, d - 0.02, 0, 3.8, 0, color, 2.6); b.box(w + 0.2, 0.4, d + 0.2, 0, h, 0, '#ffffff');
  const n = Math.round(w / 2.8), C = ['#ff2e88', '#ffd23f', '#35d6ff', '#7ae04b', '#ff7a2b', '#8d5bc1']; for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; b.box(w / n - 0.25, 2.5, 0.1, x, 0.1, F + 0.04, '#fff0d8', { mat: 'shop' }); b.box(w / n - 0.2, 0.08, 1.5, x, 2.75, F + 0.7, C[i % 6], { rx: 0.3 }); for (let k = 0; k < 3; k++) b.box(0.34, 0.85, 0.2, x - 0.6 + k * 0.6, 1.3 - (k % 2) * 0.12, F + 0.18, C[(i * 2 + k * 3) % 6], { r: 0.05 }); }
  for (let i = 0; i < 5; i++) b.box(0.9, h * 0.42, 0.06, -w / 2 + 1 + (i * (w - 2)) / 4, h * 0.5 - (i % 2), F + 0.12, C[(i + floors) % 6]);
  names.forEach(([t, bg, fg], i) => put(t, bg, fg, w * (i ? 0.46 : 0.9), i ? 0.95 : 1.2, i ? (i % 2 ? -1 : 1) * w * 0.24 : 0, i ? 5.2 + Math.floor((i - 1) / 2) * 1.5 : 3.5, F + 0.24));
}

export function catedral(b: Builder) {
  const C = '#ecd59a', W = '#fff6df'; b.box(26, 9, 13, 0, 0, 0, C, { solid: true }); b.box(26.6, 0.5, 13.6, 0, 9, 0, W); b.box(28, 0.5, 4, 0, 0, 7.6, '#cfc6b4'); b.box(27, 0.25, 2.6, 0, 0.5, 7.2, '#cfc6b4');
  for (const k of [-1, 1]) {
    b.box(6.4, 15, 6.4, k * 11, 0, 4.4, C, { solid: true }); for (const y of [5, 10, 15]) b.box(7, 0.45, 7, k * 11, y - 0.2, 4.4, W); b.box(5, 4.6, 5, k * 11, 15.2, 4.4, C); for (const [x, z, s] of [[0, 2.55, 1], [2.55, 0, 0], [-2.55, 0, 0]]) b.box(s ? 1.5 : 0.1, 2.7, s ? 0.1 : 1.5, k * 11 + x, 16, 4.4 + z, '#4a3524'); b.box(5.6, 0.4, 5.6, k * 11, 19.8, 4.4, W);
    b.ball(2.3, k * 11, 20, 4.4, '#7d5f45', { s: [1, 1.15, 1], seg: 18 }); b.cyl(0.3, 0.45, 1.6, k * 11, 22.4, 4.4, W, { seg: 8 }); b.box(0.12, 1.6, 0.12, k * 11, 24, 4.4, '#d8a93a'); b.box(0.9, 0.12, 0.12, k * 11, 24.9, 4.4, '#d8a93a');
    for (const x of [-2, 2]) b.cyl(0.28, 0.32, 9, k * 11 + x, 0.5, 7.85, W, { seg: 10 }); b.box(1.6, 3.2, 0.2, k * 11, 0.6, 7.7, '#4a2e1c');
  }
  b.box(9, 12, 1, 0, 0, 6.6, '#f4e6c2'); b.gable(9.4, 2.6, 1.6, 0, 12, 6.6, W, '#f4e6c2'); for (const x of [-3.8, -2.4, 2.4, 3.8]) for (const y of [0.6, 6]) b.cyl(0.26, 0.3, 5.2, x, y, 7.3, W, { seg: 10 }); b.box(3, 4.6, 0.2, 0, 0.6, 7.15, '#4a2e1c'); b.box(2.2, 3, 0.2, 0, 7, 7.15, '#34505e', { mat: 'gloss' });
  b.box(0.16, 1.8, 0.16, 0, 14.4, 6.6, '#d8a93a'); b.box(1, 0.16, 0.16, 0, 15.4, 6.6, '#d8a93a');
}

export function bandera(b: Builder, x: number, z: number, h = 9) { b.cyl(0.06, 0.1, h, x, 0, z, '#e2e5ea', { seg: 8 }); for (let i = 0; i < 3; i++) b.box(1, 1.8, 0.05, x + 0.55 + i, h - 2, z + Math.sin(i * 1.3) * 0.1, i === 1 ? '#ffffff' : '#d3122a', { ry: (i - 1) * 0.18 }); b.block(0.3, 3, 0.3, x, 0, z, false); }

/** Pirámide de adobitos en medio de la ciudad. */
export function huaca(b: Builder) {
  const C = ['#c79a62', '#bd8f58', '#cfa46d'];
  for (let i = 0; i < 5; i++) { const w = 34 - i * 5.6, d = 30 - i * 5, y = i * 1.7; b.box(w, 1.7, d, -i * 0.9, y, -i * 0.5, C[i % 3], { solid: i < 2 }); const n = Math.round(w / 0.9); for (let k = 0; k < n; k++) b.box(0.08, 1.5, 0.06, -i * 0.9 - w / 2 + ((k + 0.5) * w) / n, y + 0.08, -i * 0.5 + d / 2 + 0.02, '#8f6a3f'); const m = Math.round(d / 1.1); for (let k = 0; k < m; k++) for (const s of [-1, 1]) b.box(0.06, 1.5, 0.08, -i * 0.9 + s * (w / 2 + 0.02), y + 0.08, -i * 0.5 - d / 2 + ((k + 0.5) * d) / m, '#8f6a3f'); }
  b.box(3, 0.2, 13, 9, 2.8, 9.5, '#a87c49', { rx: 0.42 });
}

export function grifo(b: Builder, put: ReturnType<typeof localSign>) {
  b.floor(44, 24, 0, 0.014, 0, '#7a7d84', { mat: 'asphalt', tex: 8 }); for (const x of [-9, 9]) for (const z of [-4, 4]) { b.cyl(0.28, 0.28, 5, x, 0, z, '#ffffff', { solid: true, cam: false }); }
  b.box(26, 0.9, 14, 0, 5, 0, '#ffffff', { r: 0.1 }); b.box(26.2, 0.35, 14.2, 0, 5.25, 0, '#1f8a4c'); b.box(24, 0.05, 12, 0, 4.96, 0, '#fff6da', { mat: 'glow' });
  for (const x of [-9, 0, 9]) { b.box(3.6, 0.18, 1.3, x, 0, 0, '#d9d4c8', { r: 0.05 }); for (const k of [-0.9, 0.9]) { b.box(0.8, 1.8, 0.6, x + k, 0.15, 0, '#1f8a4c', { r: 0.06, solid: true, cam: false }); b.box(0.6, 0.5, 0.63, x + k, 1.2, 0, '#fff6da', { mat: 'glow' }); } }
  put('PETRO-CARO', '#1f8a4c', '#ffffff', 9, 0.85, 0, 5.45, 7.14, 'Sube solita'); b.box(0.4, 6, 0.4, -18, 0, 8, '#ffffff', { solid: true, cam: false }); put('90 OCT  S/ UYUYUY', '#17101f', '#d6ff3f', 4.4, 1.2, -18, 5.4, 8.3);
}

/** Estadio de La Victoria: tribunas azules y blancas, muro de concreto pintado y cuatro torres de luz. */
export function estadio(b: Builder) {
  const A = '#1b3f94', W = '#f3f5f8', N = '#12295f';
  // Graderías escalonadas; las butacas alternan azul y blanco
  for (let i = 0; i < 7; i++) { const w = 39 - i * 2.7, h = 8.4 - i * 1.15; for (const [x, z, c] of [[0, w / 2, 0], [0, -w / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]] as const) { b.box(c ? 1.4 : w, h, c ? w : 1.4, x, 0, z, '#c3c8d0'); for (let k = 0; k < 9; k++) { const t = -w / 2 + ((k + 0.5) * w) / 9, col = (k + (i >> 1)) % 3 ? A : W; b.box(c ? 0.7 : w / 9 - 0.25, 0.32, c ? w / 9 - 0.25 : 0.7, c ? x : t, h, c ? t : z, col); } } }
  // Fachada: franjas azules y blancas, pórticos y puertas
  for (const [x, z, ry] of [[0, 20.6, 0], [20.6, 0, PI2], [0, -20.6, PI2 * 2], [-20.6, 0, -PI2]] as const) b.at(x, z, ry, () => {
    b.box(41.6, 3.2, 0.5, 0, 0, 0, W); b.box(41.6, 1.1, 0.56, 0, 0, 0, N); b.box(41.8, 3.6, 0.55, 0, 3.9, 0, A); b.box(41.9, 0.3, 0.8, 0, 7.5, 0, W); b.box(41.9, 0.25, 0.7, 0, 3.7, 0, W);
    for (let k = -4; k <= 4; k++) { b.box(0.7, 8.2, 0.9, k * 5, 0, 0.1, W); if (k % 2) { b.box(2.6, 2.6, 0.1, k * 5 + 2.5, 0, 0.3, N); b.box(0.08, 2.5, 0.06, k * 5 + 2.5, 0, 0.38, W); } }
    for (let k = 0; k < 8; k++) { b.cyl(0.05, 0.05, 2.6, -17.5 + k * 5, 7.6, 0, '#c9ced2', { seg: 6 }); b.box(1.3, 0.8, 0.04, -16.8 + k * 5, 9.3, 0, k % 2 ? W : A); }
  });
  // Techo de la tribuna de occidente
  b.box(5.6, 0.3, 30, -17.4, 11.6, 0, W); for (const z of [-13, 0, 13]) b.box(0.4, 4.4, 0.4, -19.4, 7.4, z, A);
  b.block(42, 9, 42, 0, 0, 0); b.floor(19.5, 19.5, 0, 0.05, 0, '#5fae4b', { mat: 'grass', tex: 5 }); b.floor(0.2, 19, 0, 0.07, 0, '#ffffff'); for (const z of [-9, 9]) b.floor(18, 0.2, 0, 0.07, z, '#ffffff');
  for (const x of [-19, 19]) for (const z of [-19, 19]) { b.cyl(0.25, 0.5, 19, x, 0, z, '#c9ced2', { seg: 8 }); b.at(x, z, Math.atan2(-x, -z), () => { b.box(4.2, 2.6, 0.3, 0, 18.4, 0, N); for (let k = 0; k < 8; k++) b.box(0.8, 0.9, 0.12, -1.5 + (k % 4), 18.6 + (k >> 2) * 1.15, 0.2, '#fff6da', { mat: 'glow' }); }); }
}
const PI2 = Math.PI / 2;

export function faro(b: Builder, x: number, z: number) {
  b.cyl(3.4, 3.8, 1, x, 0, z, '#d6d0c4', { seg: 8, solid: true, cam: false }); for (let i = 0; i < 6; i++) b.cyl(1.55 - i * 0.12, 1.67 - i * 0.12, 2.2, x, 1 + i * 2.2, z, i % 2 ? '#2456a8' : '#ffffff', { seg: 18 }); b.cyl(1.5, 1.2, 0.35, x, 14.2, z, '#2456a8', { seg: 18 }); b.cyl(0.75, 0.75, 1.5, x, 14.5, z, '#ffe7a0', { seg: 12, mat: 'glow' }); b.cyl(0.1, 1.05, 0.9, x, 16, z, '#d3122a', { seg: 14 });
}

/** Escultura de dos abrazados y muros de mosaico, como en el malecón. */
export function abrazo(b: Builder, x: number, z: number) {
  b.box(8, 0.9, 5, x, 0, z, '#c9bda6', { r: 0.1, solid: true, cam: false }); const C = '#b4552f'; b.ball(1.2, x - 1.2, 1.9, z, C, { s: [2, 0.8, 0.9] }); b.ball(1.1, x + 1.3, 2.4, z, C, { s: [1.7, 0.8, 0.9] }); b.ball(0.62, x - 0.2, 3.4, z + 0.1, C); b.ball(0.6, x + 0.5, 3.75, z - 0.1, C); b.cyl(0.32, 0.26, 2.6, x + 0.6, 1.8, z + 0.65, C, { rz: 1.15 }); b.cyl(0.32, 0.26, 2.4, x - 0.6, 2.2, z - 0.6, C, { rz: -1.0 });
  const M = ['#ff2e88', '#ffd23f', '#35d6ff', '#7ae04b', '#ff7a2b', '#ffffff', '#2456a8']; for (let i = 0; i < 34; i++) { const t = i / 33, px = x - 9 + t * 18, pz = z - 5.5 + Math.sin(t * 9) * 1.1; b.box(0.62, 0.95 + 0.4 * Math.sin(t * 14), 0.45, px, 0, pz, M[i % 7], { solid: true, cam: false }); }
}

/** Puesto ambulante con sombrilla. */
export function puesto(b: Builder, x: number, z: number, ry: number, i: number) {
  const C = ['#ff2e88', '#ffd23f', '#35d6ff', '#7ae04b', '#ff7a2b']; b.at(x, z, ry, () => {
    b.box(1.5, 0.75, 0.8, 0, 0.3, 0, C[i % 5], { r: 0.04 }); b.box(1.6, 0.06, 0.9, 0, 1.05, 0, '#ffffff'); for (const k of [-0.5, 0.5]) { b.cyl(0.26, 0.26, 0.07, k, 0.02, 0.45, '#1b1c1f', { rx: Math.PI / 2, seg: 12 }); } b.cyl(0.03, 0.03, 2.3, 0, 0.3, -0.2, '#e2e5ea', { seg: 6 }); b.cyl(0.08, 1.35, 0.5, 0, 2.3, -0.2, C[(i + 2) % 5], { seg: 8 });
    for (let k = 0; k < 7; k++) b.ball(0.11, -0.6 + k * 0.2, 1.17, (k % 2) * 0.24 - 0.1, ['#ff8a2b', '#7ae04b', '#ffd23f', '#d8302a'][(k + i) % 4], { seg: 7 }); b.block(1.5, 1.1, 0.8, 0, 0, 0, false);
  });
}

/** Poste con su nido de cables hasta el siguiente. dir: avance entre postes. */
export function cables(b: Builder, x: number, z: number, dx: number, dz: number, n: number, step: number) {
  for (let i = 0; i <= n; i++) {
    const px = x + dx * i * step, pz = z + dz * i * step; b.cyl(0.1, 0.16, 7.4, px, 0, pz, '#9b958a', { seg: 7 }); b.box(dz ? 1.5 : 0.1, 0.1, dx ? 1.5 : 0.1, px, 6.7, pz, '#5d4630'); b.box(0.45, 0.6, 0.4, px, 5.4, pz, '#6d747b'); b.block(0.3, 5, 0.3, px, 0, pz, false); if (i % 2) for (let k = 0; k < 3; k++) { const t = new THREE.TorusGeometry(0.35 + k * 0.06, 0.02, 4, 12); if (dz) t.rotateY(Math.PI / 2); b.add(t, '#17181a', px, 5.9 - k * 0.12, pz + 0.1 * k); }
    if (i < n) for (let k = 0; k < 5; k++) { const o = -0.6 + k * 0.3, y = 6.8 - (k % 3) * 0.3, sag = 0.4 + (k % 2) * 0.35; for (const s of [0, 1]) { const g = new THREE.BoxGeometry(0.035, 0.035, Math.hypot(step / 2, sag)); g.rotateX((s ? -1 : 1) * Math.atan2(sag, step / 2)); if (dx) g.rotateY(Math.PI / 2); b.add(g, '#17181a', px + dx * step * (0.25 + s * 0.5) + (dz ? o : 0), y - sag / 2, pz + dz * step * (0.25 + s * 0.5) + (dx ? o : 0)); } }
  }
}

/** Cerro lejano con casitas de colores. Va sin niebla para verse de lejos. */
export function cerro(x: number, z: number) {
  const b = new Builder(), g = new THREE.Group(), R = 105, H = 78, y = (r: number, a: number) => H * Math.pow(Math.max(0, 1 - r / R), 1.15) + Math.sin(a * 5) * 3 * (r / R); const pos: number[] = [], idx: number[] = [], N = 36, M = 12;
  for (let i = 0; i <= M; i++) for (let k = 0; k <= N; k++) { const r = (i / M) * R, a = (k / N) * Math.PI * 2; pos.push(Math.cos(a) * r, y(r, a) - (i === M ? 6 : 0), Math.sin(a) * r); } for (let i = 0; i < M; i++) for (let k = 0; k < N; k++) { const p = i * (N + 1) + k; idx.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setIndex(idx); m.computeVertexNormals(); b.add(m, '#b59a78', 0, 0, 0);
  const C = ['#ff8a7a', '#ffd98a', '#8fd0e0', '#a9dc9a', '#f0a8cc', '#ffffff', '#ffb27a', '#b9a3e0']; for (let i = 0; i < 330; i++) { const r = 34 + ((i * 37) % 70), a = i * 2.39996, s = 4 + (i % 4); b.box(s, 5.5, s, Math.cos(a) * r, y(r, a) - 2.4, Math.sin(a) * r, C[(i * 5) % 8], { ry: a }); }
  const q = b.build(false); q.traverse((o) => { if (o instanceof THREE.Mesh) o.material = FAR; }); g.add(q); g.position.set(x, -2, z); return g;
}
export const FAR = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
