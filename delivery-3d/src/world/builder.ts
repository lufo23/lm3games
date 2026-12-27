// Constructor de geometría: junta cientos de piezas en pocas mallas para que
// el barrio corra bien en laptops sin tarjeta de video.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mats, type MatName } from './materials';
import { leafBall } from './plants';
import { TOUCH } from '../device';

/** Caja sólida contra la que chocan el personaje, el auto y la cámara. */
export interface Box {
  x0: number; x1: number; z0: number; z1: number; y0: number; y1: number;
  /** false = la cámara la atraviesa (objetos chicos). */
  cam: boolean;
}

export interface PartOpts {
  mat?: MatName;
  /** Radio de esquina redondeada. */
  r?: number;
  rx?: number; ry?: number; rz?: number;
  /** Tamaño de la repetición de textura, en metros. */
  tex?: number;
  /** Agrega choque con la forma de la pieza. */
  solid?: boolean;
  cam?: boolean;
  seg?: number;
  /** Qué se ve dentro de una vitrina: 0 a 7; sin esto van mezclados. */
  local?: number;
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

export class Builder {
  colliders: Box[] = [];
  private buckets = new Map<MatName, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  private get top() { return this.stack[this.stack.length - 1]; }

  /** Dibuja dentro de un sistema local (posición y giro en Y). */
  at(x: number, z: number, ry: number, fn: () => void, y = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(this.top);
    this.stack.push(m);
    fn();
    this.stack.pop();
  }

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: PartOpts = {}) {
    let g = geo;
    if (!g.index) {
      const n = g.attributes.position.count;
      const idx = new Uint32Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    const count = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (!g.attributes.color) paint(g, color);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
    _m.compose(_v.set(x, y, z), _q, ONE).premultiply(this.top);
    g.applyMatrix4(_m);
    const mat = o.mat === 'soft' && TOUCH ? 'matte' : o.mat ?? 'matte';
    if (o.tex) {
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < count; i++) uv.setXY(i, p.getX(i) / o.tex, p.getZ(i) / o.tex);
    }
    if (o.solid) {
      g.computeBoundingBox();
      const b = g.boundingBox!;
      this.colliders.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y, y1: b.max.y, cam: o.cam ?? true });
    }
    const list = this.buckets.get(mat) ?? [];
    list.push(g);
    this.buckets.set(mat, list);
  }

  /** Caja: y es la base, x/z el centro. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: PartOpts = {}) {
    const r = o.r ? Math.min(o.r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001) : 0;
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    if (o.mat === 'shop') { const uv = g.attributes.uv, off = o.local === undefined ? (Math.floor(Math.abs(x * 3 + z * 5)) % 4) * 3.2 : 1000 * (o.local + 1) + 160, n = Math.max(1, Math.round(Math.max(w, d) / 1.6)) * 1.6; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n + off); }
    this.add(g, color, x, y + h / 2, z, o);
  }

  /** Bloque de edificio con ventanas en los cuatro lados. */
  tower(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, cell = 3.2, solid = false) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const sizes = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
    const off = Math.floor(Math.abs(x * 7 + z * 13)) % 8;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      if (!sizes[f][0]) uv.setXY(k, 0.004, 0.004);
      else uv.setXY(k, (uv.getX(k) * Math.max(1, Math.round(sizes[f][0] / cell)) + off + f) / 8, (uv.getY(k) * Math.max(1, Math.round(sizes[f][1] / cell)) + off) / 8);
    }
    this.add(g, color, x, y + h / 2, z, { mat: 'tower', solid });
    // Losas que sobresalen entre pisos: dan sombra y escala
    const n = Math.max(1, Math.round(h / cell)), c = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3); for (let i = 1; i < n; i++) this.box(w + 0.16, 0.16, d + 0.16, x, y + (i * h) / n - 0.08, z, c);
  }

  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: PartOpts = {}) {
    this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 14), color, x, y + h / 2, z, o);
  }

  ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: PartOpts & { s?: [number, number, number] } = {}) {
    const g = new THREE.SphereGeometry(r, o.seg ?? 14, Math.round((o.seg ?? 14) * 0.7));
    if (o.s) g.scale(...o.s);
    this.add(g, color, x, y, z, o);
  }

  /** Mata de hojas. */
  bush(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: PartOpts & { s?: [number, number, number] } = {}) {
    const c = new THREE.Color(color), g = leafBall(r, '#' + c.clone().multiplyScalar(0.5).getHexString(), '#' + c.clone().lerp(new THREE.Color('#e9ff9a'), 0.22).getHexString(), TOUCH ? 7 : 14, Math.round(x * 13 + z * 7));
    if (o.s) g.scale(...o.s); this.add(g, color, x, y, z, { ...o, mat: 'leaf' });
  }

  /** Superficie plana en el suelo. */
  floor(w: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: PartOpts = {}) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    this.add(g, color, x, y, z, o);
  }

  /** Prisma de techo a dos aguas; la cumbrera va a lo largo de X. */
  gable(w: number, h: number, d: number, x: number, y: number, z: number, roof: THREE.ColorRepresentation, wall: THREE.ColorRepresentation) {
    const slope = Math.hypot(d / 2, h), a = Math.atan2(h, d / 2);
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(w, 0.16, slope + 0.12);
      const uv = g.attributes.uv;
      for (let i = 8; i < 12; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * slope / 2);
      this.add(g, roof, x, y + h / 2 + 0.06, z + s * d / 4, { mat: 'roof', rx: s * a });
    }
    this.cyl(0.13, 0.13, w + 0.06, x, y + h - w / 2 + 0.05, z, roof, { rz: Math.PI / 2, seg: 8 });
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2 + 0.45, 0), new THREE.Vector2(d / 2 - 0.45, 0), new THREE.Vector2(0, h - 0.12)]);
    const g = new THREE.ExtrudeGeometry(tri, { depth: w - 0.7, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    this.add(g, wall, x - (w - 0.7) / 2, y, z);
  }

  /** Solo choque, sin dibujo. */
  block(w: number, h: number, d: number, x: number, y: number, z: number, cam = true) {
    const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2)).applyMatrix4(this.top);
    this.colliders.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y, y1: b.max.y, cam });
  }

  /** Punto local a coordenadas del mundo. */
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.top); }

  build(shadows = true): THREE.Group {
    const group = new THREE.Group();
    for (const [name, list] of this.buckets) {
      const g = mergeGeometries(list, false)!;
      list.forEach((x) => x.dispose());
      const mesh = new THREE.Mesh(g, mats[name]);
      const flat = ['grass', 'asphalt', 'tile', 'glow', 'neon', 'glass', 'pool', 'shop', 'line'].includes(name);
      mesh.castShadow = shadows && !flat;
      mesh.receiveShadow = shadows && name !== 'glow' && name !== 'neon';
      if (name === 'glass') mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  _c.set(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export { mergeGeometries, toCreasedNormals };

/** Números al azar repetibles: el barrio sale igual en cada partida. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
