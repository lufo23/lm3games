// Carrera y casa (v1.9): ascensos dentro de cada trabajo, entrevistas,
// cuentas fijas de la casa, mascota, consola, visitas y sets de ropa.

import { JOB_BY_ID } from './data';
import type { GameState, T } from './types';

type Res = { ok: true } | { ok: false; reason: T };
const ok: Res = { ok: true };

// ---------- Ascensos ----------

export const RANKS: T[] = [
  { es: 'Novato', en: 'Rookie' },
  { es: 'Junior', en: 'Junior' },
  { es: 'Senior', en: 'Senior' },
  { es: 'Experto', en: 'Expert' },
];
/** Puntos de desempeño para llegar a cada rango. */
export const RANK_NEED = [0, 40, 100, 180];
/** Aumento de sueldo de cada rango. */
export const RANK_BONUS = [0, 0.1, 0.2, 0.35];

/** Puntos que da un turno según cómo te fue (minijuego 0,6 a 1,5). */
export function shiftPoints(mult: number): number {
  return Math.max(2, Math.round((mult - 0.5) * 12));
}

export function rankBonus(s: GameState): number {
  return RANK_BONUS[s.jobRank ?? 0] ?? 0;
}

/** Suma desempeño al terminar un turno. Devuelve el rango nuevo si te ascendieron. */
export function addCareer(s: GameState, mult: number): number | null {
  s.jobScore = (s.jobScore ?? 0) + shiftPoints(mult);
  const r = s.jobRank ?? 0;
  if (r < RANKS.length - 1 && s.jobScore >= RANK_NEED[r + 1]) {
    s.jobRank = r + 1;
    return s.jobRank;
  }
  return null;
}

/** Progreso hacia el próximo ascenso (0 a 1). */
export function rankProgress(s: GameState): number {
  const r = s.jobRank ?? 0;
  if (r >= RANKS.length - 1) return 1;
  const a = RANK_NEED[r], b = RANK_NEED[r + 1];
  return Math.max(0, Math.min(1, ((s.jobScore ?? 0) - a) / (b - a)));
}

// ---------- Entrevista de trabajo ----------

export interface InterviewQ { q: T; a: T[]; good: number }

export const INTERVIEW: InterviewQ[] = [
  { q: { es: '¿Por qué quieres este trabajo?', en: 'Why do you want this job?' }, a: [
    { es: 'Quiero aprender y crecer aquí.', en: 'I want to learn and grow here.' },
    { es: 'Por la plata, obvio.', en: 'For the money, obviously.' },
    { es: 'Mi mamá me obligó.', en: 'My mom made me.' }], good: 0 },
  { q: { es: '¿Cuál es tu mayor defecto?', en: 'What is your biggest weakness?' }, a: [
    { es: 'Ninguno, soy perfecto.', en: 'None, I am perfect.' },
    { es: 'A veces me exijo mucho, pero lo estoy mejorando.', en: 'I push myself too hard sometimes, but I am working on it.' },
    { es: 'Llego tarde casi siempre.', en: 'I am almost always late.' }], good: 1 },
  { q: { es: 'Un cliente está muy molesto. ¿Qué haces?', en: 'A customer is very upset. What do you do?' }, a: [
    { es: 'Le grito más fuerte.', en: 'I yell louder.' },
    { es: 'Lo ignoro hasta que se vaya.', en: 'I ignore them until they leave.' },
    { es: 'Lo escucho con calma y busco una solución.', en: 'I listen calmly and find a solution.' }], good: 2 },
  { q: { es: '¿Dónde te ves en 5 años?', en: 'Where do you see yourself in 5 years?' }, a: [
    { es: 'Liderando un equipo en esta empresa.', en: 'Leading a team at this company.' },
    { es: 'En la playa, sin trabajar.', en: 'On the beach, not working.' },
    { es: 'No sé, no pienso en eso.', en: "I don't know, I don't think about it." }], good: 0 },
  { q: { es: 'Tu jefe te pide algo urgente a última hora.', en: 'Your boss asks for something urgent at the last minute.' }, a: [
    { es: 'Le digo que no es mi problema.', en: 'I tell them it is not my problem.' },
    { es: 'Lo hago y aviso si necesito ayuda.', en: 'I do it and say if I need help.' },
    { es: 'Finjo que no vi el mensaje.', en: 'I pretend I did not see the message.' }], good: 1 },
  { q: { es: '¿Cómo te preparaste para esta entrevista?', en: 'How did you prepare for this interview?' }, a: [
    { es: 'No me preparé.', en: 'I did not prepare.' },
    { es: 'Vi memes toda la noche.', en: 'I watched memes all night.' },
    { es: 'Investigué la empresa y practiqué respuestas.', en: 'I researched the company and practiced answers.' }], good: 2 },
  { q: { es: 'Un compañero comete un error grave.', en: 'A coworker makes a serious mistake.' }, a: [
    { es: 'Le ayudo a arreglarlo y aprendemos.', en: 'I help fix it and we learn.' },
    { es: 'Lo acuso con todos.', en: 'I tell on them to everyone.' },
    { es: 'Me río de él.', en: 'I laugh at them.' }], good: 0 },
  { q: { es: '¿Qué sueldo esperas?', en: 'What salary do you expect?' }, a: [
    { es: 'El triple de lo que ofrecen.', en: 'Triple what you offer.' },
    { es: 'Lo justo para el puesto, según mi experiencia.', en: 'A fair amount for the role, based on my experience.' },
    { es: 'Lo que sea, trabajo gratis.', en: 'Anything, I will work for free.' }], good: 1 },
];

/** Hace falta entrevista para pasar a un trabajo que paga más que el actual. */
export function needsInterview(s: GameState, id: string): boolean {
  const j = JOB_BY_ID[id], cur = JOB_BY_ID[s.jobId];
  return !!j && !!cur && id !== s.jobId && j.pay > cur.pay;
}

/** Puedes volver a intentar la entrevista al día siguiente si te fue mal. */
export function interviewBlocked(s: GameState, id: string): boolean {
  return (s.interviewBlock?.[id] ?? -1) >= Math.floor(s.day);
}

/** Resultado de la entrevista: con 3 de 4 respuestas buenas te contratan. */
export function interviewDone(s: GameState, id: string, good: number, total: number): boolean {
  const pass = good >= Math.ceil(total * 0.75);
  if (!pass) {
    s.interviewBlock = { ...(s.interviewBlock ?? {}), [id]: Math.floor(s.day) };
  }
  return pass;
}

/** Elige 4 preguntas distintas. */
export function pickQuestions(rnd: () => number, n = 4): InterviewQ[] {
  const list = INTERVIEW.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list.slice(0, n);
}

// ---------- Cuentas fijas de la casa ----------

export interface Bill { id: string; icon: string; name: T }

export const BILLS: Bill[] = [
  { id: 'power', icon: '💡', name: { es: 'Luz', en: 'Electricity' } },
  { id: 'water', icon: '🚿', name: { es: 'Agua', en: 'Water' } },
  { id: 'net', icon: '📶', name: { es: 'Internet', en: 'Internet' } },
  { id: 'phone', icon: '📱', name: { es: 'Celular', en: 'Phone plan' } },
];

/** Costo semanal base de cada cuenta según la casa (luz, agua, internet, celular). */
export const BILL_BY_HOME: Record<string, number[]> = {
  parents: [0, 0, 0, 6],
  room: [8, 4, 10, 6],
  apartment: [16, 8, 15, 8],
  house: [32, 15, 22, 10],
};

export function billsOf(s: GameState, mult: number): { bill: Bill; cost: number }[] {
  const base = BILL_BY_HOME[s.expenses.housing] ?? BILL_BY_HOME.parents;
  // Más aparatos en casa = más luz.
  const extra = (s.owned.includes('console') ? 3 : 0) + (s.furniture.desk >= 3 ? 2 : 0);
  return BILLS.map((bill, i) => ({ bill, cost: Math.round((base[i] + (i === 0 && base[0] ? extra : 0)) * mult) }));
}

export function billsTotal(s: GameState, mult: number): number {
  return billsOf(s, mult).reduce((t, b) => t + b.cost, 0);
}

// ---------- Mascota y consola ----------

export const HOME_ITEMS: { id: 'cat' | 'console'; icon: string; name: T; desc: T; price: number; weekly: number }[] = [
  { id: 'console', icon: '🎮', name: { es: 'Consola de videojuegos', en: 'Game console' }, desc: { es: 'Juega en el sofá: sube mucho el ánimo. Gasta un poco más de luz.', en: 'Play on the sofa: big mood boost. Uses a bit more power.' }, price: 400, weekly: 0 },
  { id: 'cat', icon: '🐱', name: { es: 'Gato', en: 'Cat' }, desc: { es: 'Pasea por tu casa. Jugar con él sube el ánimo y la salud. Comida: $10 por semana.', en: 'Roams your home. Playing with it raises mood and health. Food: $10 a week.' }, price: 250, weekly: 10 },
];

export function buyHomeItem(s: GameState, id: string, mult: number): Res {
  const it = HOME_ITEMS.find((x) => x.id === id);
  if (!it) return { ok: false, reason: { es: 'No existe.', en: 'Not found.' } };
  if (s.owned.includes(id)) return { ok: false, reason: { es: 'Ya lo tienes.', en: 'You already have it.' } };
  const price = Math.round(it.price * mult);
  if (s.cash < price) return { ok: false, reason: { es: 'No te alcanza el efectivo.', en: 'Not enough cash.' } };
  s.cash -= price;
  s.owned.push(id);
  return ok;
}

export function petUpkeep(s: GameState, mult: number): number {
  return s.owned.includes('cat') ? Math.round(10 * mult) : 0;
}

// ---------- Visitas ----------

export const VISITORS: { name: string; body: 'm' | 'f'; skin: number; hair: number; hairStyle: number; shirt: number; pants: number }[] = [
  { name: 'Diego', body: 'm', skin: 2, hair: 0, hairStyle: 1, shirt: 1, pants: 1 },
  { name: 'Vale', body: 'f', skin: 1, hair: 3, hairStyle: 4, shirt: 5, pants: 0 },
  { name: 'Mamá', body: 'f', skin: 0, hair: 1, hairStyle: 5, shirt: 4, pants: 3 },
];

/** Un amigo llega a tu casa por unas horas: sube el ánimo y los contactos. */
export function startVisit(s: GameState, who: number, hours: number) {
  s.visitor = { who, until: s.day + hours / 24 };
}

// ---------- Origen del personaje ----------

export const ORIGINS: { id: 'street' | 'student' | 'family'; icon: string; name: T; desc: T }[] = [
  { id: 'street', icon: '🚲', name: { es: 'Del barrio', en: 'Street smart' }, desc: { es: 'Empiezas con bici y de repartidor en bici. Más sueldo desde el día 1.', en: 'You start with a bike as a bike courier. Better pay from day 1.' } },
  { id: 'student', icon: '🎓', name: { es: 'Estudiante', en: 'Student' }, desc: { es: 'Ya tienes el curso Finanzas básicas, pero debes $200 del préstamo de estudios.', en: 'You already have Money basics, but owe $200 in student loans.' } },
  { id: 'family', icon: '🏪', name: { es: 'Hijo de comerciantes', en: 'Shopkeepers’ kid' }, desc: { es: 'Empiezas con $150 y 5 contactos, pero a pie.', en: 'You start with $150 and 5 contacts, but on foot.' } },
];

export function applyOrigin(s: GameState, id: string) {
  s.origin = (ORIGINS.find((o) => o.id === id)?.id ?? 'street');
  if (s.origin === 'street') {
    if (!s.owned.includes('bike')) s.owned.push('bike');
    s.expenses.transport = 'bike';
    s.jobId = 'courier_bike';
  } else if (s.origin === 'student') {
    if (!s.courses.includes('finance')) s.courses.push('finance');
    s.debt += 200;
  } else {
    s.cash += 150;
    s.contacts += 5;
  }
}
