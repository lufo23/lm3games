// Ropa: se compra en la PC (Tienda > Ropa) y cada prenda da un pequeño beneficio.

import type { T } from './types';

export type ClothSlot = 'top' | 'bottom' | 'shoes' | 'extra';

export type TopStyle = 'tee' | 'hoodie' | 'polo' | 'shirt' | 'blazer' | 'sport' | 'dress';
export type BottomStyle = 'jeans' | 'shorts' | 'skirt' | 'suit' | 'joggers';
export type ShoeStyle = 'sneakers' | 'running' | 'formal' | 'boots';
export type ExtraStyle = 'none' | 'glasses' | 'cap' | 'headphones' | 'watch';

export interface ClothEffect {
  /** Sube el sueldo de cada turno (0.05 = +5%). */
  pay?: number;
  /** El ánimo baja más lento (0.1 = 10% más lento). */
  fun?: number;
  /** La energía baja más lento. */
  energy?: number;
  /** Contactos extra en cada salida del finde. */
  social?: number;
  /** Estudias más rápido. */
  study?: number;
}

export interface Cloth {
  id: string;
  slot: ClothSlot;
  style: string;
  name: T;
  price: number;
  /** Color de la prenda. Sin color = usa el que elegiste al crear tu personaje. */
  color?: string;
  /** Color secundario (cuello, rayas, corbata...). */
  color2?: string;
  effect: ClothEffect;
}

export const CLOTHES: Cloth[] = [
  // Parte de arriba
  { id: 'tee', slot: 'top', style: 'tee', name: { es: 'Polo básico', en: 'Basic tee' }, price: 0, effect: {} },
  { id: 'hoodie', slot: 'top', style: 'hoodie', name: { es: 'Polera con capucha', en: 'Comfy hoodie' }, price: 45, color: '#64748b', color2: '#e2e8f0', effect: { fun: 0.1 } },
  { id: 'sport', slot: 'top', style: 'sport', name: { es: 'Bividí deportivo', en: 'Sport tank' }, price: 55, color: '#f97316', color2: '#fff7ed', effect: { energy: 0.1 } },
  { id: 'polo', slot: 'top', style: 'polo', name: { es: 'Polo con cuello', en: 'Polo shirt' }, price: 70, color: '#0ea5e9', color2: '#f8fafc', effect: { pay: 0.04 } },
  { id: 'dress', slot: 'top', style: 'dress', name: { es: 'Vestido elegante', en: 'Elegant dress' }, price: 160, color: '#be185d', color2: '#fbcfe8', effect: { social: 1, fun: 0.05 } },
  { id: 'shirt', slot: 'top', style: 'shirt', name: { es: 'Camisa y corbata', en: 'Shirt and tie' }, price: 140, color: '#f8fafc', color2: '#b91c1c', effect: { pay: 0.08 } },
  { id: 'blazer', slot: 'top', style: 'blazer', name: { es: 'Saco de ejecutivo', en: 'Executive blazer' }, price: 420, color: '#1e293b', color2: '#f8fafc', effect: { pay: 0.12, social: 1 } },
  // Parte de abajo
  { id: 'jeans', slot: 'bottom', style: 'jeans', name: { es: 'Jean básico', en: 'Basic jeans' }, price: 0, effect: {} },
  { id: 'shorts', slot: 'bottom', style: 'shorts', name: { es: 'Short', en: 'Shorts' }, price: 30, color: '#a16207', effect: { fun: 0.05 } },
  { id: 'skirt', slot: 'bottom', style: 'skirt', name: { es: 'Falda', en: 'Skirt' }, price: 40, color: '#7c3aed', effect: { fun: 0.05 } },
  { id: 'joggers', slot: 'bottom', style: 'joggers', name: { es: 'Buzo deportivo', en: 'Joggers' }, price: 45, color: '#334155', color2: '#f8fafc', effect: { energy: 0.05 } },
  { id: 'suit', slot: 'bottom', style: 'suit', name: { es: 'Pantalón de vestir', en: 'Dress pants' }, price: 90, color: '#1f2937', effect: { pay: 0.04 } },
  // Zapatos
  { id: 'sneakers', slot: 'shoes', style: 'sneakers', name: { es: 'Zapatillas viejas', en: 'Old sneakers' }, price: 0, color: '#334155', effect: {} },
  { id: 'running', slot: 'shoes', style: 'running', name: { es: 'Zapatillas para correr', en: 'Running shoes' }, price: 80, color: '#22c55e', color2: '#f8fafc', effect: { energy: 0.08 } },
  { id: 'boots', slot: 'shoes', style: 'boots', name: { es: 'Botines', en: 'Boots' }, price: 75, color: '#78350f', effect: { fun: 0.05 } },
  { id: 'formal', slot: 'shoes', style: 'formal', name: { es: 'Zapatos de vestir', en: 'Dress shoes' }, price: 110, color: '#111827', effect: { pay: 0.04 } },
  // Accesorios
  { id: 'none', slot: 'extra', style: 'none', name: { es: 'Nada', en: 'Nothing' }, price: 0, effect: {} },
  { id: 'cap', slot: 'extra', style: 'cap', name: { es: 'Gorra', en: 'Cap' }, price: 25, color: '#dc2626', effect: { fun: 0.04 } },
  { id: 'glasses', slot: 'extra', style: 'glasses', name: { es: 'Lentes', en: 'Glasses' }, price: 60, color: '#111827', effect: { study: 0.15 } },
  { id: 'headphones', slot: 'extra', style: 'headphones', name: { es: 'Audífonos', en: 'Headphones' }, price: 90, color: '#7c3aed', effect: { fun: 0.12 } },
  { id: 'watch', slot: 'extra', style: 'watch', name: { es: 'Reloj fino', en: 'Fancy watch' }, price: 300, color: '#f5b942', effect: { pay: 0.05, social: 1 } },
];

export const CLOTH_BY_ID: Record<string, Cloth> = Object.fromEntries(CLOTHES.map((c) => [c.id, c]));

export const CLOTH_SLOTS: { id: ClothSlot; name: T }[] = [
  { id: 'top', name: { es: 'Arriba', en: 'Top' } },
  { id: 'bottom', name: { es: 'Abajo', en: 'Bottom' } },
  { id: 'shoes', name: { es: 'Zapatos', en: 'Shoes' } },
  { id: 'extra', name: { es: 'Accesorio', en: 'Accessory' } },
];

export type Outfit = Record<ClothSlot, string>;

export const STARTER_OUTFIT: Outfit = { top: 'tee', bottom: 'jeans', shoes: 'sneakers', extra: 'none' };
export const STARTER_WARDROBE = ['tee', 'jeans', 'sneakers', 'none'];

// ---------- Sets de ropa ----------

export interface OutfitSet { id: string; name: T; pieces: string[]; bonus: { pay?: number; fun?: number; energy?: number; social?: number; study?: number } }

export const OUTFIT_SETS: OutfitSet[] = [
  { id: 'exec', name: { es: 'Lobo ejecutivo', en: 'Executive wolf' }, pieces: ['blazer', 'suit', 'formal', 'watch'], bonus: { pay: 0.08, social: 1 } },
  { id: 'office', name: { es: 'Oficinista', en: 'Office worker' }, pieces: ['shirt', 'suit', 'formal'], bonus: { pay: 0.05 } },
  { id: 'athlete', name: { es: 'Atleta', en: 'Athlete' }, pieces: ['sport', 'joggers', 'running'], bonus: { energy: 0.1 } },
  { id: 'chill', name: { es: 'Relajado', en: 'Chill' }, pieces: ['hoodie', 'shorts', 'boots', 'headphones'], bonus: { fun: 0.12 } },
  { id: 'nerd', name: { es: 'Estudioso', en: 'Bookworm' }, pieces: ['polo', 'jeans', 'glasses'], bonus: { study: 0.1 } },
];

export function activeSets(outfit: Record<string, string> | undefined): OutfitSet[] {
  if (!outfit) return [];
  const on = new Set(Object.values(outfit));
  return OUTFIT_SETS.filter((st) => st.pieces.every((p) => on.has(p)));
}

/** Suma los beneficios de la ropa puesta (y de los sets completos). */
export function outfitEffect(o: Outfit | undefined): Required<ClothEffect> {
  const out = { pay: 0, fun: 0, energy: 0, social: 0, study: 0 };
  if (!o) return out;
  for (const id of Object.values(o)) {
    const e = CLOTH_BY_ID[id]?.effect;
    if (!e) continue;
    out.pay += e.pay ?? 0;
    out.fun += e.fun ?? 0;
    out.energy += e.energy ?? 0;
    out.social += e.social ?? 0;
    out.study += e.study ?? 0;
  }
  for (const st of activeSets(o)) {
    out.pay += st.bonus.pay ?? 0;
    out.fun += st.bonus.fun ?? 0;
    out.energy += st.bonus.energy ?? 0;
    out.social += st.bonus.social ?? 0;
    out.study += st.bonus.study ?? 0;
  }
  return out;
}

/** Texto corto del beneficio de una prenda. */
export function effectText(e: ClothEffect): T {
  const es: string[] = [], en: string[] = [];
  if (e.pay) { es.push(`+${Math.round(e.pay * 100)}% sueldo`); en.push(`+${Math.round(e.pay * 100)}% pay`); }
  if (e.fun) { es.push(`ánimo baja ${Math.round(e.fun * 100)}% más lento`); en.push(`mood drops ${Math.round(e.fun * 100)}% slower`); }
  if (e.energy) { es.push(`energía baja ${Math.round(e.energy * 100)}% más lento`); en.push(`energy drops ${Math.round(e.energy * 100)}% slower`); }
  if (e.social) { es.push(`+${e.social} contacto en cada salida`); en.push(`+${e.social} contact per outing`); }
  if (e.study) { es.push(`estudias ${Math.round(e.study * 100)}% más rápido`); en.push(`study ${Math.round(e.study * 100)}% faster`); }
  return { es: es.join(' · ') || 'Sin beneficio', en: en.join(' · ') || 'No bonus' };
}
