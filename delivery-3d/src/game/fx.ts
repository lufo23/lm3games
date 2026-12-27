// Partículas y luces de piso: humo, polvo, chispas, fuego del turbo, sombras de contacto y faros.
// Todo sale en cuatro dibujos, así que también corre en celular.
import * as THREE from 'three';
import { TOUCH } from '../device';
import { groundY } from '../world/grid';

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; a: number; b: number; r: number; g: number; bl: number; al: number; glow: boolean; fall: number; drag: number; rot: number; spin: number; stretch: number }
const MAX = TOUCH ? 150 : 420, _c = new THREE.Color(), rnd = (a: number, b: number) => a + Math.random() * (b - a);

const tex = (size: number, draw: (c: CanvasRenderingContext2D) => void) => { const v = document.createElement('canvas'); v.width = v.height = size; draw(v.getContext('2d')!); const t = new THREE.CanvasTexture(v); t.colorSpace = THREE.NoColorSpace; return t; };
/** Rojo = nube con grumos, verde = destello redondo. */
const sprite = () => tex(128, (c) => {
  const im = c.createImageData(128, 128), blobs = Array.from({ length: 16 }, (_, i) => [64 + Math.cos(i * 2.4) * (8 + i * 1.9), 64 + Math.sin(i * 2.4) * (8 + i * 1.9), 15 + ((i * 7) % 11)]);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { let s = 0; for (const [bx, by, r] of blobs) { const d = ((x - bx) ** 2 + (y - by) ** 2) / (r * r); s += Math.exp(-d * 1.3); } const d = Math.hypot(x - 64, y - 64) / 64, i = (y * 128 + x) * 4; im.data[i] = Math.min(255, s * 150 * Math.max(0, 1 - d ** 4)); im.data[i + 1] = 255 * Math.max(0, 1 - d) ** 2.2; im.data[i + 3] = 255; }
  c.putImageData(im, 0, 0);
});

export class Fx {
  group = new THREE.Group(); private bits: Bit[] = []; private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial;
  private pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private dir = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position); for (const [n, a] of [['aP', this.pos], ['aC', this.col], ['aD', this.dir]] as const) { a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(n, a); }
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: sprite() }, lit: { value: 1 } },
      vertexShader: `attribute vec4 aP, aC, aD; varying vec2 vU; varying vec4 vC; varying float vG;
        void main(){ vU = position.xy * .5 + .5; vC = aC; vG = aD.w; vec4 m = viewMatrix * vec4(aP.xyz, 1.); vec2 p = position.xy;
          vec2 d = (viewMatrix * vec4(aD.xyz, 0.)).xy; float l = length(d);
          if (vG > 1.5 && l > .001) { d /= l; m.xy += (d * p.y * (1. + l) + vec2(-d.y, d.x) * p.x) * aP.w; }
          else { float a = aD.x, c = cos(a), s = sin(a); m.xy += mat2(c, s, -s, c) * p * aP.w; }
          gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform sampler2D t; uniform float lit; varying vec2 vU; varying vec4 vC; varying float vG;
        void main(){ vec4 s = texture2D(t, vU); if (vG > .5) { gl_FragColor = vec4(vC.rgb * s.g * vC.a, 0.); } else { float a = s.r * vC.a; gl_FragColor = vec4(vC.rgb * lit * (.72 + vU.y * .4) * a, a); }
        #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); this.geo.instanceCount = 0;
  }
  private add(p: Partial<Bit> & { x: number; y: number; z: number }, color: string, k = 1) {
    if (this.bits.length >= MAX) this.bits.shift(); _c.set(color); this.bits.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 1, a: 0.1, b: 0.5, r: _c.r * k, g: _c.g * k, bl: _c.b * k, al: 0.5, glow: false, fall: 0, drag: 1, rot: rnd(0, 6), spin: rnd(-1, 1), stretch: 0, ...p });
  }
  smoke(x: number, y: number, z: number, o: { color?: string; size?: number; al?: number; vx?: number; vz?: number; up?: number; life?: number } = {}) {
    const s = o.size ?? 0.5; this.add({ x, y, z, vx: (o.vx ?? 0) + rnd(-0.3, 0.3), vz: (o.vz ?? 0) + rnd(-0.3, 0.3), vy: (o.up ?? 0.7) * rnd(0.6, 1.3), a: s * 0.3, b: s * rnd(1.2, 1.9), al: o.al ?? 0.42, life: (o.life ?? 1) * rnd(0.8, 1.25), drag: 2 }, o.color ?? '#e9e6e2');
  }
  sparks(x: number, y: number, z: number, n: number, vx: number, vz: number, color = '#ffb347', power = 3) {
    for (let i = TOUCH ? Math.ceil(n / 2) : n; i > 0; i--) this.add({ x, y, z, vx: vx + rnd(-power, power), vy: rnd(0.8, power * 1.1), vz: vz + rnd(-power, power), a: rnd(0.018, 0.034), b: 0.008, al: 1, life: rnd(0.25, 0.7), glow: true, fall: 12, drag: 0.6, stretch: 0.55 }, color, 5);
  }
  /** Llama corta: nace blanca azulada y termina naranja. */
  flame(x: number, y: number, z: number, vx: number, vz: number, k = 1) {
    this.add({ x, y, z, vx, vz, vy: rnd(0, 0.35), a: 0.13 * k, b: 0.05 * k, al: 0.75, life: rnd(0.12, 0.2), glow: true }, '#7ab8ff', 2.4); this.add({ x, y, z, vx: vx * 0.85, vz: vz * 0.85, vy: rnd(0, 0.5), a: 0.17 * k, b: 0.03, al: 0.6, life: rnd(0.18, 0.32), glow: true }, '#ff7a1e', 2.6);
  }
  /** Hilo de luz que deja la moto. */
  streak(x: number, y: number, z: number, vx: number, vz: number, color: string, al = 0.5) { this.add({ x, y, z, vx, vz, a: 0.05, b: 0.02, al, life: 0.42, glow: true, stretch: 0.9 }, color, 2.2); }
  burst(x: number, y: number, z: number, n: number, color = '#cfc2a8') { for (let i = TOUCH ? Math.ceil(n * 0.6) : n; i > 0; i--) { const a = rnd(0, 6.28), v = rnd(1, 3); this.smoke(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, { color, size: rnd(0.3, 0.6), al: 0.34, vx: Math.cos(a) * v, vz: Math.sin(a) * v, up: 0.5, life: 0.75 }); } }

  update(dt: number, light: number) {
    this.mat.uniforms.lit.value = light; let n = 0; const P = this.pos.array as Float32Array, C = this.col.array as Float32Array, D = this.dir.array as Float32Array;
    for (const b of this.bits) {
      b.t += dt; if (b.t >= b.life) continue; const d = Math.exp(-dt * b.drag); b.vx *= d; b.vz *= d; b.vy = b.vy * (b.fall ? 1 : d) - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.fall && b.vy < 0 && b.y < groundY(b.x, b.z) + 0.02) { b.vy *= -0.35; b.y += 0.02; } b.rot += b.spin * dt;
      const k = b.t / b.life, i = n * 4; P[i] = b.x; P[i + 1] = b.y; P[i + 2] = b.z; P[i + 3] = b.a + (b.b - b.a) * Math.sqrt(k); C[i] = b.r; C[i + 1] = b.g; C[i + 2] = b.bl; C[i + 3] = b.al * (b.glow ? 1 - k * k : Math.min(1, k * 8) * (1 - k) ** 1.3);
      if (b.stretch) { D[i] = b.vx * b.stretch; D[i + 1] = b.vy * b.stretch; D[i + 2] = b.vz * b.stretch; D[i + 3] = 2; } else { D[i] = b.rot; D[i + 1] = D[i + 2] = 0; D[i + 3] = b.glow ? 1 : 0; } n++;
    }
    this.bits = this.bits.filter((b) => b.t < b.life); this.geo.instanceCount = n; this.pos.needsUpdate = this.col.needsUpdate = this.dir.needsUpdate = true;
  }
}

/** Cosas pegadas al piso bajo cada vehículo: sombra de contacto y, de noche, luz de los faros. */
export class Ground {
  group = new THREE.Group(); private shade: THREE.InstancedMesh; private beam: THREE.InstancedMesh; private tail: THREE.InstancedMesh; private n = 0; private k = 0; private night = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(max = 90) {
    const flat = (w: number, l: number, z: number) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.translate(0, 0, z); return g; };
    const soft = tex(64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#aaa'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    const cone = tex(128, (c) => { const d = c.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = (x - 63.5) / 64, far = y / 127, f = 1 - far, half = 0.14 + far * 0.72, a = Math.max(0, 1 - Math.abs(u) / half) ** 1.4 * Math.min(1, far * 9) * f ** 1.5 * 1.35; const i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.min(255, a * 255); d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }); cone.flipY = false;
    const base = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.shade = new THREE.InstancedMesh(flat(1, 1, 0), new THREE.MeshBasicMaterial({ ...base, color: '#05060c', alphaMap: soft, opacity: 0.62 }), max);
    this.beam = new THREE.InstancedMesh(flat(7.5, 15, 7.5), new THREE.MeshBasicMaterial({ ...base, color: '#ffe2ad', map: cone, blending: THREE.AdditiveBlending, opacity: 0 }), max);
    this.tail = new THREE.InstancedMesh(flat(1.5, 1.7, -0.75), new THREE.MeshBasicMaterial({ ...base, color: '#ff2416', map: soft, blending: THREE.AdditiveBlending, opacity: 0 }), max);
    for (const m of [this.shade, this.beam, this.tail]) { m.frustumCulled = false; m.renderOrder = 1; m.count = 0; this.group.add(m); }
  }
  begin(night: number) { this.n = this.k = 0; this.night = Math.max(0, (night - 0.3) / 0.7); }
  /** pitch: pendiente del suelo; fade: se borra al despegar. */
  put(x: number, y: number, z: number, h: number, w: number, l: number, lights: boolean, pitch = 0) {
    if (this.n >= 90) return; this.q.setFromEuler(this.e.set(pitch, h, 0)); this.shade.setMatrixAt(this.n++, this.m.compose(this.p.set(x, y + 0.03, z), this.q, this.s.set(w, 1, l)));
    if (lights && this.night > 0) { const f = l * 0.36; this.beam.setMatrixAt(this.k, this.m.compose(this.p.set(x + Math.sin(h) * f, y + 0.045, z + Math.cos(h) * f), this.q, this.s.set(Math.min(1, w / 2.4 + 0.2), 1, 1))); this.tail.setMatrixAt(this.k++, this.m.compose(this.p.set(x - Math.sin(h) * f, y + 0.04, z - Math.cos(h) * f), this.q, this.s.set(1, 1, 1))); }
  }
  end() {
    this.shade.count = this.n; this.beam.count = this.tail.count = this.k; this.beam.visible = this.tail.visible = this.k > 0; (this.beam.material as THREE.MeshBasicMaterial).opacity = this.night * 0.95; (this.tail.material as THREE.MeshBasicMaterial).opacity = this.night * 0.13;
    for (const m of [this.shade, this.beam, this.tail]) m.instanceMatrix.needsUpdate = true;
  }
}
