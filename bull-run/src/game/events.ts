// Decisiones de la vida real: aparecen de vez en cuando y el jugador elige.
import { JOB_BY_ID } from './data';
import type { GameState, T } from './types';
import { insiderBuy } from './wallst';
import { VISITORS, startVisit } from './career';

export interface EventOption {
  label: T;
  /** Lo que pasa al elegir. Devuelve el texto del resultado. */
  run: (s: GameState, rnd: number) => T;
  /** Dinero que necesitas para elegirla. */
  cost?: number;
}

export interface LifeEvent {
  id: string;
  title: T;
  text: T;
  once?: boolean;
  when?: (s: GameState) => boolean;
  options: EventOption[];
  /** De noche salen a las 21:00; si no, en la mañana. */
  time?: 'day' | 'night';
}

const add = (s: GameState, k: 'hunger' | 'energy' | 'fun', v: number) => {
  s.needs[k] = Math.max(0, Math.min(100, s.needs[k] + v));
};

export const EVENTS: LifeEvent[] = [
  {
    id: 'wallet', time: 'day',
    title: { es: 'Una billetera en la calle', en: 'A wallet on the street' },
    text: { es: 'Camino a casa encuentras una billetera con $60 y la tarjeta de un empresario.', en: 'On the way home you find a wallet with $60 and a businessman’s card.' },
    options: [
      { label: { es: 'Devolverla', en: 'Return it' }, run: (s) => { s.contacts += 3; s.fame += 2; return { es: 'El empresario te lo agradeció muchísimo y te dio su número: +3 contactos, +fama.', en: 'The businessman was very grateful and gave you his number: +3 contacts, +fame.' }; } },
      { label: { es: 'Quedarte los $60', en: 'Keep the $60' }, run: (s) => { s.cash += 60; s.suspicion = Math.min(100, s.suspicion + 5); add(s, 'fun', -5); return { es: '+$60… pero no te sientes muy bien.', en: '+$60… but you do not feel great.' }; } },
    ],
  },
  {
    id: 'neighbor', time: 'night',
    title: { es: 'Fiesta del vecino', en: "Neighbor's party" },
    text: { es: 'Son las 9 de la noche y el vecino tiene la música a todo volumen.', en: "It's 9 pm and your neighbor's music is blasting." },
    options: [
      { label: { es: 'Unirte a la fiesta', en: 'Join the party' }, run: (s) => { add(s, 'fun', 20); add(s, 'energy', -15); s.contacts += 2; return { es: '¡Terminaste bailando con todo el edificio! +2 contactos.', en: 'You ended up dancing with the whole building! +2 contacts.' }; } },
      { label: { es: 'Pedir que baje el volumen', en: 'Ask to turn it down' }, run: (s) => { add(s, 'fun', -3); return { es: 'Bajó la música, refunfuñando.', en: 'The music went down, with some grumbling.' }; } },
      { label: { es: 'Ponerte audífonos', en: 'Put on headphones' }, run: () => ({ es: 'Santo remedio.', en: 'Problem solved.' }) },
    ],
  },
  {
    id: 'midnight_snack', time: 'night',
    title: { es: 'Antojo de medianoche', en: 'Midnight craving' },
    text: { es: 'Te dio un hambre terrible. El delivery de hamburguesas sigue abierto…', en: 'You are starving. The burger delivery is still open…' },
    options: [
      { label: { es: 'Pedir hamburguesa ($8)', en: 'Order a burger ($8)' }, cost: 8, run: (s) => { s.cash -= 8; s.needs.hunger = Math.min(100, s.needs.hunger + 30); add(s, 'fun', 10); return { es: '¡Deliciosa! Valió cada centavo.', en: 'Delicious! Worth every cent.' }; } },
      { label: { es: 'Aguantar y dormir', en: 'Hold on and sleep' }, run: (s) => { add(s, 'fun', -4); return { es: 'Ahorraste $8. Tu estómago no está feliz.', en: 'You saved $8. Your stomach is not happy.' }; } },
    ],
  },
  {
    id: 'insomnia', time: 'night',
    title: { es: 'No puedes dormir', en: "You can't sleep" },
    text: { es: 'Das vueltas en la cama pensando en tus inversiones.', en: 'You toss and turn thinking about your investments.' },
    when: (s) => Object.keys(s.holdings).length > 0,
    options: [
      { label: { es: 'Revisar la bolsa en el celular', en: 'Check stocks on your phone' }, run: (s) => { add(s, 'energy', -10); add(s, 'fun', -5); return { es: 'Nada cambió de noche, solo perdiste sueño. Lección: invierte y descansa.', en: 'Nothing changed overnight, you only lost sleep. Lesson: invest and rest.' }; } },
      { label: { es: 'Meditar 10 minutos', en: 'Meditate for 10 minutes' }, run: (s) => { add(s, 'fun', 8); s.wellbeing = Math.min(100, s.wellbeing + 2); return { es: 'Te relajaste y dormiste como bebé.', en: 'You relaxed and slept like a baby.' }; } },
    ],
  },
  {
    id: 'stars', time: 'night',
    title: { es: 'Noche estrellada', en: 'Starry night' },
    text: { es: 'El cielo está precioso. Diego te escribe: "¿Subimos a la azotea a conversar?"', en: 'The sky is beautiful. Diego texts: "Want to go up to the rooftop to talk?"' },
    options: [
      { label: { es: 'Subir', en: 'Go up' }, run: (s) => { add(s, 'fun', 15); add(s, 'energy', -5); return { es: 'Hablaron de sueños y planes. Te sientes con ganas de todo.', en: 'You talked about dreams and plans. You feel motivated.' }; } },
      { label: { es: 'Mejor duermo', en: 'I will sleep' }, run: () => ({ es: 'Mañana será otro día.', en: 'Tomorrow is another day.' }) },
    ],
  },
  {
    id: 'visit',
    title: { es: '¡Visita!', en: 'A visit!' },
    text: { es: 'Un amigo te escribe: "¿Paso por tu casa un rato? Llevo ganas de conversar". Tendrías que comprar algo para picar.', en: 'A friend texts: "Can I come over for a while? I want to catch up". You would need to buy some snacks.' },
    when: (s) => s.day >= 4 && !s.visitor,
    options: [
      { label: { es: '¡Claro, ven! (-$15)', en: 'Sure, come over! (-$15)' }, cost: 15, run: (s, r) => {
        s.cash -= 15;
        const who = Math.floor((r || 0.5) * VISITORS.length) % VISITORS.length;
        startVisit(s, who, 4);
        add(s, 'fun', 15);
        s.contacts += 1;
        return { es: `${VISITORS[who].name} llegó a tu casa. Se quedará unas horas: tu ánimo sube mientras esté. +1 contacto.`, en: `${VISITORS[who].name} arrived. They will stay a few hours: your mood rises while they are here. +1 contact.` };
      } },
      { label: { es: 'Hoy no puedo', en: "Can't today" }, run: () => ({ es: 'Le dijiste que otro día.', en: 'You said another day.' }) },
    ],
  },
  {
    id: 'insider',
    title: { es: 'Un dato secreto', en: 'A secret tip' },
    text: { es: 'Un conocido que trabaja en una empresa de la bolsa te susurra: "Mañana anunciamos algo enorme, compra hoy". Usar ese dato es ilegal, pero podrías ganar mucho.', en: 'Someone who works at a listed company whispers: "We announce something huge tomorrow, buy today". Using that tip is illegal, but you could make a lot.' },
    when: (s) => s.courses.includes('finance') && s.day >= 10 && s.cash >= 300,
    options: [
      { label: { es: 'Comprar con la mitad de tu efectivo', en: 'Buy with half your cash' }, run: (s, r) => {
        let k = r || 0.37;
        const res = insiderBuy(s, () => (k = (k * 9301 + 0.49297) % 1));
        if (!res) return { es: 'Al final no compraste nada.', en: 'In the end you bought nothing.' };
        return { es: `La acción subió y ganaste $${res.gain}. Pero alguien podría estar mirando... tu sospecha subió mucho.`, en: `The stock jumped and you made $${res.gain}. But someone might be watching... your suspicion rose a lot.` };
      } },
      { label: { es: 'No, es ilegal', en: "No, it's illegal" }, run: (s) => { s.fame += 2; return { es: 'Hiciste lo correcto. Dormirás tranquilo.', en: 'You did the right thing. You will sleep well.' }; } },
    ],
  },
  {
    id: 'party',
    title: { es: 'Fiesta', en: 'Party' },
    text: { es: 'Un amigo del barrio te invita a su cumpleaños esta noche. Llevar algo cuesta $20.', en: 'A friend from the block invites you to his birthday tonight. Bringing something costs $20.' },
    options: [
      { label: { es: 'Ir ($20)', en: 'Go ($20)' }, cost: 20, run: (s) => { s.cash -= 20; add(s, 'fun', 25); add(s, 'energy', -15); s.contacts += 2; return { es: 'La pasaste genial y conociste gente nueva: +2 contactos, +ánimo, -energía.', en: 'Great time and you met new people: +2 contacts, +mood, -energy.' }; } },
      { label: { es: 'Quedarme en casa', en: 'Stay home' }, run: (s) => { add(s, 'fun', -5); return { es: 'Te quedaste en casa. Ahorraste, pero te aburriste un poco.', en: 'You stayed home. You saved money but got a bit bored.' }; } },
    ],
  },
  {
    id: 'overtime',
    title: { es: 'Horas extra', en: 'Overtime' },
    text: { es: 'Tu jefe te pide quedarte unas horas extra mañana. Pagan bien, pero cansa.', en: 'Your boss asks you to stay a few extra hours tomorrow. Good pay, but tiring.' },
    when: (s) => s.shifts >= 2,
    options: [
      { label: { es: 'Aceptar', en: 'Accept' }, run: (s) => { const pay = Math.round((JOB_BY_ID[s.jobId].pay / 5) * 0.6); s.cash += pay; add(s, 'energy', -20); s.contacts += 1; return { es: `Tu jefe quedó contento: +$${pay}, +1 contacto, -energía.`, en: `Your boss is happy: +$${pay}, +1 contact, -energy.` }; } },
      { label: { es: 'Decir que no', en: 'Say no' }, run: () => ({ es: 'Descansaste. Tu jefe no dijo nada… esta vez.', en: 'You rested. Your boss said nothing… this time.' }) },
    ],
  },
  {
    id: 'cousin',
    title: { es: 'Préstamo a tu primo', en: 'Loan to your cousin' },
    text: { es: 'Tu primo te pide $50 prestados. Dice que te devuelve $60 la próxima semana.', en: 'Your cousin asks to borrow $50. He says he will pay back $60 next week.' },
    options: [
      { label: { es: 'Prestarle ($50)', en: 'Lend ($50)' }, cost: 50, run: (s, r) => { s.cash -= 50; s.loans.push({ day: Math.floor(s.day) + 7, amount: 60, repay: r < 0.6 }); s.contacts += 1; return { es: 'Le prestaste. Ojalá cumpla… Prestar a familia siempre es un riesgo.', en: 'You lent it. Hopefully he pays… Lending to family is always a risk.' }; } },
      { label: { es: 'No prestarle', en: "Don't lend" }, run: (s) => { s.contacts = Math.max(0, s.contacts - 1); return { es: 'Tu primo se molestó un poco: -1 contacto.', en: 'Your cousin got a bit upset: -1 contact.' }; } },
    ],
  },
  {
    id: 'pyramid',
    title: { es: 'Negocio "seguro"', en: '"Safe" business' },
    text: { es: 'Un conocido te ofrece duplicar tu dinero en 2 semanas con una "inversión segura". Solo tienes que poner $100 y traer amigos.', en: 'An acquaintance offers to double your money in 2 weeks with a "safe investment". Just put in $100 and bring friends.' },
    once: true,
    when: (s) => s.cash >= 100,
    options: [
      { label: { es: 'Entrar ($100)', en: 'Join ($100)' }, cost: 100, run: (s, r) => { s.cash -= 100; if (r < 0.15) { s.cash += 200; return { es: 'Tuviste suerte y te pagaron $200… pero era una estafa piramidal. La mayoría perdió todo.', en: 'You got lucky and got $200… but it was a pyramid scheme. Most people lost everything.' }; } return { es: 'Era una estafa piramidal. Perdiste $100. Si promete ganancias seguras y rápidas, desconfía.', en: 'It was a pyramid scheme. You lost $100. If it promises safe, fast gains, be suspicious.' }; } },
      { label: { es: 'No, gracias', en: 'No, thanks' }, run: () => ({ es: 'Bien hecho. Semanas después, todos los que entraron perdieron su dinero.', en: 'Good call. Weeks later, everyone who joined lost their money.' }) },
    ],
  },
  {
    id: 'networking',
    title: { es: 'Evento de emprendedores', en: 'Entrepreneur meetup' },
    text: { es: 'Hay una charla de emprendedores en la ciudad. La entrada cuesta $30.', en: "There's an entrepreneur meetup in the city. Entry costs $30." },
    options: [
      { label: { es: 'Ir ($30)', en: 'Go ($30)' }, cost: 30, run: (s) => { s.cash -= 30; s.contacts += 4; add(s, 'energy', -10); return { es: 'Repartiste tu número a todos: +4 contactos.', en: 'You handed your number to everyone: +4 contacts.' }; } },
      { label: { es: 'No ir', en: "Don't go" }, run: () => ({ es: 'Será la próxima.', en: 'Maybe next time.' }) },
    ],
  },
  {
    id: 'bike',
    title: { es: 'Bici de segunda', en: 'Used bike' },
    text: { es: 'Tu vecino vende su bicicleta usada a $80 (nueva cuesta $150).', en: 'Your neighbor sells his used bike for $80 (new costs $150).' },
    once: true,
    when: (s) => !s.owned.includes('bike'),
    options: [
      { label: { es: 'Comprarla ($80)', en: 'Buy it ($80)' }, cost: 80, run: (s) => { s.cash -= 80; s.owned.push('bike'); return { es: '¡Ya tienes bici! Elige "Bicicleta" en Gastos y cambia a Repartidor en bici en Trabajo.', en: 'You have a bike! Pick "Bicycle" in Expenses and switch to Bike courier in Work.' }; } },
      { label: { es: 'No', en: 'No' }, run: () => ({ es: 'Alguien más la compró al día siguiente.', en: 'Someone else bought it the next day.' }) },
    ],
  },
  {
    id: 'phone',
    title: { es: 'Celular roto', en: 'Broken phone' },
    text: { es: 'Se te cayó el celular y se rajó la pantalla. Repararlo cuesta $40.', en: 'You dropped your phone and cracked the screen. Fixing it costs $40.' },
    options: [
      { label: { es: 'Repararlo ($40)', en: 'Fix it ($40)' }, cost: 40, run: (s) => { s.cash -= 40; return { es: 'Quedó como nuevo.', en: 'Good as new.' }; } },
      { label: { es: 'Seguir así', en: 'Live with it' }, run: (s) => { add(s, 'fun', -15); return { es: 'Cada vez que lo miras te da cólera: -ánimo.', en: 'Every time you look at it you get annoyed: -mood.' }; } },
    ],
  },
  {
    id: 'mentor',
    title: { es: 'Un mentor', en: 'A mentor' },
    text: { es: 'Un inversionista que conociste te ofrece un café para darte consejos. Tú invitas ($15).', en: 'An investor you met offers to give you advice over coffee. You pay ($15).' },
    when: (s) => s.contacts >= 5,
    options: [
      { label: { es: 'Ir ($15)', en: 'Go ($15)' }, cost: 15, run: (s) => { s.cash -= 15; s.contacts += 2; if (s.studying) s.studying.progress += 3; return { es: 'Aprendiste mucho: +2 contactos y +3 horas de estudio si estás en un curso.', en: 'You learned a lot: +2 contacts and +3 study hours if enrolled.' }; } },
      { label: { es: 'No tengo tiempo', en: 'No time' }, run: () => ({ es: 'Te quedas con la duda.', en: 'You will never know.' }) },
    ],
  },
];

export const EVENT_BY_ID: Record<string, LifeEvent> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
