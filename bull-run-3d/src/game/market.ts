// Mercado: ahorro, plazo fijo, fondo diversificado y cinco empresas que existen en el barrio.
// Cada día del juego equivale a unos tres meses de bolsa, para que el largo plazo se sienta.

export type CoId = 'cafe' | 'arcos' | 'farma' | 'flixeo' | 'voltio';
export type AssetId = 'fondo' | CoId;
export interface Company { id: CoId; name: string; what: string; sd: number; risk: string; start: number; /** Frente de la tienda en el barrio. */ x: number; z: number; ry: number; w: number }

export const COMPANIES: Company[] = [
  { id: 'farma', name: 'Farma Feliz', what: 'Medicinas. La gente siempre las necesita.', sd: 0.075, risk: 'Riesgo bajo', start: 15, x: 77.8, z: -41.5, ry: 0, w: 15 },
  { id: 'cafe', name: 'Café Estrellita', what: 'Escriben mal tu nombre, pero vuelves.', sd: 0.09, risk: 'Riesgo bajo', start: 7, x: 48.5, z: -41.5, ry: 0, w: 13 },
  { id: 'arcos', name: 'Arcos Burger', what: 'Hamburguesas rápidas en todo el mundo.', sd: 0.1, risk: 'Riesgo medio', start: 12, x: 62.6, z: -41.5, ry: 0, w: 14 },
  { id: 'flixeo', name: 'Flixeo', what: 'Cine y series. Depende del próximo éxito.', sd: 0.15, risk: 'Riesgo alto', start: 30, x: 73, z: -86.5, ry: Math.PI, w: 18 },
  { id: 'voltio', name: 'Voltio Motors', what: 'Autos eléctricos. Salta con cada noticia.', sd: 0.19, risk: 'Riesgo muy alto', start: 25, x: -41.5, z: 81, ry: Math.PI / 2, w: 12 },
];
export const coOf = (id: string) => COMPANIES.find((c) => c.id === id)!;
export const nameOf = (id: AssetId) => (id === 'fondo' ? 'Fondo diversificado' : coOf(id).name);

export const RATE = { ahorro: 0.01, plazo: 0.0175, plazoDays: 4, fee: 0.01 };
const MEAN = 0.025, MKT = 0.065, CLUE = 0.085;

export interface Clue { id: CoId; good: boolean; seen: boolean }
export interface Market {
  ahorro: number; term: { amount: number; until: number }[];
  units: Partial<Record<AssetId, number>>; cost: Partial<Record<AssetId, number>>;
  price: Record<AssetId, number>; hist: Record<AssetId, number[]>;
  clues: Clue[]; rebound: number; gained: number; heldFund: number; used: boolean; lastBill: number;
}

type Rnd = () => number;
const gauss = (r: Rnd) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export function newMarket(): Market {
  const price = { fondo: 10 } as Record<AssetId, number>; for (const c of COMPANIES) price[c.id] = c.start;
  const m: Market = { ahorro: 0, term: [], units: {}, cost: {}, price, hist: {} as Market['hist'], clues: [], rebound: 0, gained: 0, heldFund: 0, used: false, lastBill: 1 };
  for (const k of Object.keys(price) as AssetId[]) m.hist[k] = [price[k]];
  return m;
}

export const worth = (m: Market, id: AssetId) => (m.units[id] ?? 0) * m.price[id];
export const assets = (m: Market) => (Object.keys(m.units) as AssetId[]).filter((k) => (m.units[k] ?? 0) > 0);
export const inTerm = (m: Market) => m.term.reduce((a, t) => a + t.amount, 0);
export const invested = (m: Market) => m.ahorro + inTerm(m) + assets(m).reduce((a, k) => a + worth(m, k), 0);
/** En qué suelen convertirse $100 después de una noche (dos de cada tres noches). */
export function usual(id: AssetId): [number, number] {
  const own = id === 'fondo' ? Math.sqrt(COMPANIES.reduce((a, c) => a + c.sd * c.sd, 0)) / COMPANIES.length : coOf(id).sd, sd = Math.hypot(MKT, own);
  return [Math.round(100 * (1 + MEAN - sd)), Math.round(100 * (1 + MEAN + sd))];
}
/** Lo siguiente se muestra recién cuando ya entendiste lo anterior. */
export const canFund = (m: Market) => m.ahorro >= 100 || m.heldFund > 0 || worth(m, 'fondo') > 0;
export const canCompanies = (m: Market) => m.heldFund >= 1;

export function buy(m: Market, id: AssetId, amount: number) {
  const net = id === 'fondo' ? amount : amount * (1 - RATE.fee);
  m.units[id] = (m.units[id] ?? 0) + net / m.price[id]; m.cost[id] = (m.cost[id] ?? 0) + amount;
}
/** Devuelve el efectivo recibido. */
export function sell(m: Market, id: AssetId, amount: number) {
  const have = worth(m, id), v = Math.min(amount, have); if (v <= 0) return 0;
  const k = v / have; m.cost[id] = (m.cost[id] ?? 0) * (1 - k); m.units[id] = (m.units[id] ?? 0) * (1 - k);
  if (k > 0.999) { delete m.units[id]; delete m.cost[id]; }
  return id === 'fondo' ? v : v * (1 - RATE.fee);
}

/** Pistas del día: una o dos tiendas muestran algo raro a la vista de todos. */
export function newClues(m: Market, r: Rnd = Math.random) {
  const pool = [...COMPANIES].sort(() => r() - 0.5).slice(0, r() < 0.45 ? 1 : 2);
  m.clues = pool.map((c) => ({ id: c.id, good: r() < 0.5, seen: false }));
}

export interface Report {
  rows: { id: AssetId; pct: number; delta: number }[]; interest: number; matured: number; crash: boolean;
  news: string[]; total: number;
}

/** Pasa la noche: mueve precios, paga intereses y cuenta qué pasó. day = el día que empieza. */
export function overnight(m: Market, day: number, r: Rnd = Math.random): Report {
  const crash = day > 5 && m.rebound <= 0 && r() < 0.07;
  const mkt = crash ? -0.17 - r() * 0.08 : MEAN + (m.rebound > 0 ? 0.035 : 0) + gauss(r) * MKT;
  m.rebound = crash ? 4 : m.rebound - 1;
  const news: string[] = [], ret = {} as Record<AssetId, number>; let sum = 0;
  for (const c of COMPANIES) {
    const clue = m.clues.find((k) => k.id === c.id), real = clue && r() < 0.75;
    const q = Math.max(-0.6, mkt + gauss(r) * c.sd + (real ? (clue.good ? CLUE : -CLUE) : 0)); ret[c.id] = q; sum += q;
    if (clue?.seen) news.push(real ? `${c.name}: ${clue.good ? 'la cola que viste era por buenas ventas' : 'el cierre que viste era un problema serio'}.` : `${c.name}: lo que viste ${clue.good ? 'era solo una promoción de un día' : 'era una reparación, nada grave'}. Una pista no es garantía.`);
  }
  ret.fondo = sum / COMPANIES.length;
  const rows: Report['rows'] = [];
  for (const id of Object.keys(ret) as AssetId[]) {
    const before = worth(m, id); m.price[id] = Math.max(0.05, m.price[id] * (1 + ret[id]));
    m.hist[id].push(m.price[id]); if (m.hist[id].length > 24) m.hist[id].shift();
    if (before > 0) rows.push({ id, pct: ret[id], delta: worth(m, id) - before });
  }
  if (worth(m, 'fondo') > 0) m.heldFund++;
  const interest = m.ahorro * RATE.ahorro; m.ahorro += interest;
  let matured = 0, ti = 0; m.term = m.term.filter((t) => { if (t.until > day) return true; const w = t.amount * (1 + RATE.plazo * RATE.plazoDays); matured += w; ti += w - t.amount; return false; }); m.ahorro += matured;
  const total = interest + ti + rows.reduce((a, x) => a + x.delta, 0); m.gained += total; m.used = false;
  newClues(m, r);
  return { rows: rows.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)), interest, matured, crash, news, total };
}

const BILLS = [['Se malogró tu auto', 90], ['Dentista de emergencia', 80], ['Se rompió una tubería', 110], ['Se quemó la cocina', 95]] as const;
export interface Bill { text: string; cost: number; how: string; forced: boolean }
/** Gasto inesperado cada tantos días. Primero sale del efectivo, luego del ahorro y al final obliga a vender. */
export function surprise(m: Market, cash: number, day: number, r: Rnd = Math.random): { bill: Bill; cash: number } | null {
  if (day < 4 || day - m.lastBill < 3 || r() > 0.45) return null;
  m.lastBill = day; const [text, cost] = BILLS[Math.floor(r() * BILLS.length)]; let left = cost;
  const c = Math.min(left, cash); left -= c; const a = Math.min(left, m.ahorro); m.ahorro -= a; left -= a;
  let forced = false; for (const id of assets(m)) { if (left <= 0.5) break; const got = sell(m, id, id === 'fondo' ? left : left / (1 - RATE.fee)); left -= got; forced = true; }
  const how = left > 0.5 ? 'No te alcanzó y tu familia puso el resto. Arma un ahorro para emergencias.' : forced ? 'No tenías ahorro suficiente y tuviste que vender inversiones al precio de hoy. Para eso sirve el ahorro.' : a > 0 ? 'Tu ahorro lo cubrió y no tuviste que vender nada. Para eso está.' : 'Lo pagaste con tu efectivo.';
  return { bill: { text, cost, how, forced }, cash: cash - c };
}
