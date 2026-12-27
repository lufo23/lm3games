// Interfaz: pedido, dinero, medidores, minimapa, globos de diálogo y tarjetas.
import * as THREE from 'three';
import type { Box } from '../world/builder';
import { TOUCH } from '../device';
import { BAJADA, BX, BZ, CERRO, cerroP, HALF, OVALO, RX, RZ, X0, X1, Z0, Z1, type Mark } from '../world/grid';

const PX = (v: number) => (v + 150) * 2, PZ = (v: number) => (v + 215) * 2;

const ui = document.getElementById('ui')!;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent: HTMLElement = ui) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent.append(e); return e;
}
export { TOUCH };
const clock = (h: number) => { const m = Math.floor((h % 1) * 12) * 5, hh = Math.floor(h) % 24; return `${((hh + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${hh < 12 ? 'a. m.' : 'p. m.'}`; };
const ICONS = {
  paciencia: '<path d="M12 21C5.500 16 2.500 12.600 2.500 8.800A4.900 4.900 0 0 1 12 7a4.900 4.900 0 0 1 9.500 1.800C21.500 12.600 18.500 16 12 21z"/>',
  pedido: '<path d="M4 8h16l-1.500 13h-13zM8 8a4 4 0 0 1 8 0h-1.800a2.200 2.200 0 0 0-4.400 0z"/>',
  sospecha: '<path d="M12 5C6.500 5 2.800 9.500 1.500 12 2.800 14.500 6.500 19 12 19s9.200-4.500 10.500-7C21.200 9.500 17.500 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z"/>',
  turbo: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>',
};
export type Meter = keyof typeof ICONS;

const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.600l3.200 6.700 7.300.9-5.400 5 1.500 7.300L12 17.900l-6.600 3.600 1.500-7.300-5.400-5 7.300-.9z"/></svg>';
const five = (n: number) => `<div class="five" style="--n:${n}">${STAR.repeat(5)}</div>`;

interface Bubble { e: HTMLElement; at: () => THREE.Vector3; t: number }

export class Hud {
  private goal = el('div', 'goal', '<b></b><span></span><div class="bar"><i></i></div>');
  private money = el('div', 'money', `<div class="num"></div><div class="st"><div class="rate"><span>★★★★★</span><i>★★★★★</i></div><b></b></div><p></p>`);
  private clock = el('div', 'clock', `<small></small><div class="num"></div><div class="five">${STAR.repeat(5)}</div><p></p>`);
  private combo = el('div', 'combo', '<b></b><div class="num"></div><em></em><div class="bar"><i></i></div>');
  private balance = el('div', 'balance', '<i></i>');
  private raceEl = el('div', 'race', '<div class="num"></div><span></span>');
  private zoneEl?: HTMLElement;
  private meters = el('div', 'meters', (Object.keys(ICONS) as Meter[]).map((k) => `<div class="m ${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${k[0].toUpperCase() + k.slice(1)}</span><div class="bar"><i></i></div></div>`).join(''));
  private prompt = el('button', 'prompt', `${TOUCH ? '' : '<kbd>E</kbd>'}<span></span>`);
  private help = el('div', 'help');
  private map = el('canvas', 'map');
  private speed = el('div', 'speed', '<div class="num"></div><span>km/h</span>');
  private chase = el('div', 'chase', '<b></b><span></span>');
  private fadeEl = el('div', 'fade', '<div class="num"></div>');
  private toastEl?: HTMLElement; private toastT = 0; private base = document.createElement('canvas'); private shown = 0; private last: Record<string, string> = {}; private bubbles: Bubble[] = [];
  onPrompt?: () => void;

  constructor() {
    this.map.width = this.map.height = 352; this.prompt.hidden = this.chase.hidden = this.clock.hidden = this.combo.hidden = this.balance.hidden = this.raceEl.hidden = true; this.prompt.onclick = () => this.onPrompt?.();
    if (!TOUCH) this.help.innerHTML = '<kbd>W</kbd> <kbd>S</kbd> acelera y frena &nbsp; <kbd>A</kbd> <kbd>D</kbd> gira<br><kbd>C</kbd> muerde el pedido: turbo &nbsp; <kbd>H</kbd> grita<br><kbd>Espacio</kbd> brinco y piruetas &nbsp; <kbd>Q</kbd> derrapa<br> <kbd>Esc</kbd> celular';
  }
  private text(e: Element, key: string, v: string) { if (this.last[key] !== v) { this.last[key] = v; e.textContent = v; } }
  private width(e: HTMLElement, key: string, v: number) { const s = Math.round(v) + '%'; if (this.last[key] !== s) { this.last[key] = s; e.style.width = s; } }

  visible(on: boolean) { for (const e of [this.goal, this.money, this.map, this.help, this.meters, this.speed]) e.hidden = !on; if (!on) { this.prompt.hidden = this.chase.hidden = this.clock.hidden = this.combo.hidden = this.balance.hidden = this.raceEl.hidden = true; this.zoneEl?.remove(); } }
  /** El destino se muestra unos segundos cuando cambia; después quedan las flechas y el mapa. */
  setGoal(a: string, b: string, k: number | null) { if (this.goalNow !== a + b) { this.goalNow = a + b; this.goalT = a ? 3.6 : 0; } this.text(this.goal.children[0], 'g', a); this.text(this.goal.children[1], 'g2', b); const br = this.goal.children[2] as HTMLElement; br.hidden = k === null; if (k !== null) { this.width(br.firstElementChild as HTMLElement, 'gb', k * 100); br.classList.toggle('low', k < 0.25); } }
  setMoney(cash: number, stars: number, day: number, hour: number, dt: number) {
    const d = cash - this.shown; this.shown = Math.abs(d) < 0.04 ? cash : this.shown + d * Math.min(1, dt * 7);
    this.text(this.money.children[0], 'm', 'S/ ' + this.shown.toFixed(2)); this.text(this.money.querySelector('b')!, 's', stars.toFixed(1)); this.width(this.money.querySelector('i')!, 'sw', stars * 20); this.text(this.money.children[2], 'd', `Día ${day}, ${clock(hour)}`);
  }
  setMeters(v: Record<Meter, number | null>) { (Object.keys(ICONS) as Meter[]).forEach((k, i) => { const m = this.meters.children[i] as HTMLElement, n = v[k]; m.hidden = n === null; if (n === null) return; this.width(m.querySelector('i')!, 'm' + k, n); m.classList.toggle('low', k === 'sospecha' ? n > 45 : k !== 'turbo' && n < 30); }); }
  setSpeed(v: number) { this.text(this.speed.children[0], 'v', String(Math.round(v))); }
  /** Reloj y estrellas del pedido: lo más visible de la pantalla. */
  setClock(o: { left: number; stars: number; got: boolean; far: number } | null, lost: number, lives: number) {
    const c = this.clock; c.hidden = !o; if (!o) return; const s = Math.ceil(o.left); this.text(c.children[0], 'k0', `${o.got ? 'Entrega' : 'Recoge'} a ${o.far} m`); this.text(c.children[1], 'k1', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    const st = c.children[2] as HTMLElement; st.hidden = !o.got; if (this.last.k2 !== String(o.stars)) { this.last.k2 = String(o.stars); [...st.children].forEach((e, i) => e.classList.toggle('off', i >= o.stars)); }
    this.text(c.children[3], 'k3', lost ? `Perdidos: ${lost} de ${lives}` : ''); (c.children[3] as HTMLElement).hidden = !lost; c.classList.toggle('hot', o.left < 15); c.classList.toggle('mid', o.got && o.stars < 4 && o.left >= 15);
  }
  dropStar() { this.clock.classList.remove('hit'); void this.clock.offsetWidth; this.clock.classList.add('hit'); }
  /** Estrellas gigantes al terminar un pedido. */
  splash(n: number, text: string) { document.querySelector('.splash')?.remove(); const e = el('div', 'splash', five(n) + '<b></b>'); [...e.firstElementChild!.children].forEach((s, i) => { s.classList.toggle('off', i >= n); (s as SVGElement).style.animationDelay = i * 0.12 + 's'; }); e.lastElementChild!.textContent = text; setTimeout(() => e.remove(), 2300); }
  setCombo(c: { name: string; pts: number; mult: number; left: number; worth: number } | null, tilt: number | null = null) {
    this.combo.hidden = !c; if (c) { this.text(this.combo.children[0], 'c0', c.name); this.text(this.combo.children[1], 'c1', `${c.pts} x${c.mult}`); this.text(this.combo.children[2], 'c2', `S/ ${c.worth.toFixed(2)}`); if (this.last.cm !== String(c.mult)) { this.last.cm = String(c.mult); this.combo.classList.remove('pum'); void this.combo.offsetWidth; this.combo.classList.add('pum'); } this.width(this.combo.querySelector('i')!, 'c3', c.left * 100); }
    this.balance.hidden = tilt === null; if (tilt !== null) { (this.balance.firstElementChild as HTMLElement).style.left = Math.min(100, tilt * 100) + '%'; this.balance.classList.toggle('hot', tilt > 0.82); }
  }
  /** Avance de un reto: aparece un momento y se va. */
  reto(text: string, n: string, ok = false) { document.querySelector('.reto')?.remove(); const e = el('div', 'reto' + (ok ? ' ok' : ''), '<span></span><b></b>'); e.children[0].textContent = text; e.children[1].textContent = n; setTimeout(() => e.remove(), ok ? 3600 : 2200); }
  zone(name: string) { this.zoneEl?.remove(); const e = (this.zoneEl = el('div', 'zone')); e.textContent = name; setTimeout(() => e.remove(), 2600); }
  /** Puesto en el pique, bien grande. */
  setRace(n: number | null, all = 4) { this.raceEl.hidden = n === null; if (n !== null) { this.text(this.raceEl.children[0], 'r0', `${n}.º`); this.text(this.raceEl.children[1], 'r1', `de ${all}`); } }
  /** Cuenta regresiva al centro. */
  count(t: string) { document.querySelector('.count')?.remove(); const e = el('div', 'count'); e.textContent = t; setTimeout(() => e.remove(), 850); }
  setPrompt(t: string | null) { this.prompt.hidden = !t; if (t) this.text(this.prompt.lastElementChild!, 'p', t); }
  setChase(a: string | null, b = '') { this.chase.hidden = !a; if (a) { this.text(this.chase.children[0], 'c', a); this.text(this.chase.children[1], 'c2', b); } }
  float(t: string, bad = false) { const f = el('div', 'float' + (bad ? ' neg' : '')); f.textContent = t; setTimeout(() => f.remove(), 1700); }
/** La moto está rodando: nada de textos encima. */ moving = false; private wait?: { t: string; sec: number; seen?: () => void; ttl: number }; private goalT = 0; private goalNow = '';
  /** Aviso con texto. Si la moto va rodando, espera hasta 8 segundos a que se detenga; después ya no viene al caso. */
  toast(t: string, sec = 3.4, seen?: () => void) {
    if (this.moving) { this.wait = { t, sec, seen, ttl: 8 }; return; } this.wait = undefined; this.toastEl?.remove(); const me = (this.toastEl = el('div', 'toast')); me.textContent = t; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => me.remove(), sec * 1000); seen?.();
  }
  tick(dt: number, moving: boolean) {
    if (moving && !this.moving) { const e = this.toastEl; if (e) { e.classList.add('fuera'); setTimeout(() => e.remove(), 700); } this.toastEl = undefined; } this.moving = moving; const w = this.wait; if (w && (w.ttl -= dt) < 0) this.wait = undefined; else if (w && !moving) this.toast(w.t, w.sec, w.seen);
    this.goalT -= dt; this.goal.classList.toggle('fuera', this.goalT < 0);
  }
  quiet() { this.wait = undefined; this.toastEl?.remove(); document.querySelectorAll('.float').forEach((f) => f.remove()); }
  fade(text: string, mid: () => void, hold = 900) { this.fadeEl.firstElementChild!.textContent = text; this.fadeEl.classList.add('on'); setTimeout(() => { mid(); setTimeout(() => this.fadeEl.classList.remove('on'), hold); }, 500); }

  /** Globo de diálogo pegado a alguien del mundo. */
  say(text: string, at: () => THREE.Vector3, sec: number, cls = '') { if (this.bubbles.length > (TOUCH ? 0 : 1)) this.bubbles.shift()!.e.remove(); const e = el('div', 'say ' + cls); e.textContent = text; const b = { e, at, t: sec }; this.bubbles.push(b); return b; }
  hush() { this.bubbles.forEach((b) => b.e.remove()); this.bubbles = []; }
  updateBubbles(dt: number, cam: THREE.Camera) {
    this.bubbles = this.bubbles.filter((b) => {
      b.t -= dt; if (b.t <= 0) { b.e.remove(); return false; }
      const p = b.at().project(cam), off = p.z > 1 || Math.abs(p.x) > 1.15, half = Math.min(150, innerWidth * 0.36); b.e.style.visibility = off ? 'hidden' : '';
      b.e.style.left = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * innerWidth, half + 8, innerWidth - half - 8) + 'px'; b.e.style.top = Math.max(96, (-p.y * 0.5 + 0.5) * innerHeight) + 'px'; return true;
    });
  }

  /** Dibuja una vez el plano de la ciudad; 2 px por metro. */
  bakeMap(boxes: Box[], bumps: Mark[], ramps: Mark[]) {
    const c = this.base; c.width = 980; c.height = 860; const g = c.getContext('2d')!;
    g.fillStyle = '#241a30'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1d4e78'; g.fillRect(0, 0, PX(-113), c.height); g.fillStyle = '#5a4b70'; g.fillRect(PX(X0), PZ(Z0), (X1 - X0) * 2, (Z1 - Z0) * 2);
    for (const cx of BX) for (const cz of BZ) { g.fillStyle = cx === 0 && cz === 0 ? '#2f5b3f' : '#33263f'; g.fillRect(PX(cx - 26), PZ(cz - 26), 104, 104); }
    g.strokeStyle = '#8b7aa3'; g.lineWidth = 1; g.setLineDash([5, 5]); for (const r of RX) { g.beginPath(); g.moveTo(PX(r), PZ(Z0)); g.lineTo(PX(r), PZ(Z1)); g.stroke(); } for (const r of RZ) { g.beginPath(); g.moveTo(PX(X0), PZ(r)); g.lineTo(PX(X1), PZ(r)); g.stroke(); }
    for (const b of boxes) if (b.y1 > 2.6 && b.y0 < 1 && b.x1 - b.x0 > 5 && b.z1 - b.z0 > 5 && b.x1 - b.x0 < 60 && b.z1 - b.z0 < 60) { g.fillStyle = '#48375a'; g.fillRect(PX(b.x0), PZ(b.z0), (b.x1 - b.x0) * 2, (b.z1 - b.z0) * 2); }
    // Lugares famosos: óvalo, Bajada de los Baños y la espiral del cerro
    g.fillStyle = '#5a4b70'; g.beginPath(); g.arc(PX(OVALO.x), PZ(OVALO.z), OVALO.out * 2, 0, 7); g.fill(); g.fillStyle = '#2f5b3f'; g.beginPath(); g.arc(PX(OVALO.x), PZ(OVALO.z), OVALO.isle * 2, 0, 7); g.fill();
    g.fillStyle = '#5a4b70'; g.fillRect(PX(BAJADA.x - 26), PZ(BAJADA.z - BAJADA.w), 104, BAJADA.w * 4); g.fillStyle = '#c98a4a'; g.fillRect(PX(BAJADA.x - 1.8), PZ(BAJADA.z - 26), 7, 104);
    g.fillStyle = '#5b4636'; g.beginPath(); g.arc(PX(CERRO.x), PZ(CERRO.z), CERRO.R * 2, 0, 7); g.fill(); g.setLineDash([]); g.strokeStyle = '#a08fb8'; g.lineWidth = 8; g.beginPath(); g.moveTo(PX(CERRO.x - 27), PZ(CERRO.z - 18)); for (let u = 0; u <= CERRO.U; u += 0.2) g.lineTo(PX(cerroP(u)[0]), PZ(cerroP(u)[1])); g.stroke(); g.fillStyle = '#a08fb8'; g.beginPath(); g.arc(PX(CERRO.x), PZ(CERRO.z), CERRO.top * 2, 0, 7); g.fill();
    g.fillStyle = '#ffd23f'; for (const b of bumps) g.fillRect(PX(b.x) - (b.ns ? 11 : 2), PZ(b.z) - (b.ns ? 2 : 11), b.ns ? 22 : 4, b.ns ? 4 : 22);
    // Rampas: triángulo rosado
    g.fillStyle = '#ff2e88'; for (const b of ramps) { const x = PX(b.x), y = PZ(b.z); g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y + 6); g.lineTo(x - 7, y + 6); g.fill(); }
  }
  drawMap(px: number, pz: number, yaw: number, path: [number, number][], marks: { x: number; z: number; c: string }[], icons: { x: number; z: number; c: string; t: string; near?: boolean }[], line?: [number, number][]) {
    const g = this.map.getContext('2d')!, S = 352, z = 1.75;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#241a30'; g.fillRect(0, 0, S, S); g.save();
    g.translate(S / 2, S / 2 + 34); g.rotate(yaw + Math.PI); g.scale(z, z); g.translate(-PX(px), -PZ(pz)); if (line) { g.lineJoin = g.lineCap = 'round'; for (const [w, c, o] of [[96, '#1d4e78', -26], [28, '#5a4b70', 0]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](PX(x + o), PZ(y))); g.stroke(); } } else g.drawImage(this.base, 0, 0);
    if (path.length > 1) { g.strokeStyle = '#d6ff3f'; g.lineWidth = HALF; g.lineJoin = g.lineCap = 'round'; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(PX(x), PZ(y)) : g.moveTo(PX(x), PZ(y)))); g.stroke(); }
    for (const m of marks) { g.fillStyle = m.c; g.beginPath(); g.arc(PX(m.x), PZ(m.z), 4, 0, 7); g.fill(); }
    g.restore();
    for (const k of icons) {
      const a = yaw + Math.PI, dx = (k.x - px) * 2 * z, dy = (k.z - pz) * 2 * z; let sx = dx * Math.cos(a) - dy * Math.sin(a), sy = dx * Math.sin(a) + dy * Math.cos(a) + 34; const q = Math.hypot(sx, sy); if (q > 150) { if (k.near) continue; sx *= 150 / q; sy *= 150 / q; }
      g.fillStyle = k.c; g.beginPath(); g.arc(S / 2 + sx, S / 2 + sy, 21, 0, 7); g.fill(); g.strokeStyle = '#17101f'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#17101f'; g.font = '900 24px Nunito,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k.t, S / 2 + sx, S / 2 + sy + 1);
    }
    g.translate(S / 2, S / 2 + 34); g.fillStyle = '#fff'; g.strokeStyle = '#17101f'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -19); g.lineTo(13, 14); g.lineTo(0, 6); g.lineTo(-13, 14); g.closePath(); g.fill(); g.stroke();
  }
}
