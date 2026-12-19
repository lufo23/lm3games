// Minijuegos de trabajo: cortos (20 a 25 segundos) y propios de cada trabajo.
// Lo bien que te va decide cuánto cobras por el turno: de 60% a 150%.

import type { Lang } from '../game/types';
import { esc, money } from './format';

export type MiniKind =
  | 'delivery' | 'memory' | 'sort' | 'traffic' // repartidor
  | 'cashier' | 'scan' // cajero
  | 'file' | 'email' // asistente
  | 'trend' | 'compare'; // analista

/** Minijuegos de cada trabajo: cambian cada día. */
const JOB_GAMES: Record<string, MiniKind[]> = {
  courier_foot: ['delivery', 'memory'],
  courier_bike: ['delivery', 'traffic', 'sort'],
  cashier: ['cashier', 'scan'],
  assistant: ['file', 'email'],
  analyst: ['trend', 'compare'],
};

export function miniForDay(jobId: string, day: number): MiniKind {
  const pool = JOB_GAMES[jobId] ?? ['cashier'];
  return pool[Math.floor(day) % pool.length];
}

interface Opt { id: string; label: string; style?: string }

export interface MiniGame {
  kind: MiniKind;
  phase: 'intro' | 'play' | 'done';
  t0: number;
  dur: number;
  goal: number;
  correct: number;
  wrong: number;
  answer: string;
  options: Opt[];
  /** HTML de la pregunta de la ronda (ya escapado). */
  ask: string;
  /** Para "recordar": hasta cuándo se ve la pista. */
  showUntil: number;
  hidden: string;
  flash: { ok: boolean; until: number } | null;
  mult: number;
  now: number;
  lang: Lang;
}

interface Def {
  title: [string, string];
  intro: [string, string];
  dur: number;
  goal: number;
  /** Diseño de los botones. */
  layout: 'houses' | 'grid2' | 'grid3' | 'list';
  round: (g: MiniGame, es: boolean) => void;
}

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = <X>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];
const shuffle = <X>(xs: X[]) => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
};
const usd = (n: number) => `$${n.toFixed(2)}`;
/** Tres respuestas numéricas parecidas (una correcta). */
function nearOptions(correct: number, deltas: number[], fmt: (n: number) => string): Opt[] {
  const set = new Map<string, Opt>([[fmt(correct), { id: 'ok', label: fmt(correct) }]]);
  for (const d of shuffle([...deltas])) {
    const v = Math.round((correct + d) * 100) / 100;
    if (v > 0 && !set.has(fmt(v))) set.set(fmt(v), { id: `x${set.size}`, label: fmt(v) });
    if (set.size >= 3) break;
  }
  return shuffle([...set.values()]);
}

const ZONES = [
  { id: 'n', es: 'Norte', en: 'North', color: '#3b82f6' },
  { id: 's', es: 'Sur', en: 'South', color: '#ef4444' },
  { id: 'e', es: 'Este', en: 'East', color: '#22c55e' },
  { id: 'o', es: 'Oeste', en: 'West', color: '#f5b942' },
];

const PRODUCTS: [string, string, number][] = [
  ['🥛', 'Leche', 1.2], ['🍞', 'Pan', 0.8], ['🍎', 'Manzanas', 2.5], ['🧀', 'Queso', 3.4], ['🥚', 'Huevos', 2.1],
  ['🍫', 'Chocolate', 1.5], ['🧃', 'Jugo', 1.9], ['🍝', 'Fideos', 1.1], ['☕', 'Café', 4.3], ['🧻', 'Papel', 2.8],
];

const NAMES = ['Álvarez', 'Benítez', 'Castro', 'Díaz', 'Espinoza', 'Flores', 'García', 'Herrera', 'Ibarra', 'Jiménez', 'Luna', 'Mendoza', 'Núñez', 'Ortiz', 'Paredes', 'Quispe', 'Ramos', 'Salazar', 'Torres', 'Vargas', 'Zapata'];
const FOLDERS = [
  { id: 'a', label: 'A – F', test: (c: string) => c <= 'F' },
  { id: 'g', label: 'G – L', test: (c: string) => c > 'F' && c <= 'L' },
  { id: 'm', label: 'M – Q', test: (c: string) => c > 'L' && c <= 'Q' },
  { id: 'r', label: 'R – Z', test: (c: string) => c > 'Q' },
];
const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

const EMAILS: { es: string; en: string; kind: 'urgent' | 'normal' | 'spam' }[] = [
  { es: 'El jefe: reunión en 10 minutos', en: 'Boss: meeting in 10 minutes', kind: 'urgent' },
  { es: 'Cliente molesto: el pedido no llegó', en: 'Angry client: order never arrived', kind: 'urgent' },
  { es: 'Se cayó el sistema de pagos', en: 'The payment system is down', kind: 'urgent' },
  { es: 'Contabilidad: falta tu firma hoy', en: 'Accounting: your signature is due today', kind: 'urgent' },
  { es: 'Menú del comedor de la semana', en: "This week's cafeteria menu", kind: 'normal' },
  { es: 'Recordatorio: cumpleaños de Ana el viernes', en: "Reminder: Ana's birthday on Friday", kind: 'normal' },
  { es: 'Nuevas fotos del paseo de la oficina', en: 'New photos from the office trip', kind: 'normal' },
  { es: 'Informe mensual adjunto', en: 'Monthly report attached', kind: 'normal' },
  { es: '¡¡GANASTE UN IPHONE!! Haz clic aquí', en: 'YOU WON AN IPHONE!! Click here', kind: 'spam' },
  { es: 'Duplica tu dinero en 24 horas garantizado', en: 'Double your money in 24 hours guaranteed', kind: 'spam' },
  { es: 'Príncipe necesita tu cuenta bancaria', en: 'Prince needs your bank account', kind: 'spam' },
  { es: 'Pastillas mágicas para no dormir nunca', en: 'Magic pills so you never sleep', kind: 'spam' },
];

const DEFS: Record<MiniKind, Def> = {
  delivery: {
    title: ['Entregas a domicilio', 'Home deliveries'],
    intro: ['Toca la casa con el número del pedido.', 'Tap the house with the order number.'],
    dur: 20_000, goal: 10, layout: 'houses',
    round: (g, es) => {
      const nums = new Set<number>();
      while (nums.size < 9) nums.add(rnd(100, 199));
      g.options = shuffle([...nums].map((n) => ({ id: String(n), label: String(n) })));
      g.answer = pickOne(g.options).id;
      g.ask = `${es ? 'Pedido para la casa' : 'Order for house'} <b>${g.answer}</b>`;
    },
  },
  memory: {
    title: ['Recordar la dirección', 'Remember the address'],
    intro: ['Mira la dirección del pedido: se esconde rápido. Luego elige la correcta.', 'Look at the order address: it hides fast. Then pick the right one.'],
    dur: 25_000, goal: 6, layout: 'list',
    round: (g, es) => {
      const streets = es ? ['Av. Sol', 'Jr. Luna', 'Calle Mar', 'Av. Lima', 'Jr. Rosa'] : ['Sun Ave', 'Moon St', 'Sea Rd', 'Lima Ave', 'Rose St'];
      const st = pickOne(streets);
      const n = rnd(100, 899);
      const ok = `${st} ${n}`;
      const alt = new Set([ok]);
      while (alt.size < 3) alt.add(Math.random() < 0.5 ? `${pickOne(streets)} ${n}` : `${st} ${n + pickOne([-10, 10, -1, 1, 100])}`);
      g.options = shuffle([...alt].map((x) => ({ id: x === ok ? 'ok' : `x${x}`, label: esc(x) })));
      g.answer = 'ok';
      g.hidden = `📍 <b>${esc(ok)}</b>`;
      g.ask = `<span class="muted">${es ? '¿A qué dirección era?' : 'Which address was it?'}</span>`;
      g.showUntil = g.now + 1400;
    },
  },
  sort: {
    title: ['Clasificar paquetes', 'Sort the packages'],
    intro: ['Manda cada paquete a su zona. Ojo: lee la palabra, no te guíes por el color.', "Send each package to its zone. Careful: read the word, don't trust the color."],
    dur: 20_000, goal: 12, layout: 'grid2',
    round: (g, es) => {
      const z = pickOne(ZONES);
      const ink = pickOne(ZONES.filter((x) => x.id !== z.id)).color;
      g.ask = `📦 ${es ? 'Paquete para' : 'Package for'} <b style="color:${ink}">${es ? z.es : z.en}</b>`;
      g.answer = z.id;
      g.options = ZONES.map((x) => ({ id: x.id, label: es ? x.es : x.en, style: `background:${x.color};color:#fff` }));
    },
  },
  traffic: {
    title: ['Ruta en bici', 'Bike route'],
    intro: ['Elige la calle libre (🟢) y evita obras, tráfico, semáforo en rojo y huecos.', 'Pick the clear street (🟢) and avoid roadworks, traffic, red lights and potholes.'],
    dur: 20_000, goal: 10, layout: 'grid3',
    round: (g, es) => {
      const dangers = ['🚧', '🚗', '🔴', '🕳️'];
      const free = rnd(0, 2);
      const lanes = [es ? '⬅️ Izquierda' : '⬅️ Left', es ? '⬆️ Recto' : '⬆️ Straight', es ? '➡️ Derecha' : '➡️ Right'];
      g.ask = `<div class="lanes">${lanes.map((_, i) => `<span>${i === free ? '🟢' : pickOne(dangers)}</span>`).join('')}</div><span class="muted small">${es ? '¿Por dónde vas?' : 'Which way?'}</span>`;
      g.answer = String(free);
      g.options = lanes.map((l, i) => ({ id: String(i), label: l }));
    },
  },
  cashier: {
    title: ['Dar el vuelto', 'Give change'],
    intro: ['Da el vuelto correcto a cada cliente.', 'Give each customer the right change.'],
    dur: 25_000, goal: 6, layout: 'grid3',
    round: (g, es) => {
      const total = rnd(10, 195) / 10;
      const paid = total <= 5 ? 5 : total <= 10 ? 10 : 20;
      const change = Math.round((paid - total) * 100) / 100;
      g.options = nearOptions(change, [0.5, 1, 2, -0.5, -1, 0.1, -0.1, 5], usd);
      g.answer = 'ok';
      g.ask = `${es ? 'Cuenta' : 'Total'} <b>${usd(total)}</b> · ${es ? 'Paga con' : 'Pays with'} <b>$${paid}</b><br><span class="muted small">${es ? '¿Cuánto vuelto le das?' : 'How much change?'}</span>`;
    },
  },
  scan: {
    title: ['Pasar productos', 'Scan the items'],
    intro: ['Suma lo que lleva el cliente y cobra el total correcto.', "Add up the customer's items and charge the right total."],
    dur: 25_000, goal: 6, layout: 'grid3',
    round: (g, es) => {
      const items = shuffle([...PRODUCTS]).slice(0, rnd(2, 3));
      const total = items.reduce((t, p) => t + p[2], 0);
      g.ask = `<div class="items">${items.map((p) => `<span>${p[0]} ${es ? p[1] : ''} <b>${usd(p[2])}</b></span>`).join('')}</div><span class="muted small">${es ? '¿Cuánto es en total?' : 'What is the total?'}</span>`;
      g.options = nearOptions(total, [1, -1, 0.5, -0.5, 0.1, -0.1, 2], usd);
      g.answer = 'ok';
    },
  },
  file: {
    title: ['Archivar expedientes', 'File the records'],
    intro: ['Guarda cada expediente en el cajón de su letra (por apellido).', 'Put each record in the drawer for its letter (by last name).'],
    dur: 20_000, goal: 10, layout: 'grid2',
    round: (g, es) => {
      const name = pickOne(NAMES);
      const c = strip(name)[0];
      g.ask = `🗂️ ${es ? 'Expediente de' : 'Record for'} <b>${esc(name)}</b>`;
      g.answer = FOLDERS.find((f) => f.test(c))!.id;
      g.options = FOLDERS.map((f) => ({ id: f.id, label: f.label }));
    },
  },
  email: {
    title: ['Ordenar correos', 'Sort the emails'],
    intro: ['Lee el asunto y decide: urgente, normal o spam.', 'Read the subject and decide: urgent, normal or spam.'],
    dur: 25_000, goal: 8, layout: 'grid3',
    round: (g, es) => {
      const e = pickOne(EMAILS);
      g.ask = `✉️ <b>${esc(es ? e.es : e.en)}</b>`;
      g.answer = e.kind;
      g.options = [
        { id: 'urgent', label: es ? '🔥 Urgente' : '🔥 Urgent', style: 'background:#ef4444;color:#fff' },
        { id: 'normal', label: '📁 Normal', style: 'background:#3b82f6;color:#fff' },
        { id: 'spam', label: '🗑️ Spam', style: 'background:#6b7280;color:#fff' },
      ];
    },
  },
  trend: {
    title: ['Leer gráficos', 'Read the charts'],
    intro: ['Mira el gráfico de ventas: ¿la tendencia sube o baja?', 'Look at the sales chart: is the trend going up or down?'],
    dur: 20_000, goal: 10, layout: 'grid2',
    round: (g, es) => {
      const up = Math.random() < 0.5;
      const pts: number[] = [];
      let v = 50;
      for (let i = 0; i < 12; i++) {
        v += (up ? 2.2 : -2.2) + (Math.random() - 0.5) * 9;
        pts.push(v);
      }
      const min = Math.min(...pts), max = Math.max(...pts);
      const path = pts.map((p, i) => `${i ? 'L' : 'M'}${((i * 200) / 11).toFixed(1)},${(60 - ((p - min) / (max - min || 1)) * 54 - 3).toFixed(1)}`).join(' ');
      g.ask = `<svg class="mgchart" viewBox="0 0 200 60" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#f5b942" stroke-width="3"/></svg>`;
      g.answer = up ? 'up' : 'down';
      g.options = [
        { id: 'up', label: es ? '📈 Sube' : '📈 Up', style: 'background:#22c55e;color:#fff' },
        { id: 'down', label: es ? '📉 Baja' : '📉 Down', style: 'background:#ef4444;color:#fff' },
      ];
    },
  },
  compare: {
    title: ['Comparar empresas', 'Compare companies'],
    intro: ['¿Qué empresa ganó más este año? Los números se parecen: léelos bien.', 'Which company earned more this year? The numbers look alike: read carefully.'],
    dur: 25_000, goal: 8, layout: 'grid2',
    round: (g, es) => {
      const cos = shuffle(['Taco Cohete', 'PixelPapá', 'NubeLoca', 'SolSol', 'Gatitos Studio', 'Café Volcán']).slice(0, 2);
      const a = rnd(1000, 9999);
      const pos = rnd(1, 3);
      let b = Number(String(a).split('').map((d, i) => (i === pos ? String((Number(d) + rnd(1, 8)) % 10) : d)).join(''));
      if (b === a) b = a + 9;
      const nums = shuffle([a, b]);
      const best = nums[0] > nums[1] ? 0 : 1;
      const fmt = (n: number) => `$${n.toLocaleString(es ? 'es-PE' : 'en-US')}${es ? ' mil' : 'k'}`;
      g.ask = `<span class="muted small">${es ? '¿Quién ganó más?' : 'Who earned more?'}</span>`;
      g.answer = String(best);
      g.options = cos.map((c, i) => ({ id: String(i), label: `${c}<br><b>${fmt(nums[i])}</b>` }));
    },
  },
};

export function newMiniGame(kind: MiniKind, lang: Lang = 'es'): MiniGame {
  const d = DEFS[kind];
  return {
    kind, phase: 'intro', t0: 0, dur: d.dur, goal: d.goal, correct: 0, wrong: 0, answer: '', options: [], ask: '',
    showUntil: 0, hidden: '', flash: null, mult: 1, now: 0, lang,
  };
}

function newRound(g: MiniGame) {
  g.showUntil = 0;
  g.hidden = '';
  DEFS[g.kind].round(g, g.lang === 'es');
}

function finish(g: MiniGame) {
  const score = Math.max(0, Math.min(1, (g.correct - 0.5 * g.wrong) / g.goal));
  g.mult = Math.round((0.6 + 0.9 * score) * 100) / 100;
  g.phase = 'done';
}

/** Avanza el reloj del minijuego. Devuelve true si terminó en este momento. */
export function miniTick(g: MiniGame, now: number): boolean {
  g.now = now;
  if (g.phase === 'play' && (now - g.t0 >= g.dur || g.correct >= g.goal)) {
    finish(g);
    return true;
  }
  return false;
}

export function miniClick(g: MiniGame, arg: string, now: number) {
  g.now = now;
  if (arg === 'start') {
    g.phase = 'play';
    g.t0 = now;
    newRound(g);
    return;
  }
  if (g.phase !== 'play') return;
  if (now < g.showUntil) return;
  const ok = arg === g.answer;
  if (ok) g.correct++;
  else g.wrong++;
  g.flash = { ok, until: now + 350 };
  if (g.correct >= g.goal) finish(g);
  else newRound(g);
}

export function gameView(g: MiniGame, L: Lang, basePay: number): string {
  const es = L === 'es';
  g.lang = L;
  const d = DEFS[g.kind];
  const m = (n: number) => money(n, L, 0);
  const title = d.title[es ? 0 : 1];
  let body = '';
  if (g.phase === 'intro') {
    const secs = Math.round(d.dur / 1000);
    body = `<p>${d.intro[es ? 0 : 1]} ${es ? `Tienes ${secs} segundos para ${g.goal} aciertos. Equivocarte resta.` : `You have ${secs} seconds for ${g.goal} hits. Mistakes count against you.`}</p>
      <p class="muted small">${es ? `Pago del turno: de ${m(basePay * 0.6)} a ${m(basePay * 1.5)}.` : `Shift pay: ${m(basePay * 0.6)} to ${m(basePay * 1.5)}.`}</p>
      <div class="btns"><button class="btn" data-act="mini" data-arg="start">${es ? 'Empezar' : 'Start'}</button>
      <button class="btn ghost" data-act="miniEnd" data-arg="cancel">${es ? 'Volver' : 'Back'}</button></div>`;
  } else if (g.phase === 'play') {
    const left = Math.max(0, (g.dur - (g.now - g.t0)) / 1000);
    const flash = g.flash && g.now < g.flash.until ? (g.flash.ok ? 'ok' : 'bad') : '';
    const showing = g.now < g.showUntil;
    const top = `<div class="mgtop"><span>⏱ ${left.toFixed(0)} s</span><span>✔ ${g.correct}/${g.goal}</span><span class="neg">✘ ${g.wrong}</span></div>
      <div class="bar"><i style="width:${((left * 1000) / g.dur * 100).toFixed(0)}%"></i></div>`;
    const ask = `<div class="mgask ${flash}">${showing ? g.hidden : g.ask}</div>`;
    const btns = d.layout === 'houses'
      ? `<div class="houses">${g.options.map((o) => `<button class="house" data-act="mini" data-arg="${esc(o.id)}"><span>${o.label}</span></button>`).join('')}</div>`
      : `<div class="coins ${d.layout}">${g.options.map((o) => `<button class="btn coin" ${o.style ? `style="${o.style}"` : ''} data-act="mini" data-arg="${esc(o.id)}" ${showing ? 'disabled' : ''}>${o.label}</button>`).join('')}</div>`;
    body = top + ask + btns;
  } else {
    const pct = Math.round(g.mult * 100);
    const good = g.mult >= 1.2 ? (es ? '¡Excelente turno!' : 'Excellent shift!') : g.mult >= 1 ? (es ? 'Buen turno' : 'Good shift') : (es ? 'Turno flojo' : 'Weak shift');
    body = `<h3>${good}</h3>
      <p>${es ? `Aciertos: ${g.correct} · Errores: ${g.wrong}` : `Right: ${g.correct} · Wrong: ${g.wrong}`}</p>
      <p class="big">${pct}% → ${m(basePay * g.mult)}</p>
      <p class="muted small">${es ? 'Lo cobras al terminar el turno. Ahora pasan las 8 horas.' : 'You get it when the shift ends. Now the 8 hours go by.'}</p>
      <button class="btn" data-act="miniEnd" data-arg="go">${es ? 'Ir al turno' : 'Go to the shift'}</button>`;
  }
  return `<div class="overlay"><div class="modal minigame" role="dialog" aria-modal="true"><div class="eyebrow">${es ? 'Minijuego' : 'Minigame'}</div><h2>${title}</h2>${body}</div></div>`;
}
