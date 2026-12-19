// Historia por capítulos: de no tener nada a millonario.
// Cada capítulo tiene 3 metas que siempre se ven en pantalla y un premio.

import { DECO, FURNITURE, JOB_BY_ID, STOCK_BY_ID } from './data';
import type { GameState, T } from './types';

export interface Goal {
  text: T;
  /** Progreso actual y meta. */
  progress: (s: GameState, worth: number) => [number, number];
}

export interface Chapter {
  title: T;
  story: T;
  goals: Goal[];
  rewardCash: number;
  rewardText: T;
  /** Lo que se desbloquea o regala al completarlo. */
  reward?: (s: GameState) => void;
}

const pay = (s: GameState) => JOB_BY_ID[s.jobId]?.pay ?? 0;
const shares = (s: GameState) => Object.values(s.holdings).reduce((t, h) => t + h.shares, 0);
const groupsHeld = (s: GameState) => {
  const g = new Set<string>();
  for (const id of Object.keys(s.holdings)) {
    const d = STOCK_BY_ID[id];
    g.add(d.kind === 'crypto' ? 'crypto' : d.kind === 'commodity' ? 'commodity' : d.risk >= 3 ? 'risky' : 'safe');
  }
  return g.size;
};
const HOUSING_RANK: Record<string, number> = { parents: 0, room: 1, apartment: 2, house: 3 };
const home = (s: GameState) => HOUSING_RANK[s.expenses.housing] ?? 0;

export const CHAPTERS: Chapter[] = [
  {
    title: { es: 'Primeros pasos', en: 'First steps' },
    story: { es: 'No tienes nada. Toca trabajar duro y aprender cómo funciona el dinero.', en: 'You have nothing. Time to work hard and learn how money works.' },
    goals: [
      { text: { es: 'Trabaja 3 turnos', en: 'Work 3 shifts' }, progress: (s) => [s.shifts, 3] },
      { text: { es: 'Junta $50', en: 'Save up $50' }, progress: (s) => [Math.floor(s.cash + s.savings), 50] },
      { text: { es: 'Termina el curso Finanzas básicas', en: 'Finish the Money basics course' }, progress: (s) => [s.courses.includes('finance') ? 1 : 0, 1] },
    ],
    rewardCash: 30,
    rewardText: { es: '$30 y una lámpara de regalo', en: '$30 and a free lamp' },
    reward: (s) => { if (!s.deco.includes('lamp') && DECO.some((d) => d.id === 'lamp')) s.deco.push('lamp'); },
  },
  {
    title: { es: 'Independízate', en: 'Go independent' },
    story: { es: 'Ya sabes lo básico. Ahora consigue tu propio espacio y algo de ahorro.', en: 'You know the basics. Now get your own place and some savings.' },
    goals: [
      { text: { es: 'Cómprate una bici', en: 'Buy a bike' }, progress: (s) => [s.owned.includes('bike') ? 1 : 0, 1] },
      { text: { es: 'Ten $150 en el banco', en: 'Have $150 in the bank' }, progress: (s) => [Math.floor(s.savings), 150] },
      { text: { es: 'Compra tu propio cuarto', en: 'Buy your own room' }, progress: (s) => [Math.min(1, home(s)), 1] },
    ],
    rewardCash: 80,
    rewardText: { es: '$80 y +3 contactos', en: '$80 and +3 contacts' },
    reward: (s) => { s.contacts += 3; },
  },
  {
    title: { es: 'Primer inversor', en: 'First investor' },
    story: { es: 'Tu dinero también puede trabajar. Prueba la bolsa con cuidado.', en: 'Your money can work too. Try the stock market carefully.' },
    goals: [
      { text: { es: 'Ten 5 acciones o más', en: 'Own 5 or more shares' }, progress: (s) => [shares(s), 5] },
      { text: { es: 'Gana $50 vendiendo acciones', en: 'Make $50 selling shares' }, progress: (s) => [Math.max(0, Math.floor(s.stats.profit)), 50] },
      { text: { es: 'Trabaja de repartidor en bici o algo mejor', en: 'Work as a bike courier or better' }, progress: (s) => [pay(s) >= 180 ? 1 : 0, 1] },
    ],
    rewardCash: 150,
    rewardText: { es: '$150 y se abren las acciones de riesgo', en: '$150 and risky stocks unlock' },
    reward: (s) => { if (!s.unlocked.includes('risky')) s.unlocked.push('risky'); },
  },
  {
    title: { es: 'Mejor trabajo', en: 'Better job' },
    story: { es: 'Con estudio y contactos se abren puertas. Sube de puesto.', en: 'Study and contacts open doors. Move up.' },
    goals: [
      { text: { es: 'Consigue trabajo de cajero o algo mejor', en: 'Get a cashier job or better' }, progress: (s) => [pay(s) >= 250 ? 1 : 0, 1] },
      { text: { es: 'Llega a 10 contactos', en: 'Reach 10 contacts' }, progress: (s) => [s.contacts, 10] },
      { text: { es: 'Termina 2 cursos', en: 'Finish 2 courses' }, progress: (s) => [s.courses.length, 2] },
    ],
    rewardCash: 300,
    rewardText: { es: '$300 y un escritorio mejor de regalo', en: '$300 and a better desk for free' },
    reward: (s) => { if (FURNITURE.desk.levels[s.furniture.desk + 1]) s.furniture.desk++; },
  },
  {
    title: { es: 'Pequeño inversor', en: 'Small investor' },
    story: { es: 'Ya no vives al día. Haz crecer tu patrimonio y vive mejor.', en: 'No longer living day to day. Grow your net worth and live better.' },
    goals: [
      { text: { es: 'Patrimonio de $5.000', en: '$5,000 net worth' }, progress: (_s, w) => [Math.floor(w), 5000] },
      { text: { es: 'Mejora todos tus muebles', en: 'Upgrade all your furniture' }, progress: (s) => [Object.values(s.furniture).filter((l) => l >= 1).length, 4] },
      { text: { es: 'Compra un departamento', en: 'Buy an apartment' }, progress: (s) => [Math.min(2, home(s)), 2] },
    ],
    rewardCash: 500,
    rewardText: { es: '$500 y se abren oro y materias primas', en: '$500 and gold & commodities unlock' },
    reward: (s) => { if (!s.unlocked.includes('commodity')) s.unlocked.push('commodity'); },
  },
  {
    title: { es: 'Inversor serio', en: 'Serious investor' },
    story: { es: 'Diversifica: no pongas todos los huevos en la misma canasta.', en: "Diversify: don't put all your eggs in one basket." },
    goals: [
      { text: { es: 'Patrimonio de $25.000', en: '$25,000 net worth' }, progress: (_s, w) => [Math.floor(w), 25000] },
      { text: { es: 'Cobra $100 en dividendos', en: 'Collect $100 in dividends' }, progress: (s) => [Math.floor(s.stats.dividends), 100] },
      { text: { es: 'Invierte en 3 tipos distintos', en: 'Invest in 3 different types' }, progress: (s) => [groupsHeld(s), 3] },
    ],
    rewardCash: 1500,
    rewardText: { es: '$1.500 y el curso Cripto 101 gratis', en: '$1,500 and a free Crypto 101 course' },
    reward: (s) => { if (!s.courses.includes('crypto')) s.courses.push('crypto'); },
  },
  {
    title: { es: 'El lobo despierta', en: 'The wolf awakens' },
    story: { es: 'Ya no eres un novato. Demuestra que puedes subir rápido.', en: 'You are no rookie anymore. Show you can climb fast.' },
    goals: [
      { text: { es: 'Llega al nivel 8', en: 'Reach level 8' }, progress: (s) => [s.level, 8] },
      { text: { es: 'Asciende a Senior en tu trabajo', en: 'Get promoted to Senior' }, progress: (s) => [s.jobRank ?? 0, 2] },
      { text: { es: 'Ten 30 contactos', en: 'Have 30 contacts' }, progress: (s) => [s.contacts, 30] },
    ],
    rewardCash: 3000,
    rewardText: { es: '$3.000 y un gato de regalo', en: '$3,000 and a free cat' },
    reward: (s) => { if (!s.owned.includes('cat')) s.owned.push('cat'); },
  },
  {
    title: { es: 'La gran casa', en: 'The big house' },
    story: { es: 'Tu esfuerzo se nota. Vive como siempre soñaste.', en: 'Your effort shows. Live like you always dreamed.' },
    goals: [
      { text: { es: 'Patrimonio de $100.000', en: '$100,000 net worth' }, progress: (_s, w) => [Math.floor(w), 100000] },
      { text: { es: 'Compra la casa grande', en: 'Buy the big house' }, progress: (s) => [home(s), 3] },
      { text: { es: 'Consigue trabajo de asistente o algo mejor', en: 'Get an assistant job or better' }, progress: (s) => [pay(s) >= 450 ? 1 : 0, 1] },
    ],
    rewardCash: 5000,
    rewardText: { es: '$5.000', en: '$5,000' },
  },
  {
    title: { es: 'Vida de lujo', en: 'Luxury life' },
    story: { es: 'Todos hablan de ti. Es hora de vivir como un verdadero lobo.', en: 'Everyone talks about you. Time to live like a true wolf.' },
    goals: [
      { text: { es: 'Patrimonio de $400.000', en: '$400,000 net worth' }, progress: (_s, w) => [Math.floor(w), 400000] },
      { text: { es: 'Compra 2 lujos', en: 'Buy 2 luxuries' }, progress: (s) => [s.luxury.length, 2] },
      { text: { es: 'Llega a 15 de fama', en: 'Reach 15 fame' }, progress: (s) => [Math.floor(s.fame), 15] },
    ],
    rewardCash: 20000,
    rewardText: { es: '$20.000', en: '$20,000' },
  },
  {
    title: { es: 'Millonario', en: 'Millionaire' },
    story: { es: 'El último paso: tu primer millón.', en: 'The final step: your first million.' },
    goals: [
      { text: { es: 'Patrimonio de $1.000.000', en: '$1,000,000 net worth' }, progress: (_s, w) => [Math.floor(w), 1_000_000] },
      { text: { es: 'Sin deudas', en: 'No debt' }, progress: (s) => [s.debt <= 0 ? 1 : 0, 1] },
      { text: { es: 'Salud sobre 50', en: 'Health above 50' }, progress: (s) => [s.needs.health > 50 ? 1 : 0, 1] },
    ],
    rewardCash: 0,
    rewardText: { es: '¡Ganaste el juego!', en: 'You won the game!' },
  },
];

export function goalDone(g: Goal, s: GameState, worth: number): boolean {
  const [a, b] = g.progress(s, worth);
  return a >= b;
}
