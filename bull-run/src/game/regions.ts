// Dónde vives: cada continente tiene una economía distinta, con ventajas y desventajas.
// Las estrellas indican la dificultad, pero ningún continente es "malo": se juega distinto.

import type { T } from './types';

export type RegionId = 'na' | 'eu' | 'as' | 'sa' | 'af';

export interface Region {
  id: RegionId;
  icon: string;
  name: T;
  stars: 1 | 2 | 3;
  pros: T;
  cons: T;
  /** Multiplica los sueldos. */
  pay: number;
  /** Multiplica comida, gastos y alquiler. */
  price: number;
  /** Cuánto suben los precios cada semana (0.012 = 1,2%). */
  inflation: number;
  /** Cuánto suben los sueldos cada semana (menos que los precios). */
  payRaise: number;
  /** Crecimiento extra de la bolsa por año. */
  mu: number;
  /** Multiplica qué tanto se mueven los precios de la bolsa. */
  sigma: number;
  /** Multiplica la probabilidad de noticias grandes (crisis). */
  crisis: number;
  /** Multiplica el interés del banco. */
  bank: number;
  /** Multiplica la cuenta del hospital. */
  health: number;
  /** Multiplica la velocidad de estudio. */
  study: number;
}

export const REGIONS: Region[] = [
  {
    id: 'na', icon: '🗽', stars: 1,
    name: { es: 'Norteamérica', en: 'North America' },
    pros: { es: 'Sueldos altos y moneda estable.', en: 'High pay and a stable currency.' },
    cons: { es: 'Alquiler, comida y hospital más caros que en otros lados.', en: 'Rent, food and hospital cost more than elsewhere.' },
    pay: 1, price: 1, inflation: 0, payRaise: 0, mu: 0, sigma: 1, crisis: 1, bank: 1, health: 1, study: 1,
  },
  {
    id: 'eu', icon: '🏰', stars: 2,
    name: { es: 'Europa', en: 'Europe' },
    pros: { es: 'El banco paga el doble y el hospital es casi gratis.', en: 'The bank pays double and hospital is almost free.' },
    cons: { es: 'Sueldos más bajos.', en: 'Lower pay.' },
    pay: 0.85, price: 0.85, inflation: 0, payRaise: 0, mu: -0.01, sigma: 0.9, crisis: 0.9, bank: 2, health: 0.2, study: 1,
  },
  {
    id: 'as', icon: '🏯', stars: 2,
    name: { es: 'Asia', en: 'Asia' },
    pros: { es: 'La bolsa crece más rápido y la vida es más barata.', en: 'Stocks grow faster and life is cheaper.' },
    cons: { es: 'Estudiar cuesta más tiempo y los sueldos son menores.', en: 'Studying takes longer and pay is lower.' },
    pay: 0.82, price: 0.78, inflation: 0, payRaise: 0, mu: 0.05, sigma: 1.1, crisis: 1, bank: 1, health: 0.8, study: 0.85,
  },
  {
    id: 'sa', icon: '🦙', stars: 3,
    name: { es: 'Sudamérica', en: 'South America' },
    pros: { es: 'Vida barata y bolsa con buenas sorpresas.', en: 'Cheap living and a market with nice surprises.' },
    cons: { es: 'Inflación: los precios suben cada semana más rápido que tu sueldo.', en: 'Inflation: prices rise every week faster than your pay.' },
    pay: 0.7, price: 0.6, inflation: 0.012, payRaise: 0.006, mu: 0.03, sigma: 1.15, crisis: 1.2, bank: 1.5, health: 0.6, study: 1,
  },
  {
    id: 'af', icon: '🦁', stars: 3,
    name: { es: 'África', en: 'Africa' },
    pros: { es: 'Vida muy barata y la bolsa que más puede subir.', en: 'Very cheap living and the market that can rise the most.' },
    cons: { es: 'Sueldos bajos, más riesgo y más crisis en la bolsa.', en: 'Low pay, more risk and more market crises.' },
    pay: 0.65, price: 0.55, inflation: 0.005, payRaise: 0.003, mu: 0.08, sigma: 1.4, crisis: 1.6, bank: 1.2, health: 0.7, study: 1,
  },
];

export const REGION_BY_ID: Record<string, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function regionOf(id: string | undefined): Region {
  return REGION_BY_ID[id ?? 'na'] ?? REGIONS[0];
}
