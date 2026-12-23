// Interfaz: metas, dinero, minimapa, ventanas y mensajes.
import type { Box } from '../world/builder';
import { EDGE, HALF, ROADS } from '../world/city';

const ui = document.getElementById('ui')!;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent: HTMLElement = ui) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent.append(e); return e;
}
export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const clockText = (h: number) => { const m = Math.floor((h % 1) * 60 / 5) * 5, hh = Math.floor(h) % 24; return `${((hh + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${hh < 12 ? 'a. m.' : 'p. m.'}`; };

export class Hud {
  private goal = el('div', 'goal', '<b></b><span></span>');
  private money = el('div', 'money', '<div class="num"></div><p></p><p></p>');
  private speed = el('div', 'speed', '<div class="num"></div><span>km/h</span>');
  private prompt = el('div', 'prompt', '<kbd>E</kbd><span></span>');
  private help = el('div', 'help');
  private map = el('canvas', 'map');
  private fadeEl = el('div', 'fade', '<div class="num"></div>');
  private toastEl?: HTMLElement;
  private toastT = 0;
  private base = document.createElement('canvas');
  private shown = 0;
  private last: Record<string, string> = {};

  constructor() { this.map.width = this.map.height = 352; this.speed.hidden = this.prompt.hidden = true; }

  private text(e: Element, key: string, v: string) { if (this.last[key] !== v) { this.last[key] = v; e.textContent = v; } }

  visible(on: boolean) { for (const e of [this.goal, this.money, this.map, this.help]) e.hidden = !on; if (!on) this.speed.hidden = this.prompt.hidden = true; }
  setGoal(a: string, b: string) { this.text(this.goal.children[0], 'g', a); this.text(this.goal.children[1], 'g2', b); }
  setMoney(cash: number, inv: number, day: number, hour: number, dt: number) {
    const d = cash - this.shown; this.shown = Math.abs(d) < 1 ? cash : this.shown + d * Math.min(1, dt * 7);
    this.text(this.money.children[0], 'm', money(this.shown)); this.text(this.money.children[1], 'i', inv > 0.5 ? `Invertido ${money(inv)}` : ''); this.text(this.money.children[2], 'd', `Día ${day}, ${clockText(hour)}`);
  }
  setSpeed(v: number | null) { this.speed.hidden = v === null; if (v !== null) this.text(this.speed.children[0], 's', String(Math.round(v))); }
  setPrompt(t: string | null) { this.prompt.hidden = !t; if (t) this.text(this.prompt.children[1], 'p', t); }
  setHelp(drive: boolean) {
    const h = drive ? '<kbd>W</kbd> <kbd>S</kbd> acelera y frena<br><kbd>A</kbd> <kbd>D</kbd> gira<br><kbd>Espacio</kbd> derrapa<br><kbd>F</kbd> baja <kbd>H</kbd> bocina<br><kbd>R</kbd> reubica' : '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> camina<br><kbd>Shift</kbd> corre<br><kbd>Espacio</kbd> salta<br>Clic y mouse: cámara<br><kbd>Esc</kbd> pausa';
    if (this.last.h !== h) { this.last.h = h; this.help.innerHTML = h; }
  }
  float(n: number) { const f = el('div', 'float' + (n < 0 ? ' neg' : ''), (n > 0 ? '+' : '-') + money(Math.abs(n))); setTimeout(() => f.remove(), 1800); }
  toast(t: string, sec = 3.2) { this.toastEl?.remove(); this.toastEl = el('div', 'toast'); this.toastEl.textContent = t; clearTimeout(this.toastT); const me = this.toastEl; this.toastT = window.setTimeout(() => me.remove(), sec * 1000); }
  /** Pantalla a negro, hace el cambio y vuelve. */
  fade(text: string, mid: () => void, hold = 900) { this.fadeEl.firstElementChild!.textContent = text; this.fadeEl.classList.add('on'); setTimeout(() => { mid(); setTimeout(() => this.fadeEl.classList.remove('on'), hold); }, 600); }

  /** Dibuja una vez el plano del barrio; 2 px por metro. */
  bakeMap(boxes: Box[]) {
    const c = this.base; c.width = c.height = 600; const g = c.getContext('2d')!, X = (v: number) => (v + 150) * 2;
    g.fillStyle = '#7fbf5e'; g.fillRect(0, 0, 600, 600); g.fillStyle = '#49b4d8'; g.fillRect(0, 0, X(-139), 600); g.fillStyle = '#f0d9a4'; g.fillRect(X(-139), 0, 54, 600);
    g.fillStyle = '#e4dccb'; g.fillRect(X(-113), X(-107), 440, 428); g.fillStyle = '#4c525a'; g.fillRect(X(-EDGE), X(-EDGE), EDGE * 4, EDGE * 4);
    for (const cx of [-64, 0, 64]) for (const cz of [-64, 0, 64]) { g.fillStyle = cx === 0 && cz === 0 ? '#82c95f' : cx + cz < 0 && !(cx === 64) ? '#a9d488' : '#dcd3c2'; g.fillRect(X(cx - 26), X(cz - 26), 104, 104); }
    g.strokeStyle = '#e9c44f'; g.lineWidth = 1; g.setLineDash([5, 5]); for (const r of ROADS) { g.beginPath(); g.moveTo(X(r), X(-96)); g.lineTo(X(r), X(96)); g.moveTo(X(-96), X(r)); g.lineTo(X(96), X(r)); g.stroke(); }
    for (const b of boxes) if (b.y1 > 2.6 && b.y0 < 1 && (b.x1 - b.x0) > 5 && (b.z1 - b.z0) > 5 && b.x1 - b.x0 < 60 && b.z1 - b.z0 < 60) { g.fillStyle = b.y1 > 15 ? '#8d97a8' : '#c08a68'; g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * 2, (b.z1 - b.z0) * 2); }
  }
  /** yaw = hacia dónde mira la cámara: eso queda arriba. */
  drawMap(px: number, pz: number, yaw: number, head: number, path: [number, number][], marks: { x: number; z: number; c: string }[], home: [number, number], office: [number, number], alerts: [number, number][], spots: [number, number, string][]) {
    const g = this.map.getContext('2d')!, S = 352, z = 1.75, P = (v: number) => (v + 150) * 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7fbf5e'; g.fillRect(0, 0, S, S); g.save();
    g.translate(S / 2, S / 2 + 34); g.rotate(yaw + Math.PI); g.scale(z, z); g.translate(-P(px), -P(pz)); g.drawImage(this.base, 0, 0);
    if (path.length > 1) { g.strokeStyle = '#7df0b2'; g.lineWidth = HALF * 1.25; g.lineJoin = g.lineCap = 'round'; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(P(x), P(y)) : g.moveTo(P(x), P(y)))); g.stroke(); }
    for (const m of marks) { g.fillStyle = m.c; g.beginPath(); g.arc(P(m.x), P(m.z), 4.2, 0, 7); g.fill(); }
    g.restore();
    const icon = (x: number, zz: number, c: string, t: string, near = false) => {
      const a = yaw + Math.PI, dx = (x - px) * 2 * z, dy = (zz - pz) * 2 * z; let sx = dx * Math.cos(a) - dy * Math.sin(a), sy = dx * Math.sin(a) + dy * Math.cos(a) + 34; const q = Math.hypot(sx, sy); if (q > 150 && near) return; if (q > 150) { sx *= 150 / q; sy *= 150 / q; }
      g.fillStyle = c; g.beginPath(); g.arc(S / 2 + sx, S / 2 + sy, 20, 0, 7); g.fill(); g.strokeStyle = '#0b2621'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#0b2621'; g.font = '900 22px Nunito,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, S / 2 + sx, S / 2 + sy + 1);
    };
    for (const [x, y, t] of spots) icon(x, y, '#ffffff', t, true);
    for (const a of alerts) icon(a[0], a[1], '#ff8a5c', '!');
    icon(home[0], home[1], '#ffcf4a', 'C'); icon(office[0], office[1], '#7df0b2', 'T');
    g.translate(S / 2, S / 2 + 34); g.rotate(yaw + Math.PI - head + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#0b2621'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -19); g.lineTo(13, 14); g.lineTo(0, 6); g.lineTo(-13, 14); g.closePath(); g.fill(); g.stroke();
  }
}
