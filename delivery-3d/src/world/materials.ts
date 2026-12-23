// Materiales compartidos y texturas dibujadas con código (sin archivos externos).
import * as THREE from 'three';

export type MatName = 'matte' | 'gloss' | 'glass' | 'glow' | 'neon' | 'tower' | 'grass' | 'asphalt' | 'tile' | 'roof' | 'wood' | 'pool';

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = true) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const R = Math.random;

const speckle = (base: string, dots: [string, number, number][]) => (c: CanvasRenderingContext2D) => {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (const [col, n, s] of dots) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) { const r = R() * s + 0.4; c.beginPath(); c.arc(R() * w, R() * h, r, 0, 7); c.fill(); }
  }
};

const grassTex = canvasTex(512, 512, (c) => {
  speckle('#dfe6d2', [['rgba(255,255,255,.10)', 60, 46], ['rgba(120,150,90,.10)', 60, 46]])(c);
  for (let i = 0; i < 2600; i++) {
    const x = R() * 512, y = R() * 512;
    c.strokeStyle = R() < 0.5 ? 'rgba(255,255,235,.35)' : 'rgba(90,120,60,.28)';
    c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + R() * 5 - 2.5, y - 5 - R() * 6); c.stroke();
  }
});

const asphaltTex = canvasTex(512, 512, (c) => {
  speckle('#e2e2e2', [['rgba(255,255,255,.35)', 1500, 1], ['rgba(90,90,100,.35)', 1800, 1.1], ['rgba(120,120,130,.07)', 26, 60]])(c);
});

const tileTex = canvasTex(256, 256, (c) => {
  speckle('#f1f1ee', [['rgba(120,110,100,.12)', 300, 1.2]])(c);
  c.fillStyle = 'rgba(0,0,0,.035)'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
  c.strokeStyle = 'rgba(80,75,70,.35)'; c.lineWidth = 3;
  for (const p of [0, 128, 256]) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 256); c.moveTo(0, p); c.lineTo(256, p); c.stroke(); }
});

const roofTex = canvasTex(256, 256, (c) => {
  c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, 256, 256);
  const n = 8, s = 32;
  for (let r = 0; r < n; r++) for (let i = -1; i <= n; i++) {
    const x = i * s + (r % 2) * s / 2, y = r * s;
    const l = 205 + R() * 50;
    c.fillStyle = `rgb(${l},${l},${l})`;
    c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + s - 1, y); c.lineTo(x + s - 1, y + 20); c.arc(x + s / 2, y + 17, s / 2 - 1, 0, Math.PI); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(x + s / 2, y + 17, s / 2 - 1, 0, Math.PI); c.stroke();
  }
});

const woodTex = canvasTex(512, 512, (c) => {
  for (let i = 0; i < 8; i++) {
    const l = 215 + R() * 38;
    c.fillStyle = `rgb(${l},${l * 0.985},${l * 0.96})`; c.fillRect(0, i * 64, 512, 64);
    c.strokeStyle = 'rgba(70,40,15,.12)'; c.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { const y = i * 64 + 8 + k * 12; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + R() * 8 - 4, 340, y + R() * 8 - 4, 512, y); c.stroke(); }
    c.fillStyle = 'rgba(50,28,10,.42)'; c.fillRect(0, i * 64, 512, 2.5); c.fillRect((i * 197) % 512, i * 64, 2.5, 64);
  }
});

const cells: [number, number, number][] = [];
for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) cells.push([x, y, R()]);
const towerTex = canvasTex(512, 512, (c) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 512);
  for (const [x, y, r] of cells) {
    const g = c.createLinearGradient(0, y * 64 + 10, 0, y * 64 + 54);
    g.addColorStop(0, r < 0.5 ? '#6f9cbc' : '#5f8cb0'); g.addColorStop(1, '#a9cfe2');
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x * 64 + 8, y * 64 + 9, 48, 47);
    c.fillStyle = g; c.fillRect(x * 64 + 10, y * 64 + 12, 44, 42);
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(x * 64 + 14, y * 64 + 54); c.lineTo(x * 64 + 34, y * 64 + 12); c.lineTo(x * 64 + 44, y * 64 + 12); c.lineTo(x * 64 + 24, y * 64 + 54); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x * 64 + 31, y * 64 + 12, 2.5, 42);
    if (r > 0.72) { c.fillStyle = 'rgba(245,238,220,.75)'; c.fillRect(x * 64 + 10, y * 64 + 12, 44, 12 + r * 14); }
  }
});
const towerGlow = canvasTex(512, 512, (c) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512);
  for (const [x, y, r] of cells) if (r > 0.45) { c.fillStyle = r > 0.8 ? '#ffd58a' : r > 0.6 ? '#ffc46b' : '#bfe0ff'; c.fillRect(x * 64 + 10, y * 64 + 12, 44, 42); }
});

const waves = canvasTex(256, 256, (c) => {
  const d = c.createImageData(256, 256);
  const f = (x: number, y: number) => {
    const u = x / 256 * Math.PI * 2, v = y / 256 * Math.PI * 2;
    return Math.sin(u * 2 + Math.sin(v * 3) * 1.4) + Math.sin(v * 4 + Math.cos(u * 3) * 1.2) * 0.7 + Math.sin((u + v) * 5) * 0.35;
  };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const h = f(x, y), i = (y * 256 + x) * 4;
    d.data[i] = 128 + (h - f(x + 1, y)) * 520; d.data[i + 1] = 128 + (h - f(x, y + 1)) * 520; d.data[i + 2] = 235; d.data[i + 3] = 255;
  }
  c.putImageData(d, 0, 0);
});
waves.colorSpace = THREE.NoColorSpace;
export const seaNormal = waves.clone();
seaNormal.repeat.set(26, 26);

/** Oscurece suavemente la parte baja de las paredes, como sombra de contacto. */
function groundShade(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShade;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvShade = vec2((modelMatrix * vec4(transformed,1.)).y, abs(normal.y));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vShade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(mix(.68,1.,smoothstep(-.1,1.3,vShade.x)),1.,vShade.y);');
  };
  return m;
}

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });

export const mats: Record<MatName, THREE.Material> = {
  matte: groundShade(std({ roughness: 0.86 })),
  gloss: std({ roughness: 0.24, metalness: 0.12 }),
  glass: std({ roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  neon: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  tower: groundShade(std({ map: towerTex, emissiveMap: towerGlow, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.42 })),
  grass: std({ map: grassTex, roughness: 1 }),
  asphalt: std({ map: asphaltTex, roughness: 0.93 }),
  tile: std({ map: tileTex, roughness: 0.88 }),
  roof: std({ map: roofTex, roughness: 0.75 }),
  wood: std({ map: woodTex, roughness: 0.6 }),
  pool: std({ normalMap: waves, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.08, metalness: 0.05 }),
};

const glowDay = new THREE.Color(0.62, 0.62, 0.62), glowNight = new THREE.Color(1.6, 1.5, 1.35);
/** n: 0 = de día, 1 = de noche. Enciende ventanas y faroles. */
export function setNight(n: number) {
  (mats.glow as THREE.MeshBasicMaterial).color.lerpColors(glowDay, glowNight, n);
  (mats.tower as THREE.MeshStandardMaterial).emissiveIntensity = n * 0.95;
}

/** Follaje que se mueve con el viento. */
export const windTime = { value: 0 };
export const foliage = (() => {
  const m = std({ roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = windTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4; float k = max(0., position.y - .8) * .018;
        transformed.x += sin(uT * 1.3 + ph + position.z) * k; transformed.z += cos(uT * 1.1 + ph + position.x) * k; }
      #endif`);
  };
  return m;
})();

/** Letrero con texto dibujado. */
export function signTex(text: string, bg: string, fg: string, w = 512, h = 128, sub?: string) {
  return canvasTex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    let s = h * (sub ? 0.5 : 0.62);
    do { c.font = `900 ${s}px "Arial Black", Arial, sans-serif`; s -= 2; } while (c.measureText(text).width > w * 0.9);
    c.fillText(text, w / 2, h * (sub ? 0.4 : 0.54));
    if (sub) { c.font = `700 ${h * 0.2}px Arial, sans-serif`; c.fillText(sub, w / 2, h * 0.8); }
  }, false);
}
