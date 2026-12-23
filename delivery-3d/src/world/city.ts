// El barrio: 9 manzanas frente al mar, con restaurantes, semáforos, huecos y rompemuelles.
import * as THREE from 'three';
import { Builder, rng, paint, mergeGeometries, type Box } from './builder';
import { foliage, signTex, mats } from './materials';
import { garden, houseShell, palm, plant, type HouseStyle } from './house';
import { parkedCar, type CarType } from '../actors/car';

export const ROADS = [-96, -32, 32, 96];
export const HALF = 6; // media pista
const BLOCKS = [-64, 0, 64];
export const EDGE = 102; // borde exterior de la pista
/** Hay semáforo en todos los cruces menos en las cuatro esquinas del barrio. */
export const hasSignal = (i: number, j: number) => i >= 0 && i < 4 && j >= 0 && j < 4 && !((i === 0 || i === 3) && (j === 0 || j === 3));

/** Rompemuelles: cruzan toda la pista. ns = la pista va de norte a sur. */
export const BUMPS: { x: number; z: number; ns: boolean }[] = [
  { x: -32, z: 0, ns: true }, { x: 32, z: -64, ns: true }, { x: 32, z: 64, ns: true }, { x: -96, z: 40, ns: true }, { x: 96, z: 0, ns: true },
  { x: 0, z: -32, ns: false }, { x: 64, z: 32, ns: false }, { x: -64, z: 32, ns: false }, { x: 0, z: 96, ns: false }, { x: 40, z: -96, ns: false },
];
/** Huecos de la pista: x, z, radio. */
export const HOLES: [number, number, number][] = (() => {
  const r = rng(404), out: [number, number, number][] = [];
  for (const p of ROADS) for (const c of BLOCKS) for (let k = 0; k < 2; k++) {
    const side = r() < 0.5 ? 1 : -1, t = c + (k ? 1 : -1) * (6 + r() * 11), o = p + side * (1.6 + r() * 2.6);
    if (r() < 0.62) out.push([o, t, 0.5 + r() * 0.35]);
    if (r() < 0.62) out.push([t, o, 0.5 + r() * 0.35]);
  }
  return out;
})();

/** Altura del suelo: la pista está un poco más abajo que la vereda. */
export function groundY(x: number, z: number) {
  if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) return 0;
  for (const cx of BLOCKS) if (Math.abs(x - cx) < 26) for (const cz of BLOCKS) if (Math.abs(z - cz) < 26) return 0;
  return -0.12;
}

export const onRoad = (x: number, z: number) => groundY(x, z) < 0;

const HOUSES: HouseStyle[] = [
  { wall: '#f3b562', roof: '#a8472f', door: '#2f6f6a', trim: '#fff7ea', garden: 'flores', fence: 'madera' },
  { wall: '#8cc6c0', roof: '#5b4a4a', door: '#e4573d', trim: '#ffffff', garden: 'flores', fence: 'no' },
  { wall: '#f1e7d6', roof: '#3f6f86', door: '#f2b632', trim: '#ffffff', garden: 'palmeras', fence: 'muro', floor2: true },
  { wall: '#e98f7a', roof: '#7c3b2e', door: '#ffffff', trim: '#fff3e2', garden: 'flores', fence: 'madera' },
  { wall: '#a9c58a', roof: '#6a4a3a', door: '#8a3b2a', trim: '#fffbef', garden: 'flores', fence: 'no', floor2: true },
  { wall: '#c9b3dd', roof: '#574c74', door: '#ffcf4a', trim: '#ffffff', garden: 'palmeras', fence: 'madera' },
];

export interface City { group: THREE.Group; colliders: Box[]; bins: [number, number][]; lamps: [number, number][]; signals: { group: THREE.Group; set(phase: number): void } }

export function buildCity(scene: THREE.Scene): City {
  const colliders: Box[] = [], group = new THREE.Group(), r = rng(77);
  const flush = (b: Builder) => { group.add(b.build()); colliders.push(...b.colliders); };
  const trees: [number, number, number, number][][] = [[], [], []];
  const tree = (x: number, z: number, kind = Math.floor(r() * 2), s = 0.85 + r() * 0.35) => { trees[kind].push([x, z, s, r() * 6]); colliders.push({ x0: x - 0.22, x1: x + 0.22, z0: z - 0.22, z1: z + 0.22, y0: 0, y1: 3, cam: false }); };
  const lamps: [number, number][] = [], bins: [number, number][] = [], signs = new THREE.Group();

  const sign = (text: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry: number, sub?: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg, 512, Math.round((512 * h) / w), sub), color: '#e8e8e8' }));
    m.position.set(x, y, z); m.rotation.y = ry; signs.add(m);
  };

  // ---------- Suelo, pistas y marcas ----------
  const g = new Builder();
  g.floor(2 * EDGE, 2 * EDGE, 0, -0.12, 0, '#5d6168', { mat: 'asphalt', tex: 9 });
  for (const p of ROADS) for (const c of BLOCKS) for (let i = -5; i <= 5; i++) { g.floor(0.16, 2.2, p, -0.1, c + i * 4.6, '#ffd25a'); g.floor(2.2, 0.16, c + i * 4.6, -0.1, p, '#ffd25a'); }
  for (const p of ROADS) for (const c of BLOCKS) for (const s of [-1, 1]) {
    if (Math.abs(p) === 96) { const o = p + Math.sign(p) * -5.7; g.floor(0.12, 50, o, -0.1, c, '#f1f1ec'); g.floor(50, 0.12, c, -0.1, o, '#f1f1ec'); }
    // Cruces peatonales y línea de parada
    for (let k = -4; k <= 4; k++) { g.floor(0.62, 2.6, p + k * 1.25, -0.1, c + s * 24.2, '#f4f4ef'); g.floor(2.6, 0.62, c + s * 24.2, -0.1, p + k * 1.25, '#f4f4ef'); }
  }
  for (const cx of BLOCKS) for (const cz of BLOCKS) {
    g.box(52, 0.12, 52, cx, -0.12, cz, '#b9b5ac', { r: 0.05 });
    g.floor(51.4, 51.4, cx, 0.004, cz, '#d6d0c4', { mat: 'tile', tex: 2.2 });
  }
  for (const b of BUMPS) g.at(b.x, b.z, b.ns ? 0 : Math.PI / 2, () => {
    const h = new THREE.CylinderGeometry(0.62, 0.62, 11.4, 16, 1, false); h.scale(0.24, 1, 1); h.rotateZ(Math.PI / 2); g.add(h, '#33363b', 0, -0.13, 0);
    for (let i = -5; i <= 5; i++) if (i % 2) g.box(0.95, 0.06, 0.7, i * 1.03, -0.04, 0, '#ffd23f', { r: 0.02 });
  });
  for (const [x, z, q] of HOLES) for (const [k, y, c] of [[1.3, -0.108, '#4a4d53'], [1, -0.102, '#26282c'], [0.62, -0.097, '#6d4f36']] as const) {
    const n = 11, sh = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2, R = q * k * (0.86 + 0.2 * Math.sin((i % n) * 2.3 + x)); if (i) sh.lineTo(Math.cos(a) * R, Math.sin(a) * R); else sh.moveTo(Math.cos(a) * R, Math.sin(a) * R); }
    const f = new THREE.ShapeGeometry(sh); f.rotateX(-Math.PI / 2); g.add(f, c, x, y, z);
  }
  // Vereda exterior y terreno de alrededor
  for (const s of [-1, 1]) {
    g.box(212, 0.12, 5, 0, -0.12, s * (EDGE + 2.5), '#b9b5ac'); g.floor(212, 5, 0, 0.004, s * (EDGE + 2.5), '#d6d0c4', { mat: 'tile', tex: 2.2 });
  }
  g.box(5, 0.12, 204, EDGE + 2.5, -0.12, 0, '#b9b5ac'); g.floor(5, 204, EDGE + 2.5, 0.004, 0, '#d6d0c4', { mat: 'tile', tex: 2.2 });
  g.box(11, 0.12, 214, -EDGE - 5.5, -0.12, 0, '#c9b99c'); g.floor(11, 214, -EDGE - 5.5, 0.004, 0, '#ecd9b8', { mat: 'tile', tex: 3.2 });
  for (const s of [-1, 1]) g.floor(900, 340, 336, -0.02, s * (EDGE + 175), '#86bf5c', { mat: 'grass', tex: 14 });
  g.floor(340, 214, EDGE + 175, -0.02, 0, '#86bf5c', { mat: 'grass', tex: 14 });
  const sand = new THREE.PlaneGeometry(30, 900, 6, 40); sand.rotateX(-Math.PI / 2);
  const sp = sand.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getX(i) * 0.09 + Math.sin(sp.getZ(i) * 0.09) * 0.16 * (1 - Math.abs(sp.getX(i)) / 15)); sand.computeVertexNormals();
  g.add(sand, '#f3dca6', -126, -1.5, 0, { mat: 'grass', tex: 9 });
  for (const s of [-1, 1]) g.box(3, 1.4, 343, -112.5, -1.45, s * 278, '#c7b08a');
  flush(g);

  // ---------- Malecón ----------
  const mal = new Builder();
  for (let z = -100; z <= 100; z += 2.5) mal.cyl(0.045, 0.045, 1, -112.5, 0, z, '#f7f5ee', { seg: 6 });
  for (const y of [0.55, 0.98]) mal.box(0.07, 0.06, 204, -112.5, y, 0, '#f7f5ee');
  mal.block(0.4, 1.2, 230, -112.6, 0, 0, false);
  for (let z = -84; z <= 90; z += 14) mal.at(-109.8, z, z, () => palm(mal, 6.2 + r() * 1.4));
  for (let z = -77; z <= 80; z += 28) mal.at(-109.4, z, Math.PI / 2, () => bench(mal));
  for (let i = 0; i < 9; i++) { const z = -76 + i * 19, x = -121 - (i % 3) * 2.5, c = ['#ff6b5e', '#ffcf4a', '#3fb0d8'][i % 3], y = (x + 126) * 0.09 - 1.5; mal.cyl(0.04, 0.04, 2.2, x, y, z, '#ffffff', { seg: 6 }); mal.cyl(0.05, 1.5, 0.55, x, y + 2, z, c, { seg: 10 }); mal.box(0.8, 0.06, 1.9, x + 1.4, y + 0.24, z + 0.4, i % 2 ? '#ffffff' : c, { ry: 0.2 }); }
  flush(mal);

  // ---------- Manzana de la casa y vecinos ----------
  const house = (b: Builder, x: number, z: number, ry: number, i: number) => {
    const s = HOUSES[i % HOUSES.length];
    b.at(x, z, ry, () => { houseShell(b, s, false, i); garden(b, s, i); b.floor(4.4, 8.4, 8.4, 0.02, 8.3, '#c9c3b8', { mat: 'tile', tex: 2.8 }); b.block(11, 3.2, 8, 0, 0, 0); });
    if (r() < 0.6) { const q = new THREE.Vector3(8.5, 0, 7.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); parkedCar(b, x + q.x, z + q.z, ry, (['sedan', 'suv', 'hatch'] as CarType[])[i % 3], ['#e9ecef', '#2f6fb0', '#d9533f', '#3a3f46', '#e9a13b'][i % 5], 0); }
  };
  const yard = (b: Builder, cx: number, cz: number) => { b.floor(45, 45, cx, 0.008, cz, '#7cc054', { mat: 'grass', tex: 6 }); };
  {
    const b = new Builder(); yard(b, -64, -64);
    house(b, -57, -54.5, 0, 2);
    house(b, -78.5, -54.5, 0, 1);
    house(b, -78.5, -73.5, Math.PI, 3); house(b, -58, -73.5, Math.PI, 5);
    for (const [x, z] of [[-43.6, -56], [-68.8, -64], [-49, -64], [-43.6, -60]]) tree(x, z);
    flush(b);
  }
  {
    const b = new Builder(); yard(b, 0, -64);
    house(b, -13, -54.5, 0, 2); house(b, 8.5, -54.5, 0, 0); house(b, -9, -73.5, Math.PI, 4); house(b, 13, -73.5, Math.PI, 1);
    for (const [x, z] of [[0, -64], [-19, -64], [19, -64], [20, -46]]) tree(x, z);
    flush(b);
  }
  {
    const b = new Builder(); yard(b, -64, 0);
    house(b, -54.5, -8.5, Math.PI / 2, 0); house(b, -54.5, 13, Math.PI / 2, 4); house(b, -73.5, -13, -Math.PI / 2, 2); house(b, -73.5, 8.5, -Math.PI / 2, 5);
    for (const [x, z] of [[-64, 0], [-64, 18], [-64, -18], [-46, 2]]) tree(x, z);
    flush(b);
  }

  // ---------- Parque ----------
  {
    const b = new Builder(); yard(b, 0, 0);
    for (const a of [0, 1, 2, 3]) b.at(0, 0, (a * Math.PI) / 2, () => b.floor(3, 17, 0, 0.02, 14.2, '#e6d3b0', { mat: 'tile', tex: 2 }));
    const ring = new THREE.RingGeometry(5.6, 8.6, 40); ring.rotateX(-Math.PI / 2); b.add(ring, '#e6d3b0', 0, 0.024, 0, { mat: 'tile', tex: 2 });
    b.cyl(4.4, 4.6, 0.5, 0, 0, 0, '#efe6d6', { seg: 32, solid: true, cam: false }); b.cyl(4.1, 4.1, 0.04, 0, 0.44, 0, '#3db7dd', { mat: 'pool', seg: 32 });
    b.cyl(0.3, 0.5, 1.8, 0, 0.3, 0, '#efe6d6'); b.cyl(1.5, 0.4, 0.35, 0, 1.6, 0, '#efe6d6', { seg: 20 }); b.cyl(1.3, 1.3, 0.03, 0, 1.93, 0, '#3db7dd', { mat: 'pool', seg: 20 });
    // Monumento al pollo a la brasa
    b.at(0, 0, 0.7, () => chicken(b), 1.95);
    kiosk(b, sign);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; b.at(Math.sin(a) * 9.6, Math.cos(a) * 9.6, a + Math.PI, () => bench(b)); }
    // Juegos para niños
    b.floor(9, 8, 15.4, 0.02, -15.4, '#f0cf8f', { mat: 'grass', tex: 4 });
    b.box(0.12, 2.4, 0.12, 12.6, 0, -13.5, '#e4573d'); b.box(0.12, 2.4, 0.12, 16.2, 0, -13.5, '#e4573d'); b.box(3.8, 0.12, 0.12, 14.4, 2.35, -13.5, '#2f7fd1'); for (const x of [13.6, 15.2]) { for (const k of [-0.22, 0.22]) b.box(0.02, 1.8, 0.02, x + k, 0.55, -13.5, '#444'); b.box(0.52, 0.05, 0.24, x, 0.52, -13.5, '#ffcf4a'); }
    b.box(1.3, 0.1, 1.3, 17.8, 1.6, -17.6, '#ffcf4a'); for (const kx of [-0.6, 0.6]) for (const kz of [-0.6, 0.6]) b.box(0.1, 2.5, 0.1, 17.8 + kx, 0, -17.6 + kz, '#2f7fd1'); b.box(0.8, 0.07, 3, 15.9, 0.8, -17.6, '#e4573d', { ry: Math.PI / 2, rx: 0.56 }); b.cyl(0, 1.25, 0.8, 17.8, 2.5, -17.6, '#e4573d', { seg: 4, ry: Math.PI / 4 });
    b.block(1.6, 2, 1.6, 17.8, 0, -17.6, false);
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 11 + r() * 11, x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) < 3 || Math.abs(z) < 3 || (x > 9 && z < -9)) continue; tree(x, z, Math.floor(r() * 2), 0.9 + r() * 0.5); }
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.28; if (Math.abs(Math.sin(a * 2)) < 0.35) continue; b.ball(0.32, Math.sin(a) * 9.05, 0.2, Math.cos(a) * 9.05, ['#ff5d6c', '#ffd23f', '#ff8fc7', '#5fae4b'][i % 4], { seg: 7 }); }
    flush(b);
  }

  // ---------- Tiendas ----------
  const shop = (b: Builder, x: number, z: number, ry: number, w: number, floors: number, wall: string, awn: string, name: string, bg: string, fg: string, sub?: string) => {
    b.at(x, z, ry, () => {
      const d = 13, F = d / 2;
      b.box(w, 3.9, d, 0, 0, 0, wall, { solid: true });
      if (floors > 1) b.tower(w - 0.02, (floors - 1) * 3.1, d - 0.02, 0, 3.9, 0, wall, 3.1);
      const top = 3.9 + (floors - 1) * 3.1; b.box(w + 0.3, 0.35, d + 0.3, 0, top, 0, '#f7f2e6'); b.box(1.6, 1.0, 1.4, w * 0.2, top + 0.3, -2, '#c9ced2'); b.cyl(0.6, 0.6, 1.1, -w * 0.25, top + 0.3, -1, '#8a6f58');
      const ww = w - 3.4; b.box(ww, 2.2, 0.08, -0.9, 0.55, F + 0.02, '#2b4452', { mat: 'gloss' }); b.box(ww - 0.2, 0.9, 0.09, -0.9, 0.65, F + 0.03, '#ffd9a0', { mat: 'glow' });
      const n = Math.max(2, Math.round(ww / 1.9)); for (let i = 0; i <= n; i++) b.box(0.09, 2.3, 0.14, -0.9 - ww / 2 + (i * ww) / n, 0.5, F + 0.05, '#fffaf0');
      b.box(ww + 0.2, 0.5, 0.2, -0.9, 0, F + 0.05, '#8d7a68'); b.box(1.1, 2.4, 0.1, w / 2 - 1.1, 0, F + 0.03, awn); b.box(0.8, 1.5, 0.12, w / 2 - 1.1, 0.7, F + 0.03, '#a9d3e3', { mat: 'gloss' });
      const m = Math.round(w / 0.7); for (let i = 0; i < m; i++) b.box(w / m, 0.06, 1.5, -w / 2 + (i + 0.5) * (w / m), 2.75, F + 0.68, i % 2 ? '#ffffff' : awn, { rx: 0.42 });
      plant(b, -w / 2 + 0.5, F + 0.5, 1.1);
      const p = b.world(0, 3.42, F + 0.09); sign(name, bg, fg, w * 0.82, 0.86, p.x, p.y, p.z, ry, sub);
    });
  };
  {
    const b = new Builder(), z = -48;
    shop(b, 48.5, z, 0, 13, 2, '#f0d2b0', '#2f8f74', 'CHIFA DRAGÓN GORDO', '#a3161c', '#ffd23f'); shop(b, 62.6, z, 0, 14, 3, '#e9836a', '#d8433a', 'DOÑA GRASA BURGER', '#ffcf2e', '#7a1d12'); shop(b, 77.8, z, 0, 15, 2, '#cfe2e6', '#2f7fd1', 'FARMA FELIZ', '#ffffff', '#1f8a4c');
    shop(b, 52, -80, Math.PI, 16, 3, '#f2c25e', '#e4573d', 'BODEGA DOÑA LUCHA', '#d8433a', '#ffffff'); shop(b, 73, -80, Math.PI, 18, 4, '#b7cfa4', '#574c74', 'EL POLLO BRAVO', '#7a1d12', '#ffd23f', 'Pollos a la brasa');
    b.floor(45, 17, 64, 0.01, -64, '#a9a59c', { mat: 'asphalt', tex: 8 }); for (let i = 0; i < 5; i++) parkedCar(b, 47 + i * 8, -64, i % 2 ? 0.0 : Math.PI, (['sedan', 'van', 'suv', 'hatch', 'sedan'] as CarType[])[i], ['#c9ced2', '#ffffff', '#27424f', '#e9a13b', '#8d2f2f'][i], 0);
    flush(b);
  }
  {
    const b = new Builder();
    shop(b, -48, 50, Math.PI / 2, 15, 2, '#bfe4ee', '#1f86b5', 'LM3 POOL', '#0d5d8a', '#ffffff', 'Piscinas y equipos'); shop(b, -48, 66, Math.PI / 2, 14, 3, '#f3e3c4', '#d8433a', 'CEVICHERÍA', '#0f6f8f', '#ffffff', 'El Puerto'); shop(b, -48, 81, Math.PI / 2, 12, 2, '#eab0a0', '#8d5bc1', 'TALLER EL TÍO', '#1b1f26', '#ffcf4a', 'Motos y parches');
    b.tower(16, 25, 18, -78, 0, 53, '#f4e6cf', 3.1, true); b.tower(16, 31, 18, -78, 0, 76, '#cfe0ea', 3.1, true); for (const [z, h] of [[53, 25], [76, 31]]) { b.box(16.4, 0.6, 18.4, -78, h, z, '#ffffff'); b.box(16.6, 3.2, 18.6, -78, 0, z, '#8f7a66'); for (let i = 1; i < h / 3.1 - 1; i++) b.box(1.3, 0.9, 14, -86.4, i * 3.1 + 0.4, z, '#ffffff'); }
    b.floor(12, 45, -63, 0.01, 64, '#7cc054', { mat: 'grass', tex: 6 }); for (const z of [46, 56, 66, 76, 85]) tree(-62, z);
    // Muestra de piscina frente a LM3 Pool
    b.box(2.4, 0.5, 3.4, -39.9, 0, 45.6, '#ffffff', { r: 0.08, solid: true, cam: false }); b.floor(2.0, 3.0, -39.9, 0.51, 45.6, '#3fc4ea', { mat: 'pool' });
    flush(b);
  }

  // ---------- Centro financiero ----------
  const skyscraper = (b: Builder, x: number, z: number, w: number, d: number, h: number, c: string, base: string) => {
    b.box(w + 0.8, 4.4, d + 0.8, x, 0, z, base, { solid: true }); b.box(w + 1.0, 0.4, d + 1.0, x, 4.4, z, '#f3efe6');
    for (const s of [-1, 1]) { b.box(w - 2, 2.6, 0.1, x, 0.6, z + s * (d / 2 + 0.42), '#ffdca2', { mat: 'glow' }); b.box(0.1, 2.6, d - 2, x + s * (w / 2 + 0.42), 0.6, z, '#ffdca2', { mat: 'glow' }); }
    b.tower(w, h, d, x, 4.8, z, c, 3); b.tower(w * 0.7, h * 0.28, d * 0.7, x, 4.8 + h, z, c, 3); b.box(w * 0.7 + 0.5, 0.6, d * 0.7 + 0.5, x, 4.8 + h * 1.28, z, base); b.cyl(0.05, 0.14, 8, x, 5.4 + h * 1.28, z, '#c9ced2', { seg: 6 });
  };
  {
    const b = new Builder();
    skyscraper(b, 52, -11, 15, 15, 34, '#cfe0ff', '#41506b'); skyscraper(b, 75, -10, 17, 17, 48, '#ffe2c4', '#7c5540'); skyscraper(b, 53, 12, 16, 14, 42, '#d9f0ea', '#2f6f6a'); skyscraper(b, 76, 13, 15, 15, 30, '#f0d3da', '#6b4a5a');
    for (const [x, z] of [[64, 0], [64, 20], [64, -20], [43, 1], [85, 1]]) tree(x, z, 1);
    flush(b);
    const c = new Builder();
    skyscraper(c, -11, 53, 16, 16, 38, '#e6dcff', '#4f4676'); skyscraper(c, 11.5, 52, 15, 15, 27, '#fff0cf', '#8a6a34'); skyscraper(c, -11, 76, 15, 15, 29, '#cfeadb', '#2f5f4f'); skyscraper(c, 11.5, 75, 17, 17, 44, '#d3e6f6', '#33506b');
    for (const [x, z] of [[0, 64], [0, 46], [0, 84], [-20, 64], [20, 64]]) tree(x, z, 1);
    flush(c);
  }
  // Manzana de edificios 
  {
    const b = new Builder();
    b.floor(9.5, 24, 46.2, 0.012, 64, '#efe4cf', { mat: 'tile', tex: 1.8 }); b.floor(16.5, 9.4, 49.6, 0.012, 46.3, '#6a6e75', { mat: 'asphalt', tex: 7 }); b.floor(5, 6, 39.6, 0.014, 46.2, '#6a6e75', { mat: 'asphalt', tex: 7 });
    for (let i = 0; i < 4; i++) b.floor(5, 0.12, 48, 0.03, 42 + i * 2.85, '#ffffff');
    parkedCar(b, 48.2, 43.4, Math.PI / 2, 'sport', '#d8302a', 0); parkedCar(b, 48.2, 49.1, Math.PI / 2, 'sedan', '#23303a', 0);
    b.tower(16, 31, 20, 59, 0, 66, '#d9f0ea', 3.1, true); b.box(16.6, 4, 20.6, 59, 0, 66, '#2f6f6a'); b.box(16.4, 0.6, 20.4, 59, 31, 66, '#ffffff');
    b.tower(15, 36, 22, 79, 0, 76, '#e9e2f5', 3.1, true); b.box(15.4, 4, 22.4, 79, 0, 76, '#5a5272'); b.tower(15, 26, 18, 79, 0, 51, '#ffe9d2', 3.1, true); b.box(15.4, 4, 18.4, 79, 0, 51, '#8a5a44');
    for (const z of [54, 60, 68, 74]) { b.box(1.9, 0.5, 1.9, 44, 0, z, '#ffffff', { r: 0.06, solid: true, cam: false }); b.ball(0.75, 44, 1.0, z, '#4f9a41', { seg: 12 }); }
    for (const z of [80, 85]) tree(47, z, 1); for (const z of [80, 85]) tree(58, z, 1);
    flush(b);
  }

  // ---------- Fondo: edificios bajos, torres lejanas y cerros ----------
  {
    const b = new Builder(), cols = ['#f0d2b0', '#d9e4ea', '#e9b7a6', '#cfe0c4', '#e6dcff', '#fff0cf'];
    for (let i = 0; i < 12; i++) { const q = -94 + i * 17; b.tower(15, 10 + ((i * 53) % 24), 13, 115, 0, q, cols[i % 6], 3.2); if (q > -40) b.tower(15, 9 + ((i * 37) % 26), 13, q, 0, 115, cols[(i + 3) % 6], 3.2); }
    for (let i = 0; i < 34; i++) { const a = -0.35 + (i / 34) * 2.35, d = 165 + ((i * 61) % 90), h = 30 + ((i * 97) % 78); b.tower(17, h, 17, Math.cos(a) * d + 40, 0, Math.sin(a) * d + 30, cols[i % 6], 4); }
    for (const s of [-1, 1]) { b.block(260, 6, 1, 0, 0, s * (EDGE + 5.4), false); b.box(214, 1.1, 0.7, 0, 0, s * (EDGE + 5.3), '#4f9a41', { r: 0.2 }); }
    b.block(1, 6, 260, EDGE + 5.4, 0, 0, false); b.box(0.7, 1.1, 210, EDGE + 5.3, 0, 0, '#4f9a41', { r: 0.2 });
    for (const [x, z, sx, sy, c] of [[-60, -270, 130, 55, '#8fb765'], [70, -300, 150, 80, '#a3b56b'], [190, -250, 120, 62, '#8aab62'], [-190, -330, 110, 48, '#9db36c'], [-90, 330, 130, 50, '#9db36c']] as const) b.ball(1, x, -6, z, c, { s: [sx, sy, sx * 0.6], seg: 28 });
    for (let i = 0; i < 12; i++) if (i % 5 !== 4) { const x = -96 + i * 17.5; b.box(11, 3.4, 9, x, 0, -117, cols[i % 6]); b.gable(12, 2, 10, x, 3.4, -117, '#a8472f', cols[i % 6]); }
    group.add(b.build()); colliders.push(...b.colliders);
    for (let i = 0; i < 44; i++) trees[i % 2].push([-104 + i * 5 + r() * 3, -128 - r() * 26, 1.2 + r(), r() * 6]);
  }

  // ---------- Árboles de vereda, postes, tachos ----------
  const lampB = new Builder();
  for (const cx of BLOCKS) for (const cz of BLOCKS) for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, dx = Math.round(Math.sin(a)), dz = Math.round(Math.cos(a));
    for (const t of [-14, 14]) {
      const x = cx + dx * 25.2 + dz * t, z = cz + dz * 25.2 + dx * t;
      if (Math.hypot(x - 39, z - 46) < 5) continue;
      lamps.push([x + dx * 1.1, z + dz * 1.1]);
      lampB.at(x, z, a, () => { lampB.cyl(0.06, 0.1, 5.2, 0, 0, 0, '#2f4a47', { seg: 8 }); lampB.cyl(0.16, 0.2, 0.4, 0, 0, 0, '#2f4a47', { seg: 8 }); lampB.box(0.09, 0.09, 1.3, 0, 5.1, 0.55, '#2f4a47'); lampB.box(0.3, 0.12, 0.6, 0, 5.02, 1.1, '#2f4a47', { r: 0.04 }); lampB.box(0.24, 0.05, 0.5, 0, 4.98, 1.1, '#ffe7b0', { mat: 'glow' }); lampB.block(0.24, 5, 0.24, 0, 0, 0, false); });
    }
    if (!(cx === 64 && cz === 64)) for (const t of [-6, 6]) tree(cx + dx * 24.9 + dz * t, cz + dz * 24.9 + dx * t, 2, 0.9);
    bins.push([cx + dx * 24.6 + dz * 17, cz + dz * 24.6 + dx * 17]);
  }
  for (const [x, z, h, t, c] of [[-91.2, -20, 0, 'suv', '#27424f'], [-91.2, 14, 0, 'hatch', '#ff8a5c'], [91.2, -50, Math.PI, 'sedan', '#8d2f2f'], [91.2, 10, Math.PI, 'van', '#f4f4f0'], [-10, 91.2, -Math.PI / 2, 'sedan', '#2f6fb0'], [12, -91.2, Math.PI / 2, 'suv', '#d9d2c5']] as const) parkedCar(lampB, x, z, h, t, c);
  flush(lampB);
  group.add(signs, plantTrees(trees));

  // ---------- Semáforos ----------
  const sg = new THREE.Group(), poles = new Builder();
  const spots: { x: number; z: number; ns: boolean; ry: number }[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (hasSignal(i, j)) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    if (i - dx < 0 || i - dx > 3 || j - dz < 0 || j - dz > 3) continue; // por ahí no llega ninguna pista
    const x = ROADS[i], z = ROADS[j];
    // Un poste por acceso, a la derecha del auto que llega en dirección (dx,dz)
    const px = x - dx * 7.0 - dz * 6.9, pz = z - dz * 7.0 + dx * 6.9;
    poles.at(px, pz, Math.atan2(-dx, -dz), () => { poles.cyl(0.07, 0.1, 4.6, 0, 0, 0, '#3a4046', { seg: 8 }); poles.box(3.2, 0.1, 0.1, -1.6, 4.5, 0, '#3a4046'); poles.box(0.4, 1.15, 0.3, -2.9, 3.7, 0, '#23272c', { r: 0.05 }); poles.block(0.24, 4, 0.24, 0, 0, 0, false); });
    const a = Math.atan2(-dx, -dz); spots.push({ x: px - 2.9 * Math.cos(a), z: pz + 2.9 * Math.sin(a), ns: dz !== 0, ry: a });
  }
  flush(poles);
  const bulb = new THREE.SphereGeometry(0.17, 10, 8), im = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length * 3), M = new THREE.Matrix4(), C = new THREE.Color();
  spots.forEach((s, i) => { for (let k = 0; k < 3; k++) { M.makeTranslation(s.x + Math.sin(s.ry) * 0.16, 4.62 - k * 0.34, s.z + Math.cos(s.ry) * 0.16); im.setMatrixAt(i * 3 + k, M); im.setColorAt(i * 3 + k, C.set('#222')); } });
  sg.add(im); group.add(sg);
  scene.add(group);
  return {
    group, colliders, bins, lamps,
    signals: { group: sg, set(phase) { spots.forEach((s, i) => { const st = signalFor(s.ns, phase); ['#ff3b30', '#ffb020', '#34d26a'].forEach((c, k) => im.setColorAt(i * 3 + k, C.set(st === k ? c : '#24282c'))); }); im.instanceColor!.needsUpdate = true; } },
  };
}

/** 0 rojo, 1 ámbar, 2 verde. Ciclo de 16 segundos. */
export function signalFor(ns: boolean, t: number) { const p = (t + (ns ? 0 : 8)) % 16; return p < 6 ? 2 : p < 7.4 ? 1 : 0; }

function bench(b: Builder) { for (let i = 0; i < 3; i++) b.box(1.7, 0.05, 0.13, 0, 0.44, -0.16 + i * 0.16, '#b5713f'); for (let i = 0; i < 2; i++) b.box(1.7, 0.13, 0.05, 0, 0.6 + i * 0.19, -0.27, '#b5713f'); for (const k of [-0.7, 0.7]) { b.box(0.07, 0.44, 0.46, k, 0, -0.02, '#2f4a47'); b.box(0.07, 0.5, 0.05, k, 0.4, -0.3, '#2f4a47'); } b.block(1.7, 0.9, 0.6, 0, 0, 0, false); }

function chicken(b: Builder) {
  const G = '#e0912b', o = { mat: 'gloss' as const };
  b.ball(0.78, 0, 0.95, 0, G, { ...o, s: [1, 0.86, 1.25] }); b.ball(0.5, 0, 1.2, 0.55, '#eda53d', { ...o, s: [1.15, 0.8, 0.9] });
  for (const k of [-1, 1]) {
    b.ball(0.36, k * 0.55, 0.82, -0.55, G, { ...o, s: [0.8, 0.8, 1.35] }); b.cyl(0.09, 0.12, 0.62, k * 0.55, 0.85, -1.15, '#fff3d6', { rx: -1.1 }); b.ball(0.13, k * 0.55, 1.38, -1.48, '#fff3d6');
    b.ball(0.26, k * 0.8, 1.05, 0.35, '#eda53d', { ...o, s: [0.6, 0.7, 1.3] });
  }
  for (let i = 0; i < 18; i++) { const a = i * 0.349; b.box(0.13, 0.13, 0.75, Math.sin(a) * 1.15, 0.0, Math.cos(a) * 1.15, '#ffd95e', { ry: a + (i % 3) * 0.4, rx: 0.25 }); }
}

/** Puesto de arepas: la comida honesta del protagonista. */
export const KIOSK = { x: 0, z: 26.6 };
function kiosk(b: Builder, sign: (t: string, bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, ry: number, sub?: string) => void) {
  b.at(0, 22.2, 0, () => {
    b.box(3.4, 1.05, 1.5, 0, 0.12, 0, '#ffcf2e', { r: 0.06, solid: true, cam: false }); b.box(3.6, 0.08, 1.8, 0, 1.17, 0, '#ffffff'); for (const x of [-1.65, 1.65]) for (const z of [-0.75, 0.75]) b.box(0.07, 2.4, 0.07, x, 0.1, z, '#ffffff');
    for (let i = 0; i < 8; i++) b.box(0.48, 0.08, 2.5, -1.68 + i * 0.48, 2.45, 0.1, ['#ffcf2e', '#2f5fb8', '#d8433a', '#ffffff'][i % 4], { rx: 0.14 });
    for (let i = 0; i < 6; i++) b.cyl(0.13, 0.13, 0.07, -1.2 + i * 0.3, 1.25 + (i % 2) * 0.07, 0.4, '#f3dca6'); b.cyl(0.22, 0.2, 0.35, 1.2, 1.25, 0.1, '#c7ccd1', { mat: 'gloss' });
  });
  sign('AREPAS LA PANA', '#2f5fb8', '#ffffff', 3, 0.5, 0, 0.72, 22.2 + 0.77, 0);
}

function plantTrees(lists: [number, number, number, number][][]) {
  const g = new THREE.Group(), r = rng(5);
  const blob = (rad: number, x: number, y: number, z: number, lo: string, hi: string) => {
    const s = new THREE.IcosahedronGeometry(rad, 2), p = s.attributes.position, n = s.attributes.normal, col = new Float32Array(p.count * 3), a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const k = 1 + 0.09 * Math.sin(v.x * 7 / rad + 1) * Math.sin(v.y * 6 / rad) * Math.cos(v.z * 7 / rad);
      const l = v.length(); n.setXYZ(i, v.x / l, v.y / l, v.z / l); v.multiplyScalar(k); p.setXYZ(i, v.x + x, v.y * 0.88 + y, v.z + z);
      c.copy(a).lerp(b, THREE.MathUtils.clamp((v.y / rad + 0.75) / 1.6, 0, 1)); c.toArray(col, i * 3);
    }
    s.setAttribute('color', new THREE.BufferAttribute(col, 3)); s.setIndex([...Array(p.count).keys()]); return s;
  };
  const trunk = (h: number, w: number) => { const t = new THREE.CylinderGeometry(w * 0.6, w, h, 8); t.translate(0, h / 2, 0); return paint(t, '#7d5a3c'); };
  const kinds = [
    [trunk(2, 0.2), blob(1.45, 0, 3.1, 0, '#2f7a38', '#86c94f'), blob(1.05, 0.95, 2.75, 0.3, '#2f7a38', '#7cc24a'), blob(1.0, -0.85, 2.8, -0.35, '#2b7235', '#79bf49'), blob(0.95, 0.1, 4.1, 0.1, '#3c8a3e', '#9ad65a')],
    [trunk(1.9, 0.2), blob(1.25, 0, 2.7, 0, '#256b45', '#63b46a'), blob(1.1, 0, 3.7, 0, '#2a734a', '#6fbf74'), blob(0.8, 0, 4.6, 0, '#2f7d50', '#86cf86')],
    [trunk(2.1, 0.13), blob(1.05, 0, 2.95, 0, '#c4518a', '#ffb3d4'), blob(0.75, 0.62, 2.65, 0.25, '#b94a80', '#ff9fc8'), blob(0.7, -0.58, 2.75, -0.2, '#b94a80', '#ffa9ce')],
  ];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  lists.forEach((l, i) => {
    const im = new THREE.InstancedMesh(mergeGeometries(kinds[i], false)!, foliage, l.length);
    l.forEach(([x, z, s, a], k) => { m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s * (0.92 + r() * 0.2), s)); im.setMatrixAt(k, m); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im);
  });
  return g;
}

/** Halos y charcos de luz de los postes, visibles solo de noche. */
export function lampGlow(lamps: [number, number][]) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!, gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.36)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(cv), pool = new THREE.PlaneGeometry(9, 9); pool.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map, color: '#ffbe6a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const im = new THREE.InstancedMesh(pool, mat, lamps.length), m = new THREE.Matrix4(); lamps.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, 0.05, z))); im.renderOrder = 1;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, z]) => [x, 4.95, z]), 3));
  const pm = new THREE.PointsMaterial({ map, color: '#ffd48a', size: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const g = new THREE.Group(); g.add(im, new THREE.Points(pg, pm)); g.visible = false;
  return { group: g, map, set(n: number) { const k = Math.max(0, (n - 0.25) / 0.75); g.visible = k > 0.01; mat.opacity = k * 0.62; pm.opacity = k * 0.9; } };
}

// ---------- Rutas para el GPS y el tránsito ----------
export type Node = [number, number]; // índice en ROADS

export function route(ax: number, az: number, bx: number, bz: number): [number, number][] {
  // Cada punto se engancha a la pista más cercana y luego se busca el camino corto
  const snap = (x: number, z: number) => {
    const ix = ROADS.reduce((m, v, i) => (Math.abs(v - x) < Math.abs(ROADS[m] - x) ? i : m), 0), iz = ROADS.reduce((m, v, i) => (Math.abs(v - z) < Math.abs(ROADS[m] - z) ? i : m), 0);
    const cl = (v: number) => Math.max(-96, Math.min(96, v));
    if (Math.abs(ROADS[ix] - x) < Math.abs(ROADS[iz] - z)) { const z2 = cl(z), k = Math.min(2, Math.floor((z2 + 96) / 64)); return { p: [ROADS[ix], z2] as [number, number], ends: [[ix, k], [ix, k + 1]] as Node[] }; }
    const x2 = cl(x), k = Math.min(2, Math.floor((x2 + 96) / 64)); return { p: [x2, ROADS[iz]] as [number, number], ends: [[k, iz], [k + 1, iz]] as Node[] };
  };
  const A = snap(ax, az), B = snap(bx, bz), man = (p: number[], q: number[]) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  if ((A.p[0] === B.p[0] || A.p[1] === B.p[1]) && man(A.p, B.p) < 64 && A.ends.some((e) => B.ends.some((f) => e[0] === f[0] && e[1] === f[1])) && A.ends.join() === B.ends.join()) return [A.p, B.p];
  let best: [number, number][] = [], bd = 1e9;
  for (const s of A.ends) for (const e of B.ends) {
    const P = (n: Node): [number, number] => [ROADS[n[0]], ROADS[n[1]]], d = man(A.p, P(s)) + man(P(s), P(e)) + man(P(e), B.p);
    if (d < bd - 0.01) { bd = d; const mid: Node = Math.abs(B.p[0] - ROADS[e[0]]) > 0.1 ? [s[0], e[1]] : [e[0], s[1]]; best = [A.p, P(s), P(mid), P(e), B.p]; }
  }
  return best.filter((p, i) => !i || man(p, best[i - 1]) > 0.5);
}

export { mats };
