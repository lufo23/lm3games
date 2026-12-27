// Combos de piruetas: cada una suma puntos, variar multiplica y se cobra al volver a rodar tranquilo. Si te caes, se pierden.
export const POINTS = 400; // puntos por cada sol
const CAP = 12, CHAIN = 2.9, MAX = 10; // tope en soles por combo, segundos para encadenar, multiplicador máximo

/** Catálogo que se ve en Pausa. how: [teclado, celular]. */
export const LIST: { id: string; how: [string, string] }[] = [
  { id: 'Brinco', how: ['Toca Espacio', 'Toca Truco'] },
  { id: 'Caballito', how: ['Mantén Espacio', 'Mantén Truco'] },
  { id: 'Culebrita', how: ['En caballito, A y D', 'En caballito, izquierda y derecha'] },
  { id: 'Bocado al vuelo', how: ['En caballito o saltando, come con C', 'En caballito o saltando, Comer'] },
  { id: 'Sin manos', how: ['En caballito o saltando, grita con H', 'En caballito o saltando, Gritar'] },
  { id: 'Invertido', how: ['Rodando, Espacio y S', 'Rodando, Truco y Frena'] },
  { id: 'Derrape', how: ['S y gira, o mantén Q', 'Frena y gira'] },
  { id: 'Superman', how: ['En el aire, mantén Espacio', 'En el aire, mantén Truco'] },
  { id: 'Vuelta completa', how: ['En el aire, Espacio y A o D', 'En el aire, Truco y gira'] },
  { id: 'Mortal', how: ['En el aire, Espacio y S', 'En el aire, Truco y Frena'] },
  { id: 'Enganche', how: ['Cae de un salto y sal en caballito', 'Cae de un salto y sal en caballito'] },
  { id: '¡Pegadito!', how: ['Pasa rozando un carro, rápido', 'Pasa rozando un carro, rápido'] },
  { id: 'Por encima', how: ['Salta sobre un carro', 'Salta sobre un carro'] },
  { id: 'Vuelo del cerro', how: ['Arriba del cerro, toma vuelo y salta la baranda', 'Arriba del cerro, toma vuelo y salta la baranda con Truco'] },
];
/** Rango del combo según los soles que vale. */
export const RANKS: [number, string][] = [[8, '¡Leyenda de Lima!'], [5, '¡Bestial!'], [2.5, '¡Bacán!'], [1, '¡Piola!']];
export const rank = (n: number) => RANKS.find(([v]) => n >= v)?.[1] ?? '';

export class Tricks {
  pts = 0; mult = 0; name = ''; private wait = 0; private used = new Map<string, number>(); private live = ''; private held = 0;
  /** Avisa cada pirueta contada, para la lista de descubiertas. */
  onTrick?: (name: string) => void;
  get on() { return this.mult > 0; }
  /** Lo que queda para encadenar, de 0 a 1. */
  get left() { return Math.max(0, this.wait / CHAIN); }
  get worth() { return Math.min(CAP, Math.round((this.pts * this.mult) / POINTS * 10) / 10); }
  private value(name: string, n: number) { return n * Math.pow(0.7, Math.max(0, (this.used.get(name) ?? 1) - 1)); }
  private count(name: string) { const n = (this.used.get(name) ?? 0) + 1; this.used.set(name, n); if (n < 3 || !this.mult) this.mult = Math.min(MAX, this.mult + 1); this.name = name; this.onTrick?.(name); }
  /** Pirueta de un solo golpe. */
  hit(name: string, n: number, show = name) { this.count(name); this.name = show; this.pts += this.value(name, n); this.wait = CHAIN; }
  /** Pirueta que se sostiene: rate puntos por segundo. */
  hold(name: string, rate: number, dt: number) {
    if (this.live !== name) { this.live = name; this.held = 0; } const was = this.held; this.held += dt; if (was < 0.35 && this.held >= 0.35) this.count(name);
    if (this.held >= 0.35) { this.pts += this.value(name, (rate * dt) / (1 + this.held / 6)); this.wait = CHAIN; }
  }
  /** Devuelve los soles ganados cuando el combo se cobra. */
  update(dt: number, busy: boolean): number {
    if (!busy) { this.live = ''; this.held = 0; } if (!this.on || busy) return 0; this.wait -= dt; if (this.wait > 0) return 0;
    const n = this.worth; this.reset(); return n;
  }
  reset() { this.pts = this.mult = this.wait = this.held = 0; this.live = this.name = ''; this.used.clear(); }
}
