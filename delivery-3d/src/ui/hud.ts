// Interfaz: pedido, dinero, medidores, minimapa, globos de diálogo y tarjetas.
import * as THREE from 'three';
import type { Box } from '../world/builder';
import { EDGE, HALF, ROADS } from '../world/city';

const ui = document.getElementById('ui')!;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent: HTMLElement = ui) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent.append(e); return e;
}
export const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches || location.hash === '#testtouch';
const clock = (h: number) => { const m = Math.floor((h % 1) * 12) * 5, hh = Math.floor(h) % 24; return `${((hh + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${hh < 12 ? 'a. m.' : 'p. m.'}`; };
const ICONS = {
  hambre: '<path d="M7 3v8a3 3 0 0 0 2 2.8V21h2v-7.2A3 3 0 0 0 13 11V3h-1.6v6h-.9V3H9.500v6h-.9V3zM16 3c-1.600 1.200-2.300 4-2.300 7 0 1.800.6 3 1.500 3.500V21h2V3z"/>',
  paciencia: '<path d="M12 21C5.500 16 2.500 12.600 2.500 8.800A4.900 4.900 0 0 1 12 7a4.900 4.900 0 0 1 9.500 1.800C21.500 12.600 18.500 16 12 21z"/>',
  pedido: '<path d="M4 8h16l-1.500 13h-13zM8 8a4 4 0 0 1 8 0h-1.800a2.200 2.200 0 0 0-4.400 0z"/>',
  sospecha: '<path d="M12 5C6.500 5 2.800 9.500 1.500 12 2.800 14.500 6.500 19 12 19s9.200-4.500 10.500-7C21.200 9.500 17.500 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z"/>',
};
export type Meter = keyof typeof ICONS;

interface Bubble { e: HTMLElement; at: () => THREE.Vector3; t: number }

export class Hud {
  private goal = el('div', 'goal', '<b></b><span></span><div class="bar"><i></i></div>');
  private money = el('div', 'money', '<div class="num"></div><p class="st"></p><p></p>');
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
    this.map.width = this.map.height = 352; this.prompt.hidden = this.chase.hidden = true; this.prompt.onclick = () => this.onPrompt?.();
    if (!TOUCH) this.help.innerHTML = '<kbd>W</kbd> <kbd>S</kbd> acelera y frena &nbsp; <kbd>A</kbd> <kbd>D</kbd> gira<br><kbd>C</kbd> come del pedido &nbsp; <kbd>H</kbd> grita<br><kbd>Espacio</kbd> derrapa &nbsp; <kbd>Esc</kbd> pausa';
  }
  private text(e: Element, key: string, v: string) { if (this.last[key] !== v) { this.last[key] = v; e.textContent = v; } }
  private width(e: HTMLElement, key: string, v: number) { const s = Math.round(v) + '%'; if (this.last[key] !== s) { this.last[key] = s; e.style.width = s; } }

  visible(on: boolean) { for (const e of [this.goal, this.money, this.map, this.help, this.meters, this.speed]) e.hidden = !on; if (!on) this.prompt.hidden = this.chase.hidden = true; }
  setGoal(a: string, b: string, k: number | null) { this.text(this.goal.children[0], 'g', a); this.text(this.goal.children[1], 'g2', b); const br = this.goal.children[2] as HTMLElement; br.hidden = k === null; if (k !== null) { this.width(br.firstElementChild as HTMLElement, 'gb', k * 100); br.classList.toggle('low', k < 0.25); } }
  setMoney(cash: number, stars: number, day: number, hour: number, dt: number) {
    const d = cash - this.shown; this.shown = Math.abs(d) < 0.04 ? cash : this.shown + d * Math.min(1, dt * 7);
    this.text(this.money.children[0], 'm', 'S/ ' + this.shown.toFixed(2)); this.text(this.money.children[1], 's', '★ ' + stars.toFixed(1)); this.text(this.money.children[2], 'd', `Día ${day}, ${clock(hour)}`);
  }
  setMeters(v: Record<Meter, number | null>) { (Object.keys(ICONS) as Meter[]).forEach((k, i) => { const m = this.meters.children[i] as HTMLElement, n = v[k]; m.hidden = n === null; if (n === null) return; this.width(m.querySelector('i')!, 'm' + k, n); m.classList.toggle('low', k === 'sospecha' ? n > 45 : n < 30); }); }
  setSpeed(v: number) { this.text(this.speed.children[0], 'v', String(Math.round(v))); }
  setPrompt(t: string | null) { this.prompt.hidden = !t; if (t) this.text(this.prompt.lastElementChild!, 'p', t); }
  setChase(a: string | null, b = '') { this.chase.hidden = !a; if (a) { this.text(this.chase.children[0], 'c', a); this.text(this.chase.children[1], 'c2', b); } }
  float(t: string, bad = false) { const f = el('div', 'float' + (bad ? ' neg' : '')); f.textContent = t; setTimeout(() => f.remove(), 1700); }
  toast(t: string, sec = 3.4) { this.toastEl?.remove(); const me = (this.toastEl = el('div', 'toast')); me.textContent = t; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => me.remove(), sec * 1000); }
  quiet() { this.toastEl?.remove(); document.querySelectorAll('.float').forEach((f) => f.remove()); }
  fade(text: string, mid: () => void, hold = 900) { this.fadeEl.firstElementChild!.textContent = text; this.fadeEl.classList.add('on'); setTimeout(() => { mid(); setTimeout(() => this.fadeEl.classList.remove('on'), hold); }, 500); }

  /** Globo de diálogo pegado a alguien del mundo. */
  say(text: string, at: () => THREE.Vector3, sec: number, cls = '') { if (this.bubbles.length > 3) this.bubbles.shift()!.e.remove(); const e = el('div', 'say ' + cls); e.textContent = text; const b = { e, at, t: sec }; this.bubbles.push(b); return b; }
  hush() { this.bubbles.forEach((b) => b.e.remove()); this.bubbles = []; }
  updateBubbles(dt: number, cam: THREE.Camera) {
    this.bubbles = this.bubbles.filter((b) => {
      b.t -= dt; if (b.t <= 0) { b.e.remove(); return false; }
      const p = b.at().project(cam), off = p.z > 1 || Math.abs(p.x) > 1.15, half = Math.min(150, innerWidth * 0.36); b.e.style.visibility = off ? 'hidden' : '';
      b.e.style.left = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * innerWidth, half + 8, innerWidth - half - 8) + 'px'; b.e.style.top = Math.max(96, (-p.y * 0.5 + 0.5) * innerHeight) + 'px'; return true;
    });
  }

  /** Dibuja una vez el plano del barrio; 2 px por metro. */
  bakeMap(boxes: Box[], bumps: { x: number; z: number; ns: boolean }[]) {
    const c = this.base; c.width = c.height = 600; const g = c.getContext('2d')!, X = (v: number) => (v + 150) * 2;
    g.fillStyle = '#241a30'; g.fillRect(0, 0, 600, 600); g.fillStyle = '#1d4e78'; g.fillRect(0, 0, X(-113), 600);
    g.fillStyle = '#5a4b70'; g.fillRect(X(-EDGE), X(-EDGE), EDGE * 4, EDGE * 4);
    for (const cx of [-64, 0, 64]) for (const cz of [-64, 0, 64]) { g.fillStyle = cx === 0 && cz === 0 ? '#2f5b3f' : '#33263f'; g.fillRect(X(cx - 26), X(cz - 26), 104, 104); }
    g.strokeStyle = '#8b7aa3'; g.lineWidth = 1; g.setLineDash([5, 5]); for (const r of ROADS) { g.beginPath(); g.moveTo(X(r), X(-96)); g.lineTo(X(r), X(96)); g.moveTo(X(-96), X(r)); g.lineTo(X(96), X(r)); g.stroke(); }
    for (const b of boxes) if (b.y1 > 2.6 && b.y0 < 1 && b.x1 - b.x0 > 5 && b.z1 - b.z0 > 5 && b.x1 - b.x0 < 60 && b.z1 - b.z0 < 60) { g.fillStyle = '#48375a'; g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * 2, (b.z1 - b.z0) * 2); }
    g.fillStyle = '#ffd23f'; for (const b of bumps) g.fillRect(X(b.x) - (b.ns ? 11 : 2), X(b.z) - (b.ns ? 2 : 11), b.ns ? 22 : 4, b.ns ? 4 : 22);
  }
  drawMap(px: number, pz: number, yaw: number, path: [number, number][], marks: { x: number; z: number; c: string }[], icons: { x: number; z: number; c: string; t: string; near?: boolean }[]) {
    const g = this.map.getContext('2d')!, S = 352, z = 1.75, P = (v: number) => (v + 150) * 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#241a30'; g.fillRect(0, 0, S, S); g.save();
    g.translate(S / 2, S / 2 + 34); g.rotate(yaw + Math.PI); g.scale(z, z); g.translate(-P(px), -P(pz)); g.drawImage(this.base, 0, 0);
    if (path.length > 1) { g.strokeStyle = '#d6ff3f'; g.lineWidth = HALF; g.lineJoin = g.lineCap = 'round'; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(P(x), P(y)) : g.moveTo(P(x), P(y)))); g.stroke(); }
    for (const m of marks) { g.fillStyle = m.c; g.beginPath(); g.arc(P(m.x), P(m.z), 4, 0, 7); g.fill(); }
    g.restore();
    for (const k of icons) {
      const a = yaw + Math.PI, dx = (k.x - px) * 2 * z, dy = (k.z - pz) * 2 * z; let sx = dx * Math.cos(a) - dy * Math.sin(a), sy = dx * Math.sin(a) + dy * Math.cos(a) + 34; const q = Math.hypot(sx, sy); if (q > 150) { if (k.near) continue; sx *= 150 / q; sy *= 150 / q; }
      g.fillStyle = k.c; g.beginPath(); g.arc(S / 2 + sx, S / 2 + sy, 21, 0, 7); g.fill(); g.strokeStyle = '#17101f'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#17101f'; g.font = '900 24px Nunito,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k.t, S / 2 + sx, S / 2 + sy + 1);
    }
    g.translate(S / 2, S / 2 + 34); g.fillStyle = '#fff'; g.strokeStyle = '#17101f'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -19); g.lineTo(13, 14); g.lineTo(0, 6); g.lineTo(-13, 14); g.closePath(); g.fill(); g.stroke();
  }
}
