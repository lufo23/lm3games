// Combos de piruetas: suman puntos, multiplican y se cobran al volver a rodar tranquilo. Si te caes, se pierden.
export const POINTS = 160; // puntos por cada sol
const CAP = 12; // tope en soles por combo

export class Tricks {
  pts = 0; mult = 0; name = ''; best = 0; private wait = 0; private used = new Map<string, number>(); private live = ''; private held = 0;
  get on() { return this.mult > 0; }
  /** Lo que queda para encadenar, de 0 a 1. */
  get left() { return Math.max(0, this.wait / 2.4); }
  private value(name: string, n: number) { return n * Math.pow(0.72, Math.max(0, (this.used.get(name) ?? 1) - 1)); }
  private count(name: string) { this.used.set(name, (this.used.get(name) ?? 0) + 1); if (!this.mult || this.used.get(name)! < 3) this.mult = Math.min(6, this.mult + 1); this.name = name; }
  /** Pirueta de un solo golpe. */
  hit(name: string, n: number) { this.count(name); this.pts += this.value(name, n); this.wait = 2.4; }
  /** Pirueta que se sostiene: rate puntos por segundo. */
  hold(name: string, rate: number, dt: number) {
    if (this.live !== name) { this.live = name; this.held = 0; } const was = this.held; this.held += dt; if (was < 0.35 && this.held >= 0.35) this.count(name);
    if (this.held >= 0.35) { this.name = name; this.pts += this.value(name, (rate * dt) / (1 + this.held / 7)); this.wait = 2.4; }
  }
  /** Devuelve los soles ganados cuando el combo se cobra. */
  update(dt: number, busy: boolean): number {
    if (!busy) { this.live = ''; this.held = 0; } if (!this.on || busy) return 0; this.wait -= dt; if (this.wait > 0) return 0;
    const n = Math.min(CAP, Math.round((this.pts * this.mult) / POINTS * 10) / 10); this.reset(); return n;
  }
  reset() { this.pts = this.mult = this.wait = this.held = 0; this.live = this.name = ''; this.used.clear(); }
}
