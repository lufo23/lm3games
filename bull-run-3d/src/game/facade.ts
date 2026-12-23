// Catálogo de la fachada y estilo final de la casa.
import type { HouseStyle } from '../world/house';

export interface Opt { id: string; name: string; price: number; color?: string }
export interface Cat { id: 'wall' | 'roof' | 'door' | 'garden' | 'fence' | 'floor2' | 'pool'; name: string; opts: Opt[] }

export const CATS: Cat[] = [
  { id: 'wall', name: 'Paredes', opts: [
    { id: 'vieja', name: 'Pintura vieja', price: 0, color: '#cdbf9f' }, { id: 'blanco', name: 'Blanco', price: 60, color: '#fbf7ee' }, { id: 'terracota', name: 'Terracota', price: 60, color: '#e08562' },
    { id: 'azul', name: 'Azul mar', price: 60, color: '#6fb3d2' }, { id: 'mostaza', name: 'Mostaza', price: 60, color: '#f2bd4e' }, { id: 'verde', name: 'Verde menta', price: 60, color: '#94cfae' }, { id: 'grafito', name: 'Grafito moderno', price: 120, color: '#4b535c' }] },
  { id: 'garden', name: 'Jardín', opts: [{ id: 'seco', name: 'Pasto seco', price: 0 }, { id: 'flores', name: 'Césped y flores', price: 90 }, { id: 'palmeras', name: 'Palmeras, luces y fuente', price: 220 }] },
  { id: 'door', name: 'Puerta', opts: [{ id: 'vieja', name: 'Madera vieja', price: 0, color: '#7d5b3d' }, { id: 'roja', name: 'Roja', price: 25, color: '#d8433a' }, { id: 'turquesa', name: 'Turquesa', price: 25, color: '#1f9d99' }, { id: 'negra', name: 'Negra elegante', price: 45, color: '#23272c' }] },
  { id: 'roof', name: 'Techo', opts: [{ id: 'viejo', name: 'Tejas gastadas', price: 0, color: '#8a6f60' }, { id: 'rojo', name: 'Teja roja', price: 120, color: '#c4512f' }, { id: 'pizarra', name: 'Pizarra gris', price: 150, color: '#4a5866' }, { id: 'verde', name: 'Teja verde', price: 150, color: '#3f7d62' }] },
  { id: 'fence', name: 'Cerco', opts: [{ id: 'no', name: 'Sin cerco', price: 0 }, { id: 'madera', name: 'Madera blanca', price: 80 }, { id: 'muro', name: 'Muro moderno con luces', price: 260 }] },
  { id: 'floor2', name: 'Segundo piso', opts: [{ id: 'no', name: 'Un piso', price: 0 }, { id: 'si', name: 'Segundo piso y terraza', price: 650 }] },
  { id: 'pool', name: 'Piscina', opts: [{ id: 'no', name: 'Sin piscina', price: 0 }, { id: 'si', name: 'Piscina LM3 Pool', price: 900 }] },
];

export type Facade = Record<Cat['id'], string>;
export const START: Facade = { wall: 'vieja', garden: 'seco', door: 'vieja', roof: 'viejo', fence: 'no', floor2: 'no', pool: 'no' };

export function styleOf(f: Facade): HouseStyle {
  const col = (c: Cat['id']) => CATS.find((k) => k.id === c)!.opts.find((o) => o.id === f[c])!.color!;
  const old = f.wall === 'vieja';
  return { wall: col('wall'), roof: col('roof'), door: col('door'), trim: old ? '#d9d0bd' : f.wall === 'blanco' ? '#5c6f78' : '#fffaf0', old, garden: f.garden as HouseStyle['garden'], fence: f.fence as HouseStyle['fence'], floor2: f.floor2 === 'si', pool: f.pool === 'si' };
}
