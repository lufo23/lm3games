// Vida (v2.0): chats con respuestas, historias de las salidas,
// historial de patrimonio y sala de trofeos.

import type { GameState, PhoneFrom, T } from './types';

// ---------- Chats con respuestas ----------

export interface ChatChoice {
  label: T;
  /** Lo que te contestan. */
  reply: T;
  fun?: number;
  contacts?: number;
  cash?: number;
  fame?: number;
  wellbeing?: number;
}

export interface Chat {
  id: string;
  from: PhoneFrom;
  text: T;
  choices: ChatChoice[];
  when?: (s: GameState) => boolean;
}

export const CHATS: Chat[] = [
  { id: 'mom_call', from: 'mom', text: { es: '¿Me llamas un ratito hoy? Quiero escuchar tu voz 🥹', en: 'Can you call me today? I want to hear your voice 🥹' }, choices: [
    { label: { es: '¡Claro, te llamo ahora! ❤️', en: 'Sure, calling you now! ❤️' }, reply: { es: 'Ay, qué lindo hablar contigo. ¡Estoy orgullosa de ti!', en: 'So nice talking to you. I am proud of you!' }, fun: 12, wellbeing: 2 },
    { label: { es: 'Estoy ocupado, después', en: 'Busy, later' }, reply: { es: 'Bueno… cuídate mucho.', en: 'Okay… take care.' }, fun: -4 },
  ] },
  { id: 'diego_game', from: 'friend', text: { es: '¿Jugamos online esta noche? Tengo el juego nuevo 🎮', en: 'Play online tonight? I got the new game 🎮' }, choices: [
    { label: { es: '¡Va! A las 9', en: "Let's go! At 9" }, reply: { es: '¡Te voy a ganar! 😎', en: "I'm gonna beat you! 😎" }, fun: 15 },
    { label: { es: 'Hoy toca estudiar', en: 'Studying tonight' }, reply: { es: 'Nerd 🤓 jaja, suerte', en: 'Nerd 🤓 haha, good luck' }, wellbeing: 1 },
  ] },
  { id: 'diego_money', from: 'friend', text: { es: 'Oye… ¿me prestas $30 hasta el viernes? Te juro que te pago 🙏', en: 'Hey… can you lend me $30 until Friday? I swear I will pay you back 🙏' }, when: (s) => s.cash >= 30, choices: [
    { label: { es: 'Te presto $30', en: 'Lend $30' }, reply: { es: '¡Eres el mejor! Te presento a mi primo que trabaja en un banco 🤝', en: 'You are the best! I will introduce you to my cousin who works at a bank 🤝' }, cash: -30, contacts: 3 },
    { label: { es: 'Ahora no puedo', en: "Can't right now" }, reply: { es: 'Tranqui, entiendo.', en: 'No worries, I get it.' } },
  ] },
  { id: 'boss_idea', from: 'boss', text: { es: 'Buen trabajo esta semana. ¿Tienes alguna idea para mejorar el equipo?', en: 'Good work this week. Any idea to improve the team?' }, when: (s) => s.shifts >= 4, choices: [
    { label: { es: 'Sí: dividir mejor las tareas', en: 'Yes: split tasks better' }, reply: { es: 'Me gusta. Lo voy a tener en cuenta para tu ascenso 👍', en: 'I like it. I will keep it in mind for your promotion 👍' }, contacts: 1, fame: 1 },
    { label: { es: 'No, todo está bien', en: 'No, all good' }, reply: { es: 'Ok, sigue así.', en: 'Ok, keep it up.' } },
  ] },
  { id: 'crush', from: 'friend', text: { es: 'Vale preguntó por ti 👀 ¿Le paso tu número?', en: 'Vale asked about you 👀 Should I give her your number?' }, choices: [
    { label: { es: '¡Sí! 😳', en: 'Yes! 😳' }, reply: { es: 'Hecho. Que no se te note lo nervioso jaja', en: "Done. Don't look too nervous haha" }, fun: 18, contacts: 1 },
    { label: { es: 'Mejor me enfoco en la plata', en: 'I will focus on money' }, reply: { es: 'Modo lobo activado 🐺', en: 'Wolf mode on 🐺' }, wellbeing: -1 },
  ] },
  { id: 'mom_recipe', from: 'mom', text: { es: 'Te mandé la receta de mi arroz con pollo. ¡Así ahorras y comes rico! 🍗', en: 'I sent you my chicken and rice recipe. Save money and eat well! 🍗' }, choices: [
    { label: { es: '¡Gracias, ma! La hago hoy', en: 'Thanks mom! Making it today' }, reply: { es: 'Mándame foto 📸', en: 'Send me a photo 📸' }, fun: 6, wellbeing: 2 },
    { label: { es: 'Mejor pido delivery', en: "I'll just order delivery" }, reply: { es: 'Ay, hijo… así no se ahorra 😅', en: "Oh dear… that's not how you save 😅" } },
  ] },
  { id: 'tip_share', from: 'friend', text: { es: 'Ya que sabes de bolsa… ¿en qué invierto mis primeros $100?', en: 'Since you know stocks… where should I put my first $100?' }, when: (s) => s.courses.includes('finance'), choices: [
    { label: { es: 'Diversifica y piensa a largo plazo', en: 'Diversify and think long term' }, reply: { es: 'Buen consejo, le contaré a todos que eres un crack 📈', en: 'Good advice, I will tell everyone you are a pro 📈' }, contacts: 2, fame: 1 },
    { label: { es: '¡Todo a PerroCoin! 🚀', en: 'All in on PerroCoin! 🚀' }, reply: { es: 'Mmm… ok, si pierdo es tu culpa 😂', en: 'Hmm… ok, if I lose it is your fault 😂' }, fun: 5 },
  ] },
  { id: 'sec_warn', from: 'sec', text: { es: 'Estimado inversionista: recuerde que usar información secreta es delito. ¿Desea recibir nuestra guía gratuita?', en: 'Dear investor: remember that trading on secret information is a crime. Want our free guide?' }, when: (s) => s.suspicion > 30, choices: [
    { label: { es: 'Sí, gracias', en: 'Yes, thanks' }, reply: { es: 'Gracias por colaborar. (Sospecha -10)', en: 'Thank you for cooperating. (Suspicion -10)' } },
    { label: { es: 'Ignorar', en: 'Ignore' }, reply: { es: '…', en: '…' } },
  ] },
];

export const CHAT_BY_ID: Record<string, Chat> = Object.fromEntries(CHATS.map((c) => [c.id, c]));

/** Aplica la respuesta elegida en un chat. */
export function answerChat(s: GameState, msgId: number, idx: number): boolean {
  const m = s.phone.find((x) => x.id === msgId);
  const chat = m?.chat ? CHAT_BY_ID[m.chat] : null;
  if (!m || !chat || m.answered != null) return false;
  const c = chat.choices[idx];
  if (!c) return false;
  if (c.cash && s.cash + c.cash < 0) return false;
  m.answered = idx;
  m.read = true;
  const n = s.needs;
  if (c.fun) n.fun = Math.max(0, Math.min(100, n.fun + c.fun));
  if (c.contacts) s.contacts += c.contacts;
  if (c.cash) s.cash += c.cash;
  if (c.fame) s.fame += c.fame;
  if (c.wellbeing) s.wellbeing = Math.max(0, Math.min(100, s.wellbeing + c.wellbeing));
  if (chat.id === 'sec_warn' && idx === 0) s.suspicion = Math.max(0, s.suspicion - 10);
  return true;
}

// ---------- Historias de las salidas ----------

export interface Story { text: T; cash?: number; contacts?: number; fun?: number }

export const OUTING_STORIES: Record<string, Story[]> = {
  park: [
    { text: { es: 'Mientras corrías, un señor te pidió ayuda con su perro. Resultó ser dueño de una cadena de tiendas.', en: 'While running, a man asked for help with his dog. He turned out to own a chain of stores.' }, contacts: 2 },
    { text: { es: 'Encontraste $10 en el pasto. ¡Día de suerte!', en: 'You found $10 in the grass. Lucky day!' }, cash: 10 },
    { text: { es: 'Corriste tu mejor tiempo. Te sientes imparable.', en: 'You ran your best time. You feel unstoppable.' }, fun: 8 },
  ],
  football: [
    { text: { es: 'Metiste el gol del triunfo. Todos te cargaron en hombros ⚽', en: 'You scored the winning goal. Everyone lifted you up ⚽' }, fun: 12 },
    { text: { es: 'Perdieron 5 a 1, pero se rieron todo el partido.', en: 'You lost 5 to 1, but laughed the whole game.' }, fun: 5 },
    { text: { es: 'El arquero rival trabaja en una financiera. Intercambiaron números.', en: 'The rival goalkeeper works at a finance firm. You swapped numbers.' }, contacts: 1 },
  ],
  cinema: [
    { text: { es: 'La película era sobre un corredor de bolsa que lo perdió todo. Aprendiste algo.', en: 'The movie was about a stockbroker who lost everything. You learned something.' }, fun: 4 },
    { text: { es: 'Te quedaste dormido a la mitad 😴 Tus amigos te grabaron.', en: 'You fell asleep halfway 😴 Your friends filmed you.' }, fun: 6 },
    { text: { es: 'Ganaste una entrada gratis para la próxima vez.', en: 'You won a free ticket for next time.' }, cash: 12 },
  ],
  fair: [
    { text: { es: 'Un emprendedor te contó cómo empezó con $0. Te dio su tarjeta.', en: 'An entrepreneur told you how they started with $0. They gave you their card.' }, contacts: 2 },
    { text: { es: 'Probaste muestras gratis de todo. Almuerzo resuelto 😋', en: 'You tried free samples of everything. Lunch solved 😋' }, fun: 6 },
    { text: { es: 'Te pidieron ayuda en un puesto y te pagaron $15.', en: 'A stand asked for help and paid you $15.' }, cash: 15 },
  ],
  party: [
    { text: { es: 'Bailaste toda la noche. Mañana te va a doler todo 💃', en: 'You danced all night. Everything will hurt tomorrow 💃' }, fun: 8 },
    { text: { es: 'Conociste a un trader que te invitó a su oficina.', en: 'You met a trader who invited you to their office.' }, contacts: 2 },
    { text: { es: 'Pediste una ronda para todos sin querer. Upsss (-$20)', en: 'You accidentally bought a round for everyone. Oops (-$20)' }, cash: -20, contacts: 2 },
  ],
  beach: [
    { text: { es: 'Viste el atardecer más bonito de tu vida 🌅', en: 'You saw the most beautiful sunset of your life 🌅' }, fun: 10 },
    { text: { es: 'Un yate pasó cerca. Algún día será tuyo.', en: 'A yacht sailed by. Someday it will be yours.' }, fun: 6 },
  ],
  museum: [
    { text: { es: 'Había una sala sobre la historia del dinero. Te encantó.', en: 'There was a room on the history of money. You loved it.' }, fun: 5 },
    { text: { es: 'Un guía te recomendó un libro de inversión.', en: 'A guide recommended an investing book.' }, contacts: 1 },
  ],
  karaoke: [
    { text: { es: 'Cantaste tan mal que todos aplaudieron de risa 🎤', en: 'You sang so badly everyone clapped laughing 🎤' }, fun: 10 },
    { text: { es: 'Hicieron dúo con un desconocido que resultó ser gerente de banco.', en: 'You sang a duet with a stranger who turned out to be a bank manager.' }, contacts: 2 },
  ],
};

export function pickStory(id: string, r: number): Story | null {
  const list = OUTING_STORIES[id];
  if (!list?.length) return null;
  return list[Math.floor(r * list.length) % list.length];
}

// ---------- Historial del patrimonio ----------

/** Puntos para el gráfico: por día (7 o 30) o por semana. */
export function worthSeries(s: GameState, mode: 'week' | 'month' | 'all'): number[] {
  const h = s.netHistory ?? [];
  if (mode === 'week') return h.slice(-7);
  if (mode === 'month') return h.slice(-30);
  const out: number[] = [];
  for (let i = 6; i < h.length; i += 7) out.push(h[i]);
  if (h.length % 7 !== 0 && h.length) out.push(h[h.length - 1]);
  return out;
}
