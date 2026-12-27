// Progreso: cada entrega suma 1 punto y cada reto cumplido 2. Al subir de nivel se abren zonas de trabajo y motos.
import type { District } from '../world/grid';
import type { Save } from './state';

export interface Nivel { name: string; pts: number; zona?: string; dist: District[]; /** Cuánto más pagan ahí. */ extra: number; moto?: number }
export const NIVELES: Nivel[] = [
  { name: 'Recién llegado', pts: 0, zona: 'Miraflores, San Isidro, Surquillo y Barranco', dist: ['Miraflores', 'San Isidro', 'Surquillo', 'Barranco'], extra: 0 },
  { name: 'Ya se ubica', pts: 7, zona: 'Centro de Lima, Lince y Villa El Salvador', dist: ['Centro de Lima', 'Lince', 'Villa El Salvador'], extra: 0.1, moto: 1 },
  { name: 'Causa conocido', pts: 20, zona: 'Gamarra y La Victoria', dist: ['Gamarra', 'La Victoria'], extra: 0.18, moto: 3 },
  { name: 'Rey de la pista', pts: 38, zona: 'Rímac y San Juan de Lurigancho', dist: ['Rímac', 'San Juan de Lurigancho'], extra: 0.26, moto: 2 },
  { name: 'Leyenda de Lima', pts: 60, dist: [], extra: 0, moto: 4 },
];
export const puntos = (s: Save) => s.orders + s.rec.retos * 2;
/** De 0 a 4. */
export const nivelDe = (s: Save) => NIVELES.reduce((k, q, i) => (puntos(s) >= q.pts ? i : k), 0);
export const zonaDe = (d: District) => NIVELES.findIndex((q) => q.dist.includes(d));
/** Nivel que pide cada moto; 0 = desde el inicio. */
export const nivelMoto = (m: number) => Math.max(0, NIVELES.findIndex((q) => q.moto === m));
