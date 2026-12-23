// LM3 Capital: planta baja abierta donde trabaja el jugador y torre encima.
import * as THREE from 'three';
import { Builder } from './builder';
import { chair, plant } from './house';
import { signTex } from './materials';

export const OFFICE = { x: 60, z: 64, ry: -Math.PI / 2, w: 24, d: 18, h: 5 };
/** Escritorio del jugador en coordenadas de la oficina (frente = +z). */
export const DESK = { x: -6.5, z: -3.2 };

const NAMES = [['MANZ', 184.2], ['ENVD', 912.4], ['ARCO', 76.9], ['ESTR', 48.3], ['VOLT', 231.7], ['PETR', 88.1], ['FLIX', 402.5], ['ORO', 2310]] as const;

export class Office {
  group = new THREE.Group();
  colliders: Builder['colliders'];
  private doors: THREE.Mesh[] = [];
  private open = 0;
  private cv = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private next = 0;
  private line = Array.from({ length: 60 }, (_, i) => 50 + Math.sin(i * 0.25) * 9 + i * 0.35);
  private chg: number[] = NAMES.map((_, i) => ((i * 37) % 50) / 10 - 1.8);
  /** Asientos de compañeros: posición local y giro. */
  seats: [number, number, number][] = [];

  constructor() {
    const b = new Builder(), { x, z, ry, w, d, h } = OFFICE;
    b.at(x, z, ry, () => {
      const F = d / 2, S = w / 2;
      b.floor(w, d, 0, 0.012, 0, '#e8e4da', { mat: 'tile', tex: 2.4 });
      b.floor(12, 9.5, -5.2, 0.022, -3.6, '#2d5a55'); b.floor(11.6, 9.1, -5.2, 0.026, -3.6, '#356a63');
      // Cerramientos: fondo y lados llenos, frente de vidrio
      b.box(w, h, 0.3, 0, 0, -F + 0.15, '#f4efe4', { solid: true });
      for (const k of [-1, 1]) {
        b.box(0.3, h, d * 0.45, k * (S - 0.15), 0, -d * 0.275, '#f4efe4', { solid: true });
        b.box(0.12, h, d * 0.55, k * (S - 0.1), 0, d * 0.225, '#a9d3e3', { mat: 'glass', solid: true });
        for (let i = 0; i < 4; i++) b.box(0.16, h, 0.16, k * (S - 0.1), 0, 1 + i * 2.6, '#27333a', { mat: 'gloss' });
        b.box(S - 1.6, h, 0.1, k * (1.6 + (S - 1.6) / 2), 0, F - 0.1, '#a9d3e3', { mat: 'glass', solid: true });
        for (let i = 0; i < 5; i++) b.box(0.14, h, 0.18, k * (1.7 + i * 2.55), 0, F - 0.1, '#27333a', { mat: 'gloss' });
        b.box(S - 1.6, 0.12, 0.2, k * (1.6 + (S - 1.6) / 2), 2.75, F - 0.1, '#27333a', { mat: 'gloss' });
      }
      b.box(3.2, h - 2.8, 0.1, 0, 2.8, F - 0.1, '#a9d3e3', { mat: 'glass' }); b.box(3.4, 0.14, 0.22, 0, 2.75, F - 0.1, '#27333a', { mat: 'gloss' });
      b.box(w, 0.3, d, 0, h, 0, '#fbf8f1'); b.block(w, 0.5, d, 0, h - 0.05, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box(2.4, 0.05, 0.35, -8.2 + i * 5.4, h - 0.08, -5.6 + j * 5, '#fff7e0', { mat: 'neon' });
      for (const [cx, cz] of [[2.5, -3], [2.5, 5.6], [8.6, 0.4]]) { b.cyl(0.32, 0.32, h, cx, 0, cz, '#ffffff', { solid: true, seg: 18 }); b.cyl(0.36, 0.36, 0.3, cx, 0, cz, '#27333a', { seg: 18 }); }
      // Letrero, marquesina y torre
      b.box(w + 0.6, 0.9, d + 0.6, 0, h + 0.25, 0, '#12473a', { r: 0.06 });
      b.box(6.4, 0.22, 2.6, 0, 3.7, F + 1.2, '#12473a', { r: 0.05 }); for (const k of [-1, 1]) b.cyl(0.08, 0.08, 3.7, k * 2.9, 0, F + 2.2, '#d6dade', { mat: 'gloss', solid: true, cam: false });
      b.tower(w - 1, 32, d - 1, 0, h + 1.15, 0, '#d8efe4', 3.0); b.tower(w - 6, 10, d - 5, 0, h + 33.15, 0, '#bfe3d2', 3.0);
      for (const k of [-1, 1]) for (const q of [-1, 1]) b.box(0.7, 32, 0.7, k * (S - 0.6), h + 1.15, q * (F - 0.6), '#12473a');
      b.box(w - 5.6, 0.7, d - 4.6, 0, h + 43.1, 0, '#12473a'); b.cyl(0.05, 0.12, 9, 4, h + 43.8, 0, '#c9ced2', { mat: 'gloss', seg: 8 }); b.ball(0.24, 4, h + 52.8, 0, '#ff4b3e', { mat: 'glow' });
      // Recepción
      b.box(4, 1.05, 0.8, 5.6, 0, 3.4, '#12473a', { r: 0.06, solid: true, cam: false }); b.box(4.2, 0.07, 1, 5.6, 1.05, 3.4, '#e9dcc2', { r: 0.02 }); b.box(3.6, 0.04, 0.03, 5.6, 0.5, 3.83, '#ffcf4a', { mat: 'neon' });
      this.seats.push([5.6, 2.6, 0]); chair(b, 5.6, 2.55, 0, '#30363c');
      // Escritorios
      const desks: [number, number][] = [[-9.6, -6.2], [-6.5, -6.2], [-3.4, -6.2], [-9.6, -0.4], [-3.4, -3.2], [-9.6, -3.2], [-3.4, -0.4]];
      desks.forEach(([dx, dz], i) => { this.desk(b, dx, dz, false, i); this.seats.push([dx, dz - 0.72, 0]); });
      this.desk(b, DESK.x, DESK.z, true, 9);
      chair(b, DESK.x, DESK.z + 1.15, Math.PI, '#e9a13b');
      // Rincón de café y sala de espera
      b.box(3.4, 0.95, 0.65, 9.2, 0, -8.2, '#f7f3ea', { solid: true, cam: false }); b.box(3.5, 0.06, 0.75, 9.2, 0.95, -8.2, '#3a4046', { mat: 'gloss' }); b.box(0.45, 0.5, 0.4, 8.4, 1.01, -8.25, '#c8402f', { r: 0.05, mat: 'gloss' }); for (let i = 0; i < 4; i++) b.cyl(0.05, 0.04, 0.11, 9.2 + i * 0.16, 1.01, -8.1, '#ffffff');
      for (const [sx, sz, r] of [[9.6, -3.2, -Math.PI / 2], [6.8, -5.6, Math.PI / 2]] as const) b.at(sx, sz, r, () => { b.box(2.2, 0.42, 0.85, 0, 0.06, 0, '#e07a4a', { r: 0.1 }); b.box(2.2, 0.55, 0.24, 0, 0.35, -0.36, '#cf6b3e', { r: 0.09 }); b.block(2.2, 0.9, 0.9, 0, 0, 0, false); });
      b.cyl(0.55, 0.55, 0.05, 8.2, 0.4, -4.3, '#c79a66', { seg: 20 }); b.cyl(0.05, 0.05, 0.4, 8.2, 0, -4.3, '#30363c');
      // Ascensores
      for (const k of [0, 1]) { b.box(1.7, 2.6, 0.12, 2.2 + k * 2.1, 0, -8.7, '#27333a'); b.box(0.68, 2.35, 0.14, 1.85 + k * 2.1, 0, -8.68, '#c3cace', { mat: 'gloss' }); b.box(0.68, 2.35, 0.14, 2.55 + k * 2.1, 0, -8.68, '#c3cace', { mat: 'gloss' }); b.box(0.4, 0.14, 0.14, 2.2 + k * 2.1, 2.68, -8.66, '#ffcf4a', { mat: 'neon' }); }
      for (const [px, pz] of [[-11.2, 8], [11.2, 8], [-1.9, 8], [1.9, 8], [-11.2, -8.2], [6.7, -8.2]]) { plant(b, px, pz, 1.35); b.block(0.5, 1, 0.5, px, 0, pz, false); }
    });
    this.colliders = b.colliders;
    this.group.add(b.build());

    this.cv.width = 1024; this.cv.height = 384;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const local = new THREE.Group(); local.position.set(x, 0, z); local.rotation.y = ry; this.group.add(local);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.07), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    scr.position.set(-6, 3.05, -d / 2 + 0.34); local.add(scr);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.45, 3.32, 0.06), new THREE.MeshStandardMaterial({ color: '#14191d' })); frame.position.set(-6, 3.05, -d / 2 + 0.31); local.add(frame);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.86), new THREE.MeshBasicMaterial({ map: signTex('LM3 CAPITAL', '#12473a', '#ffcf4a', 1024, 98), toneMapped: false }));
    sign.position.set(0, h + 0.7, d / 2 + 0.32); local.add(sign);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.62), new THREE.MeshStandardMaterial({ map: signTex('LM3 CAPITAL', '#12473a', '#ffe9b0', 512, 94), roughness: 0.6 }));
    logo.position.set(5.6, 0.62, 3.812); local.add(logo);
    const gm = new THREE.MeshStandardMaterial({ color: '#a9d3e3', transparent: true, opacity: 0.38, roughness: 0.06, depthWrite: false });
    for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.72, 0.06), gm); m.position.set(k * 0.8, 1.37, d / 2 - 0.1); local.add(m); this.doors.push(m); }
    this.draw();
  }

  private desk(b: Builder, x: number, z: number, mine: boolean, i: number) {
    b.at(x, z, 0, () => {
      b.box(2, 0.07, 0.9, 0, 0.72, 0, mine ? '#c98f5c' : '#e6d5b8', { r: 0.02 }); for (const k of [-1, 1]) b.box(0.06, 0.72, 0.8, k * 0.92, 0, 0, '#30363c');
      const s = -1; // la pantalla mira a quien trabaja, del lado -z
      const mx = mine ? 0.62 : 0;
      b.at(mx, 0, mine ? 0.45 : 0, () => { b.box(0.62, 0.38, 0.04, 0, 0.94, -0.18 * s, '#171b20', { r: 0.015 }); b.box(0.56, 0.32, 0.01, 0, 0.97, (-0.18 + 0.026) * s, ['#134e6f', '#0f5b43', '#533a86'][i % 3], { mat: 'neon' }); b.box(0.07, 0.17, 0.07, 0, 0.78, -0.2 * s, '#171b20'); b.box(0.42, 0.02, 0.14, 0, 0.795, 0.12 * s, '#2a2f37'); });
      b.box(0.26, 0.05, 0.34, -0.72, 0.79, 0.1, '#ffffff', { ry: 0.2 }); b.cyl(0.045, 0.04, 0.11, 0.35, 0.79, -0.15, ['#d8433a', '#2f8f74', '#e9a13b'][i % 3]);
      if (mine) { b.box(0.5, 0.13, 0.05, -0.3, 0.79, -0.36, '#ffcf4a', { mat: 'gloss' }); chair(b, 0, -1.25, 0, '#5b6670'); }
      else chair(b, 0, -0.75, 0, '#30363c');
      b.block(2, 1, 0.9, 0, 0, 0, false);
    });
  }

  toWorld(x: number, z: number, y = 0) { return new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), OFFICE.ry).add(new THREE.Vector3(OFFICE.x, 0, OFFICE.z)); }
  inside(x: number, z: number) { return Math.abs(x - OFFICE.x) < OFFICE.d / 2 && Math.abs(z - OFFICE.z) < OFFICE.w / 2; }

  /** Pizarra de la bolsa en vivo. */
  private draw() {
    const c = this.cv.getContext('2d')!, W = 1024, H = 384;
    c.fillStyle = '#071a17'; c.fillRect(0, 0, W, H);
    this.line.push(this.line[59] + (Math.random() - 0.47) * 5); this.line.shift();
    const lo = Math.min(...this.line), hi = Math.max(...this.line), X = (i: number) => 24 + (i / 59) * 540, Y = (v: number) => 300 - ((v - lo) / (hi - lo)) * 210;
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(24, 80 + i * 56); c.lineTo(564, 80 + i * 56); c.stroke(); }
    c.beginPath(); this.line.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)))); c.strokeStyle = '#3ddc97'; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke();
    c.lineTo(564, 320); c.lineTo(24, 320); const g = c.createLinearGradient(0, 80, 0, 320); g.addColorStop(0, 'rgba(61,220,151,.38)'); g.addColorStop(1, 'rgba(61,220,151,0)'); c.fillStyle = g; c.fill();
    c.fillStyle = '#ffcf4a'; c.font = '900 34px "Arial Black", Arial'; c.textAlign = 'left'; c.fillText('BOLSA EN VIVO', 24, 50);
    c.font = '700 30px Arial';
    NAMES.forEach(([n, p], i) => {
      this.chg[i] += (Math.random() - 0.5) * 0.25; const y = 48 + i * 43, up = this.chg[i] >= 0;
      c.fillStyle = '#eafff6'; c.textAlign = 'left'; c.fillText(n, 610, y); c.textAlign = 'right'; c.fillText((p * (1 + this.chg[i] / 100)).toFixed(1), 850, y);
      c.fillStyle = up ? '#3ddc97' : '#ff6b5e'; c.fillText((up ? '+' : '') + this.chg[i].toFixed(1) + '%', 1000, y);
    });
    this.tex.needsUpdate = true;
  }

  update(dt: number, px: number, pz: number) {
    const dr = this.toWorld(0, OFFICE.d / 2), dist = Math.hypot(px - dr.x, pz - dr.z);
    const was = this.open;
    this.open += ((dist < 3.4 ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 6));
    this.doors.forEach((m, i) => (m.position.x = (i ? 1 : -1) * (0.8 + this.open * 1.45)));
    this.next -= dt;
    if (this.next < 0 && dist < 40) { this.next = 0.8; this.draw(); }
    return was < 0.15 && this.open >= 0.15;
  }
}
