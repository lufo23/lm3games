// Tiendas parodia: nombre, lema y logo inventados, con el aire de las cadenas que hay en Lima.
import * as THREE from 'three';
import { TOUCH } from '../device';
import { Builder, mergeGeometries } from './builder';
import { canvasTex } from './materials';
import { objeto, type Objeto } from './objetos';

type C2 = CanvasRenderingContext2D;
export interface Marca { name: string; sub: string; bg: string; fg: string; /** Segundo color: columnas y bordes. */ alt: string; wall: string; /** Dibuja el logo en un cuadro de 100 x 100. */ logo: (c: C2) => void; font?: string }
const circ = (c: C2, x: number, y: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const bar = (c: C2, x: number, y: number, w: number, h: number, col: string, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const path = (c: C2, col: string, w: number, fn: () => void) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); fn(); c.stroke(); };

export const MARCAS = {
  menos: { name: 'menos', sub: 'Pagas menos, llevas menos', bg: '#ffd400', fg: '#16306e', alt: '#e4322b', wall: '#f3efe2', logo: (c) => { circ(c, 50, 50, 46, '#e4322b'); bar(c, 22, 42, 56, 16, '#ffffff', 5); } },
  adivas: { name: 'adivas', sub: 'Imposible es pagarlo', bg: '#111114', fg: '#ffffff', alt: '#d9a7ff', wall: '#e4e4e6', font: '800 S "Trebuchet MS", Arial, sans-serif', logo: (c) => { // lentes de diva con pestañas
    for (const k of [27, 73]) { c.fillStyle = '#d9a7ff'; c.beginPath(); c.ellipse(k, 60, 23, 18, 0, 0, 7); c.fill(); for (const a of [-0.5, 0, 0.5]) path(c, '#ffffff', 5, () => { c.moveTo(k + Math.sin(a) * 26, 58 - Math.cos(a) * 22); c.lineTo(k + Math.sin(a) * 42, 58 - Math.cos(a) * 40); }); } path(c, '#d9a7ff', 6, () => { c.moveTo(46, 56); c.lineTo(54, 56); }); } },
  mike: { name: 'MIKE', sub: 'Hazlo, pero mañana', bg: '#ff5a1f', fg: '#ffffff', alt: '#1b1b1f', wall: '#efeeea', font: 'italic 900 S "Arial Black", Arial, sans-serif', logo: (c) => { // una sayonara
    c.save(); c.translate(50, 50); c.rotate(0.45); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, -14, 23, 32, 0, 0, 7); c.ellipse(0, 24, 17, 22, 0, 0, 7); c.fill(); path(c, '#1b1b1f', 7, () => { c.moveTo(-19, 2); c.quadraticCurveTo(-12, -20, 0, -30); c.quadraticCurveTo(12, -20, 19, 2); }); c.restore(); } },
  tambor: { name: 'TAMBOR', sub: 'Dos por uno en bulla', bg: '#5a1a8c', fg: '#ffd21a', alt: '#ff3f8e', wall: '#ece4f2', logo: (c) => { c.fillStyle = '#ff3f8e'; c.beginPath(); c.moveTo(12, 36); c.lineTo(20, 84); c.quadraticCurveTo(50, 98, 80, 84); c.lineTo(88, 36); c.fill(); for (let i = 0; i < 5; i++) path(c, '#ffd21a', 4, () => { c.moveTo(16 + i * 15, 42 + 0); c.lineTo(24 + i * 14, 86); }); c.fillStyle = '#fff6da'; c.beginPath(); c.ellipse(50, 36, 38, 13, 0, 0, 7); c.fill(); path(c, '#ffffff', 5, () => { c.moveTo(54, 32); c.lineTo(92, 6); c.moveTo(42, 32); c.lineTo(8, 8); }); } },
  oso: { name: 'O S O', sub: 'Abierto 24 horas, salvo cuando hiberna', bg: '#d81f2a', fg: '#ffffff', alt: '#ffc21a', wall: '#f7efe2', logo: (c) => { for (const x of [22, 78]) { circ(c, x, 24, 17, '#8a5230'); circ(c, x, 24, 8, '#e0a878'); } circ(c, 50, 54, 40, '#8a5230'); c.fillStyle = '#e9bd92'; c.beginPath(); c.ellipse(50, 68, 20, 16, 0, 0, 7); c.fill(); circ(c, 50, 60, 7, '#1b1210'); for (const x of [34, 66]) path(c, '#1b1210', 5, () => { c.arc(x, 46, 6, 0.2, 2.94); }); } },
  fiebre: { name: 'INKAFIEBRE', sub: 'Lleve dos, por si acaso', bg: '#ffffff', fg: '#0f7a3f', alt: '#ffcf1a', wall: '#eef4ec', logo: (c) => { circ(c, 50, 50, 47, '#0f7a3f'); c.save(); c.translate(50, 50); c.rotate(0.5); bar(c, -8, -38, 16, 58, '#ffffff', 8); circ(c, 0, 26, 15, '#ffffff'); circ(c, 0, 26, 10, '#e4322b'); bar(c, -4, -12, 8, 34, '#e4322b', 3); c.restore(); } },
  fea: { name: 'plaza Fea', sub: 'Linda por dentro', bg: '#e3122a', fg: '#ffffff', alt: '#ffd21a', wall: '#f4ece0', logo: (c) => { circ(c, 50, 50, 46, '#ffd21a'); circ(c, 34, 42, 8, '#7a0f18'); circ(c, 68, 38, 5, '#7a0f18'); path(c, '#7a0f18', 6, () => { c.moveTo(28, 70); c.quadraticCurveTo(44, 58, 54, 70); c.quadraticCurveTo(62, 80, 76, 64); c.moveTo(24, 26); c.lineTo(42, 32); }); } },
  falta: { name: 'faltabella', sub: 'Paga con la tarjeta que te falta', bg: '#2f7d32', fg: '#ffffff', alt: '#c8e05a', wall: '#f1f3ea', font: '700 S "Trebuchet MS", Arial, sans-serif', logo: (c) => { bar(c, 8, 24, 84, 54, '#c8e05a', 9); bar(c, 8, 36, 84, 11, '#1b3a1c'); c.fillStyle = '#2f7d32'; c.beginPath(); c.moveTo(70, 100); c.lineTo(100, 60); c.lineTo(100, 100); c.fill(); path(c, '#2f7d32', 6, () => { c.moveTo(62, 80); c.lineTo(72, 66); c.lineTo(78, 72); c.lineTo(94, 54); }); } },
  credulos: { name: 'BANCO DE CRÉDULOS', sub: 'Confía, nosotros sí cobramos', bg: '#10307e', fg: '#ffffff', alt: '#ff7a1a', wall: '#dfe5ef', logo: (c) => { c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(50, 6); c.lineTo(94, 36); c.lineTo(6, 36); c.fill(); for (const x of [16, 38, 60]) bar(c, x + 2, 42, 12, 38, '#ffffff', 2); bar(c, 8, 84, 84, 10, '#ff7a1a', 2); } },
  centimetro: { name: 'CENTÍMETRO', sub: 'Precios medidos', bg: '#ffd21a', fg: '#c41420', alt: '#c41420', wall: '#f7f0dc', logo: (c) => { c.save(); c.translate(50, 50); c.rotate(-0.4); bar(c, -46, -17, 92, 34, '#c41420', 4); for (let i = 0; i < 9; i++) bar(c, -40 + i * 10, -17, 3, i % 2 ? 11 : 19, '#ffffff'); c.restore(); } },
  pata: { name: 'PATA', sub: 'Zapatos para ti y para tu pata', bg: '#c4141c', fg: '#ffffff', alt: '#ffffff', wall: '#f0ebe4', logo: (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(50, 64, 24, 20, 0, 0, 7); c.fill(); for (const [x, y] of [[20, 42], [38, 24], [62, 24], [80, 42]]) { c.beginPath(); c.ellipse(x, y, 10, 13, 0, 0, 7); c.fill(); } } },
} satisfies Record<string, Marca>;
export type MarcaId = keyof typeof MARCAS;
/** Qué se ve adentro de cada una. */
const LOCAL: Record<MarcaId, number> = { menos: 0, adivas: 4, mike: 4, tambor: 3, oso: 3, fiebre: 6, fea: 0, falta: 7, credulos: 5, centimetro: 0, pata: 4 };

const cache = new Map<string, THREE.Texture>();
const once = (k: string, fn: () => THREE.Texture) => cache.get(k) ?? (cache.set(k, fn()), cache.get(k)!);
/** Letrero luminoso con logo, nombre y lema. */
function fascia(id: MarcaId, ratio: number) {
  const m: Marca = MARCAS[id], W = 1024, H = Math.round(W / Math.max(4, Math.min(12, ratio)));
  return once(`${id}-${H}`, () => canvasTex(W, H, (c) => {
    c.fillStyle = m.bg; c.fillRect(0, 0, W, H); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = m.alt; c.fillRect(0, H * 0.94, W, H * 0.06);
    const f = (s: number) => (m.font ?? '900 S "Arial Black", Arial, sans-serif').replace('S', s + 'px'); let s = H * 0.56; do { c.font = f(s); s -= 2; } while (c.measureText(m.name).width > W * 0.72); const tw = c.measureText(m.name).width, L = H * 0.78, x0 = (W - tw - L * 1.2) / 2;
    c.save(); c.translate(x0, H * 0.08); c.scale(L / 100, L / 100); m.logo(c); c.restore(); c.textBaseline = 'middle'; c.fillStyle = m.fg; c.font = f(s + 2); c.fillText(m.name, x0 + L * 1.2, H * 0.4); c.font = `700 ${H * 0.15}px Arial, sans-serif`; c.fillText(m.sub, x0 + L * 1.2, H * 0.8, W - x0 - L * 1.2 - 8);
  }, false));
}
/** Paleta de vereda: el logo solo. */
const paleta = (id: MarcaId) => once(id + '-p', () => canvasTex(128, 128, (c) => { const m: Marca = MARCAS[id]; c.fillStyle = m.bg; c.fillRect(0, 0, 128, 128); c.translate(16, 16); c.scale(0.96, 0.96); m.logo(c); }, false));
const OFERTAS: [string, string][] = [['2x1', 'solo hoy, mañana también'], ['S/ 1.99', 'antes S/ 2'], ['-50%', 'de ganas'], ['YAPA', 'si preguntas bonito']];
const oferta = (i: number) => once('o' + i, () => canvasTex(128, 176, (c) => { c.fillStyle = i % 2 ? '#ffe11a' : '#ff2e4d'; c.fillRect(0, 0, 128, 176); c.fillStyle = i % 2 ? '#c4141c' : '#ffffff'; c.textAlign = 'center'; c.font = `900 ${i === 1 ? 32 : 46}px "Arial Black", Arial`; c.fillText(OFERTAS[i][0], 64, 84); c.font = '700 13px Arial'; c.fillText(OFERTAS[i][1], 64, 118, 118); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4; c.strokeRect(7, 7, 114, 162); }, false));

export type Panel = (tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number) => void;
/** Frente comercial sobre una pared que mira a +z. El origen queda en la pared, al nivel de la vereda. */
export function frente(b: Builder, panel: Panel, id: MarcaId, w: number, ry: number, pole = true) {
  const m: Marca = MARCAS[id], A = '#c3c8ce', K = '#1b1c1f', put = (t: THREE.Texture, a: number, h: number, x: number, y: number, z: number) => { const p = b.world(x, y, z); panel(t, a, h, p.x, p.y, p.z, ry); };
  // Vitrina de piso a techo, columnas de color, puerta corrediza y letrero que sobresale
  b.box(w, 0.28, 0.24, 0, 0, 0.1, '#55585e'); b.box(w - 0.7, 2.75, 0.1, 0, 0.28, 0.1, '#ffffff', { mat: 'shop', local: LOCAL[id] }); for (const k of [-1, 1]) b.box(0.42, 3.1, 0.34, k * (w / 2 - 0.2), 0, 0.12, m.alt); b.box(w, 0.14, 0.3, 0, 3.0, 0.12, A);
  const dx = w * 0.18; b.box(2.2, 0.14, 0.3, dx, 2.42, 0.16, A); for (const k of [-1.06, 0, 1.06]) b.box(0.07, 2.42, 0.1, dx + k, 0.02, 0.18, A); b.box(2.1, 0.03, 0.9, dx, 0.005, 0.7, '#3a3d43'); for (const k of [-0.1, 0.1]) b.box(0.03, 0.7, 0.05, dx + k, 0.85, 0.25, K);
  b.box(w + 0.16, 1.36, 0.46, 0, 3.12, 0.2, m.bg, { mat: 'soft' }); b.box(w + 0.24, 0.08, 0.54, 0, 4.48, 0.2, A); b.box(w - 0.4, 0.04, 0.12, 0, 3.08, 0.34, '#fff6da', { mat: 'glow' }); put(fascia(id, w / 1.3), w * 0.99, 1.28, 0, 3.8, 0.445);
  for (let i = 0; i < Math.floor(w / 3.4); i++) { const x = -w / 2 + 1.5 + i * 2.7; if (Math.abs(x - dx) > 1.6) put(oferta((i + id.length) % 4), 0.62, 0.85, x, 1.85, 0.17); }
  if (pole) { const x = -w / 2 + 0.3; b.box(0.08, 0.08, 1.1, x, 4.95, 0.75, K); b.box(0.16, 1.12, 1.12, x, 4.75, 0.98, m.bg, { mat: 'soft' }); for (const s of [-1, 1]) { const p = b.world(x + s * 0.09, 5.31, 0.98); panel(paleta(id), 1.02, 1.02, p.x, p.y, p.z, ry + (s * Math.PI) / 2); } }
}
/** Local completo con segundo piso. */
export function tienda(b: Builder, panel: Panel, id: MarcaId, x: number, z: number, ry: number, w: number, floors = 2) {
  const m: Marca = MARCAS[id], d = 13; b.at(x, z, ry, () => {
    b.box(w, 4.5, d, 0, 0, 0, m.wall, { solid: true }); if (floors > 1) b.tower(w - 0.02, (floors - 1) * 3.1, d - 0.02, 0, 4.5, 0, m.wall, 3.1); const top = 4.5 + (floors - 1) * 3.1; b.box(w + 0.2, 0.5, d + 0.2, 0, top, 0, m.wall); b.box(w + 0.3, 0.1, d + 0.3, 0, top + 0.5, 0, '#8b9096'); aire(b, w * 0.24, top + 0.5, -2); aire(b, -w * 0.2, top + 0.5, -3.4);
    b.at(0, d / 2, 0, () => { frente(b, panel, id, w, ry); if (id !== 'adivas' && id !== 'mike' && id !== 'credulos') { b.box(1.2, 0.95, 0.62, -w / 2 + 1.5, 0, 0.62, '#eef3f6', { r: 0.05, solid: true, cam: false }); b.box(1.1, 0.04, 0.54, -w / 2 + 1.5, 0.95, 0.62, '#5b7f8a', { mat: 'gloss' }); } });
  });
}
/** Equipo de aire acondicionado de azotea. */
export function aire(b: Builder, x: number, y: number, z: number) { b.add(objeto('exterior_aircon_unit', 1.5), '#ffffff', x, y, z, { mat: 'objeto' }); b.add(objeto('exterior_aircon_unit', 1.5), '#ffffff', x + 1.5, y, z - 0.4, { mat: 'objeto', ry: 0.1 }); }

// ---------- Cosas de la calle ----------
const calle = (t: string, d: string) => once('c' + t + d, () => canvasTex(256, 80, (c) => { c.fillStyle = '#12508c'; c.fillRect(0, 0, 256, 80); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(4, 4, 248, 72); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '900 30px Arial'; c.fillText(t, 128, 40, 236); c.font = '700 17px Arial'; c.fillText(d, 128, 64); }, false));
const pare = () => once('pare', () => canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); const oct = (r: number, col: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill(); }; oct(64, '#ffffff'); oct(58, '#c4141c'); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '900 38px Arial'; c.fillText('PARE', 64, 78); }, false));
const noEst = () => once('noest', () => canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); circ(c, 64, 64, 63, '#c4141c'); circ(c, 64, 64, 50, '#ffffff'); c.fillStyle = '#15161a'; c.textAlign = 'center'; c.font = '900 74px Arial'; c.fillText('E', 64, 91); path(c, '#c4141c', 12, () => { c.moveTo(28, 28); c.lineTo(100, 100); }); }, false));
const paradero = () => once('parad', () => canvasTex(256, 384, (c) => { c.fillStyle = '#d6ff3f'; c.fillRect(0, 0, 256, 384); c.fillStyle = '#2a0a3a'; c.textAlign = 'center'; c.font = '900 34px "Arial Black", Arial'; ['¿HAMBRE?', 'PIDE POR', 'EL BIGOTES'].forEach((t, i) => c.fillText(t, 128, 80 + i * 46, 236)); c.font = '700 19px Arial'; c.fillText('Llega caliente. O llega.', 128, 226); c.fillStyle = '#ff2e4d'; c.fillRect(48, 262, 160, 76); }, false));
const NOMBRES = ['AV. EL TRÁFICO', 'JR. LOS APURADOS', 'CA. SIN SALIDA', 'AV. LA PACIENCIA', 'JR. EL ATAJO', 'CA. LOS BACHES', 'AV. PANAMERICANITA', 'JR. LA COMBI'];

/** Un lado de la manzana: borde amarillo, señales, buzones, bolsas, hidrante y a veces un paradero. dentro = hacia la vereda (-z). */
export function vereda(b: Builder, panel: Panel, ry: number, i: number, distrito: string, bus: boolean) {
  const G = '#6d747b', put = (t: THREE.Texture, w: number, h: number, x: number, y: number, z: number, r = 0) => { const p = b.world(x, y, z); panel(t, w, h, p.x, p.y, p.z, ry + r); };
  for (const k of [-1, 1]) for (let q = 0; q < 3; q++) b.box(1.9, 0.125, 0.17, k * (16.2 + q * 2.4), -0.12, 25.95, '#e8b81a');
  // Esquina: nombre de la calle y PARE
  b.cyl(0.035, 0.035, 2.9, 23.2, 0, 23.2, G, { seg: 7 }); b.block(0.16, 2.6, 0.16, 23.2, 0, 23.2, false); for (const r of [0, Math.PI]) put(calle(NOMBRES[i % 8], distrito), 1.1, 0.34, 23.2, 2.72, 23.2 + (r ? -0.045 : 0.045), r); for (const r of [Math.PI / 2, -Math.PI / 2]) put(calle(NOMBRES[(i * 3 + 1) % 8], distrito), 1.1, 0.34, 23.2 + (r > 0 ? 0.045 : -0.045), 2.36, 23.2, r);
  if (i % 3 === 0) { b.cyl(0.03, 0.03, 2.1, -10, 0, 25.3, G, { seg: 6 }); put(noEst(), 0.56, 0.56, -10, 2.15, 25.34); } else if (i % 3 === 1) { b.cyl(0.03, 0.03, 2.1, 20.4, 0, 25.3, G, { seg: 6 }); put(pare(), 0.66, 0.66, 20.4, 2.2, 25.34); }
  // Hidrante, caja de luz, buzón y bolsas de basura
  const ob = (n: Objeto, x: number, z: number, r = 0, s = 1, c = '#ffffff') => b.add(objeto(n, s), c, x, 0, z, { mat: 'objeto', ry: r });
  if (i % 2) { ob('fire_hydrant', 10.5, 25, i); b.block(0.3, 0.7, 0.3, 10.5, 0, 25, false); } else { ob(i % 4 ? 'utility_box_01' : 'utility_box_02', -19.5, 24.9, 0, 1.08); b.block(0.8, 1.2, 0.4, -19.5, 0, 24.9, false); }
  b.cyl(0.36, 0.36, 0.012, 3.4 * (i % 2 ? 1 : -1), 0.004, 23.2, '#5b5f66', { seg: 18 }); if (i % 4 === 2) { ob('trashbag', -3.1, 25, 0.4, 1.15); ob('trashbag', -2.5, 25.1, 2.2); ob('trashbag', -3.7, 25.15, 4, 0.9); ob('cardboard_box_01', -4.4, 25, 0.5, 1.15); ob('cardboard_box_01', -4.45, 24.45, 1.3); } if (i % 5 === 3) { const y = objeto('old_tyre', 1.05); y.translate(0, 0, 0); b.add(y, '#ffffff', 6.2, 0.1, 25.2, { mat: 'objeto', rx: Math.PI / 2 }); b.add(objeto('old_tyre', 1.05), '#ffffff', 6.25, 0.27, 25.17, { mat: 'objeto', rx: Math.PI / 2 }); }
  if (bus) b.at(10, 24.6, 0, () => { // paradero techado con afiche
    for (const x of [-1.9, 1.9]) for (const z of [-0.5, 0.35]) b.box(0.07, 2.45, 0.07, x, 0, z, '#3a4046'); b.box(4.3, 0.1, 1.5, 0, 2.45, 0, '#2f8f74', { r: 0.03 }); b.box(3.7, 1.5, 0.03, 0, 0.65, -0.5, '#bfe3ee', { mat: 'glass' }); b.box(2.4, 0.07, 0.4, -0.3, 0.45, -0.25, '#b8bcc2'); for (const x of [-1.2, 0.6]) b.box(0.06, 0.45, 0.3, x, 0, -0.25, '#3a4046'); b.box(0.12, 1.75, 1.05, 1.95, 0.45, -0.05, '#3a4046'); b.block(4, 2.4, 0.3, 0, 0, -0.45, false); b.block(0.2, 2.2, 1, 1.95, 0, -0.05, false);
    for (const s of [-1, 1]) { const p = b.world(1.95 + s * 0.07, 1.32, -0.05); panel(paradero(), 0.95, 1.6, p.x, p.y, p.z, ry + (s * Math.PI) / 2); }
  });
}

/** Junta todos los letreros en pocas láminas grandes: de cientos de dibujos pasa a uno o dos por manzana. */
export function unirLetreros(groups: THREE.Group[]) {
  const S = 2048, G = 4, pages: { cv: HTMLCanvasElement; mat: THREE.MeshBasicMaterial; x: number; y: number; h: number }[] = [], where = new Map<THREE.Texture, { p: number; x: number; y: number; w: number; h: number }>();
  const all = new Map<THREE.Texture, { width: number; height: number }>(); for (const g of groups) for (const o of g.children) { const t = ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).map; if (t) all.set(t, t.image as HTMLCanvasElement); }
  const page = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; pages.push({ cv, mat: new THREE.MeshBasicMaterial({ map: t, color: '#e8e8e8', alphaTest: 0.5 }), x: 0, y: 0, h: 0 }); };
  for (const [t, im] of [...all].sort((a, b) => b[1].height - a[1].height)) {
    const k = TOUCH && im.width > 512 ? 0.5 : 1, w = Math.round(im.width * k), h = Math.round(im.height * k); let p = pages[pages.length - 1]; if (p && p.x + w + G * 2 > S) { p.x = 0; p.y += p.h; p.h = 0; } if (!p || p.y + h + G * 2 > S) { page(); p = pages[pages.length - 1]; }
    const c = p.cv.getContext('2d')!, x = p.x + G, y = p.y + G; c.drawImage(t.image as HTMLCanvasElement, x - G, y - G, w + G * 2, h + G * 2); c.clearRect(x, y, w, h); c.drawImage(t.image as HTMLCanvasElement, x, y, w, h); where.set(t, { p: pages.length - 1, x, y, w, h }); p.x += w + G * 2; p.h = Math.max(p.h, h + G * 2);
  }
  for (const g of groups) {
    const by = new Map<number, THREE.BufferGeometry[]>(); for (const o of [...g.children] as THREE.Mesh[]) { const t = (o.material as THREE.MeshBasicMaterial).map, q = t && where.get(t); if (!t || !q) continue; o.updateMatrix(); const e = o.geometry.clone().applyMatrix4(o.matrix), uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (q.x + uv.getX(i) * q.w) / S, 1 - (q.y + (1 - uv.getY(i)) * q.h) / S); const l = by.get(q.p) ?? []; l.push(e); by.set(q.p, l); o.geometry.dispose(); g.remove(o); }
    for (const [p, l] of by) { const m = new THREE.Mesh(mergeGeometries(l, false)!, pages[p].mat); m.matrixAutoUpdate = false; g.add(m); l.forEach((e) => e.dispose()); }
  }
  for (const t of all.keys()) t.dispose();
}
