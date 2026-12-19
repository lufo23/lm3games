// Minijuegos de trabajo: cortos (20 a 25 segundos). Lo bien que te va
// decide cuánto cobras por el turno: de 60% a 150% del pago normal.

import type { Lang } from '../game/types';
import { esc, money } from './format';

export type MiniKind = 'delivery' | 'cashier' | 'sort' | 'memory';

/** Cada trabajo tiene varios minijuegos y cambian cada día. */
export function miniForDay(main: 'delivery' | 'cashier', day: number): MiniKind {
  const pool: MiniKind[] = main === 'delivery' ? ['delivery', 'sort', 'memory'] : ['cashier', 'memory', 'sort'];
  return pool[Math.floor(day) % pool.length];
}

const ZONES = [
  { id: 'n', es: 'Norte', en: 'North', color: '#3b82f6' },
  { id: 's', es: 'Sur', en: 'South', color: '#ef4444' },
  { id: 'e', es: 'Este', en: 'East', color: '#22c55e' },
  { id: 'o', es: 'Oeste', en: 'West', color: '#f5b942' },
];

export interface MiniGame {
  kind: MiniKind;
  phase: 'intro' | 'play' | 'done';
  t0: number;
  dur: number;
  goal: number;
  correct: number;
  wrong: number;
  /** Respuesta correcta de la ronda actual. */
  answer: string;
  /** Opciones de la ronda (números de casa o vueltos). */
  options: string[];
  /** Texto de la ronda: dirección o cuenta. */
  ask: { total?: number; paid?: number; house?: string; zone?: string; ink?: string; code?: string };
  /** Memoria: hasta cuándo se ve el código. */
  showUntil: number;
  flash: { ok: boolean; until: number } | null;
  mult: number;
  now: number;
}

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <X>(xs: X[]) => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
};

export function newMiniGame(kind: MiniKind): MiniGame {
  const g: MiniGame = {
    kind, phase: 'intro', t0: 0, dur: kind === 'delivery' || kind === 'sort' ? 20_000 : 25_000, goal: kind === 'delivery' ? 10 : kind === 'sort' ? 12 : 6,
    correct: 0, wrong: 0, answer: '', options: [], ask: {}, flash: null, mult: 1, now: 0, showUntil: 0,
  };
  return g;
}

function newRound(g: MiniGame) {
  if (g.kind === 'sort') {
    // El nombre de la zona está escrito con el color de OTRA zona: hay que leer, no mirar el color.
    const z = ZONES[rnd(0, 3)];
    const others = ZONES.filter((x) => x.id !== z.id);
    g.ask = { zone: z.id, ink: others[rnd(0, 2)].color };
    g.answer = z.id;
    g.options = ZONES.map((x) => x.id);
    return;
  }
  if (g.kind === 'memory') {
    const code = String(rnd(1000, 9999));
    const swap = (c: string) => {
      const i = rnd(0, 3);
      let d = String(rnd(0, 9));
      while (d === c[i]) d = String(rnd(0, 9));
      return c.slice(0, i) + d + c.slice(i + 1);
    };
    const opts = new Set([code]);
    while (opts.size < 3) opts.add(swap(code));
    g.ask = { code };
    g.answer = code;
    g.options = shuffle([...opts]);
    g.showUntil = g.now + 1300;
    return;
  }
  if (g.kind === 'delivery') {
    const nums = new Set<number>();
    while (nums.size < 9) nums.add(rnd(100, 199));
    const list = shuffle([...nums].map(String));
    g.options = list;
    g.answer = list[rnd(0, 8)];
    g.ask = { house: g.answer };
  } else {
    const total = rnd(10, 195) / 10; // de $1,00 a $19,50
    const paid = total <= 5 ? 5 : total <= 10 ? 10 : 20;
    const change = Math.round((paid - total) * 100) / 100;
    const opts = new Set<string>([change.toFixed(2)]);
    const deltas = shuffle([0.5, 1, 2, -0.5, -1, 0.1, -0.1, 5]);
    for (const d of deltas) {
      const v = Math.round((change + d) * 100) / 100;
      if (v > 0) opts.add(v.toFixed(2));
      if (opts.size >= 3) break;
    }
    g.options = shuffle([...opts]);
    g.answer = change.toFixed(2);
    g.ask = { total, paid };
  }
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
  if (g.kind === 'memory' && now < g.showUntil) return;
  const ok = arg === g.answer;
  if (ok) g.correct++;
  else g.wrong++;
  g.flash = { ok, until: now + 350 };
  if (g.correct >= g.goal) finish(g);
  else newRound(g);
}

export function gameView(g: MiniGame, L: Lang, basePay: number): string {
  const es = L === 'es';
  const m = (n: number) => money(n, L, 0);
  const TITLES: Record<MiniKind, [string, string]> = {
    delivery: ['Entregas a domicilio', 'Home deliveries'],
    cashier: ['Turno en la caja', 'Cashier shift'],
    sort: ['Clasificar paquetes', 'Sort the packages'],
    memory: ['Recordar pedidos', 'Remember the orders'],
  };
  const title = TITLES[g.kind][es ? 0 : 1];
  const INTRO: Record<MiniKind, [string, string]> = {
    delivery: [`Toca la casa con el número correcto. Tienes 20 segundos para ${g.goal} entregas.`, `Tap the house with the right number. You have 20 seconds for ${g.goal} deliveries.`],
    cashier: [`Da el vuelto correcto a cada cliente. Tienes 25 segundos para ${g.goal} clientes.`, `Give each customer the right change. You have 25 seconds for ${g.goal} customers.`],
    sort: [`Manda cada paquete a su zona. Ojo: lee la palabra, no te guíes por el color. Tienes 20 segundos para ${g.goal} paquetes.`, `Send each package to its zone. Careful: read the word, don't trust the color. You have 20 seconds for ${g.goal} packages.`],
    memory: [`Mira el código del pedido, se esconde rápido. Luego elige el correcto. Tienes 25 segundos para ${g.goal} pedidos.`, `Look at the order code, it hides fast. Then pick the right one. You have 25 seconds for ${g.goal} orders.`],
  };
  let body = '';
  if (g.phase === 'intro') {
    body = `<p>${INTRO[g.kind][es ? 0 : 1]} ${es ? 'Equivocarte resta.' : 'Mistakes count against you.'}</p>
      <p class="muted small">${es ? `Pago del turno: de ${m(basePay * 0.6)} a ${m(basePay * 1.5)}.` : `Shift pay: ${m(basePay * 0.6)} to ${m(basePay * 1.5)}.`}</p>
      <div class="btns"><button class="btn" data-act="mini" data-arg="start">${es ? 'Empezar' : 'Start'}</button>
      <button class="btn ghost" data-act="miniEnd" data-arg="cancel">${es ? 'Volver' : 'Back'}</button></div>`;
  } else if (g.phase === 'play') {
    const left = Math.max(0, (g.dur - (g.now - g.t0)) / 1000);
    const flash = g.flash && g.now < g.flash.until ? (g.flash.ok ? 'ok' : 'bad') : '';
    const top = `<div class="mgtop"><span>⏱ ${left.toFixed(0)} s</span><span>✔ ${g.correct}/${g.goal}</span><span class="neg">✘ ${g.wrong}</span></div>
      <div class="bar"><i style="width:${((left * 1000) / g.dur * 100).toFixed(0)}%"></i></div>`;
    if (g.kind === 'sort') {
      const z = ZONES.find((x) => x.id === g.ask.zone)!;
      body = `${top}<div class="mgask ${flash}">📦 ${es ? 'Paquete para' : 'Package for'} <b style="color:${g.ask.ink}">${es ? z.es : z.en}</b></div>
        <div class="coins zones">${ZONES.map((x) => `<button class="btn coin" style="background:${x.color}" data-act="mini" data-arg="${x.id}">${es ? x.es : x.en}</button>`).join('')}</div>`;
    } else if (g.kind === 'memory') {
      const showing = g.now < g.showUntil;
      body = `${top}<div class="mgask ${flash}">${showing ? `${es ? 'Pedido' : 'Order'} <b>#${g.ask.code}</b>` : `<span class="muted">${es ? '¿Cuál era el código?' : 'What was the code?'}</span>`}</div>
        <div class="coins">${g.options.map((o) => `<button class="btn coin" data-act="mini" data-arg="${o}" ${showing ? 'disabled' : ''}>#${o}</button>`).join('')}</div>`;
    } else if (g.kind === 'delivery') {
      body = `${top}<div class="mgask ${flash}">${es ? 'Pedido para la casa' : 'Order for house'} <b>${esc(g.ask.house!)}</b></div>
        <div class="houses">${g.options.map((o) => `<button class="house" data-act="mini" data-arg="${o}"><span>${o}</span></button>`).join('')}</div>`;
    } else {
      body = `${top}<div class="mgask ${flash}">${es ? 'Cuenta' : 'Total'} <b>$${g.ask.total!.toFixed(2)}</b> · ${es ? 'Paga con' : 'Pays with'} <b>$${g.ask.paid}</b><br><span class="muted small">${es ? '¿Cuánto vuelto le das?' : 'How much change?'}</span></div>
        <div class="coins">${g.options.map((o) => `<button class="btn coin" data-act="mini" data-arg="${o}">$${o}</button>`).join('')}</div>`;
    }
  } else {
    const pct = Math.round(g.mult * 100);
    const good = g.mult >= 1.2 ? (es ? '¡Excelente turno!' : 'Excellent shift!') : g.mult >= 1 ? (es ? 'Buen turno' : 'Good shift') : (es ? 'Turno flojo' : 'Weak shift');
    body = `<h3>${good}</h3>
      <p>${es ? `Aciertos: ${g.correct} · Errores: ${g.wrong}` : `Right: ${g.correct} · Wrong: ${g.wrong}`}</p>
      <p class="big">${pct}% → ${m(basePay * g.mult)}</p>
      <p class="muted small">${es ? 'Se suma a tu sueldo del viernes. Ahora pasan las 8 horas del turno.' : 'Added to your Friday pay. Now the 8 hour shift goes by.'}</p>
      <button class="btn" data-act="miniEnd" data-arg="go">${es ? 'Ir al turno' : 'Go to the shift'}</button>`;
  }
  return `<div class="overlay"><div class="modal minigame" role="dialog" aria-modal="true"><div class="eyebrow">${es ? 'Minijuego' : 'Minigame'}</div><h2>${title}</h2>${body}</div></div>`;
}
