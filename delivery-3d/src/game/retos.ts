// Retos del turno: tres por día, distintos, con premio al cumplirlos y un extra si salen los tres.
import { rng } from '../world/builder';

export type Hecho = 'entrega' | 'cinco' | 'intacto' | 'rojo' | 'perder' | 'mordida' | 'arepa' | 'pirueta' | 'variadas' | 'caballito' | 'pegadito' | 'aire' | 'combo' | 'barrio' | 'pique' | 'sincaer';
interface Tipo { id: Hecho; text: string; n: number; pay: number; /** Desde qué día puede salir. */ day?: number }
/** Uno de reparto, uno de piruetas y uno de calle. Con los días piden más. */
const TIPOS: Tipo[][] = [
  [{ id: 'cinco', text: 'Entrega {n} pedidos con 5 estrellas', n: 2, pay: 4 }, { id: 'entrega', text: 'Haz {n} entregas en el turno', n: 4, pay: 4 }, { id: 'intacto', text: 'Entrega {n} pedidos sin golpearlos', n: 2, pay: 5 }, { id: 'sincaer', text: 'Haz {n} entregas seguidas sin caerte', n: 3, pay: 5, day: 2 }],
  [{ id: 'variadas', text: 'Haz {n} piruetas distintas', n: 4, pay: 4 }, { id: 'caballito', text: 'Suma {n} segundos en caballito', n: 12, pay: 4 }, { id: 'combo', text: 'Cobra un combo de S/ {n} o más', n: 3, pay: 5 }, { id: 'aire', text: 'Haz {n} mortales o vueltas en el aire', n: 2, pay: 5, day: 2 }, { id: 'pirueta', text: 'Suma {n} piruetas en el turno', n: 15, pay: 4 }],
  [{ id: 'pegadito', text: 'Pasa rozando {n} carros', n: 4, pay: 4 }, { id: 'barrio', text: 'Pasa por {n} distritos', n: 4, pay: 3 }, { id: 'rojo', text: 'Cruza {n} semáforos en rojo', n: 4, pay: 4 }, { id: 'perder', text: 'Piérdele el rastro a un patrullero', n: 1, pay: 6, day: 2 }, { id: 'mordida', text: 'Muerde un pedido y que no se den cuenta', n: 1, pay: 4, day: 2 }, { id: 'arepa', text: 'Compra una arepa con turbo', n: 1, pay: 3, day: 2 }, { id: 'pique', text: 'Gana un pique en la Costa Verde', n: 1, pay: 6, day: 3 }],
];
export const PLENO = 5;
export interface Reto { id: Hecho; text: string; n: number; pay: number; done: number }

export function retosDe(day: number): Reto[] {
  const r = rng(day * 911 + 17); for (let i = 0; i < 4; i++) r();
  return TIPOS.map((l) => { const ok = l.filter((t) => day >= (t.day ?? 1)), t = ok[Math.floor(r() * ok.length)], n = t.n > 1 ? Math.round(t.n * (1 + Math.min(0.75, (day - 1) * 0.08))) : 1; return { id: t.id, n, pay: t.pay + Math.min(4, Math.floor((day - 1) / 3)), text: t.text.replace('{n}', String(n)), done: 0 }; });
}
/** Suma avance. set: el valor es total, no se acumula. Devuelve el reto si acaba de avanzar un paso entero. */
export function avanza(list: Reto[], id: Hecho, k: number, set: boolean): Reto | null {
  const q = list.find((t) => t.id === id && t.done < t.n); if (!q) return null; const was = Math.floor(q.done); q.done = Math.min(q.n, set ? Math.max(q.done, k) : q.done + k); return Math.floor(q.done) > was ? q : null;
}
