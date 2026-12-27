// Materiales compartidos y texturas dibujadas con código (sin archivos externos).
import * as THREE from 'three';
import { TOUCH } from '../device';
import ladrilloJpg from '../assets/ladrillo.jpg';
import objetosJpg from '../assets/objetos.jpg';
import paredJpg from '../assets/pared.jpg';
import pistaJpg from '../assets/pista.jpg';
import veredaJpg from '../assets/vereda.jpg';

export type MatName = 'matte' | 'gloss' | 'glass' | 'glow' | 'neon' | 'tower' | 'grass' | 'asphalt' | 'tile' | 'roof' | 'wood' | 'pool' | 'shop' | 'leaf' | 'brick' | 'line' | 'soft' | 'objeto';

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

// Un solo punto sin dirección mancharía toda la pantalla al sumar el resplandor: se corrige para todos los materiales
THREE.ShaderChunk.normal_fragment_begin = THREE.ShaderChunk.normal_fragment_begin.replace('normalize( vNormal )', 'normalize( vNormal + vec3( 0., 0., 1e-4 ) )');
THREE.ShaderChunk.opaque_fragment = 'outgoingLight = clamp( outgoingLight, 0., 40. );\n' + THREE.ShaderChunk.opaque_fragment;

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

const asphaltTex = canvasTex(1024, 1024, (c) => {
  speckle('#d9d9da', [['rgba(255,255,255,.5)', 5200, 1.1], ['rgba(60,60,70,.42)', 6400, 1.2], ['rgba(90,90,100,.08)', 40, 90], ['rgba(255,250,235,.10)', 26, 70]])(c);
  // Parches de brea y grietas selladas: Lima no perdona
  c.save(); c.translate(640, 330); c.rotate(0.05); c.fillStyle = 'rgba(40,40,48,.2)'; c.beginPath(); c.moveTo(-90, -40); c.lineTo(20, -52); c.lineTo(96, -36); c.lineTo(88, 44); c.lineTo(-30, 56); c.lineTo(-98, 38); c.fill(); c.restore();
  for (let i = 0; i < 9; i++) { let x = R() * 1024, y = R() * 1024, a = R() * 7; c.strokeStyle = `rgba(18,18,24,${0.3 + R() * 0.3})`; c.lineWidth = 1.4 + R() * 2; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 16; k++) { a += R() * 1.1 - 0.55; x += Math.cos(a) * 17; y += Math.sin(a) * 17; c.lineTo(x, y); } c.stroke(); }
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

/** Verde = aspereza, azul = metal: las lunas reflejan el cielo y la pared no. */
const towerShine = canvasTex(512, 512, (c) => {
  c.fillStyle = 'rgb(0,225,0)'; c.fillRect(0, 0, 512, 512);
  for (const [x, y, r] of cells) { c.fillStyle = `rgb(0,${20 + Math.round(r * 26)},150)`; c.fillRect(x * 64 + 10, y * 64 + 12, 44, 42); }
});
towerShine.colorSpace = THREE.NoColorSpace;

/** Ruido repetible: rojo = manchas grandes, verde = grano fino, azul = chorreado. */
const noise = (() => {
  const N = 256, lat = (n: number, seed: number) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) { const v = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453; g[i] = v - Math.floor(v); } return (x: number, y: number) => { const fx = (x / N) * n, fy = (y / N) * n, ix = Math.floor(fx), iy = Math.floor(fy), sm = (t: number) => t * t * (3 - 2 * t), tx = sm(fx - ix), ty = sm(fy - iy), q = (a: number, b: number) => g[((b % n) * n) + (a % n)]; return (q(ix, iy) * (1 - tx) + q(ix + 1, iy) * tx) * (1 - ty) + (q(ix, iy + 1) * (1 - tx) + q(ix + 1, iy + 1) * tx) * ty; }; };
  const a = [4, 8, 16, 32, 64].map((n, i) => lat(n, i + 1)), f = [64, 128, 256].map((n, i) => lat(n, i + 9)), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, k = 0.5; for (const l of a) { v += l(x, y) * k; k *= 0.55; } let g = 0; for (const l of f) g += l(x, y) / 3; const i = (y * N + x) * 4;
    d[i] = Math.min(255, Math.max(0, (v / 1.05 - 0.5) * 420 + 128)); d[i + 1] = Math.min(255, Math.max(0, (g - 0.5) * 430 + 128)); d[i + 2] = Math.min(255, a[2](x, y) * a[4](x, y) * 330); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const noiseTex = noise;

/** Interior de tiendas: estantes, ropa, comedor y refrigeradoras. Ocho locales de 3.2 m. */
const shopTex = canvasTex(2048, 256, (c) => {
  const P = ['#ff5a4a', '#ffd23f', '#35a8ff', '#5ec04b', '#ff7ab8', '#ffffff', '#8d5bc1', '#ff9d2e'], col = () => P[Math.floor(R() * P.length)];
  for (let q = 0; q < 8; q++) {
    const X = q * 256; c.fillStyle = ['#e8d2a8', '#dfe3df', '#c9744f', '#bfe0e6', '#2c2d33', '#dbe4f2', '#f4faf6', '#efe9df'][q]; c.fillRect(X, 0, 256, 256);
    if (q === 0) for (let r = 0; r < 4; r++) { const y = 70 + r * 48; for (let i = 0; i < 15; i++) { c.fillStyle = col(); const h = 16 + R() * 20; c.fillRect(X + 8 + i * 16, y - h, 12, h); } c.fillStyle = '#7d5a3c'; c.fillRect(X + 4, y, 248, 6); }
    if (q === 1) { for (let r = 0; r < 2; r++) { const y = 60 + r * 98; c.fillStyle = '#4a4f57'; c.fillRect(X + 10, y, 236, 4); for (let i = 0; i < 11; i++) { c.fillStyle = col(); const x = X + 16 + i * 21; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x + 17, y + 6); c.lineTo(x + 20, y + 66 + R() * 14); c.lineTo(x - 2, y + 70); c.fill(); } } }
    if (q === 2) { c.fillStyle = '#8f4a30'; c.fillRect(X, 120, 256, 136); for (const x of [40, 128, 216]) { c.fillStyle = '#fff2c4'; c.beginPath(); c.arc(X + x, 44, 14, 0, 7); c.fill(); c.fillStyle = '#2a1a14'; c.fillRect(X + x - 1, 0, 2, 30); c.fillStyle = '#5a3320'; c.fillRect(X + x - 34, 186, 68, 9); c.fillRect(X + x - 4, 190, 8, 60); for (const k of [-26, 26]) { c.fillStyle = col(); c.beginPath(); c.ellipse(X + x + k, 178, 15, 32, 0, 0, 7); c.fill(); c.fillStyle = '#9a6240'; c.beginPath(); c.arc(X + x + k, 136, 12, 0, 7); c.fill(); } } c.fillStyle = '#f7e7c0'; c.fillRect(X + 60, 74, 136, 32); }
    // Zapatillas, ventanillas de banco, farmacia y maniquíes con televisores
    if (q === 4) for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const x = X + 14 + i * 48, y = 62 + r * 50; c.fillStyle = '#8d9096'; c.fillRect(x - 4, y, 42, 3); c.fillStyle = col(); c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y - 20); c.quadraticCurveTo(x + 9, y - 14, x + 15, y - 21); c.quadraticCurveTo(x + 23, y - 9, x + 34, y - 9); c.lineTo(x + 34, y - 5); c.fill(); c.fillStyle = '#ffffff'; c.fillRect(x, y - 5, 34, 4); }
    if (q === 5) { c.fillStyle = '#16356f'; c.fillRect(X, 30, 256, 34); c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) c.fillRect(X + 18 + i * 62, 40, 36, 13); c.fillStyle = '#7a5a40'; c.fillRect(X, 158, 256, 80); for (let i = 0; i < 4; i++) { c.fillStyle = '#b8d4e6'; c.fillRect(X + 8 + i * 62, 84, 52, 70); c.fillStyle = '#24407a'; c.beginPath(); c.ellipse(X + 34 + i * 62, 154, 17, 26, 0, Math.PI, 0); c.fill(); c.fillStyle = '#b57b50'; c.beginPath(); c.arc(X + 34 + i * 62, 116, 11, 0, 7); c.fill(); } }
    if (q === 6) { for (let r = 0; r < 4; r++) { const y = 82 + r * 40; for (let i = 0; i < 19; i++) { c.fillStyle = R() < 0.55 ? '#ffffff' : col(); c.fillRect(X + 6 + i * 13, y - 24, 10, 24); c.fillStyle = 'rgba(20,90,60,.5)'; c.fillRect(X + 8 + i * 13, y - 15, 6, 4); } c.fillStyle = '#a9c4b6'; c.fillRect(X + 2, y, 252, 5); } c.fillStyle = '#17904d'; c.fillRect(X + 118, 6, 14, 42); c.fillRect(X + 104, 20, 42, 14); }
    if (q === 7) { for (let i = 0; i < 3; i++) { const x = X + 22 + i * 84; c.fillStyle = '#101114'; c.fillRect(x - 8, 34, 62, 40); c.fillStyle = col(); c.fillRect(x - 5, 37, 56, 34); c.fillStyle = '#d9c4ae'; c.beginPath(); c.arc(x + 22, 104, 10, 0, 7); c.fill(); c.fillStyle = col(); c.fillRect(x + 6, 118, 32, 56); c.fillStyle = '#2b2f3a'; c.fillRect(x + 8, 174, 12, 60); c.fillRect(x + 24, 174, 12, 60); } }
    if (q === 3) for (let i = 0; i < 3; i++) { c.fillStyle = '#5b7f8a'; c.fillRect(X + 10 + i * 82, 34, 74, 206); c.fillStyle = '#f2fdff'; c.fillRect(X + 15 + i * 82, 40, 64, 194); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { c.fillStyle = col(); c.fillRect(X + 18 + i * 82 + k * 10, 54 + r * 47, 7, 32); } }
  }
}, true);

/** Racimo de hojas con transparencia; la esquina de abajo es blanca, para los troncos. */
const leafTex = canvasTex(256, 256, (c) => {
  c.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 170; i++) {
    const a = i * 2.39996, r = Math.sqrt(1 - i / 170) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 188 + (i / 170) * 52 + R() * 15, s = 15 + R() * 9;
    c.save(); c.translate(x, y); c.rotate(a + R() * 1.6 - 0.8); c.fillStyle = `rgb(${l},${l},${l * 0.94})`; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.72, s, 0); c.quadraticCurveTo(0, s * 0.72, -s, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); c.restore();
  }
  c.fillStyle = '#fff'; c.fillRect(0, 248, 8, 8);
}, false);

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

const V_COMMON = '#include <common>\nvarying vec3 vDP; varying vec3 vDN; varying float vWY;';
const V_POS = '#include <project_vertex>\nvDP = position; vDN = normal; vWY = (modelMatrix * vec4(transformed,1.)).y;';
/** Foto incluida en el juego. Mientras carga se ve gris parejo, que equivale a no tener foto. */
function foto(url: string, color = false) {
  const t = canvasTex(4, 4, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 4, 4); }); if (!color) t.colorSpace = THREE.NoColorSpace; t.anisotropy = TOUCH ? 4 : 8;
  const im = new Image(); im.onload = () => { t.dispose(); (t as THREE.Texture).image = im; t.needsUpdate = true; }; im.src = url; return t;
}
const FOTOS = { pista: foto(pistaJpg), vereda: foto(veredaJpg), pared: foto(paredJpg), ladrillo: foto(ladrilloJpg) };
interface Surface { /** Foto real que da el grano, cuántos metros mide y cuánto se nota. */ foto?: keyof typeof FOTOS; metros?: number; peso?: number;  /** Manchas grandes, grano, chorreado en paredes y relieve. */ big: number; fine: number; drip?: number; bump?: number; /** Tamaño del grano: más alto, más fino. */ scale?: number; shade?: boolean; /** Pintura de pista gastada. */ worn?: boolean }
/** Le da textura a una superficie sin usar mapas propios: manchas, grano, chorreado de humedad y sombra al pie. */
function surface(m: THREE.MeshStandardMaterial, o: Surface) {
  const f = (n: number) => n.toFixed(3);
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: noise }; if (o.foto) s.uniforms.uFoto = { value: FOTOS[o.foto] };
    s.vertexShader = s.vertexShader.replace('#include <common>', V_COMMON).replace('#include <project_vertex>', V_POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDP; varying vec3 vDN; varying float vWY; uniform sampler2D uNoise; uniform sampler2D uFoto; float gGrain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 an = abs(vDN); bool top = an.y > .6; vec2 q = top ? vDP.xz : an.x > an.z ? vDP.zy : vDP.xy;
        float big = texture2D(uNoise, q * .037).r - .5; ${o.foto ? `vec3 ph = texture2D(uFoto, q / ${f(o.metros ?? 3)}).rgb * 2.; gGrain = clamp((ph.g - 1.) * .7, -.5, .5);` : `gGrain = texture2D(uNoise, q * ${f(o.scale ?? 0.42)}).g - .5;`}
        float k = 1. + big * ${f(o.big)} + gGrain * ${f(o.fine)};
        ${o.drip && !TOUCH ? `if (!top) k *= 1. - ${f(o.drip)} * texture2D(uNoise, vec2(q.x * .19, q.y * .016)).b;` : ''}
        ${o.shade ? 'if (!top) k *= mix(.6, 1., smoothstep(-.12, 1.5, vWY));' : ''}
        ${o.worn ? 'if (texture2D(uNoise, q * .23).r * .55 + texture2D(uNoise, q * 1.1).g * .45 > .66) discard;' : ''}
        ${o.foto ? `diffuseColor.rgb *= mix(vec3(1.), ph, ${f(o.peso ?? 1)});` : ''}
        diffuseColor.rgb *= k; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gGrain * .22, .04, 1.);');
    if (o.bump && !TOUCH) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float far = smoothstep(26., 6., length(vViewPosition)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float de = dot(sx, r1), h = gGrain * ${f(o.bump)} * far;
        normal = normalize(abs(de) * normal - sign(de) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
  m.customProgramCacheKey = () => 'sup' + JSON.stringify(o); return m;
}

/** Vitrina: marco, y adentro un local con fondo, piso y techo que se mueven con la mirada. */
export const night = { value: 0 };
const shopMat = (() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.0, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uShop = { value: shopTex }; s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; varying vec3 vSP; varying vec3 vSN;').replace('#include <project_vertex>', '#include <project_vertex>\nvS = uv; vSP = (modelMatrix * vec4(transformed,1.)).xyz; vSN = normalize(mat3(modelMatrix) * normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; varying vec3 vSP; varying vec3 vSN; uniform sampler2D uShop; uniform float uNight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 room = vec3(0.); float fr;
      { vec3 N = normalize(vSN), T = normalize(cross(vec3(0.,1.,0.), N) + vec3(1e-5)), V = normalize(vSP - cameraPosition); float w = max(-dot(V, N), .06), u = dot(V, T) / w, v = V.y / w, y = vS.y * 2.7, D = 2.4;
        float tb = D, tf = v < 0. ? y / -v : 99., tc = v > 0. ? (2.7 - y) / v : 99., t = min(tb, min(tf, tc)); vec2 h = vec2(vS.x + u * t, y + v * t);
        if (t == tb) { vec2 g = vec2(h.x / 25.6, h.y / 2.7); float id = floor(vS.x / 1000.); vec2 gx = dFdx(g), gy = dFdy(g); g.x = id > .5 ? ((id - 1.) * 3.2 + mod(h.x, 3.2)) / 25.6 : fract(g.x); room = textureGrad(uShop, g, gx, gy).rgb; } else if (t == tf) room = vec3(.62,.5,.4) * (mod(floor(h.x * 1.6) + floor(t * 1.6), 2.) * .12 + .8); else room = vec3(.95,.92,.85) + step(.7, fract(h.x * .62)) * step(.3, fract(t * .8)) * 1.1;
        room *= mix(1.1, .55, t / D) * mix(vec3(1.), diffuseColor.rgb, .55);
        vec2 e = vec2(abs(fract(vS.x / 1.6) - .5) * 1.6, min(vS.y, 1. - vS.y) * 2.7); fr = max(smoothstep(.755, .765, e.x), 1. - smoothstep(.055, .065, e.y)); if (abs(N.y) > .5) fr = 1.;
        diffuseColor.rgb = mix(vec3(.02), vec3(.16,.17,.19), fr); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .5, fr);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += room * (1. - fr) * mix(.42, 1.25, uNight);');
  };
  return m;
})();

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });

/** Follaje de hojas recortadas que se mueve con el viento y se abre si la cámara queda adentro. */
export const windTime = { value: 0 };
export const foliage = (() => {
  const m = std({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = windTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float ph = position.x * .9 + position.z * .7;
      #ifdef USE_INSTANCING
        ph += instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
      #endif
        float k = clamp(position.y - .8, 0., 4.) * .02; transformed.x += sin(uT * 1.3 + ph) * k; transformed.z += cos(uT * 1.1 + ph) * k; transformed.y += sin(uT * 2.7 + ph * 3.) * k * .4; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float cd = length(vViewPosition); if (cd < 4.6 && fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) > smoothstep(2.6, 4.6, cd)) discard; }`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return m;
})();

/** Pintura de vehículos. Por el color de cada pieza decide si es caucho, luna, cromo o pintura con laca. */
const paintMat = (() => {
  const base = { vertexColors: true, roughness: 0.3, metalness: 0, envMapIntensity: 1.5 }, m = TOUCH ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.05 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = { value: noise };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDP;').replace('#include <project_vertex>', '#include <project_vertex>\nvDP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDP; uniform sampler2D uNoise; float gCoat; float gRough; float gMet;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3333)), hi = max(c.r, max(c.g, c.b)), sat = hi - min(c.r, min(c.g, c.b));
        float glass = step(l, .03) * step(.008, c.b - c.r), rub = step(l, .02) * (1. - glass), chrome = step(.3, l) * step(l, .74) * step(sat, .1);
        gCoat = (1. - rub) * (1. - chrome); gRough = mix(mix(mix(.34, .72, rub), .04, glass), .2, chrome); gMet = chrome * .95 + glass * .35;
        float d = smoothstep(.75, .1, vDP.y) * (1. - glass) * (.3 + texture2D(uNoise, vDP.zy * vec2(.6, .9)).r * .75) * .28; diffuseColor.rgb = mix(c, vec3(.23,.19,.15), d); gRough = mix(gRough, .8, d); gCoat *= 1. - d; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= gCoat;\n#endif');
  };
  return m;
})();

export const mats: Record<MatName, THREE.Material> = {
  matte: surface(std({ roughness: 0.86 }), { big: 0.2, fine: 0, drip: 0.26, bump: 0.005, shade: true, foto: 'pared', metros: 3.2, peso: 0.6 }),
  gloss: paintMat,
  glass: std({ roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.6 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  neon: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  tower: surface(std({ map: towerTex, emissiveMap: towerGlow, emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, metalness: 1, roughnessMap: towerShine, metalnessMap: towerShine, envMapIntensity: 1.5 }), { big: 0.16, fine: 0.06, drip: 0.2, shade: true }),
  grass: surface(std({ map: grassTex, roughness: 1 }), { big: 0.6, fine: 0.35, bump: 0.03, scale: 0.7 }),
  asphalt: surface(std({ map: asphaltTex, roughness: 0.86 }), { big: 0.5, fine: 0, bump: 0.008, foto: 'pista', metros: 2.6 }),
  tile: surface(std({ roughness: 0.84 }), { big: 0.26, fine: 0, bump: 0.006, foto: 'vereda', metros: 3.6 }),
  roof: surface(std({ map: roofTex, roughness: 0.75 }), { big: 0.3, fine: 0.12 }),
  wood: std({ map: woodTex, roughness: 0.6 }),
  pool: std({ normalMap: waves, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.08, metalness: 0.05 }),
  soft: std({ roughness: 0.78 }),
  objeto: std({ map: foto(objetosJpg, true), roughness: 0.7, metalness: 0.05, color: '#ffffff' }),
  shop: shopMat,
  brick: surface(std({ roughness: 0.92 }), { big: 0.3, fine: 0, drip: 0.2, bump: 0.012, shade: true, foto: 'ladrillo', metros: 2.3, peso: 0.8 }),
  line: surface(std({ roughness: 0.7 }), { big: 0.2, fine: 0.1, worn: true }),
  leaf: foliage,
};

const glowDay = new THREE.Color(0.62, 0.62, 0.62), glowNight = new THREE.Color(1.6, 1.5, 1.35);
/** n: 0 = de día, 1 = de noche. Enciende ventanas y faroles. */
export function setNight(n: number) {
  night.value = n;
  (mats.glow as THREE.MeshBasicMaterial).color.lerpColors(glowDay, glowNight, n);
  (mats.tower as THREE.MeshStandardMaterial).emissiveIntensity = n * 0.95;
}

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
