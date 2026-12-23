// Casas: la del jugador (con interior y fachada modificable) y las de los vecinos.
import * as THREE from 'three';
import { Builder } from './builder';
import { canvasTex, signTex } from './materials';

export interface HouseStyle {
  wall: string; roof: string; door: string; trim: string;
  old?: boolean;
  garden: 'seco' | 'flores' | 'palmeras';
  fence: 'no' | 'madera' | 'muro';
  floor2?: boolean;
  pool?: boolean;
}

export const HOUSE = { w: 11, d: 8, h: 3.1, door: { x: 1.1, w: 1.3, h: 2.25 } };

interface Hole { a: number; b: number; y0: number; y1: number }

/** Pared a lo largo de X local, con huecos; afuera es +z local. */
function wall(b: Builder, len: number, h: number, out: string, inn: string, holes: Hole[], trim: string, y = 0) {
  const T = 0.11;
  const seg = (a: number, c: number, y0: number, y1: number, solid: boolean) => {
    if (c - a < 0.01 || y1 - y0 < 0.01) return;
    b.box(c - a + 0.01, y1 - y0 + 0.01, T, (a + c) / 2, y + y0, T / 2, out);
    b.box(c - a + 0.01, y1 - y0 + 0.01, T, (a + c) / 2, y + y0, -T / 2, inn);
    if (solid) b.block(c - a, h, T * 2, (a + c) / 2, y, 0);
  };
  let x = -len / 2;
  for (const o of [...holes].sort((p, q) => p.a - q.a)) {
    seg(x, o.a, 0, h, true);
    seg(o.a, o.b, 0, o.y0, false); seg(o.a, o.b, o.y1, h, false);
    const w = o.b - o.a, cx = (o.a + o.b) / 2, hh = o.y1 - o.y0;
    if (o.y0 > 0.1) {
      b.block(w, h, T * 2, cx, y, 0);
      b.box(w, hh, 0.03, cx, y + o.y0, 0, '#a8d4ea', { mat: 'glass' });
      windowFrame(b, w, hh, cx, y + o.y0, 0, trim);
    } else {
      b.block(w, h - o.y1, T * 2, cx, y + o.y1, 0);
      for (const s of [-1, 1]) b.box(0.12, o.y1 + 0.1, 0.32, cx + s * (w / 2 + 0.05), y, 0, trim);
      b.box(w + 0.34, 0.14, 0.34, cx, y + o.y1, 0, trim);
    }
    x = o.b;
  }
  seg(x, len / 2, 0, h, true);
}

function windowFrame(b: Builder, w: number, h: number, x: number, y: number, z: number, trim: string) {
  for (const s of [-1, 1]) b.box(0.1, h + 0.1, 0.3, x + s * w / 2, y - 0.05, z, trim);
  b.box(w + 0.2, 0.1, 0.3, x, y + h - 0.02, z, trim);
  b.box(w + 0.34, 0.09, 0.42, x, y - 0.08, z + 0.05, trim);
  b.box(0.05, h, 0.08, x, y, z, trim); b.box(w, 0.05, 0.08, x, y + h * 0.55, z, trim);
}

/** Ventana pegada sobre una pared cerrada (vecinos y segundo piso). */
function fakeWindow(b: Builder, w: number, h: number, x: number, y: number, z: number, trim: string, lit: boolean) {
  b.box(w, h, 0.06, x, y, z, '#35505f', { mat: 'gloss' });
  b.box(w - 0.1, h - 0.1, 0.07, x, y + 0.05, z, lit ? '#ffc873' : '#6d93a6', { mat: lit ? 'glow' : 'gloss' });
  windowFrame(b, w, h, x, y, z, trim);
}

function doorLeaf(b: Builder, w: number, h: number, x: number, y: number, z: number, color: string) {
  b.box(w, h, 0.08, x, y, z, color, { mat: 'matte' });
  const dark = '#' + new THREE.Color(color).multiplyScalar(0.7).getHexString();
  for (const yy of [0.2, 1.2]) for (const s of [-1, 1]) b.box(w * 0.34, yy < 1 ? 0.75 : 0.68, 0.1, x + s * w * 0.21, y + yy, z, dark);
  b.ball(0.05, x + w * 0.38, y + 1.02, z + 0.08, '#e2b64c', { mat: 'gloss' });
}

function bush(b: Builder, x: number, z: number, s = 1, c = '#4f9a41') {
  b.ball(0.42 * s, x, 0.3 * s, z, c, { seg: 10 }); b.ball(0.32 * s, x + 0.32 * s, 0.24 * s, z + 0.08, '#5fae4b', { seg: 9 }); b.ball(0.3 * s, x - 0.3 * s, 0.22 * s, z - 0.05, '#44883a', { seg: 9 });
}
const PETALS = ['#ff5d6c', '#ffd23f', '#ff8fc7', '#ffffff', '#b57bff'];
function flower(b: Builder, x: number, z: number, i: number) {
  b.cyl(0.015, 0.02, 0.3, x, 0, z, '#3f8a38', { seg: 5 });
  b.ball(0.085, x, 0.33, z, PETALS[i % 5], { seg: 7, s: [1, 0.6, 1] }); b.ball(0.035, x, 0.38, z, '#8a4b12', { seg: 6 });
}

/** Frente y volumen de la casa. Origen al centro, mirando a +z. */
export function houseShell(b: Builder, s: HouseStyle, interior: boolean, seed = 0) {
  const { w, d, h, door } = HOUSE;
  const inn = '#efe6d6';
  if (interior) {
    const holes: Hole[] = [{ a: -4.4, b: -1.5, y0: 0.85, y1: 2.35 }, { a: door.x - door.w / 2, b: door.x + door.w / 2, y0: 0, y1: door.h }, { a: 2.75, b: 4.6, y0: 1.0, y1: 2.35 }];
    b.at(0, d / 2, 0, () => wall(b, w, h, s.wall, inn, holes, s.trim));
    b.at(0, -d / 2, Math.PI, () => wall(b, w, h, s.wall, inn, [{ a: 1.4, b: 3.6, y0: 1.0, y1: 2.3 }], s.trim));
    b.at(w / 2, 0, Math.PI / 2, () => wall(b, d, h, s.wall, inn, [{ a: 0.4, b: 2.2, y0: 1.15, y1: 2.3 }], s.trim));
    b.at(-w / 2, 0, -Math.PI / 2, () => wall(b, d, h, s.wall, inn, [], s.trim));
    b.floor(w, d, 0, 0.012, 0, '#c98f5c', { mat: 'wood', tex: 3 });
    b.box(w, 0.12, d, 0, h, 0, '#f7f2e8'); b.block(w, 0.4, d, 0, h - 0.02, 0);
  } else {
    b.box(w, h, d, 0, 0, 0, s.wall, { solid: true });
    fakeWindow(b, 2.6, 1.4, -2.9, 0.9, d / 2, s.trim, seed % 3 !== 0);
    fakeWindow(b, 1.7, 1.3, 3.7, 1.0, d / 2, s.trim, seed % 2 === 0);
    doorLeaf(b, 1.25, 2.2, door.x, 0, d / 2 + 0.03, s.door);
    b.box(1.6, 2.36, 0.16, door.x, 0, d / 2 - 0.03, s.trim);
    for (const k of [1, -1]) b.at(k * w / 2, 0, k * Math.PI / 2, () => { fakeWindow(b, 1.6, 1.3, -1.8, 1.0, 0, s.trim, seed % 4 === 1); fakeWindow(b, 1.6, 1.3, 1.8, 1.0, 0, s.trim, false); });
  }
  // Zócalo, porche y farol
  b.box(w + 0.16, 0.32, 0.1, 0, 0, -d / 2 - 0.12, s.trim);
  for (const [a, c] of [[-w / 2, door.x - door.w / 2 - 0.1], [door.x + door.w / 2 + 0.1, w / 2]]) b.box(c - a, 0.32, 0.08, (a + c) / 2, 0, d / 2 + 0.15, s.trim);
  b.floor(2.6, 1.7, door.x, 0.03, d / 2 + 0.95, '#d9cdbd', { mat: 'tile', tex: 1.4 });
  b.box(2.8, 0.14, 1.75, door.x, 2.62, d / 2 + 0.85, s.trim, { r: 0.04 });
  for (const k of [-1, 1]) { b.cyl(0.07, 0.08, 2.62, door.x + k * 1.25, 0, d / 2 + 1.6, s.trim, { seg: 10, solid: true, cam: false }); }
  b.box(0.14, 0.24, 0.14, door.x + 0.98, 1.85, d / 2 + 0.2, '#ffd690', { mat: 'glow' });

  // Techo o segundo piso
  let top = h;
  if (s.floor2) {
    b.box(w + 0.3, 0.2, d + 0.3, 0, h + 0.1, 0, s.trim);
    b.box(w - 3, 2.8, d - 0.6, -1.4, h + 0.3, -0.2, s.wall);
    b.at(-1.4, -0.2 + (d - 0.6) / 2, 0, () => {
      fakeWindow(b, 1.7, 1.35, -2.2, h + 1.05, 0, s.trim, true); fakeWindow(b, 1.7, 1.35, 0.4, h + 1.05, 0, s.trim, true);
      doorLeaf(b, 1.0, 2.05, 2.7, h + 0.3, 0, s.door);
    });
    b.at(-1.4 + (w - 3) / 2, -0.2, Math.PI / 2, () => fakeWindow(b, 1.9, 1.35, 0.6, h + 1.05, 0, s.trim, false));
    // Terraza
    b.floor(2.9, d, w / 2 - 1.4, h + 0.32, 0, '#cbb79c', { mat: 'wood', tex: 2 });
    const rail = (x: number, z: number, l: number, ry: number) => b.at(x, z, ry, () => { b.box(l, 0.06, 0.08, 0, h + 1.2, 0, s.trim); b.box(l, 0.78, 0.03, 0, h + 0.38, 0, '#bfe3ee', { mat: 'glass' }); });
    rail(w / 2 - 1.4, d / 2, 3, 0); rail(w / 2 + 0.05, 0, d, Math.PI / 2);
    b.box(0.9, 0.4, 0.9, w / 2 - 0.9, h + 0.32, 2.6, '#e8765a', { r: 0.12 }); b.cyl(0.03, 0.03, 2.1, w / 2 - 1.6, h + 0.32, 1.4, '#eeeeee', { seg: 6 }); b.cyl(0.05, 1.25, 0.45, w / 2 - 1.6, h + 2.3, 1.4, '#ffb545', { seg: 10 });
    top = h + 3.1;
    b.gable(w - 2.2, 1.6, d + 0.4, -1.4, top, -0.2, s.roof, s.wall);
  } else b.gable(w + 1, 1.9, d + 1.1, 0, top + 0.1, 0, s.roof, s.wall);
  b.box(0.75, 1.6, 0.75, -3.4, top + 0.6, -1.4, '#b06a4c', { r: 0.03 }); b.box(0.9, 0.14, 0.9, -3.4, top + 2.2, -1.4, s.trim);

  if (s.old) {
    // Casa descuidada: tabla en la ventana, manchas y bolsas
    for (const [y, r] of [[1.25, 0.13], [1.75, -0.1]]) b.box(3.1, 0.2, 0.05, -2.95, y, d / 2 + 0.24, '#9a7650', { rz: r });
    const stain = '#' + new THREE.Color(s.wall).multiplyScalar(0.72).getHexString();
    for (const [x, y, ww, hh] of [[-4.95, 1.9, 0.7, 0.9], [2.2, 2.5, 0.5, 0.5], [5.0, 0.7, 0.6, 0.8], [-0.4, 0.5, 0.9, 0.5]]) b.box(ww, hh, 0.02, x, y, d / 2 + 0.112, stain, { rz: x * 0.05 });
    for (const [x, z, r] of [[4.4, 5.0, 0.38], [4.95, 5.2, 0.3], [4.5, 5.55, 0.26]]) { b.ball(r, x, r * 0.8, z, '#2b3036', { mat: 'gloss', seg: 10 }); b.cyl(0.02, 0.07, 0.12, x, r * 1.5, z, '#2b3036', { seg: 6 }); }
  }
}

/** Jardín delantero. El terreno va de x=-7 a 7.5 y de z=4 (casa) a z=12.5 (vereda). */
export function garden(b: Builder, s: HouseStyle, seed = 0) {
  const dry = s.garden === 'seco', { door } = HOUSE;
  const x0 = -7, x1 = 6.2, zEnd = 12.4;
  b.floor(x1 - x0, zEnd - 4, (x0 + x1) / 2, 0.012, (zEnd + 4) / 2, dry ? '#c3a865' : '#72bd4c', { mat: 'grass', tex: 5 });
  b.floor(1.6, zEnd - 5.7, door.x, 0.026, (zEnd + 5.7) / 2, '#d8cbb8', { mat: 'tile', tex: 1.6 });
  if (dry) {
    for (let i = 0; i < 9; i++) { const x = -6.4 + ((i * 3.7 + seed) % 12), z = 6 + ((i * 2.3) % 6); if (Math.abs(x - door.x) < 1.2) continue; for (let k = -1; k < 2; k++) b.cyl(0.004, 0.03, 0.3, x + k * 0.07, 0, z, '#a58a4a', { rz: k * 0.35, seg: 4 }); }
    b.cyl(0.09, 0.16, 1.7, -5, 0, 9, '#7c6248', { seg: 8, solid: true, cam: false }); b.cyl(0.03, 0.06, 1, -4.72, 1.25, 9, '#7c6248', { rz: -0.8, seg: 6 }); b.cyl(0.03, 0.06, 0.9, -5.3, 1.35, 9.05, '#7c6248', { rz: 0.7, seg: 6 });
  } else {
    for (const x of [-4.8, -3.6, -2.4, -1.2, 3.4, 4.6]) bush(b, x, 4.75, 0.9);
    for (let i = 0; i < 8; i++) for (const k of [-1, 1]) flower(b, door.x + k * (1.05 + (i % 2) * 0.16), 6 + i * 0.75, i + (k > 0 ? 2 : 0) + seed);
    if (!s.pool) for (let i = 0; i < 14; i++) { const a = i * 0.45; flower(b, -4.2 + Math.cos(a) * (0.5 + (i % 3) * 0.35), 9 + Math.sin(a) * (0.5 + (i % 3) * 0.35), i); }
  }
  if (s.garden === 'palmeras') {
    for (const [x, z] of [[-6, 6.4], [5.2, 10.8], [-6, 11.4]]) { b.at(x, z, x, () => palm(b, 4.6)); }
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { b.cyl(0.03, 0.04, 0.42, door.x + k * 0.92, 0, 6.2 + i * 1.4, '#2c3238', { seg: 6 }); b.ball(0.08, door.x + k * 0.92, 0.47, 6.2 + i * 1.4, '#ffdf9a', { mat: 'glow', seg: 8 }); }
    if (!s.pool) { b.cyl(0.9, 1.0, 0.35, -4.2, 0, 9, '#e6dccb', { solid: true, cam: false }); b.cyl(0.78, 0.78, 0.02, -4.2, 0.33, 9, '#4cb8d8', { mat: 'pool' }); b.cyl(0.12, 0.18, 0.9, -4.2, 0.2, 9, '#e6dccb'); b.cyl(0.42, 0.15, 0.16, -4.2, 1.0, 9, '#e6dccb'); }
  }
  const gate = [door.x - 1.0, door.x + 1.0];
  const runs: [number, number, number, number][] = [[x0, zEnd, gate[0], zEnd], [gate[1], zEnd, x1, zEnd], [x0, 4, x0, zEnd]];
  if (s.fence === 'madera') for (const [ax, az, bx, bz] of runs) {
    const L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
    b.at((ax + bx) / 2, (az + bz) / 2, ry, () => {
      const n = Math.round(L / 0.24);
      for (let i = 0; i <= n; i++) { const x = -L / 2 + (i * L) / n; b.box(0.13, 0.85, 0.04, x, 0.05, 0, '#fffdf6'); b.cyl(0, 0.092, 0.1, x, 0.9, 0, '#fffdf6', { seg: 4, ry: Math.PI / 4 }); }
      for (const y of [0.25, 0.65]) b.box(L, 0.08, 0.04, 0, y, -0.04, '#f0ece2');
      b.block(L, 1, 0.12, 0, 0, 0, false);
    });
  }
  if (s.fence === 'muro') for (const [ax, az, bx, bz] of runs) {
    const L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
    b.at((ax + bx) / 2, (az + bz) / 2, ry, () => {
      b.box(L, 0.75, 0.26, 0, 0, 0, '#f3efe7'); b.box(L + 0.05, 0.1, 0.34, 0, 0.75, 0, '#3a3f45');
      for (let i = 0; i < 5; i++) b.box(L, 0.05, 0.05, 0, 0.93 + i * 0.13, 0, '#8d5b36');
      const n = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= n; i++) { const x = -L / 2 + (i * L) / n; b.box(0.12, 0.8, 0.12, x, 0.8, 0, '#3a3f45'); b.box(0.16, 0.1, 0.16, x, 1.6, 0, '#ffe1a0', { mat: 'glow' }); }
      b.block(L, 1.6, 0.26, 0, 0, 0, false);
    });
  }
  if (s.pool) {
    // Piscina con borde, escalera, tumbona y sombrilla
    b.at(-4.05, 8.6, 0, () => {
      b.box(5.2, 0.16, 4.6, 0, 0, 0, '#efe4d0', { r: 0.05 }); b.box(4.3, 0.03, 3.4, 0, 0.15, -0.2, '#1f86b5');
      b.floor(4.3, 3.4, 0, 0.19, -0.2, '#3fc4ea', { mat: 'pool', tex: 3 });
      for (const [w, d, x, z] of [[4.7, 0.2, 0, 1.6], [4.7, 0.2, 0, -2.0], [0.2, 3.6, 2.25, -0.2], [0.2, 3.6, -2.25, -0.2]]) b.box(w, 0.1, d, x, 0.15, z, '#fffaf0', { r: 0.03 });
      for (const k of [-0.25, 0.25]) { b.cyl(0.03, 0.03, 0.85, 1.2 + k, 0.15, 1.68, '#dfe5ea', { mat: 'gloss', seg: 8 }); b.cyl(0.03, 0.03, 0.4, 1.2 + k, 0.8, 1.5, '#dfe5ea', { mat: 'gloss', seg: 8, rx: Math.PI / 2 }); }
      b.add(new THREE.TorusGeometry(0.42, 0.14, 10, 20), '#ff6f91', -0.8, 0.27, -0.6, { rx: Math.PI / 2, mat: 'gloss' });
      b.block(4.9, 0.7, 3.9, 0, 0, -0.2, false);
      if (s.garden !== 'palmeras') { b.cyl(0.035, 0.035, 2.3, -2.1, 0.1, 2.0, '#ffffff', { seg: 8 }); b.cyl(0.05, 1.3, 0.5, -2.1, 2.2, 2.0, '#ff7a59', { seg: 10 }); }
      b.box(0.62, 0.1, 1.5, -1.1, 0.34, 2.0, '#ffffff', { r: 0.04, ry: Math.PI / 2 }); b.box(0.62, 0.1, 0.7, -2.05, 0.5, 2.0, '#ffffff', { r: 0.04, ry: Math.PI / 2, rz: -0.6 });
    });
  }
}

export function palm(b: Builder, h = 6) {
  for (let i = 0; i < 6; i++) b.cyl(0.13 - i * 0.008, 0.17 - i * 0.008, h / 6 + 0.02, Math.sin(i * 0.35) * 0.18, (i * h) / 6, 0, i % 2 ? '#a07a52' : '#8f6b46', { seg: 8 });
  b.block(0.4, 2.5, 0.4, 0, 0, 0, false);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(0.62, 2.7, 2, 6); g.translate(0, 1.35, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / 2.7, x = p.getX(k) * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) * 1.15; p.setXYZ(k, x, 0.55 * Math.sin(t * 2.3) - t * t * 1.35 - Math.abs(x) * 0.5, t * 2.35); }
    g.computeVertexNormals();
    const back = g.clone(); const id = back.index!; for (let k = 0; k < id.count; k += 3) { const a = id.getX(k); id.setX(k, id.getX(k + 1)); id.setX(k + 1, a); } back.computeVertexNormals();
    for (const q of [g, back]) b.add(q, i % 2 ? '#4f9d45' : '#62b04f', Math.sin(1.75) * 0.18, h + 0.05, 0, { ry: (i * Math.PI * 2) / 9 });
  }
  for (let i = 0; i < 3; i++) b.ball(0.11, 0.18 + Math.cos(i * 2.1) * 0.15, h - 0.08, Math.sin(i * 2.1) * 0.15, '#7a5230', { seg: 8 });
}

export const bullPoster = () => canvasTex(256, 340, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 340); g.addColorStop(0, '#0f5b43'); g.addColorStop(1, '#0a2e27'); c.fillStyle = g; c.fillRect(0, 0, 256, 340);
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 10; c.lineJoin = 'round'; c.beginPath(); c.moveTo(26, 236); c.lineTo(84, 176); c.lineTo(126, 208); c.lineTo(214, 92); c.stroke();
  c.fillStyle = '#ffcf4a'; c.beginPath(); c.moveTo(236, 62); c.lineTo(226, 122); c.lineTo(186, 88); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 40px "Arial Black", Arial'; c.fillText('BULL RUN', 128, 296);
}, false);

/** Muebles del interior, en coordenadas de la casa. */
export function furniture(b: Builder) {
  // Dormitorio (atrás a la izquierda)
  b.box(2.1, 0.32, 2.3, -4.1, 0.05, -2.65, '#8b5a37', { r: 0.05 }); b.box(1.95, 0.3, 2.15, -4.1, 0.34, -2.62, '#f6f1e7', { r: 0.12 });
  b.box(2.0, 0.2, 1.45, -4.1, 0.5, -2.2, '#2f8f74', { r: 0.09 }); b.box(2.02, 0.06, 0.4, -4.1, 0.69, -2.78, '#ffffff', { r: 0.03 });
  b.box(2.2, 1.15, 0.14, -4.1, 0.05, -3.8, '#7a4d2e', { r: 0.05 }); b.box(1.2, 0.2, 0.42, -4.1, 0.6, -3.42, '#ffffff', { r: 0.09 });
  b.block(2.2, 0.8, 2.4, -4.1, 0, -2.7, false);
  b.box(0.55, 0.5, 0.45, -2.6, 0, -3.55, '#9a6a43', { r: 0.03, solid: true, cam: false }); b.cyl(0.05, 0.09, 0.24, -2.6, 0.5, -3.55, '#d9c4a0'); b.cyl(0.12, 0.2, 0.24, -2.6, 0.72, -3.55, '#ffd58f', { mat: 'glow' });
  // Escritorio con PC
  b.box(1.9, 0.07, 0.75, -0.6, 0.72, -3.42, '#b98455', { r: 0.02 }); for (const x of [-1.45, 0.25]) b.box(0.07, 0.72, 0.6, x, 0, -3.42, '#3a3f46');
  b.box(0.95, 0.56, 0.05, -0.6, 1.0, -3.62, '#1a1e24', { r: 0.02 }); b.box(0.88, 0.49, 0.02, -0.6, 1.035, -3.588, '#0d3b30', { mat: 'neon' });
  [0.06, 0.12, 0.09, 0.2, 0.17, 0.28, 0.34].forEach((h, i) => b.box(0.07, h, 0.022, -0.92 + i * 0.108, 1.08, -3.58, i % 3 === 2 ? '#ff6b5e' : '#3ddc97', { mat: 'neon' }));
  b.box(0.1, 0.22, 0.1, -0.6, 0.79, -3.64, '#1a1e24'); b.box(0.5, 0.025, 0.17, -0.6, 0.795, -3.28, '#2a2f37'); b.box(0.22, 0.5, 0.46, 0.05, 0.0, -3.45, '#15181d', { r: 0.02 }); b.box(0.01, 0.4, 0.02, -0.07, 0.05, -3.25, '#3ddc97', { mat: 'neon' });
  b.block(1.95, 1.2, 0.8, -0.6, 0, -3.42, false);
  chair(b, -0.6, -2.7, Math.PI, '#d9533f');
  // Sala
  b.floor(3.6, 2.4, -3.0, 0.025, 1.6, '#3f7f8c'); b.floor(3.3, 2.1, -3.0, 0.03, 1.6, '#f1ddb8'); b.floor(2.7, 1.5, -3.0, 0.035, 1.6, '#d96b4c');
  b.at(-2.9, 0.35, 0, () => { b.box(2.3, 0.42, 0.95, 0, 0.08, 0, '#e9a13b', { r: 0.1 }); b.box(2.3, 0.62, 0.28, 0, 0.35, -0.38, '#dd9430', { r: 0.1 }); for (const k of [-1, 1]) b.box(0.26, 0.6, 0.95, k * 1.08, 0.08, 0, '#dd9430', { r: 0.1 }); b.box(0.42, 0.42, 0.14, -0.62, 0.52, -0.12, '#2f8f74', { r: 0.06, rx: -0.25 }); b.box(0.42, 0.42, 0.14, 0.66, 0.52, -0.12, '#f7f1e3', { r: 0.06, rx: -0.25 }); b.block(2.4, 0.9, 1, 0, 0, 0, false); });
  b.box(1.9, 0.4, 0.42, -2.95, 0, 3.55, '#7a4d2e', { r: 0.03, solid: true, cam: false }); b.box(1.35, 0.76, 0.07, -2.95, 0.48, 3.6, '#14171c', { r: 0.02 }); b.box(1.26, 0.67, 0.02, -2.95, 0.525, 3.558, '#3c7fd4', { mat: 'neon' }); b.box(1.26, 0.2, 0.022, -2.95, 0.525, 3.556, '#5fbf5b', { mat: 'neon' }); b.ball(0.09, -2.6, 1.02, 3.55, '#ffe27a', { mat: 'neon', s: [1, 1, 0.1] });
  // Cocina
  const cz = -3.6;
  b.box(2.6, 0.88, 0.62, 3.3, 0, cz, '#f2ede2', { solid: true, cam: false }); b.box(2.7, 0.06, 0.7, 3.3, 0.88, cz + 0.02, '#4a4f57', { mat: 'gloss' });
  for (let i = 0; i < 4; i++) { b.box(0.58, 0.7, 0.03, 2.34 + i * 0.64, 0.1, cz + 0.32, '#5fa7a0', { r: 0.01 }); b.box(0.16, 0.03, 0.04, 2.34 + i * 0.64, 0.7, cz + 0.35, '#e2e4e6', { mat: 'gloss' }); }
  b.box(0.7, 0.02, 0.45, 2.7, 0.94, cz, '#17191d', { mat: 'gloss' }); b.cyl(0.16, 0.15, 0.18, 2.6, 0.96, cz, '#d8433a', { mat: 'gloss' }); b.box(0.6, 0.03, 0.4, 3.9, 0.93, cz, '#c7ccd1', { mat: 'gloss' }); b.cyl(0.02, 0.02, 0.3, 3.9, 0.94, cz - 0.2, '#c7ccd1', { mat: 'gloss', seg: 8 });
  for (let i = 0; i < 2; i++) b.box(1.0, 0.7, 0.34, 2.55 + i * 1.02 - (i ? 0 : 0.02), 1.75 + 0, cz - 0.15 - 0.02, '#5fa7a0', { r: 0.02 });
  b.box(0.78, 1.8, 0.7, 5.0, 0, cz + 0.02, '#e9eef0', { r: 0.06, mat: 'gloss', solid: true, cam: false }); b.box(0.8, 0.02, 0.71, 5.0, 1.15, cz + 0.02, '#9fa8ad'); b.box(0.04, 0.4, 0.05, 4.7, 1.25, cz + 0.4, '#9fa8ad', { mat: 'gloss' });
  // Mesa
  b.cyl(0.62, 0.62, 0.06, 3.7, 0.72, 0.2, '#b98455', { seg: 24 }); b.cyl(0.07, 0.07, 0.72, 3.7, 0, 0.2, '#3a3f46'); b.cyl(0.35, 0.38, 0.04, 3.7, 0, 0.2, '#3a3f46'); b.block(1.1, 0.8, 1.1, 3.7, 0, 0.2, false);
  stool(b, 4.65, 0.2); stool(b, 3.7, 1.15); b.cyl(0.05, 0.04, 0.12, 3.5, 0.78, 0.3, '#ffffff'); b.box(0.32, 0.02, 0.24, 3.9, 0.78, 0.1, '#f1f1f1', { ry: 0.3 });
  // Estante, planta y percha
  b.box(0.3, 1.9, 1.2, -5.24, 0, 2.6, '#8b5a37', { solid: true, cam: false }); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) b.box(0.2, 0.24 + ((i * 7 + r) % 3) * 0.04, 0.09, -5.05, 0.2 + r * 0.44, 2.14 + i * 0.13, ['#d9533f', '#2f8f74', '#e9a13b', '#3b6fb0', '#f1ead9'][(i + r * 2) % 5]);
  plant(b, 5.0, 3.35); plant(b, -5.0, 0.2, 0.8);
}
function stool(b: Builder, x: number, z: number) { b.cyl(0.2, 0.2, 0.06, x, 0.45, z, '#d9533f'); for (let i = 0; i < 3; i++) b.cyl(0.02, 0.025, 0.46, x + Math.cos(i * 2.1) * 0.13, 0, z + Math.sin(i * 2.1) * 0.13, '#3a3f46', { seg: 6 }); }
export function chair(b: Builder, x: number, z: number, ry: number, c: string) {
  b.at(x, z, ry, () => { b.box(0.52, 0.09, 0.5, 0, 0.43, 0, c, { r: 0.04 }); b.box(0.48, 0.62, 0.08, 0, 0.55, -0.25, c, { r: 0.04, rx: -0.08 }); b.cyl(0.03, 0.03, 0.36, 0, 0.08, 0, '#2c3036', { seg: 8 }); for (let i = 0; i < 5; i++) b.box(0.05, 0.04, 0.3, Math.sin(i * 1.257) * 0.14, 0.04, Math.cos(i * 1.257) * 0.14, '#2c3036', { ry: i * 1.257 }); });
}
export function plant(b: Builder, x: number, z: number, k = 1, y = 0) {
  b.cyl(0.2 * k, 0.15 * k, 0.34 * k, x, y, z, '#d98256');
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.05; b.ball(0.17 * k, x + Math.cos(a) * r * k * 1.4, y + (0.55 + (i % 4) * 0.17) * k, z + Math.sin(a) * r * k * 1.4, i % 2 ? '#3f8f4a' : '#55a856', { seg: 8, s: [0.7, 1.35, 0.7] }); }
}

/** Casa del jugador: se reconstruye completa cada vez que cambia la fachada. */
export class Home {
  group = new THREE.Group();
  colliders: Builder['colliders'] = [];
  private built?: THREE.Group;
  private door = new THREE.Group();
  private doorMesh?: THREE.Group;
  private open = 0;
  pop = 0;

  constructor(public x: number, public z: number) {
    const { door, d } = HOUSE;
    this.door.position.set(x + door.x - door.w / 2, 0, z + d / 2);
    this.group.add(this.door);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1), new THREE.MeshStandardMaterial({ map: bullPoster(), roughness: 0.7 }));
    poster.position.set(x + 0.75, 1.95, z - d / 2 + 0.13); this.group.add(poster);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), new THREE.MeshStandardMaterial({ map: signTex('23', '#10352c', '#ffcf4a', 128, 72), roughness: 0.6 }));
    num.position.set(x + 2.2, 1.45, z + d / 2 + 0.13); this.group.add(num);
  }

  set(s: HouseStyle) {
    if (this.built) { this.built.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.group.remove(this.built); }
    const b = new Builder();
    b.at(this.x, this.z, 0, () => { houseShell(b, s, true); garden(b, s); furniture(b); });
    this.colliders = b.colliders;
    this.built = b.build();
    this.group.add(this.built);
    if (this.doorMesh) { this.doorMesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.door.remove(this.doorMesh); }
    const q = new Builder();
    doorLeaf(q, HOUSE.door.w, HOUSE.door.h, HOUSE.door.w / 2, 0, 0, s.door);
    this.doorMesh = q.build();
    this.door.add(this.doorMesh);
  }

  /** La puerta se abre sola cuando alguien se acerca. */
  update(dt: number, px: number, pz: number) {
    const near = Math.hypot(px - (this.x + HOUSE.door.x), pz - (this.z + HOUSE.d / 2)) < 2.1;
    const was = this.open;
    this.open += ((near ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 7));
    this.door.rotation.y = this.open * 1.75;
    if (this.pop > 0) { this.pop = Math.max(0, this.pop - dt * 1.6); const k = Math.sin(this.pop * Math.PI * 3) * this.pop * 0.03; this.built?.scale.set(1, 1 + k, 1); if (this.built) { this.built.updateMatrix(); this.built.updateMatrixWorld(true); } }
    return was < 0.15 && this.open >= 0.15;
  }

  inside(x: number, z: number) { return Math.abs(x - this.x) < HOUSE.w / 2 && Math.abs(z - this.z) < HOUSE.d / 2; }
}
