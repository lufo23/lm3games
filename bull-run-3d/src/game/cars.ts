// Autos en venta, mejoras y precios. Un auto da ventajas, pero pierde valor: no es una inversión.
import type { CarType } from '../actors/car';

export interface CarModel { type: CarType; name: string; price: number; max: number; acc: number; grip: number; why: string }
export const CARS: CarModel[] = [
  { type: 'hatch', name: 'Tu auto viejo', price: 0, max: 18, acc: 8.2, grip: 7.5, why: 'Con maletas y todo, siempre llega.' },
  { type: 'sedan', name: 'Sedán Brisa', price: 700, max: 21.5, acc: 9.6, grip: 8.5, why: 'Más rápido y estable en las curvas.' },
  { type: 'suv', name: 'Camioneta Cóndor', price: 1500, max: 20.5, acc: 9.4, grip: 8.8, why: 'Maletera grande: los repartos pagan 30% más.' },
  { type: 'sport', name: 'Voltio Rayo', price: 4200, max: 26, acc: 13, grip: 10.5, why: 'El más rápido. Para ganar el oro en la carrera.' },
];
export const modelOf = (t: CarType) => CARS.find((c) => c.type === t)!;
export const RESALE = 0.6;
export const PAINTS = ['#c9604a', '#f4f4f0', '#23303a', '#2f6fb0', '#ffcf4a', '#3aa676', '#8d5bc1'];
export const PAINT_PRICE = 40;
export const UPGRADES = { motor: { name: 'Motor', note: 'Acelera más y corre más', cost: [150, 350, 700] }, tires: { name: 'Llantas y frenos', note: 'Agarra y frena mejor', cost: [100, 250, 500] } } as const;

export interface MyCar { type: CarType; color: string; motor: number; tires: number }
export const firstCar = (): MyCar => ({ type: 'hatch', color: PAINTS[0], motor: 0, tires: 0 });
export function stats(c: MyCar) { const m = modelOf(c.type); return { max: m.max * (1 + c.motor * 0.06), acc: m.acc * (1 + c.motor * 0.1), grip: m.grip * (1 + c.tires * 0.13), stop: 19 * (1 + c.tires * 0.1) }; }
/** Lo que te dan por tu auto actual. */
export const tradeIn = (c: MyCar) => Math.round(modelOf(c.type).price * RESALE);
