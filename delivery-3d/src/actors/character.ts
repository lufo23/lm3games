// Personaje caricatura de una sola malla con huesos: camina, corre, maneja la moto, come y reclama.
import * as THREE from 'three';
import { mergeGeometries } from '../world/builder';

export interface Look {
  body: 'm' | 'f';
  skin: string;
  hair: string;
  hairStyle: number; // 0 corto, 1 copete, 2 rulos, 3 largo, 4 moño, 5 calvo
  shirt: string;
  pants: string;
  shoes: string;
  suit?: boolean;
  /** Uniforme de tránsito: chaleco fosforescente, guantes blancos y botas. */ police?: boolean;
  /** Chaleco de repartidor con cintas reflectivas, guantes y mochila al hombro. */ rider?: boolean;
  glasses?: boolean;
}

export type Mode = 'idle' | 'walk' | 'run' | 'sit' | 'type' | 'cheer' | 'sad' | 'dodge' | 'talk' | 'ride' | 'fly' | 'stand' | 'angry';
/** Lo que hace la mano derecha mientras maneja. */
export type Hand = 'bar' | 'eat' | 'shake' | 'super';

const B = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'eyes'] as const;
type BoneName = (typeof B)[number];
const PARENT: Record<BoneName, BoneName | null> = {
  hips: null, spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR',
  legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR', eyes: 'head',
};
const HEAD_Y = 1.6;
const JOINT: Record<BoneName, [number, number, number]> = {
  hips: [0, 0.9, 0], spine: [0, 1.0, 0], head: [0, 1.42, 0],
  armL: [0.215, 1.335, 0], foreL: [0.245, 1.08, 0], armR: [-0.215, 1.335, 0], foreR: [-0.245, 1.08, 0],
  legL: [0.095, 0.87, 0], shinL: [0.1, 0.48, 0], footL: [0.1, 0.09, 0],
  legR: [-0.095, 0.87, 0], shinR: [-0.1, 0.48, 0], footR: [-0.1, 0.09, 0], eyes: [0, HEAD_Y + 0.015, 0.13],
};

type W = [number, number][]; // [hueso, peso]
const bi = (n: BoneName) => B.indexOf(n);
const one = (n: BoneName) => (): W => [[bi(n), 1]];
/** Mezcla dos huesos alrededor de una altura para que codos y rodillas doblen suave. */
const blend = (up: BoneName, low: BoneName, y: number, s = 0.07) => (_x: number, yy: number): W => {
  const t = THREE.MathUtils.smoothstep(yy, y - s, y + s);
  return [[bi(up), t], [bi(low), 1 - t]];
};

const _c = new THREE.Color();
function finish(g: THREE.BufferGeometry, color: string, w: (x: number, y: number, z: number) => W) {
  const p = g.attributes.position, n = p.count;
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  _c.set(color);
  for (let i = 0; i < n; i++) {
    _c.toArray(col, i * 3);
    w(p.getX(i), p.getY(i), p.getZ(i)).forEach(([b, k], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = k; });
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.deleteAttribute('uv');
  return g;
}

type Ring = [cx: number, y: number, cz: number, rx: number, rz: number];
/** Tubo suave que pasa por anillos horizontales, de abajo hacia arriba. */
function loft(rings: Ring[], seg = 14) {
  const pos: number[] = [], idx: number[] = [];
  for (const [cx, y, cz, rx, rz] of rings) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz);
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, b, d, a, d, c);
  }
  const cap = (r: number, up: number) => {
    const [cx, y, cz, rx] = rings[r];
    const k = pos.length / 3;
    pos.push(cx, y + up * rx * 0.35, cz);
    for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg); if (up > 0) idx.push(a, b, k); else idx.push(b, a, k); }
  };
  cap(0, -1); cap(rings.length - 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ball(rx: number, ry: number, rz: number, x: number, y: number, z: number, seg = 16) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  g.scale(rx, ry, rz); g.translate(x, y, z);
  return g;
}
function cube(w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z);
  return g;
}

const BRAND_LINE = '#ff3b30';
const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

function geometry(l: Look) {
  const parts: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, c: string, w: (x: number, y: number, z: number) => W) => parts.push(finish(g, c, w));
  const f = l.body === 'f';
  const sh = f ? 0.92 : 1;

  // Torso y cadera
  put(loft([[0, 0.83, 0, 0.13, 0.105], [0, 0.88, 0, f ? 0.178 : 0.168, 0.125], [0, 0.97, 0, f ? 0.163 : 0.168, 0.12], [0, 1.0, 0, 0.155, 0.112]]), l.pants, one('hips'));
  const torso: Ring[] = f
    ? [[0, 0.94, 0, 0.17, 0.126], [0, 1.0, 0, 0.152, 0.115], [0, 1.1, 0, 0.145, 0.112], [0, 1.22, 0.008, 0.172, 0.135], [0, 1.31, 0, 0.183, 0.118], [0, 1.37, 0, 0.15, 0.096], [0, 1.415, 0, 0.075, 0.07]]
    : [[0, 0.94, 0, 0.176, 0.128], [0, 1.0, 0, 0.168, 0.122], [0, 1.1, 0, 0.17, 0.124], [0, 1.22, 0.004, 0.196, 0.137], [0, 1.31, 0, 0.208, 0.126], [0, 1.37, 0, 0.17, 0.102], [0, 1.415, 0, 0.082, 0.076]];
  put(loft(torso, 18), l.shirt, blend('spine', 'hips', 1.0));
  put(loft([[0, 1.36, 0, 0.062, 0.06], [0, 1.5, 0.004, 0.056, 0.056]], 10), shade(l.skin, 0.93), one('head'));
  put(loft([[0, 0.955, 0, 0.181, 0.133], [0, 0.99, 0, 0.176, 0.129]], 18), '#2a211c', one('hips'));
  put(cube(0.05, 0.035, 0.02, 0, 0.972, 0.13), '#d8b45a', one('hips'));
  if (l.suit) {
    put(cube(0.1, 0.2, 0.02, 0, 1.28, 0.124, 0, -0.1), '#f6f6f2', one('spine'));
    put(cube(0.036, 0.2, 0.016, 0, 1.25, 0.139, 0, -0.1), '#b3372f', one('spine'));
    for (const s of [1, -1]) put(cube(0.045, 0.23, 0.02, s * 0.062, 1.26, 0.13, s * -0.24, -0.1), shade(l.shirt, 0.72), one('spine'));
  } else {
    put(loft([[0, 1.385, 0, 0.1, 0.09], [0, 1.42, 0, 0.082, 0.08]], 14), shade(l.shirt, 0.82), one('spine'));
  }

  if (l.police) {
    const w = blend('spine', 'hips', 1.0), wide = (r: Ring[], k: number): Ring[] => r.map(([x, y, z, a, b]) => [x, y, z, a + k, b + k]), T: Ring[] = [[0, 0.99, 0, 0.17, 0.126], [0, 1.1, 0.006, 0.176, 0.136], [0, 1.22, 0.004, 0.197, 0.14], [0, 1.31, 0, 0.2, 0.128], [0, 1.365, 0, 0.155, 0.104]];
    put(loft(wide(T, 0.014), 20), '#d9f22a', w); for (const y of [1.04, 1.13]) put(loft([[0, y, 0.004, 0.196, 0.152], [0, y + 0.034, 0.004, 0.199, 0.154]], 20), '#e6ecee', w);
    for (const s of [1, -1]) { put(cube(0.034, 0.2, 0.012, s * 0.085, 1.27, 0.15, 0, -0.16), '#e6ecee', one('spine')); put(cube(0.034, 0.22, 0.012, s * 0.085, 1.27, -0.146, 0, 0.12), '#e6ecee', one('spine')); put(cube(0.075, 0.012, 0.09, s * 0.15, 1.385, 0, s * -0.35), '#2c3622', one('spine')); }
    put(cube(0.01, 0.34, 0.01, 0, 1.16, 0.157), '#3a472d', one('spine')); put(cube(0.045, 0.11, 0.035, -0.13, 1.25, 0.15), '#15161a', one('spine')); put(cube(0.006, 0.07, 0.006, -0.145, 1.34, 0.15), '#15161a', one('spine')); put(cube(0.055, 0.15, 0.085, -0.205, 0.9, 0.0), '#111214', one('hips'));
  }
  if (l.rider) {
    const w = blend('spine', 'hips', 1.0), wide = (r: Ring[], k: number): Ring[] => r.map(([x, y, z, a, b]) => [x, y, z, a + k, b + k]);
    put(loft(wide([[0, 1.005, 0, 0.168, 0.122], [0, 1.1, 0, 0.17, 0.124], [0, 1.22, 0.004, 0.196, 0.137], [0, 1.31, 0, 0.2, 0.128], [0, 1.365, 0, 0.158, 0.104]], 0.012), 18), shade(l.shirt, 0.62), w);
    for (const y of [1.06, 1.17]) put(loft(wide([[0, y, 0.002, 0.178, 0.129], [0, y + 0.035, 0.002, 0.182, 0.131]], 0.016), 18), '#e9f0f2', w);
    for (const s of [1, -1]) { put(cube(0.045, 0.33, 0.018, s * 0.1, 1.22, 0.146, 0, -0.06), '#1d1a22', one('spine')); put(cube(0.05, 0.026, 0.026, s * 0.1, 1.2, 0.152), '#d6ff3f', one('spine')); }
    put(cube(0.012, 0.34, 0.012, 0, 1.17, 0.152), '#d8dde0', one('spine'));
  }

  for (const s of [1, -1] as const) {
    const arm = s > 0 ? 'armL' : 'armR', fore = s > 0 ? 'foreL' : 'foreR';
    const leg = s > 0 ? 'legL' : 'legR', shin = s > 0 ? 'shinL' : 'shinR', foot = s > 0 ? 'footL' : 'footR';
    const ax = 0.215 * sh * s, bx = 0.245 * s, hx = 0.258 * s;
    const bendArm = blend(arm, fore, 1.08, 0.05);
    // Brazo completo de piel y manga encima
    put(loft([[hx, 0.86, 0.004, 0.034, 0.034], [bx * 1.02, 0.96, 0, 0.041, 0.041], [bx, 1.08, 0, 0.046, 0.046], [ax * 1.05, 1.24, 0, 0.052, 0.054], [ax * 0.97, 1.33, 0, 0.056, 0.058]], 10), l.skin, bendArm);
    const cuff = l.suit ? 0.885 : 1.13;
    put(loft([[l.suit ? hx * 0.995 : bx * 0.985, cuff, 0, l.suit ? 0.046 : 0.064, l.suit ? 0.046 : 0.064], [bx * 0.985, Math.max(1.08, cuff + 0.02), 0, l.suit ? 0.055 : 0.064, l.suit ? 0.056 : 0.064], [ax * 1.04, 1.24, 0, 0.066, 0.068], [ax * 0.95, 1.33, 0, 0.064, 0.072], [ax * 0.8, 1.372, 0, 0.034, 0.05]], 12), l.shirt, bendArm);
    put(ball(0.036, 0.05, 0.043, hx, 0.825, 0.006, 10), l.rider ? '#22222a' : l.police ? '#f4f4f0' : l.skin, one(fore));
    put(ball(0.014, 0.03, 0.016, hx - s * 0.024, 0.835, 0.034, 7), l.rider ? '#22222a' : l.police ? '#f4f4f0' : l.skin, one(fore));
    if (l.rider) { put(loft([[hx, 0.862, 0.004, 0.042, 0.042], [hx * 0.99, 0.9, 0.003, 0.044, 0.044]], 10), '#d6ff3f', one(fore)); put(loft([[bx * 0.985, 1.125, 0, 0.067, 0.067], [bx * 0.985, 1.15, 0, 0.068, 0.068]], 12), '#ffffff', bendArm); }
    // Pierna y zapato
    const lx = 0.095 * s, kx = 0.1 * s;
    const bendLeg = (x: number, y: number): W => (y > 0.7 ? blend('hips', leg, 0.9, 0.07)(x, y) : blend(leg, shin, 0.48, 0.07)(x, y));
    put(loft([[kx, 0.085, 0, 0.056, 0.06], [kx, 0.2, -0.004, 0.06, 0.064], [kx, 0.34, -0.006, 0.066, 0.07], [kx, 0.48, 0.002, 0.067, 0.07], [lx, 0.66, 0, 0.081, 0.085], [lx * 0.95, 0.83, 0, 0.09, 0.1], [lx * 0.9, 0.9, 0, 0.08, 0.1]], 12), l.pants, bendLeg);
    if (l.rider) { put(ball(0.05, 0.075, 0.03, kx, 0.49, 0.058, 10), shade(l.pants, 0.62), one(shin)); put(loft([[kx, 0.1, 0, 0.066, 0.07], [kx, 0.135, 0, 0.067, 0.071]], 12), shade(l.pants, 1.5), one(shin)); put(cube(0.1, 0.02, 0.05, kx, 0.075, 0.115, 0, 0.5), BRAND_LINE, one(foot)); }
    if (l.police) put(loft([[kx, 0.06, 0, 0.066, 0.072], [kx, 0.2, -0.004, 0.068, 0.073], [kx, 0.38, -0.004, 0.077, 0.08], [kx, 0.4, -0.004, 0.077, 0.08]], 14), '#111214', one(shin));
    const shoe = ball(0.058, 0.062, 0.128, kx, 0.05, 0.042, 14);
    const p = shoe.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.014) p.setY(i, 0.014);
    shoe.computeVertexNormals();
    put(shoe, l.shoes, one(foot));
    const sole = ball(0.061, 0.03, 0.133, kx, 0.018, 0.042, 14);
    const q = sole.attributes.position;
    for (let i = 0; i < q.count; i++) q.setY(i, THREE.MathUtils.clamp(q.getY(i), 0, 0.028));
    put(sole, l.police ? '#0c0d0f' : '#ece8df', one(foot));
  }

  // Cabeza
  const hy = HEAD_Y;
  const head = ball(0.142, 0.168, 0.15, 0, hy, 0, 24);
  const hp = head.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = (hp.getY(i) - hy) / 0.168;
    if (y < 0) { hp.setX(i, hp.getX(i) * (1 + y * (f ? 0.2 : 0.1))); hp.setZ(i, hp.getZ(i) * (1 + y * 0.06) + -y * 0.008); }
  }
  head.computeVertexNormals();
  put(head, l.skin, one('head'));
  put(ball(0.02, 0.022, 0.026, 0, hy - 0.026, 0.15, 10), shade(l.skin, 0.94), one('head'));
  for (const s of [1, -1]) {
    put(ball(0.02, 0.036, 0.026, s * 0.142, hy - 0.012, 0, 10), shade(l.skin, 0.94), one('head'));
    put(ball(0.031, 0.037, 0.016, s * 0.052, hy + 0.016, 0.131, 14), '#ffffff', one('eyes'));
    put(ball(0.0165, 0.021, 0.008, s * 0.049, hy + 0.014, 0.1455, 10), '#2b1c14', one('eyes'));
    put(ball(0.0055, 0.006, 0.004, s * 0.049 + 0.006, hy + 0.023, 0.152, 6), '#ffffff', one('eyes'));
    if (f) put(cube(0.062, 0.009, 0.02, s * 0.055, hy + 0.052, 0.136, s * -0.1), '#241712', one('eyes'));
    put(cube(0.055, f ? 0.009 : 0.014, 0.016, s * 0.054, hy + 0.076, 0.137, s * -0.1), shade(l.hair, 0.7), one('head'));
    put(ball(0.024, 0.014, 0.008, s * 0.084, hy - 0.046, 0.116, 8), '#' + new THREE.Color(l.skin).lerp(new THREE.Color('#f0685c'), 0.32).getHexString(), one('head'));
  }
  const mouth = new THREE.TorusGeometry(0.036, 0.0062, 6, 12, Math.PI * 0.76);
  mouth.rotateZ(Math.PI + Math.PI * 0.12); mouth.rotateX(0.18); mouth.translate(0, hy - 0.056, 0.139);
  put(mouth, f ? '#c0434a' : '#8f3b34', one('head'));
  if (l.glasses) for (const s of [1, -1]) {
    const t = new THREE.TorusGeometry(0.04, 0.0055, 6, 18); t.translate(s * 0.052, hy + 0.014, 0.156);
    put(t, '#20242c', one('head'));
    put(cube(0.006, 0.01, 0.16, s * 0.124, hy + 0.02, 0.075), '#20242c', one('head'));
  }

  // Cabello: un casco que se hunde en la cara para dejarla libre
  if (l.hairStyle !== 5) {
    const long = l.hairStyle === 3, bun = l.hairStyle === 4;
    const cap = ball(0.158, 0.18, 0.166, 0, hy + 0.012, -0.008, 26);
    const cp = cap.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i) - hy, z = cp.getZ(i);
      const line = z > 0.02 ? 0.088 + (long || bun ? 0.02 * Math.cos(x * 16) : 0.012 * Math.sin(x * 40)) : z > -0.05 ? 0.02 : long || bun ? -0.12 : -0.075;
      if (y < line) { const k = 0.8; cp.setXYZ(i, x * k, hy + y * k, z * k - 0.01); }
    }
    cap.computeVertexNormals();
    put(cap, l.hair, one('head'));
    const hi = shade(l.hair, 1.18);
    if (l.hairStyle === 1) for (let i = 0; i < 5; i++) put(ball(0.045, 0.042, 0.066, -0.075 + i * 0.037, hy + 0.158 + Math.sin(i * 0.8) * 0.014, 0.09, 10), i % 2 ? hi : l.hair, one('head'));
    if (l.hairStyle === 0) put(ball(0.11, 0.04, 0.08, 0.02, hy + 0.158, 0.052, 12), hi, one('head'));
    if (l.hairStyle === 2) for (let i = 0; i < 26; i++) {
      const a = i * 2.4, k = i / 26, r = 0.15 * Math.sqrt(1 - k * k * 0.85);
      put(ball(0.052, 0.05, 0.052, Math.cos(a) * r, hy + 0.045 + k * 0.145, Math.sin(a) * r - 0.022, 8), i % 3 ? l.hair : hi, one('head'));
    }
    if (long) {
      put(loft([[0, 1.3, -0.12, 0.085, 0.03], [0, 1.4, -0.13, 0.13, 0.05], [0, 1.52, -0.1, 0.15, 0.075], [0, 1.64, -0.055, 0.14, 0.09]], 14), l.hair, one('head'));
      for (const s of [1, -1]) put(loft([[s * 0.135, 1.42, 0.035, 0.02, 0.03], [s * 0.15, 1.55, 0.02, 0.026, 0.05], [s * 0.135, 1.68, 0.03, 0.03, 0.06]], 8), hi, one('head'));
    }
    if (bun) { put(ball(0.075, 0.07, 0.07, 0, hy + 0.18, -0.085, 14), hi, one('head')); put(ball(0.1, 0.03, 0.05, 0, hy + 0.13, 0.095, 12), hi, one('head')); }
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
// Borde de luz: despega a la gente del fondo
material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6); totalEmissiveRadiance += (diffuseColor.rgb * .55 + .05) * rim * (.35 + .65 * saturate(normal.y + .35)); }'); };

const CH = ['hy', 'hx', 'sx', 'sy', 'sz', 'nx', 'ny', 'aLx', 'aLz', 'fLx', 'aRx', 'aRz', 'fRx', 'lLx', 'kLx', 'tLx', 'lRx', 'kRx', 'tRx', 'lz'] as const;
type Pose = Partial<Record<(typeof CH)[number], number>>;

export class Character {
  root = new THREE.Group();
  mode: Mode = 'idle';
  hand: Hand = 'bar';
  speed = 0;
  private mesh: THREE.SkinnedMesh;
  /** Huesos, para colgarle cosas (maleta, casco, comida). */
  bones = {} as Record<BoneName, THREE.Bone>;
  private cur: Record<string, number> = {};
  private phase = Math.random() * 6;
  private t = Math.random() * 20;
  private blink = 2;

  constructor(public look: Look, scale = 1) {
    for (const n of B) this.bones[n] = new THREE.Bone();
    for (const n of B) {
      const p = PARENT[n], j = JOINT[n], pj = p ? JOINT[p] : [0, 0, 0];
      this.bones[n].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
      if (p) this.bones[p].add(this.bones[n]);
    }
    this.mesh = new THREE.SkinnedMesh(geometry(look), material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.add(this.bones.hips);
    this.mesh.bind(new THREE.Skeleton(B.map((n) => this.bones[n])));
    this.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
    this.root.add(this.mesh);
    this.root.scale.setScalar(scale);
    for (const c of CH) this.cur[c] = 0;
    this.update(0, true);
  }

  setLook(l: Look) {
    this.look = l;
    this.mesh.geometry.dispose();
    this.mesh.geometry = geometry(l);
    this.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
  }

  /** Suena el pie cuando toca el suelo. */
  onStep?: () => void;

  update(dt: number, snap = false) {
    this.t += dt;
    const t = this.t, br = Math.sin(t * 1.9);
    let p: Pose = {};
    switch (this.mode) {
      case 'walk': case 'run': {
        const run = this.mode === 'run';
        const before = Math.floor(this.phase / Math.PI);
        this.phase += dt * this.speed * (run ? 2.35 : 3.5);
        if (Math.floor(this.phase / Math.PI) !== before) this.onStep?.();
        const s = Math.sin(this.phase), c = Math.cos(this.phase), A = run ? 0.88 : 0.52, K = run ? 1.45 : 0.85, F = run ? 0.75 : 0.42;
        p = {
          hy: Math.abs(c) * (run ? 0.055 : 0.025) - 0.02, sx: run ? 0.2 : 0.04, sy: s * 0.13, nx: run ? -0.12 : 0, ny: -s * 0.08,
          lLx: -A * s - (run ? 0.12 : 0), kLx: Math.max(0, c) * K + 0.08, tLx: s * 0.3,
          lRx: A * s - (run ? 0.12 : 0), kRx: Math.max(0, -c) * K + 0.08, tRx: -s * 0.3,
          aLx: F * s, aRx: -F * s, aLz: 0.07, aRz: -0.07, fLx: run ? -1.35 : -0.28 - Math.max(0, -s) * 0.25, fRx: run ? -1.35 : -0.28 - Math.max(0, s) * 0.25,
        };
        break;
      }
      case 'sit': case 'type': case 'talk': {
        const ty = this.mode === 'type', tk = this.mode === 'talk';
        p = { hy: -0.33, sx: ty ? 0.1 : 0.02 + br * 0.012, nx: ty ? 0.1 : 0, ny: Math.sin(t * 0.5) * 0.14, lLx: -1.5, lRx: -1.5, kLx: 1.45, kRx: 1.45, aLz: 0.06, aRz: -0.06,
          aLx: ty ? -0.72 + Math.sin(t * 13) * 0.03 : -0.42, aRx: ty ? -0.72 + Math.sin(t * 13 + 2) * 0.03 : tk ? -0.6 + Math.sin(t * 5) * 0.18 : -0.42,
          fLx: ty ? -0.95 + Math.sin(t * 17) * 0.05 : -0.75, fRx: ty ? -0.95 + Math.sin(t * 16 + 1) * 0.05 : tk ? -1.2 + Math.sin(t * 6.3) * 0.3 : -0.75 };
        break;
      }
      case 'cheer': {
        const j = Math.abs(Math.sin(t * 7));
        p = { hy: j * 0.12 - 0.03, aLx: -2.8, aRx: -2.8, aLz: 0.3, aRz: -0.3, fLx: -0.3 - j * 0.3, fRx: -0.3 - j * 0.3, nx: -0.15, kLx: 0.15 * (1 - j), kRx: 0.15 * (1 - j) };
        break;
      }
      case 'sad': p = { hy: -0.33, sx: 0.28, nx: 0.42, ny: Math.sin(t * 6) * 0.25, lLx: -1.5, lRx: -1.5, kLx: 1.45, kRx: 1.45, aLx: -0.5, aRx: -0.5, fLx: -0.5, fRx: -0.5 }; break;
      case 'dodge': p = { hy: -0.08, sx: -0.15, aLx: -2.3, aRx: -2.3, aLz: 0.6, aRz: -0.6, fLx: -0.5, fRx: -0.5, lLx: -0.6, lRx: 0.45, kLx: 0.6, kRx: 0.8 }; break;
      case 'ride': {
        const h = this.hand, w = Math.sin(t * 16);
        p = { hy: -0.33, sx: 0.2 + br * 0.01, nx: -0.12, lLx: -1.12, lRx: -1.12, kLx: 1.42, kRx: 1.42, tLx: -0.2, tRx: -0.2, lz: 0.3, aLx: -0.95, fLx: -0.5, aLz: 0.2,
          aRx: h === 'eat' ? -1.15 + w * 0.05 : h === 'shake' ? -2.5 + w * 0.3 : -0.95, fRx: h === 'eat' ? -2.05 : h === 'shake' ? -0.7 + w * 0.25 : -0.5, aRz: h === 'eat' ? 0.12 : -0.2 };
        if (h === 'super') p = { hy: 0, sx: -0.15, nx: -0.5, aLx: -2.5, aRx: -2.5, aLz: 0.25, aRz: -0.25, fLx: -0.1, fRx: -0.1, lLx: 0.12 + w * 0.08, lRx: 0.12 - w * 0.08, kLx: 0.1, kRx: 0.1 };
        if (h === 'eat') p.nx = 0.06 + w * 0.05; if (h === 'shake') { p.ny = -0.5; p.sy = -0.15; }
        break;
      }
      case 'fly': { const w = Math.sin(t * 21); p = { hy: -0.05, sx: -0.25, aLx: -2.6 + w * 0.5, aRx: -2.6 - w * 0.5, aLz: 0.7, aRz: -0.7, fLx: -0.3, fRx: -0.3, lLx: -0.5 + w * 0.4, lRx: -0.3 - w * 0.4, kLx: 0.8, kRx: 0.6, lz: 0.3 }; break; }
      case 'stand': p = { sx: 0.03 + br * 0.012, nx: 0.05, ny: Math.sin(t * 0.7) * 0.1, aLx: -0.62, fLx: -1.5, aLz: -0.12, aRx: -0.5 + Math.sin(t * 4) * 0.12, fRx: -1.35 + Math.sin(t * 5.1) * 0.25, aRz: -0.12 }; break;
      case 'angry': { const w = Math.sin(t * 15); p = { sx: 0.16, nx: 0.1, ny: Math.sin(t * 7) * 0.15, aLx: 0.35, fLx: -1.3, aLz: 0.55, aRx: -1.9 + w * 0.22, fRx: -0.8 + w * 0.3, aRz: -0.1 }; break; }
      default:
        p = { sx: br * 0.014, aLz: 0.09 + br * 0.012, aRz: -0.09 - br * 0.012, aLx: 0.03, aRx: 0.03, fLx: -0.2, fRx: -0.2, ny: Math.sin(t * 0.43) * 0.22, sz: Math.sin(t * 0.6) * 0.015 };
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * (this.mode === 'run' || this.mode === 'walk' ? 18 : 11));
    const v = this.cur, b = this.bones;
    for (const c of CH) v[c] += ((p[c] ?? 0) - v[c]) * k;
    b.hips.position.y = 0.9 + v.hy; b.hips.rotation.x = v.hx;
    b.spine.rotation.set(v.sx, v.sy, v.sz);
    b.head.rotation.set(v.nx, v.ny, 0);
    b.armL.rotation.set(v.aLx, 0, v.aLz); b.armR.rotation.set(v.aRx, 0, v.aRz);
    b.foreL.rotation.x = v.fLx; b.foreR.rotation.x = v.fRx;
    b.legL.rotation.z = v.lz; b.legR.rotation.z = -v.lz; b.legL.rotation.x = v.lLx; b.shinL.rotation.x = v.kLx; b.footL.rotation.x = v.tLx;
    b.legR.rotation.x = v.lRx; b.shinR.rotation.x = v.kRx; b.footR.rotation.x = v.tRx;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3.5;
    b.eyes.scale.y = this.blink < 0.12 ? 0.08 : 1;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}

export const SKINS = ['#f3c9a5', '#dba077', '#b87749', '#7d4c2d'];
export const HAIRS = ['#2a1b14', '#4b2e1d', '#8a5a2b', '#15131a', '#c98f45', '#9b9a98'];
const SHIRTS = ['#e4573d', '#2f7fd1', '#f2b632', '#3aa676', '#8d5bc1', '#f4f1ea', '#e87ea1', '#27424f'];
const PANTS = ['#2f3e5c', '#3b3b42', '#8a7152', '#4d6a8f', '#584b3f'];

export function randomLook(r: () => number, suit = false): Look {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const body = r() < 0.5 ? 'm' : 'f';
  return {
    body, skin: pick(SKINS), hair: pick(HAIRS), hairStyle: body === 'f' ? pick([3, 4, 2, 3]) : pick([0, 1, 2, 5, 0]),
    shirt: suit ? pick(['#2c3a55', '#3a3d46', '#51606e', '#23303a', '#6b4a3a']) : pick(SHIRTS), pants: suit ? '#2b2f3a' : pick(PANTS),
    shoes: suit ? '#2a1d17' : pick(['#f2f2f2', '#c0392b', '#2d2d33']), suit, glasses: r() < 0.25,
  };
}
