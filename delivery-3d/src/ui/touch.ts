// Controles para celular: zona de giro a la izquierda, pedales y acciones a la derecha.
import { el } from './hud';

export class Pads {
  steer = 0; gas = 0; trick = false;
  root = el('div', 'pads');
  private knob: HTMLElement; eat: HTMLButtonElement;

  constructor(on: { eat(): void; shout(): void; pause(): void }) {
    const s = el('div', 'steer', '<i></i>', this.root); this.knob = s.firstElementChild as HTMLElement; let id = -1;
    const move = (e: PointerEvent) => { const r = s.getBoundingClientRect(), k = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.5)); this.steer = Math.abs(k) < 0.1 ? 0 : -Math.sign(k) * Math.pow(Math.abs(k), 1.25); this.knob.style.transform = `translateX(${k * r.width * 0.34}px)`; };
    s.onpointerdown = (e) => { id = e.pointerId; s.setPointerCapture(id); move(e); }; s.onpointermove = (e) => { if (e.pointerId === id) move(e); };
    s.onpointerup = s.onpointercancel = (e) => { if (e.pointerId === id) { id = -1; this.steer = 0; this.knob.style.transform = ''; } };
    const hold = (cls: string, label: string, v: number) => { const b = el('button', cls, label, this.root); b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); this.gas = v; b.classList.add('on'); }; b.onpointerup = b.onpointercancel = () => { if (this.gas === v) this.gas = 0; b.classList.remove('on'); }; };
    hold('gas', 'Acelera', 1); hold('brake', 'Frena', -1);
    const t = el('button', 'truco', 'Truco', this.root); t.onpointerdown = (e) => { t.setPointerCapture(e.pointerId); this.trick = true; t.classList.add('on'); }; t.onpointerup = t.onpointercancel = () => { this.trick = false; t.classList.remove('on'); };
    const tap = (cls: string, label: string, fn: () => void) => { const b = el('button', cls, label, this.root); b.onpointerdown = (e) => { e.preventDefault(); fn(); }; return b; };
    this.eat = tap('act eat', 'Comer', on.eat); tap('act shout', 'Gritar', on.shout); tap('act pz', 'Celular', on.pause);
    this.root.oncontextmenu = (e) => e.preventDefault();
  }
  show(v: boolean) { this.root.hidden = !v; if (!v) { this.steer = this.gas = 0; this.trick = false; this.knob.style.transform = ''; this.root.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); } }
}
