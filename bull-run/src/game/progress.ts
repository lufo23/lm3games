import type { GameState, T } from './types';
import { DECO } from './data';
import { CLOTHES } from './clothes';

/** Experiencia que pide cada nivel para pasar al siguiente. */
export function xpNeeded(level: number): number {
  return Math.round(60 * Math.pow(level, 1.35));
}

/** Bono de sueldo por nivel: +1% por cada nivel desde el 2 (máximo +30%). */
export function levelPayBonus(level: number): number {
  return Math.min(0.3, Math.max(0, level - 1) * 0.01);
}

/** Premio en efectivo al llegar a un nivel. */
export function levelCash(level: number): number {
  return 10 + level * 10;
}

export interface LevelUp { level: number; cash: number; gold: boolean; case: boolean }

/** Suma experiencia; si sube de nivel da el premio y lo deja anotado para la celebración. */
export function addXp(s: GameState, amount: number) {
  if (s.gameOver || amount <= 0) return;
  s.xp += Math.round(amount);
  while (s.xp >= xpNeeded(s.level)) {
    s.xp -= xpNeeded(s.level);
    s.level++;
    const cash = levelCash(s.level);
    s.cash += cash;
    const gold = s.level % 10 === 0;
    const kase = !gold && s.level % 3 === 0;
    if (gold) s.cases.gold++;
    else if (kase) s.cases.normal++;
    s.levelUps.push({ level: s.level, cash, gold, case: kase });
  }
}

export type CaseReward =
  | { kind: 'cash'; amount: number }
  | { kind: 'cloth'; id: string; name: T }
  | { kind: 'deco'; id: string; name: T }
  | { kind: 'xp'; amount: number };

/** Abre un maletín. Los dorados dan premios más grandes. */
export function openCase(s: GameState, gold: boolean, rnd: () => number): CaseReward | null {
  if (gold ? s.cases.gold <= 0 : s.cases.normal <= 0) return null;
  if (gold) s.cases.gold--;
  else s.cases.normal--;
  const r = rnd();
  const maxPrice = gold ? Infinity : 160;
  const clothes = CLOTHES.filter((c) => !s.wardrobe.includes(c.id) && c.price > 0 && c.price <= maxPrice);
  const decos = DECO.filter((d) => !s.deco.includes(d.id) && d.price <= maxPrice);
  let reward: CaseReward;
  if (r < 0.3 && clothes.length) {
    const c = clothes[Math.floor(rnd() * clothes.length)];
    s.wardrobe.push(c.id);
    reward = { kind: 'cloth', id: c.id, name: c.name };
  } else if (r < 0.45 && decos.length) {
    const d = decos[Math.floor(rnd() * decos.length)];
    s.deco.push(d.id);
    reward = { kind: 'deco', id: d.id, name: d.name };
  } else if (r < 0.6) {
    const amount = gold ? 250 : 40 + Math.floor(rnd() * 3) * 20;
    reward = { kind: 'xp', amount };
    addXp(s, amount);
  } else {
    const base = gold ? 300 + s.level * 40 : 25 + s.level * 6;
    const amount = Math.round(base * (0.7 + rnd() * 0.9));
    s.cash += amount;
    reward = { kind: 'cash', amount };
  }
  s.stats.casesOpened++;
  return reward;
}

/** Cómo se ve la vista de la ventana según tu patrimonio (0 = muro de ladrillo ... 4 = mar con yate). */
export function viewTier(worth: number): number {
  if (worth >= 100_000) return 4;
  if (worth >= 10_000) return 3;
  if (worth >= 2_000) return 2;
  if (worth >= 400) return 1;
  return 0;
}

export const VIEW_NAMES: T[] = [
  { es: 'el muro del vecino', en: "the neighbor's wall" },
  { es: 'las casas del barrio', en: 'the neighborhood houses' },
  { es: 'los edificios de la ciudad', en: 'the city buildings' },
  { es: 'los rascacielos del centro', en: 'the downtown skyscrapers' },
  { es: 'el mar con tu yate', en: 'the sea and your yacht' },
];

/** Recompensa de la racha diaria (día 1..7, luego se repite). */
export function streakReward(streak: number): { cash: number; gold: boolean; case: boolean } {
  const d = ((streak - 1) % 7) + 1;
  if (d === 7) return { cash: 50, gold: true, case: false };
  if (d === 4) return { cash: 20, gold: false, case: true };
  return { cash: [10, 15, 20, 0, 25, 30][d - 1], gold: false, case: false };
}
