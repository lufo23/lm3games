// La ciudad: 30 manzanas de Lima en miniatura, del malecón al cerro, armadas por distrito.
import * as THREE from 'three';
import { TOUCH } from '../device';
import { Builder, rng, paint, mergeGeometries, type Box } from './builder';
import { foliage, signTex } from './materials';
import { leafBall, plain } from './plants';
import { aire, frente, tienda, unirLetreros, vereda, type MarcaId, type Panel } from './tiendas';
import { garden, houseShell, palm, plant, type HouseStyle } from './house';
import { objeto } from './objetos';
import { parkedCar, type CarType } from '../actors/car';
import { barranco, cerroReal, estacionGamarra, gente, jiron, lados, ovalo, parqueKennedy, torreGris } from './lugares';
import { BAJADA, BUMPS, BX, BZ, district, hasSignal, HOLES, inGrid, OVALO, RAMP, RAMPS, RX, RZ, signalFor, TRAIN_X, X0, X1, Z0, Z1 } from './grid';
import { abrazo, bandera, cables, casona, catedral, cerro, estadio, FAR, faro, galeria, grifo, huaca, ladrillo, localSign, puesto, type Sign } from './lima';

const HOUSES: HouseStyle[] = [
  { wall: '#f3b562', roof: '#a8472f', door: '#2f6f6a', trim: '#fff7ea', garden: 'flores', fence: 'madera' },
  { wall: '#8cc6c0', roof: '#5b4a4a', door: '#e4573d', trim: '#ffffff', garden: 'flores', fence: 'no' },
  { wall: '#f1e7d6', roof: '#3f6f86', door: '#f2b632', trim: '#ffffff', garden: 'palmeras', fence: 'muro', floor2: true },
  { wall: '#e98f7a', roof: '#7c3b2e', door: '#ffffff', trim: '#fff3e2', garden: 'flores', fence: 'madera' },
  { wall: '#a9c58a', roof: '#6a4a3a', door: '#8a3b2a', trim: '#fffbef', garden: 'flores', fence: 'no', floor2: true },
  { wall: '#c9b3dd', roof: '#574c74', door: '#ffcf4a', trim: '#ffffff', garden: 'palmeras', fence: 'madera' },
];

interface Cell { group: THREE.Group; signs: THREE.Group; x: number; z: number; trees: Trees }
export interface City {
  group: THREE.Group; colliders: Box[]; bins: [number, number][]; lamps: [number, number][];
  signals: { set(phase: number): void };
  /** Mueve el tren y los parapentes, y oculta lo que tapa la neblina. */
  update(dt: number, x: number, z: number, view: number): void;
}

const PI = Math.PI;
/** Punto del malecón donde se juntan los motorizados. */
export const PIQUES = { x: -100, z: 11 };
const AFICHES: [string, string, string, string][] = [['GRAN CUMBIÓN', '#17101f', '#d6ff3f', 'Este sábado, hasta que salga el sol'], ['LOS SABROSOS DEL CERRO', '#ff2e88', '#ffffff', 'Entrada: un sol y una sonrisa'], ['POLLADA BAILABLE', '#ffd23f', '#c4005a', 'Pro techo de mi tía'], ['TOÑO Y SU TECLADO', '#5b1fd0', '#35d6ff', 'Gira mundial en Lima Este'], ['SE HACEN MUDANZAS', '#1f8a4c', '#ffffff', 'También de sentimientos']];

export function buildCity(scene: THREE.Scene): City {
  const colliders: Box[] = [], group = new THREE.Group(), r = rng(77), cells: Cell[] = [], lamps: [number, number][] = [], bins: [number, number][] = [];
  let at: Cell;
  const cell = (x: number, z: number, fn: (b: Builder) => void) => { at = { group: new THREE.Group(), signs: new THREE.Group(), x, z, trees: [[], [], []] }; cells.push(at); group.add(at.group); at.group.add(at.signs); const b = new Builder(); fn(b); at.group.add(b.build()); colliders.push(...b.colliders); };
  const tree = (x: number, z: number, kind = Math.floor(r() * 2), s = 0.85 + r() * 0.35) => { at.trees[kind].push([x, z, s, r() * 6]); colliders.push({ x0: x - 0.22, x1: x + 0.22, z0: z - 0.22, z1: z + 0.22, y0: 0, y1: 3, cam: false }); };
  const sign: Sign = (text, bg, fg, w, h, x, y, z, ry, sub) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg, 512, Math.round((512 * h) / w), sub), color: '#e8e8e8' }));
    m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrix(); m.matrixAutoUpdate = false; at.signs.add(m);
  };

  const boards = new Map<THREE.Texture, THREE.MeshBasicMaterial>();
  const panel: Panel = (tex, w, h, x, y, z, ry) => { let mt = boards.get(tex); if (!mt) boards.set(tex, (mt = new THREE.MeshBasicMaterial({ map: tex, color: '#e8e8e8', alphaTest: 0.5 }))); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrix(); m.matrixAutoUpdate = false; at.signs.add(m); };
  const local = (b: Builder, id: MarcaId, x: number, z: number, ry: number, w: number, pole = true) => b.at(x, z, ry, () => frente(b, panel, id, w, ry, pole));

  // ---------- Suelo, pistas y marcas ----------
  const ovalSigns: Parameters<Sign>[] = [], g = new Builder(), WX = X1 - X0, WZ = Z1 - Z0, MX = (X0 + X1) / 2;
  // El asfalto deja un hueco donde baja la quebrada de Barranco
  const Q = { x0: BAJADA.x - BAJADA.half, x1: BAJADA.x + BAJADA.half, z0: BAJADA.z - BAJADA.w - 0.2, z1: BAJADA.z + BAJADA.w + 0.2 }, plane = (x0: number, x1: number, z0: number, z1: number) => g.floor(x1 - x0, z1 - z0, (x0 + x1) / 2, -0.12, (z0 + z1) / 2, '#5d6168', { mat: 'asphalt', tex: 9 });
  plane(X0, X1, Z0, Q.z0); plane(X0, X1, Q.z1, Z1); plane(X0, Q.x0, Q.z0, Q.z1); plane(Q.x1, X1, Q.z0, Q.z1);
  const dash = (ns: boolean, p: number, c: number) => {
    const f = (w: number, d: number, o: number, t: number, col: string) => (ns ? g.floor(w, d, o, -0.1, t, col, { mat: 'line' }) : g.floor(d, w, t, -0.1, o, col, { mat: 'line' }));
    const o = (t: number) => (ns ? Math.hypot(p - OVALO.x, t - OVALO.z) : Math.hypot(t - OVALO.x, p - OVALO.z)); for (let i = -5; i <= 5; i++) if (o(c + i * 4.6) > OVALO.out) f(0.16, 2.2, p, c + i * 4.6, '#ffd25a');
    for (const s of [-1, 1]) { const t = c + s * (o(c + s * 24.2) < OVALO.out ? 17.4 : 24.2); for (let k = -4; k <= 4; k++) f(0.62, 2.6, p + k * 1.25, t, '#f4f4ef'); }
  };
  for (const p of RX) for (const c of BZ) dash(true, p, c); for (const p of RZ) for (const c of BX) dash(false, p, c);
  for (const cx of BX) for (const cz of BZ) {
    if (cx === BAJADA.x && cz === BAJADA.z) { for (const e of [-1, 1]) { const d = 26 - BAJADA.w - 0.2; g.box(52, 0.12, d, cx, -0.12, cz + e * (26 - d / 2), '#b9b5ac'); g.floor(51.4, d - 0.3, cx, 0.004, cz + e * (26 - d / 2 - 0.15), '#d6d0c4', { mat: 'tile', tex: 2.2 }); g.box(6, 0.12, 9.4, cx + e * 23, -0.12, cz, '#b9b5ac'); g.floor(5.7, 9.4, cx + e * 22.85, 0.004, cz, '#d6d0c4', { mat: 'tile', tex: 2.2 }); } continue; }
    const ox = OVALO.x - cx, oz = OVALO.z - cz;
    if (Math.abs(ox) < 33 && Math.abs(oz) < 33) { // esquina recortada para que entre el óvalo
      const sx = Math.sign(ox), sz = Math.sign(oz), cut = (h: number, R: number) => { const e = 32 - Math.sqrt(R * R - (32 - h) ** 2), pt = [new THREE.Vector2(-sx * h, -sz * h), new THREE.Vector2(sx * h, -sz * h)]; const a0 = Math.atan2(sz * e - oz, sx * h - ox), a1 = Math.atan2(sz * h - oz, sx * e - ox), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); for (let i = 0; i <= 14; i++) pt.push(new THREE.Vector2(ox + Math.cos(a0 + (da * i) / 14) * R, oz + Math.sin(a0 + (da * i) / 14) * R)); pt.push(new THREE.Vector2(-sx * h, sz * h)); return new THREE.Shape(pt.map((v) => new THREE.Vector2(v.x, -v.y))); };
      const slab = new THREE.ExtrudeGeometry(cut(26, OVALO.out), { depth: 0.12, bevelEnabled: false }); slab.rotateX(-PI / 2); g.add(slab, '#b9b5ac', cx, -0.12, cz); const top = new THREE.ShapeGeometry(cut(25.7, OVALO.out + 0.3)); top.rotateX(-PI / 2); g.add(top, '#d6d0c4', cx, 0.004, cz, { mat: 'tile', tex: 2.2 }); continue;
    }
    g.box(52, 0.12, 52, cx, -0.12, cz, '#b9b5ac', { r: 0.05 }); g.floor(51.4, 51.4, cx, 0.004, cz, '#d6d0c4', { mat: 'tile', tex: 2.2 });
  }
  for (const b of BUMPS) g.at(b.x, b.z, b.ns ? 0 : PI / 2, () => {
    const h = new THREE.CylinderGeometry(0.62, 0.62, 11.4, 16, 1, false); h.scale(0.24, 1, 1); h.rotateZ(PI / 2); g.add(h, '#33363b', 0, -0.13, 0);
    for (let i = -5; i <= 5; i++) if (i % 2) g.box(0.95, 0.06, 0.7, i * 1.03, -0.04, 0, '#ffd23f', { r: 0.02 });
  });
  // Rampas: tablas de obra sobre un montículo
  for (const b of RAMPS) rampa(g, b.x, b.z, b.ns ? 0 : PI / 2);
  for (const [x, z, q] of HOLES) for (const [k, y, c] of [[1.3, -0.108, '#4a4d53'], [1, -0.102, '#26282c'], [0.62, -0.097, '#6d4f36']] as const) {
    const n = 11, sh = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = (i % n) / n * PI * 2, R = q * k * (0.86 + 0.2 * Math.sin((i % n) * 2.3 + x)); if (i) sh.lineTo(Math.cos(a) * R, Math.sin(a) * R); else sh.moveTo(Math.cos(a) * R, Math.sin(a) * R); }
    const f = new THREE.ShapeGeometry(sh); f.rotateX(-PI / 2); g.add(f, c, x, y, z);
  }
  // Vereda exterior y tierra de alrededor
  for (const z of [Z0 - 2.5, Z1 + 2.5]) { g.box(WX + 10, 0.12, 5, MX, -0.12, z, '#b9b5ac'); g.floor(WX + 10, 5, MX, 0.004, z, '#d6d0c4', { mat: 'tile', tex: 2.2 }); }
  g.box(5, 0.12, WZ, X1 + 2.5, -0.12, 0, '#b9b5ac'); g.floor(5, WZ, X1 + 2.5, 0.004, 0, '#d6d0c4', { mat: 'tile', tex: 2.2 });
  g.box(11, 0.12, WZ + 10, X0 - 5.5, -0.12, 0, '#c9b99c'); g.floor(11, WZ + 10, X0 - 5.5, 0.004, 0, '#ecd9b8', { mat: 'tile', tex: 3.2 });
  for (const s of [-1, 1]) g.floor(1000, 340, 386, -0.02, s * (Z1 + 175), '#c2ab84', { mat: 'grass', tex: 14 }); g.floor(500, WZ + 10, X1 + 255, -0.02, 0, '#c2ab84', { mat: 'grass', tex: 14 });
  const sand = new THREE.PlaneGeometry(30, 900, 6, 40); sand.rotateX(-PI / 2);
  const sp = sand.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getX(i) * 0.09 + Math.sin(sp.getZ(i) * 0.09) * 0.16 * (1 - Math.abs(sp.getX(i)) / 15)); sand.computeVertexNormals();
  g.add(sand, '#f3dca6', -126, -1.5, 0, { mat: 'grass', tex: 9 });
  for (const s of [-1, 1]) g.box(3, 1.4, 280, -112.5, -1.45, s * 311, '#c7b08a');
  // Límites invisibles de la ciudad
  for (const z of [Z0 - 5.4, Z1 + 5.4]) g.block(WX + 40, 60, 1, MX, 0, z, false); g.block(1, 60, WZ + 20, X1 + 5.4, 0, 0, false); g.block(0.4, 1.2, WZ + 20, -112.6, 0, 0, false);
  ovalo(g, (t, bg, fg, w, h, x, y, z, ry, sub) => ovalSigns.push([t, bg, fg, w, h, x, y, z, ry, sub]));
  group.add(g.build()); colliders.push(...g.colliders);

  // ---------- Malecón ----------
  for (const cz of [-128, -64, 0, 64, 128]) cell(-110, cz, (b) => {
    const e = Math.abs(cz) > 100 ? 38 : 32, z0 = cz < -100 ? cz - e : cz - 32, z1 = cz > 100 ? cz + e : cz + 32;
    for (let z = z0; z < z1; z += 2.5) b.cyl(0.045, 0.045, 1, -112.5, 0, z, '#f7f5ee', { seg: 6 }); for (const y of [0.55, 0.98]) b.box(0.07, 0.06, z1 - z0, -112.5, y, (z0 + z1) / 2, '#f7f5ee');
    for (const t of [-24, -10, 4, 18]) b.at(-109.8, cz + t, cz + t, () => palm(b, 6.2 + r() * 1.4)); for (const t of [-17, 11]) b.at(-109.4, cz + t, PI / 2, () => bench(b));
    for (let i = 0; i < 4; i++) { const z = cz - 24 + i * 16, x = -121 - (i % 3) * 2.5, c = ['#ff6b5e', '#ffcf4a', '#3fb0d8'][(i + cells.length) % 3], y = (x + 126) * 0.09 - 1.5; b.cyl(0.04, 0.04, 2.2, x, y, z, '#ffffff', { seg: 6 }); b.cyl(0.05, 1.5, 0.55, x, y + 2, z, c, { seg: 10 }); b.box(0.8, 0.06, 1.9, x + 1.4, y + 0.24, z + 0.4, i % 2 ? '#ffffff' : c, { ry: 0.2 }); }
  });

  // Bajada a la Costa Verde: el letrero de los piques
  cell(PIQUES.x - 6, PIQUES.z, (b) => {
    for (const k of [-3.2, 3.2]) { b.cyl(0.12, 0.16, 4.6, -106.6, 0, PIQUES.z + k, '#17101f', { seg: 8, solid: true, cam: false }); b.ball(0.24, -106.6, 4.75, PIQUES.z + k, '#fff6da', { mat: 'glow', seg: 8 }); }
    sign('PIQUES', '#17101f', '#d6ff3f', 6.2, 1.7, -106.5, 3.6, PIQUES.z, PI / 2, 'Bajada a la Costa Verde'); b.box(0.12, 1.8, 6.3, -106.65, 2.7, PIQUES.z, '#ff2e88'); for (let i = 0; i < 12; i++) b.box(0.9, 0.02, 0.9, -102.9 - (i % 2) * 0.9, 0.012, PIQUES.z - 5 + i * 0.9, i % 2 ? '#17101f' : '#ffffff');
  });

  // ---------- Piezas ----------
  const house = (b: Builder, x: number, z: number, ry: number, i: number) => {
    const s = HOUSES[i % HOUSES.length];
    b.at(x, z, ry, () => { houseShell(b, s, false, i); garden(b, s, i); b.floor(4.4, 8.4, 8.4, 0.02, 8.3, '#c9c3b8', { mat: 'tile', tex: 2.8 }); b.block(11, 3.2, 8, 0, 0, 0); });
    if (r() < 0.6) { const q = new THREE.Vector3(8.5, 0, 7.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); if (i % 4 === 1) { b.add(objeto('covered_car'), '#ffffff', x + q.x, 0, z + q.z, { mat: 'objeto', ry }); b.at(x + q.x, z + q.z, ry, () => b.block(1.7, 1.35, 4.2, 0, 0, 0)); } else parkedCar(b, x + q.x, z + q.z, ry, (['sedan', 'suv', 'hatch'] as CarType[])[i % 3], ['#e9ecef', '#2f6fb0', '#d9533f', '#3a3f46', '#e9a13b'][i % 5], 0); }
  };
  const yard = (b: Builder, cx: number, cz: number) => { b.floor(45, 45, cx, 0.008, cz, '#7cc054', { mat: 'grass', tex: 6 }); };
  const shop = (b: Builder, x: number, z: number, ry: number, w: number, floors: number, wall: string, awn: string, name: string, bg: string, fg: string, sub?: string) => {
    b.at(x, z, ry, () => {
      const d = 13, F = d / 2;
      b.box(w, 3.9, d, 0, 0, 0, wall, { solid: true });
      if (floors > 1) b.tower(w - 0.02, (floors - 1) * 3.1, d - 0.02, 0, 3.9, 0, wall, 3.1);
      const top = 3.9 + (floors - 1) * 3.1; b.box(w + 0.3, 0.35, d + 0.3, 0, top, 0, '#f7f2e6'); aire(b, w * 0.2, top + 0.35, -2); b.cyl(0.6, 0.6, 1.1, -w * 0.25, top + 0.3, -1, '#8a6f58');
      const ww = w - 3.4; b.box(ww, 2.2, 0.08, -0.9, 0.55, F + 0.02, '#ffe9c8', { mat: 'shop' });
      const n = Math.max(2, Math.round(ww / 1.9)); for (let i = 0; i <= n; i++) b.box(0.09, 2.3, 0.14, -0.9 - ww / 2 + (i * ww) / n, 0.5, F + 0.05, '#fffaf0');
      b.box(ww + 0.2, 0.5, 0.2, -0.9, 0, F + 0.05, '#8d7a68'); b.box(1.1, 2.4, 0.1, w / 2 - 1.1, 0, F + 0.03, awn); b.box(0.8, 1.5, 0.12, w / 2 - 1.1, 0.7, F + 0.03, '#a9d3e3', { mat: 'gloss' });
      const m = Math.round(w / 0.7); for (let i = 0; i < m; i++) b.box(w / m, 0.06, 1.5, -w / 2 + (i + 0.5) * (w / m), 2.75, F + 0.68, i % 2 ? '#ffffff' : awn, { rx: 0.42 });
      plant(b, -w / 2 + 0.5, F + 0.5, 1.1);
      const p = b.world(0, 3.42, F + 0.09); sign(name, bg, fg, w * 0.82, 0.86, p.x, p.y, p.z, ry, sub);
    });
  };
  const skyscraper = (b: Builder, x: number, z: number, w: number, d: number, h: number, c: string, base: string) => {
    b.box(w + 0.8, 4.4, d + 0.8, x, 0, z, base, { solid: true }); b.box(w + 1.0, 0.4, d + 1.0, x, 4.4, z, '#f3efe6');
    for (const s of [-1, 1]) { b.box(w - 2, 2.6, 0.1, x, 0.6, z + s * (d / 2 + 0.42), '#ffe9c8', { mat: 'shop' }); b.box(0.1, 2.6, d - 2, x + s * (w / 2 + 0.42), 0.6, z, '#ffe9c8', { mat: 'shop' }); }
    b.tower(w, h, d, x, 4.8, z, c, 3); b.tower(w * 0.7, h * 0.28, d * 0.7, x, 4.8 + h, z, c, 3); b.box(w * 0.7 + 0.5, 0.6, d * 0.7 + 0.5, x, 4.8 + h * 1.28, z, base); b.cyl(0.05, 0.14, 8, x, 5.4 + h * 1.28, z, '#c9ced2', { seg: 6 });
  };
  /** Fila de edificios a lo largo de la manzana, con el frente a la calle. side: 1 = sur, -1 = norte. */
  const row = (b: Builder, cx: number, cz: number, side: 1 | -1, widths: number[], fn: (w: number, i: number, put: ReturnType<typeof localSign>) => void) => {
    let x = -widths.reduce((a, w) => a + w, 0) / 2; const ry = side > 0 ? 0 : PI;
    widths.forEach((w, i) => { const c = x + w / 2; x += w; b.at(cx + c * side, cz + side * 15, ry, () => fn(w, i, localSign(b, sign, ry))); });
  };
  /** Afiche chicha en el costado de la manzana. */
  const afiche = (cx: number, cz: number, east: boolean, z: number, i: number) => { const [t, bg, fg, sub] = AFICHES[i % AFICHES.length]; sign(t, bg, fg, 5.4, 1.9, cx + (east ? 22.2 : -22.2), 1.7, cz + z, east ? PI / 2 : -PI / 2, sub); };
  const PINTA = ['#5fb8c4', '#f2b84a', '#ee8a78', '#a9cf7a', '#c9a3dc', '#f7e3b0', '#7fa8dc', '#f29bb8'];
  const barrio = (b: Builder, cx: number, cz: number, seed: number, skip?: (b: Builder) => number) => {
    const n = skip?.(b) ?? 0, W = [9, 8, 10, 8, 9];
    for (const s of [1, -1] as const) { const ws = s > 0 && n ? [n, 9, 10, 44 - 19 - n] : W; row(b, cx, cz, s, ws, (w, i) => { if (s > 0 && n && !i) return; const k = seed + i * 3 + (s > 0 ? 0 : 7); ladrillo(b, w - 0.2, 12, 1 + ((k * 7) % 4), PINTA[(k * 5) % 8], k); }); }
    // Casas al fondo y ropa de esquina a esquina
    for (const e of [1, -1]) b.at(cx + e * 15.5, cz, (e * PI) / 2, () => ladrillo(b, 17.6, 12.6, 1 + ((seed + (e > 0 ? 1 : 0)) % 3), PINTA[(seed + e + 3) % 8], seed + e + 4));
    for (const e of [true, false]) afiche(cx, cz, e, e ? -15 : 15, seed + (e ? 1 : 3));
  };
  const COLONIAL = ['#e8bd58', '#c9604f', '#7fb3c9', '#f0e2c6', '#d9907a', '#9dbb86'];
  const centro = (b: Builder, cx: number, cz: number, seed: number, names: [string, string, string][], skip = 0) => {
    for (const s of [1, -1] as const) row(b, cx, cz, s, skip && s > 0 ? [skip, 15.5, 44 - 15.5 - skip] : [15, 14, 15], (w, i, put) => {
      if (skip && s > 0 && !i) return; const k = seed + i + (s > 0 ? 0 : 3); casona(b, w - 0.15, 12, COLONIAL[k % 6], ['#5a3320', '#2f5a3a', '#4a2a1c'][k % 3], 2 + (k % 3 === 1 ? 1 : 0)); const q = names[k % names.length]; if (k % 2 === 0) put(q[0], q[1], q[2], 5.2, 0.75, 0, 3.55, 6.32);
    });
    for (const e of [1, -1]) b.at(cx + e * 15.5, cz, (e * PI) / 2, () => casona(b, 17.8, 12, COLONIAL[(seed + e + 4) % 6], '#5a3320', 2));
  };

  const gal = (b: Builder, x: number, z: number, ry: number, w: number, d: number, floors: number, c: string, names: [string, string, string][]) => b.at(x, z, ry, () => { galeria(b, w, d, floors, c, names, localSign(b, sign, ry)); lados(b, w, d, floors); });

  // ---------- Manzanas ----------
  const plan: Record<string, (b: Builder, cx: number, cz: number) => void> = {
    // Barranco: casonas de colores
    '-64,-128': (b) => barranco(b, sign, tree, bench),
    '0,-128': (b, x, z) => { shop(b, x, z + 14.6, 0, 13, 2, '#f4c95d', '#8a2f5a', 'ANTICUCHOS TÍA MECHA', '#17101f', '#ff8a2b', 'Al carbón y sin apuro'); for (const [q, c, f] of [[-14.5, '#6fb7b0', 2], [14.5, '#e86f5c', 1]] as const) b.at(x + q, z + 15, 0, () => casona(b, 15, 11, c, '#ffffff', f)); row(b, x, z, -1, [15, 14, 15], (w, i) => casona(b, w - 0.2, 11, ['#b58cc9', '#f2ede0', '#f0a35e'][i], '#2f5a3a', 2 - (i % 2))); b.floor(44, 15, x, 0.01, z, '#7cc054', { mat: 'grass', tex: 6 }); for (const q of [-15, 0, 15]) tree(x + q, z, 2, 1.3); },
    '64,-128': (b, x, z) => { barrio(b, x, z, 2, () => { tienda(b, panel, 'menos', x - 15, z + 14.6, 0, 14, 2); return 14; }); }, '128,-128': (b, x, z) => { barrio(b, x, z, 9, () => { tienda(b, panel, 'tambor', x - 15, z + 14.6, 0, 14, 2); return 14; }); }, '192,-128': (b, x, z) => { barrio(b, x, z, 5, () => { tienda(b, panel, 'fiebre', x - 15, z + 14.6, 0, 14, 2); return 14; }); }, '256,-128': (b, x, z) => { barrio(b, x, z, 12, () => { tienda(b, panel, 'menos', x - 15, z + 14.6, 0, 14, 2); return 14; }); },
    // Miraflores: casas, parque, departamentos y malecón
    '-64,-64': (b) => {
      yard(b, -64, -64); house(b, -78.5, -73.5, PI, 3); house(b, -58, -73.5, PI, 5); house(b, -79.5, -54.5, 0, 1); for (const [x, z] of [[-68.8, -65], [-49, -65], [-71, -56]]) tree(x, z);
      // La tienda grande del óvalo
      b.box(23, 13, 15, -54, 0, -51.4, '#eef1f2', { solid: true }); b.box(23.4, 0.5, 15.4, -54, 13, -51.4, '#7a1f6b'); b.box(23.3, 1, 15.3, -54, 4, -51.4, '#7a1f6b'); for (let i = 0; i < 7; i++) b.box(2.7, 3.2, 0.1, -63.6 + i * 3.2, 0.4, -43.85, '#ffe9c8', { mat: 'shop' }); for (let i = 0; i < 4; i++) b.box(0.1, 3.2, 2.9, -42.45, 0.4, -56.9 + i * 3.5, '#ffe9c8', { mat: 'shop' }); for (let i = 0; i < 6; i++) b.box(0.24, 7.6, 0.24, -42.4, 5.2, -58 + i * 2.6, '#cfd4d8');
      sign('LA CUOTA', '#7a1f6b', '#ffffff', 11, 2.6, -54, 9, -43.8, 0, 'Llévatelo en 48 meses'); sign('LA CUOTA', '#7a1f6b', '#ffffff', 9, 2.4, -42.2, 9, -51.4, PI / 2, 'Llévatelo en 48 meses'); b.box(9, 4.6, 0.5, -50, 14.6, -45.4, '#22252a'); for (const x of [-53, -47]) b.box(0.3, 2, 0.3, x, 13, -45.4, '#6d747b'); sign('¿YA TE ENDEUDASTE HOY?', '#ff2e88', '#ffffff', 8.6, 4.2, -50, 16.9, -45.1, 0, 'Hazlo por ti');
    },
    '0,-64': (b) => {
      yard(b, 0, -64); house(b, -9, -73.5, PI, 4); house(b, 13, -73.5, PI, 1); for (const [x, z] of [[0, -64.5], [-19, -65], [19, -65]]) tree(x, z);
      b.at(-13, -51.6, 0, () => torreGris(b, 16, 34, 14)); sign('BANCO DEL INTERÉS', '#5a2a82', '#d6ff3f', 9, 1.3, -13, 5.2, -43.6, 0, 'El interés es todo suyo'); b.box(9.3, 1.5, 0.3, -13, 4.45, -43.9, '#33184c');
      b.tower(13, 24, 13, 3.4, 3.6, -51, '#c9b8a6', 3); b.box(13.4, 3.8, 13.4, 3.4, 0, -51, '#5a3a34', { solid: true }); b.box(13.6, 0.5, 13.6, 3.4, 27.6, -51, '#c98a5e'); for (let i = 1; i < 8; i++) b.box(13.3, 0.4, 13.3, 3.4, 3.4 + i * 3, -51, '#c98a5e'); b.box(11, 2.4, 0.1, 3.4, 0.4, -44.25, '#ffe9c8', { mat: 'shop' }); sign('PAYASO TRISTE BURGER', '#1f5f8a', '#ffb3d4', 9, 1.2, 3.4, 3.4, -44.1, 0, 'Cajita triste'); shop(b, 17, -50.4, 0, 12, 2, '#f1e7d6', '#1f8a4c', 'CAFÉ LA ESPERA', '#1f4a3a', '#ffe7a0', 'Con enchufe');
    },
    '-64,0': (b) => { yard(b, -64, 0); house(b, -54.5, -8.5, PI / 2, 0); house(b, -54.5, 13, PI / 2, 4); house(b, -73.5, -13, -PI / 2, 2); house(b, -73.5, 8.5, -PI / 2, 5); for (const [x, z] of [[-64, 0], [-64, 18], [-64, -18], [-46, 2]]) tree(x, z); },
    '0,0': (b) => { parqueKennedy(b, sign, tree, bench, chicken); kiosk(b, sign); },
    '-64,64': (b) => {
    shop(b, -48, 50, Math.PI / 2, 15, 2, '#bfe4ee', '#1f86b5', 'LM3 POOL', '#0d5d8a', '#ffffff', 'Piscinas y equipos'); shop(b, -48, 66, Math.PI / 2, 14, 3, '#f3e3c4', '#d8433a', 'CEVICHERÍA', '#0f6f8f', '#ffffff', 'El Puerto Seco'); shop(b, -48, 81, Math.PI / 2, 12, 2, '#eab0a0', '#8d5bc1', 'TALLER EL TÍO', '#1b1f26', '#ffcf4a', 'Motos y parches');
    b.tower(16, 25, 18, -78, 0, 53, '#f4e6cf', 3.1, true); b.tower(16, 31, 18, -78, 0, 76, '#cfe0ea', 3.1, true); for (const [z, h] of [[53, 25], [76, 31]]) { b.box(16.4, 0.6, 18.4, -78, h, z, '#ffffff'); b.box(16.6, 3.2, 18.6, -78, 0, z, '#8f7a66'); for (let i = 1; i < h / 3.1 - 1; i++) b.box(1.3, 0.9, 14, -86.4, i * 3.1 + 0.4, z, '#ffffff'); }
    b.floor(12, 45, -63, 0.01, 64, '#7cc054', { mat: 'grass', tex: 6 }); for (const z of [46, 56, 66, 76, 85]) tree(-62, z);
    // Muestra de piscina frente a LM3 Pool
    b.box(2.4, 0.5, 3.4, -39.9, 0, 45.6, '#ffffff', { r: 0.08, solid: true, cam: false }); b.floor(2.0, 3.0, -39.9, 0.51, 45.6, '#3fc4ea', { mat: 'pool' });
    },
    '-64,128': (b, x, z) => {
      yard(b, x, z); shop(b, x + 2, z - 14.6, PI, 14, 2, '#e9e2d2', '#4f7a4a', 'PALTA Y PUNTO', '#2f4a3a', '#f3e9cf', 'Café de especialidad'); for (const [q, c, h] of [[-14, '#d9e4ea', 28], [17, '#f0d9c8', 22]] as const) { b.tower(13, h, 13, x + q, 0, z - 14, c, 3.1, true); b.box(13.4, 3.6, 13.4, x + q, 0, z - 14, '#6d7b86'); b.box(13.4, 0.5, 13.4, x + q, h, z - 14, '#ffffff'); }
      faro(b, x - 15, z + 9); abrazo(b, x + 7, z + 9); b.floor(3, 26, x - 5, 0.02, z + 10, '#e6d3b0', { mat: 'tile', tex: 2 }); b.floor(40, 3, x, 0.02, z + 18, '#e6d3b0', { mat: 'tile', tex: 2 }); for (const q of [-20, -8, 0, 15, 20]) b.at(x + q, z + 21, q, () => palm(b, 6.5)); b.at(x + 7, z + 15.6, PI, () => bench(b)); b.at(x - 8, z + 14, PI / 2, () => bench(b));
    },
    '0,128': (b, x, z) => { b.floor(46, 46, x, 0.008, z, '#cdb07c', { mat: 'grass', tex: 6 }); b.at(x, z - 3, 0, () => huaca(b)); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { b.box(0.08, 1, 0.08, x - 22 + i * 2.93, 0, z + s * 22, '#6d4f36'); } for (const s of [-1, 1]) b.box(44, 0.06, 0.06, x, 0.85, z + s * 22, '#6d4f36'); sign('HUACA JULIANITA', '#5a3a20', '#ffe1a8', 7, 1.3, x + 9, 2.2, z + 22.1, 0, 'Más antigua que tu deuda'); b.box(7.2, 0.12, 0.1, x + 9, 1.45, z + 22, '#5a3a20'); for (const q of [6, 12]) b.box(0.16, 1.6, 0.16, x + q, 0, z + 22, '#5a3a20'); },
    // Surquillo: la cuadra de comida
    '64,-64': (b) => {
    shop(b, 48.5, -48, 0, 13, 2, '#f0d2b0', '#2f8f74', 'CHIFA DRAGÓN GORDO', '#a3161c', '#ffd23f'); shop(b, 62.6, -48, 0, 14, 3, '#e9836a', '#d8433a', 'DOÑA GRASA BURGER', '#ffcf2e', '#7a1d12'); tienda(b, panel, 'fiebre', 77.8, -48, 0, 15, 2);
    shop(b, 52, -80, Math.PI, 16, 3, '#f2c25e', '#e4573d', 'BODEGA DOÑA LUCHA', '#d8433a', '#ffffff'); shop(b, 73, -80, Math.PI, 18, 4, '#b7cfa4', '#574c74', 'EL POLLO RENEGÓN', '#7a1d12', '#ffd23f', 'Pollos a la brasa');
    b.floor(45, 17, 64, 0.01, -64, '#a9a59c', { mat: 'asphalt', tex: 8 }); for (let i = 0; i < 5; i++) parkedCar(b, 47 + i * 8, -64, i % 2 ? 0.0 : Math.PI, (['sedan', 'van', 'suv', 'hatch', 'sedan'] as CarType[])[i], ['#c9ced2', '#ffffff', '#27424f', '#e9a13b', '#8d2f2f'][i], 0);
    },
    // San Isidro: torres
    '64,0': (b) => {
    skyscraper(b, 52, -11, 15, 15, 34, '#cfe0ff', '#41506b'); skyscraper(b, 75, -10, 17, 17, 48, '#ffe2c4', '#7c5540'); skyscraper(b, 53, 12, 16, 14, 42, '#d9f0ea', '#2f6f6a'); skyscraper(b, 76, 13, 15, 15, 30, '#f0d3da', '#6b4a5a');
    // Bancos y tiendas al pie de las torres
    local(b, 'credulos', 52, -18.9, PI, 13); local(b, 'oso', 75, -18.9, PI, 12); local(b, 'centimetro', 53, 19.4, 0, 14); local(b, 'fiebre', 76, 20.9, 0, 12); local(b, 'pata', 43.7, -11, -PI / 2, 11, false);
    for (const [x, z] of [[64, 0], [64, 20], [64, -20], [43, 1], [85, 1]]) tree(x, z, 1);
    },
    '0,64': (b) => {
    skyscraper(b, -11, 53, 16, 16, 38, '#e6dcff', '#4f4676'); skyscraper(b, 11.5, 52, 15, 15, 27, '#fff0cf', '#8a6a34'); skyscraper(b, -11, 76, 15, 15, 29, '#cfeadb', '#2f5f4f'); skyscraper(b, 11.5, 75, 17, 17, 44, '#d3e6f6', '#33506b');
    // Frente al Parque Kennedy: las marcas caras
    local(b, 'adivas', -11, 44.6, PI, 14); local(b, 'mike', 11.5, 44.1, PI, 13); local(b, 'falta', -11, 83.9, 0, 14); local(b, 'tambor', 11.5, 83.9, 0, 13); local(b, 'credulos', -19.4, 53, -PI / 2, 12, false);
    for (const [x, z] of [[0, 64], [0, 46], [0, 84], [-20, 64], [20, 64]]) tree(x, z, 1);
    },
    '64,64': (b) => {
    b.floor(9.5, 24, 46.2, 0.012, 64, '#efe4cf', { mat: 'tile', tex: 1.8 }); b.floor(16.5, 9.4, 49.6, 0.012, 46.3, '#6a6e75', { mat: 'asphalt', tex: 7 }); b.floor(5, 6, 39.6, 0.014, 46.2, '#6a6e75', { mat: 'asphalt', tex: 7 });
    for (let i = 0; i < 4; i++) b.floor(5, 0.12, 48, 0.03, 42 + i * 2.85, '#ffffff');
    parkedCar(b, 48.2, 43.4, Math.PI / 2, 'sport', '#d8302a', 0); parkedCar(b, 48.2, 49.1, Math.PI / 2, 'sedan', '#23303a', 0);
    b.tower(16, 31, 20, 59, 0, 66, '#d9f0ea', 3.1, true); b.box(16.6, 4, 20.6, 59, 0, 66, '#8f1622'); local(b, 'fea', 50.7, 66, -PI / 2, 19); b.box(16.4, 0.6, 20.4, 59, 31, 66, '#ffffff');
    b.tower(15, 36, 22, 79, 0, 76, '#e9e2f5', 3.1, true); b.box(15.4, 4, 22.4, 79, 0, 76, '#5a5272'); b.tower(15, 26, 18, 79, 0, 51, '#ffe9d2', 3.1, true); b.box(15.4, 4, 18.4, 79, 0, 51, '#8a5a44');
    for (const z of [54, 60, 68, 74]) { b.box(1.9, 0.5, 1.9, 44, 0, z, '#ffffff', { r: 0.06, solid: true, cam: false }); b.bush(0.85, 44, 1.05, z, '#4f9a41'); }
    for (const z of [80, 85]) tree(47, z, 1); for (const z of [80, 85]) tree(58, z, 1);
    },
    // Lince: grifo
    '64,128': (b, x, z) => { b.at(x, z + 9, 0, () => grifo(b, localSign(b, sign, 0))); shop(b, x - 14.5, z - 14.6, PI, 14, 3, '#cfe0c4', '#c4005a', 'HOSTAL EL SUSPIRO', '#c4005a', '#ffffff', 'Por horas o por siglos'); tienda(b, panel, 'tambor', x, z - 14.6, PI, 14, 2); shop(b, x + 14.5, z - 14.6, PI, 14, 4, '#e9b7a6', '#1f8a4c', 'COPIAS E INTERNET', '#ffd23f', '#17101f', 'Se imprimen excusas'); },
    // Gamarra: galerías
    '128,-64': (b, x, z) => {
      shop(b, x - 14.8, z + 14.6, 0, 14, 3, '#ffd98a', '#ff7a2b', 'JUGUERÍA VITAMÍNICA', '#ff7a2b', '#ffffff', 'Con yapa');
      gal(b, x - 12.7, z - 7, PI / 2, 27, 16, 6, '#d9e4ea', [['GALERÍA EL REYCITO', '#5b1fd0', '#ffd23f'], ['JEANS A S/ 20', '#17101f', '#d6ff3f'], ['MEDIAS X MAYOR', '#ff2e88', '#ffffff']]); gal(b, x + 12.7, z - 10.4, -PI / 2, 20.6, 16, 5, '#f3d2dc', [['MUNDO POLO', '#d3122a', '#ffffff'], ['SE ESTAMPA TODO', '#ffd23f', '#17101f'], ['2 POR 1', '#35d6ff', '#17101f']]); gal(b, x + 12.7, z + 10.4, -PI / 2, 20.6, 16, 7, '#ffe2c4', [['TODO A 10', '#ff2e88', '#d6ff3f'], ['CASI TODO', '#17101f', '#ffffff']]);
      jiron(b, x, z, sign, 0); sign('TELAS DON HILO', '#1f8a4c', '#ffffff', 11, 1.3, x + 12.7, 5.4, z + 20.95, 0, 'Por metro o por cariño'); sign('BUZOS Y MÁS BUZOS', '#ff7a2b', '#ffffff', 11, 1.3, x + 12.7, 5.4, z - 20.95, PI); sign('GALERÍA EL REYCITO', '#5b1fd0', '#ffd23f', 11, 1.3, x - 12.7, 5.4, z - 20.75, PI, 'Seis pisos sin ascensor'); sign('REMATE FINAL N° 47', '#d3122a', '#ffffff', 13, 1.5, x + 20.95, 5.6, z + 10, PI / 2, 'Ahora sí el último');
    },
    '192,-64': (b, x, z) => {
      ([[-1, 1, 5, '#cfeadb', [['EL JEAN PERDIDO', '#2f5fb8', '#ffffff'], ['OFERTA', '#ffd23f', '#d3122a']]], [-1, -1, 7, '#fff0cf', [['CHOMPAS LA ABUELA', '#8a2f5a', '#ffffff'], ['ABRIGAN DE VERDAD', '#17101f', '#d6ff3f']]], [1, 1, 6, '#f3d2dc', [['ZAPATILLAS FLASH', '#17101f', '#35d6ff'], ['TALLA ÚNICA', '#ff2e88', '#ffffff']]], [1, -1, 4, '#e6dcff', [['PIJAMAS ELEGANTES', '#5b1fd0', '#ffffff'], ['PARA SALIR', '#ff7a2b', '#ffffff']]]] as [number, number, number, string, [string, string, string][]][]).forEach(([e, s, f, c, n]) => { gal(b, x + e * 12.7, z + s * 10.4, (-e * PI) / 2, 20.6, 16, f, c, n); sign(n[0][0], n[0][1], n[0][2], 11, 1.3, x + e * 12.7, 5.4, z + s * 20.95, s > 0 ? 0 : PI); });
      local(b, 'mike', x - 12.7, z + 20.75, 0, 12, false); local(b, 'adivas', x + 12.7, z + 20.75, 0, 12, false); local(b, 'pata', x - 12.7, z - 20.75, PI, 12, false);
      jiron(b, x, z, sign, 5); sign('GALERÍA LA ÑATA', '#d3122a', '#ffd23f', 13, 1.5, x - 20.95, 5.6, z - 10, -PI / 2, 'La original'); sign('BOTONES Y CIERRES', '#1f8a4c', '#ffd23f', 13, 1.5, x - 20.95, 5.6, z + 10, -PI / 2);
    },
    // Centro de Lima: casonas, plaza y catedral
    '128,0': (b, x, z) => { shop(b, x - 15, z + 14.6, 0, 14, 2, '#c9604f', '#5a3320', 'SÁNGUCHES EL EXVIRREY', '#5a1f1a', '#ffd23f', 'Desde ayer'); centro(b, x, z, 1, [['NOTARÍA AL PASO', '#17101f', '#ffffff'], ['EMOLIENTE', '#1f8a4c', '#ffffff'], ['LIBRERÍA EL SELLO', '#2f5fb8', '#ffffff']], 14); },
    '128,64': (b, x, z) => { centro(b, x, z, 4, [['TRÁMITES RAPIDÍSIMOS', '#d3122a', '#ffffff'], ['PELUQUERÍA GLAMUR', '#ff2e88', '#ffffff'], ['ÓPTICA VEO VEO', '#2f5fb8', '#ffffff']]); },
    '192,64': (b, x, z) => { centro(b, x, z, 2, [['CINE DE LOS AÑOS', '#17101f', '#ffd23f'], ['BILLAR EL TACO', '#1f8a4c', '#ffffff'], ['SOMBREROS PEPE', '#5a3320', '#ffffff']]); },
    '192,0': (b, x, z) => {
      b.floor(46, 46, x, 0.01, z, '#cfc3ae', { mat: 'tile', tex: 3 }); b.at(x, z - 13, 0, () => catedral(b)); for (const [q, w] of [[-13, 11], [13, 11]]) { b.floor(w, 13, x + q, 0.02, z + 10, '#7cc054', { mat: 'grass', tex: 5 }); for (const k of [-4, 4]) for (const h of [5, 15]) b.at(x + q + k, z + h, h, () => palm(b, 6)); for (let i = 0; i < 14; i++) b.ball(0.3, x + q - w / 2 + (i * w) / 13, 0.18, z + 3.6, ['#ff5d6c', '#ffd23f', '#ffffff'][i % 3], { seg: 7 }); }
      b.cyl(3.6, 3.9, 0.55, x, 0, z + 10, '#8d8478', { seg: 28, solid: true, cam: false }); b.cyl(3.3, 3.3, 0.04, x, 0.5, z + 10, '#3db7dd', { mat: 'pool', seg: 28 }); b.cyl(0.3, 0.6, 2, x, 0.4, z + 10, '#5d6a5c'); b.cyl(1.7, 0.4, 0.4, x, 2, z + 10, '#5d6a5c', { seg: 20 }); b.cyl(0.18, 0.25, 1.1, x, 2.3, z + 10, '#5d6a5c'); b.cyl(0.9, 0.2, 0.3, x, 3.3, z + 10, '#5d6a5c', { seg: 18 }); b.ball(0.3, x, 3.9, z + 10, '#d8a93a');
      bandera(b, x - 7, z + 19); bandera(b, x + 7, z + 19); for (const q of [-5.6, 5.6]) b.at(x + q, z + 10, q > 0 ? -PI / 2 : PI / 2, () => bench(b));
    },
    // La Victoria, Rímac y San Juan de Lurigancho
    '128,128': (b, x, z) => { estadio2(b, x, z); },
    '192,128': (b, x, z) => { barrio(b, x, z, 7, () => { tienda(b, panel, 'oso', x - 15, z + 14.6, 0, 14, 2); return 14; }); }, '256,0': (b, x, z) => { barrio(b, x, z, 3); }, '256,128': (b, x, z) => { cerroReal(b, sign); for (const [i, [ex, ez]] of [[1, -1], [1, 1], [-1, 1]].entries()) b.at(x + ex * 19.4, z + ez * 19.4, ez > 0 ? 0 : PI, () => ladrillo(b, 6.6, 6.6, 2 + (i % 2), PINTA[(i * 3 + 1) % 8], i + 3)); },
    '256,-64': (b, x, z) => { barrio(b, x, z, 6, () => { shop(b, x - 15, z + 14.6, 0, 14, 2, '#f29bb8', '#d8433a', 'BROASTER EL CERRITO', '#d3122a', '#ffffff', 'Crocante con ají'); return 14; }); },
    '256,64': (b, x, z) => { barrio(b, x, z, 10, () => { shop(b, x - 15, z + 14.6, 0, 14, 2, '#a9cf7a', '#5b1fd0', 'PICARONES DOÑA POCHA', '#5b1fd0', '#ffd23f', 'Miel sin límite'); return 14; }); },
  };
  const estadio2 = (b: Builder, x: number, z: number) => { b.at(x, z, 0, () => estadio(b)); for (const [a, c, ry] of [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]] as const) { sign('ESTADIO ALEJANDRO VILLANUEVA', '#12295f', '#ffffff', 18, 2.2, x + a * 21.32 - 3 * c, 5.7, z + c * 21.32, ry, c ? 'Matute, La Victoria' : undefined); if (c) sign('MATUTE', '#ffffff', '#12295f', 7, 1.7, x + 13.6 * c, 5.7, z + c * 21.34, ry); }; };

  for (const cx of BX) for (const cz of BZ) cell(cx, cz, (b) => {
    plan[cx + ',' + cz](b, cx, cz); if (cx === 0 && cz === 0) for (const q of ovalSigns) sign(...q); const D = district(cx, cz), popular = cx >= 128 || cz === -128 && cx === 64, puestos = D === 'Gamarra' || D === 'La Victoria' || D === 'Rímac';
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2, dx = Math.round(Math.sin(a)), dz = Math.round(Math.cos(a));
      if (Math.hypot(cx + dx * 25 - OVALO.x, cz + dz * 25 - OVALO.z) > 34 && !(cx === 256 && cz === 128)) b.at(cx, cz, a, () => vereda(b, panel, a, Math.abs(Math.round(cx / 64) * 5 + Math.round(cz / 64) * 3 + i), D, (Math.round(cx / 64) + Math.round(cz / 64) + i + 40) % 5 === 0));
      for (const t of [-14, 14]) {
        const x = cx + dx * 25.2 + dz * t, z = cz + dz * 25.2 + dx * t; if (Math.hypot(x - 39, z - 46) < 5 || (cx === 256 && cz === 128 && i === 3 && t > 0)) continue; lamps.push([x + dx * 1.1, z + dz * 1.1]);
        b.at(x, z, a, () => { b.cyl(0.06, 0.1, 5.2, 0, 0, 0, '#2f4a47', { seg: 8 }); b.cyl(0.16, 0.2, 0.4, 0, 0, 0, '#2f4a47', { seg: 8 }); b.box(0.09, 0.09, 1.3, 0, 5.1, 0.55, '#2f4a47'); b.box(0.3, 0.12, 0.6, 0, 5.02, 1.1, '#2f4a47', { r: 0.04 }); b.box(0.24, 0.05, 0.5, 0, 4.98, 1.1, '#ffe7b0', { mat: 'glow' }); b.block(0.24, 5, 0.24, 0, 0, 0, false); });
      }
      if (!popular && !(cx === 64 && cz === 64)) for (const t of [-6, 6]) tree(cx + dx * 24.9 + dz * t, cz + dz * 24.9 + dx * t, 2, 0.9);
      if (puestos && !(cx === 256 && cz === 128 && i === 3)) puesto(b, cx + dx * 24 + dz * 18, cz + dz * 24 + dx * 18, a, i + Math.round(cx / 64));
      bins.push([cx + dx * 24.6 + dz * 17 * (puestos ? -1 : 1), cz + dz * 24.6 + dx * 17 * (puestos ? -1 : 1)]);
    }
    if (D === 'Gamarra') for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1; gente(b, cx - 18 + i * 7.3, cz + e * 24.3, i * 1.9, i * 5 + cx); }
    if (popular && !(cx === 256 && cz === 128)) { cables(b, cx - 20.5, cz + 25.3, 1, 0, 3, 13.6); cables(b, cx + 25.3, cz - 20.5, 0, 1, 3, 13.6); }
  });

  // ---------- Tren elevado ----------
  for (const cz of BZ) cell(TRAIN_X, cz, (b) => {
    const x = TRAIN_X, C = '#cfcac0'; b.box(3, 0.8, 64, x, 6.3, cz, C); for (const s of [-1, 1]) { b.box(0.2, 0.75, 64, x + s * 1.5, 6.9, cz, '#e4dfd4'); b.box(0.1, 0.12, 64, x + s * 0.7, 7.1, cz, '#6d747b'); }
    for (const t of [-21, -7, 7, 21]) { b.box(0.8, 6, 1.1, x, -0.12, cz + t, C, { r: 0.12, solid: true }); b.box(2.6, 0.5, 1.3, x, 5.85, cz + t, C); for (let i = 0; i < 4; i++) b.box(0.84, 0.2, 1.14, x, 0.3 + i * 0.4, cz + t, i % 2 ? '#17181a' : '#ffd23f'); }
    if (cz === -64) estacionGamarra(b, x, cz, sign);
    if (cz === -64 || cz === 64) {
      for (const s of [-1, 1]) { b.box(3.6, 0.5, 40, x + s * 3.6, 6.7, cz, '#e9e4da'); b.box(0.1, 1.1, 40, x + s * 5.3, 7.2, cz, '#1f8a4c'); for (const t of [-18, -6, 6, 18]) { b.cyl(0.22, 0.22, 6.7, x + s * 6.5, 0, cz + t, C, { solid: true, cam: false }); b.box(0.14, 3.4, 0.14, x + s * 5, 7.2, cz + t, '#1f8a4c'); } b.box(2.6, 0.5, 40, x + s * 5.4, 6.2, cz, C); }
      b.box(11.6, 0.25, 40, x, 10.6, cz, '#1f8a4c'); if (cz < 0) for (const s of [-1, 1]) { b.box(9, 2.4, 1.6, x, 4.4, cz + s * 19.4, '#c4b69e', { r: 0.2 }); b.box(3, 1.3, 1.9, x + s * 4.6, 3.6, cz + s * 19.4, '#b3a58d', { rz: s * 0.5 }); } const t = cz < 0 ? 'ESTACIÓN GAMARRA' : 'ESTACIÓN CENTRO'; for (const s of [-1, 1]) sign(t, '#1f8a4c', '#ffffff', 9, 1.1, x, 9.8, cz + s * 20.1, s > 0 ? 0 : PI, 'Línea 1 y media');
    }
  });
  const train = new THREE.Group(); { const b = new Builder(); for (let i = 0; i < 4; i++) { const z = -22.5 + i * 15; b.box(2.7, 2.7, 14.2, 0, 0.35, z, '#f4f6f5', { r: 0.3 }); b.box(2.74, 0.5, 14, 0, 0.6, z, '#1f8a4c'); for (let k = 0; k < 6; k++) b.box(2.76, 0.95, 1.6, 0, 1.45, z - 5.5 + k * 2.2, k % 3 === 1 ? '#ffd23f' : '#22303a', { mat: 'gloss' }); } for (const s of [-1, 1]) b.box(2.2, 1.1, 0.1, 0, 1.4, s * 29.62, '#22303a', { mat: 'gloss' }); train.add(b.build()); } train.position.set(TRAIN_X, 7, 0); group.add(train);

  // ---------- Bordes y cerros ----------
  const edge = (b: Builder, x: number, z: number, i: number) => { const h = 6 + ((i * 53) % 17); b.tower(15, h, 13, x, 0, z, PINTA[(i * 3) % 8], 3.2); b.box(15.2, 0.4, 13.2, x, h, z, '#a7a29a'); b.cyl(0.7, 0.75, 1.5, x + 3, h + 0.4, z, '#1d1f22', { seg: 10 }); };
  for (const cx of BX) for (const s of [-1, 1]) cell(cx, s * 180, (b) => { for (let i = 0; i < 4; i++) { const x = cx - 24 + i * 16; if (Math.abs(x - TRAIN_X) > 10) edge(b, x, s * 180, Math.round(cx / 64) * 5 + i + (s > 0 ? 40 : 0)); } if (s) b.box(3, 0.8, 90, TRAIN_X, 6.3, s * 205, '#cfcac0'); });
  for (const cz of BZ) cell(309, cz, (b) => { for (let i = 0; i < 4; i++) b.at(309, cz - 24 + i * 16, PI / 2, () => edge(b, 0, 0, Math.round(cz / 64) * 7 + i + 90)); });
  group.add(cerro(425, 40)); { const b = new Builder(); for (const [x, z, sx, sy, c] of [[60, -380, 150, 58, '#a58c69'], [230, -360, 140, 82, '#9c8361'], [390, -250, 130, 70, '#ab926e'], [420, 260, 130, 62, '#a58c69'], [230, 380, 150, 54, '#9c8361'], [40, 390, 120, 40, '#ab926e']] as const) b.ball(1, x, -8, z, c, { s: [sx, sy, sx * 0.6], seg: 24 }); const h = b.build(false); h.traverse((o) => { if (o instanceof THREE.Mesh) o.material = FAR; }); group.add(h); }
  // Parapentes sobre el malecón
  const flyers = [0, 1, 2].map((i) => { const b = new Builder(), c = ['#ff2e88', '#ffd23f', '#35d6ff'][i]; for (let k = -4; k <= 4; k++) b.box(1.05, 0.16, 2, k, 4.4 - k * k * 0.09, 0, k % 2 ? '#ffffff' : c, { rz: -k * 0.17 }); for (const k of [-3, 3]) b.box(0.03, 4.1, 0.03, k / 2, 0.6, 0, '#22252a', { rz: (-k / 3) * -0.62 }); b.ball(0.35, 0, 0.5, 0, c); b.ball(0.18, 0, 0.98, 0, '#8a5a35'); const m = b.build(false); group.add(m); return m; });
  plantTrees(cells); unirLetreros(cells.map((c) => c.signs));

  // ---------- Semáforos ----------
  const spots: { x: number; z: number; ns: boolean; ry: number }[] = [], poles = new Map<number, Builder>();
  RX.forEach((x, i) => RZ.forEach((z, j) => { if (hasSignal(i, j)) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    if (!inGrid(i - dx, j - dz)) continue; // por ahí no llega ninguna pista
    // Un poste por acceso, a la derecha del auto que llega en dirección (dx,dz)
    const px = x - dx * 7.0 - dz * 6.9, pz = z - dz * 7.0 + dx * 6.9, a = Math.atan2(-dx, -dz), b = poles.get(i) ?? new Builder(); poles.set(i, b);
    b.at(px, pz, a, () => { b.cyl(0.07, 0.1, 4.6, 0, 0, 0, '#3a4046', { seg: 8 }); b.box(3.2, 0.1, 0.1, -1.6, 4.5, 0, '#3a4046'); b.box(0.4, 1.15, 0.3, -2.9, 3.7, 0, '#23272c', { r: 0.05 }); b.block(0.24, 4, 0.24, 0, 0, 0, false); });
    spots.push({ x: px - 2.9 * Math.cos(a), z: pz + 2.9 * Math.sin(a), ns: dz !== 0, ry: a });
  } })); for (const b of poles.values()) { group.add(b.build()); colliders.push(...b.colliders); }
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length * 3), M = new THREE.Matrix4(), C = new THREE.Color();
  spots.forEach((s, i) => { for (let k = 0; k < 3; k++) { M.makeTranslation(s.x + Math.sin(s.ry) * 0.16, 4.62 - k * 0.34, s.z + Math.cos(s.ry) * 0.16); im.setMatrixAt(i * 3 + k, M); im.setColorAt(i * 3 + k, C.set('#222')); } }); group.add(im);
  scene.add(group);
  let lit = '', cull = 0, clock = 0;
  return {
    group, colliders, bins, lamps,
    signals: { set(phase) { const now = `${signalFor(true, phase)}${signalFor(false, phase)}`; if (now === lit) return; lit = now; spots.forEach((s, i) => { const st = +now[s.ns ? 0 : 1]; ['#ff3b30', '#ffb020', '#34d26a'].forEach((c, k) => im.setColorAt(i * 3 + k, C.set(st === k ? c : '#24282c'))); }); im.instanceColor!.needsUpdate = true; } },
    update(dt, x, z, view) {
      clock += dt; const t = (clock * 15) % 900; train.position.z = t < 450 ? -225 + t : 675 - t; train.visible = Math.hypot(x - TRAIN_X, z - train.position.z) < view + 30;
      flyers.forEach((f, i) => { const a = clock * 0.05 + i * 2.1; f.position.set(-140 + Math.sin(a * 1.7) * 22, 26 + i * 7 + Math.sin(a * 3) * 3, Math.sin(a) * 120); f.rotation.y = Math.cos(a) > 0 ? 0 : PI; });
      if ((cull -= dt) > 0) return; cull = 0.3; for (const c of cells) { const d = Math.hypot(Math.max(0, Math.abs(c.x - x) - 32), Math.max(0, Math.abs(c.z - z) - 32)); c.group.visible = d < view; c.signs.visible = d < view * 0.7; }
    },
  };
}

/** Rampa de tablas sobre un montículo. */
export function rampa(g: Builder, x: number, z: number, ry: number) {
  g.at(x, z, ry, () => {
    const L = Math.hypot(RAMP.l, RAMP.h), a = Math.atan2(RAMP.h, RAMP.l), y = RAMP.h / 2 - 0.16;
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) g.box(0.48, 0.09, L, -1 + k * 0.5, y, (s * RAMP.l) / 2, ['#e0a55c', '#d8302a', '#f7f2e6', '#d8302a', '#e0a55c'][k], { rx: s * a });
    const t = new THREE.Shape([new THREE.Vector2(-RAMP.l, 0), new THREE.Vector2(RAMP.l, 0), new THREE.Vector2(0, RAMP.h - 0.06)]), e = new THREE.ExtrudeGeometry(t, { depth: 2.2, bevelEnabled: false }); e.rotateY(PI / 2); g.add(e, '#8f6a46', -1.1, -0.12, 0);
    for (const x of [-1.32, 1.32]) for (const z of [-RAMP.l + 0.3, RAMP.l - 0.3]) { g.cyl(0.04, 0.04, 0.9, x, -0.12, z, '#ffffff', { seg: 6 }); g.box(0.2, 0.24, 0.05, x, 0.55, z, '#ff7a2b'); }
  });
}

export function bench(b: Builder) { for (let i = 0; i < 3; i++) b.box(1.7, 0.05, 0.13, 0, 0.44, -0.16 + i * 0.16, '#b5713f'); for (let i = 0; i < 2; i++) b.box(1.7, 0.13, 0.05, 0, 0.6 + i * 0.19, -0.27, '#b5713f'); for (const k of [-0.7, 0.7]) { b.box(0.07, 0.44, 0.46, k, 0, -0.02, '#2f4a47'); b.box(0.07, 0.5, 0.05, k, 0.4, -0.3, '#2f4a47'); } b.block(1.7, 0.9, 0.6, 0, 0, 0, false); }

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

type Trees = [number, number, number, number][][];
/** Una malla repetida por especie y por manzana, para poder ocultar las lejanas. */
function plantTrees(cells: { group: THREE.Group; trees: Trees }[]) {
  const r = rng(5), few = TOUCH ? 0.5 : 1;
  const blob = (rad: number, x: number, y: number, z: number, lo: string, hi: string) => { const g = leafBall(rad, lo, hi, Math.round(26 * rad * few), Math.round(rad * 90 + y * 31)); g.translate(x, y, z); return g; };
  const trunk = (h: number, w: number) => {
    const p: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(w * 0.55, w, h, 8, 3)]; p[0].translate(0, h / 2, 0); const v = p[0].attributes.position; for (let i = 0; i < v.count; i++) { const y = v.getY(i); v.setX(i, v.getX(i) + Math.sin(y * 1.9) * 0.05); if (y < 0.01) { v.setX(i, v.getX(i) * 1.45); v.setZ(i, v.getZ(i) * 1.45); } }
    for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(w * 0.2, w * 0.4, 1.1, 5); g.translate(0, 0.55, 0); g.rotateZ(0.75); g.rotateY(i * 2.1); g.translate(0, h * 0.82, 0); p.push(g); }
    return p.map((g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return plain(paint(f, '#8a6a4c')); });
  };
  const kinds = [
    [...trunk(2.1, 0.2), blob(1.5, 0, 3.25, 0, '#1f5a2b', '#8fd050'), blob(1.1, 1.0, 2.85, 0.35, '#1f5a2b', '#7cc24a'), blob(1.05, -0.9, 2.9, -0.4, '#1c5528', '#79bf49'), blob(0.95, 0.1, 4.25, 0.1, '#2c7a33', '#a6df62')],
    [...trunk(1.9, 0.2), blob(1.25, 0, 2.75, 0, '#174f35', '#5cae64'), blob(1.1, 0.1, 3.75, 0, '#1d5a3c', '#6fbf74'), blob(0.8, 0, 4.65, 0, '#24684a', '#8ad68a')],
    [...trunk(2.2, 0.13), blob(1.1, 0, 3.1, 0, '#d4508f', '#ffd0e4'), blob(0.8, 0.66, 2.8, 0.25, '#cc4a88', '#ffbcd9'), blob(0.75, -0.6, 2.9, -0.2, '#cc4a88', '#ffc4de')],
  ];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const geos = kinds.map((k) => mergeGeometries(k, false)!);
  for (const c of cells) c.trees.forEach((l, i) => {
    if (!l.length) return; const im = new THREE.InstancedMesh(geos[i], foliage, l.length);
    l.forEach(([x, z, s, a], k) => { m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s * (0.92 + r() * 0.2), s)); im.setMatrixAt(k, m); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); c.group.add(im);
  });
}

/** Halos y charcos de luz de los postes, visibles solo de noche. */
export function lampGlow(lamps: [number, number][]) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!, gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.36)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(cv), pool = new THREE.PlaneGeometry(17, 17); pool.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map, color: '#ffbe6a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const im = new THREE.InstancedMesh(pool, mat, lamps.length), m = new THREE.Matrix4(); lamps.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, 0.05, z))); im.renderOrder = 1;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, z]) => [x, 4.95, z]), 3));
  const pm = new THREE.PointsMaterial({ map, color: '#ffd48a', size: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const g = new THREE.Group(); g.add(im, new THREE.Points(pg, pm)); g.visible = false;
  return { group: g, map, set(n: number) { const k = Math.max(0, (n - 0.25) / 0.75); g.visible = k > 0.01; mat.opacity = k * 0.5; pm.opacity = k * 0.9; } };
}

