// Pantalla de la PC: invertir y retirar, con una sola lista y sin menús escondidos.
import { assets, buy, canCompanies, canFund, COMPANIES, inTerm, invested, nameOf, RATE, sell, worth, type AssetId, type Market } from '../game/market';
import { el, money } from './hud';
import { sfx } from './audio';

export const pct = (v: number) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';
type Row = 'ahorro' | 'plazo' | AssetId;

function spark(h: number[]) {
  const W = 92, H = 30; if (h.length < 2) return '<small>Nuevo</small>';
  const lo = Math.min(...h), hi = Math.max(...h), d = h.map((v, i) => `${((i / (h.length - 1)) * W).toFixed(1)},${(H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)).toFixed(1)}`).join(' ');
  return `<svg width="${W}" height="${H}" aria-hidden="true"><polyline points="${d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}

/** wallet.cash cambia al comprar o vender; onChange guarda la partida. */
export function openMarket(m: Market, wallet: { cash: number; day: number }, onChange: () => void, onClose: () => void) {
  const p = el('div', 'pc'); let sel: Row = canFund(m) ? 'fondo' : 'ahorro';
  const draw = () => {
    const keep = p.querySelector('.list')?.scrollTop ?? 0, inv = invested(m), tot = wallet.cash + inv;
    p.innerHTML = `<div class="hd"><h2>Tu dinero</h2></div><div class="sum"><div>Efectivo<b>${money(wallet.cash)}</b></div><div>Invertido<b>${money(inv)}</b></div><div>Total<b>${money(tot)}</b></div><div>Ganado invirtiendo<b class="${m.gained < 0 ? 'dn' : 'up'}">${m.gained < 0 ? '-' : ''}${money(Math.abs(m.gained))}</b></div></div>`;
    const x = el('button', 'alt', 'Apagar', p.querySelector<HTMLElement>('.hd')!); x.onclick = () => { p.remove(); onClose(); };
    const body = el('div', 'cols', '', p), list = el('div', 'list', '', body), side = el('div', 'side', '', body);
    const row = (id: Row, name: string, note: string, mid: string, val: number) => { const b = el('button', sel === id ? 'on' : '', `<span><strong>${name}</strong><small>${note}</small></span><span class="mid">${mid}</span><b>${val > 0.5 ? money(val) : ''}</b>`, list); b.onclick = () => { sel = id; sfx('click'); draw(); }; };
    row('ahorro', 'Cuenta de ahorro', 'Sácalo cuando quieras. No baja.', `${pct(RATE.ahorro)} al día`, m.ahorro);
    row('plazo', 'Plazo fijo', `No lo tocas por ${RATE.plazoDays} días. No baja.`, `${pct(RATE.plazo)} al día`, inTerm(m));
    const asset = (id: AssetId, note: string) => { const h = m.hist[id], c = h.length > 1 ? h[h.length - 1] / h[h.length - 2] - 1 : 0; row(id, nameOf(id), note, `<em class="${c < 0 ? 'dn' : 'up'}">${spark(h)}${h.length > 1 ? pct(c) : ''}</em>`, worth(m, id)); };
    if (canFund(m)) asset('fondo', 'Un pedacito de las 5 empresas del barrio.');
    if (canCompanies(m)) for (const c of COMPANIES) { const k = m.clues.find((q) => q.id === c.id && q.seen); asset(c.id, k ? `<i>Hoy viste: ${k.good ? 'cola en la puerta' : 'local cerrado'}</i>` : c.risk); }
    if (!canFund(m)) el('p', 'next', 'Siguiente: junta $100 en ahorro y se abre el fondo diversificado.', list); else if (!canCompanies(m)) el('p', 'next', 'Siguiente: ten dinero en el fondo por una noche y podrás comprar empresas sueltas.', list);
    list.scrollTop = keep;
    // Detalle y botones de la opción elegida
    const isA = sel !== 'ahorro' && sel !== 'plazo', id = sel as AssetId, have = sel === 'ahorro' ? m.ahorro : sel === 'plazo' ? 0 : worth(m, id), co = COMPANIES.find((c) => c.id === sel);
    const text = sel === 'ahorro' ? 'Tu colchón para imprevistos. Gana poco, pero siempre está disponible.' : sel === 'plazo' ? 'Ganas más que en el ahorro a cambio de esperar. Al vencer, vuelve solo a tu ahorro.' : sel === 'fondo' ? 'Si a una empresa le va mal, las otras compensan. Sube y baja menos que una sola.' : `${co!.what} ${co!.risk}. Comprar o vender cuesta 1% de comisión.`;
    side.innerHTML = `<h3>${sel === 'ahorro' ? 'Cuenta de ahorro' : sel === 'plazo' ? 'Plazo fijo' : nameOf(id)}</h3><p>${text}</p>`;
    if (isA && have > 0.5) { const g = have - (m.cost[id] ?? 0); el('p', '', `Pusiste ${money(m.cost[id] ?? 0)} y hoy vale <b class="${g < 0 ? 'dn' : 'up'}">${money(have)}</b>.`, side); }
    if (sel === 'plazo') for (const t of m.term) el('p', '', `${money(t.amount)}: vuelve el día ${t.until}.`, side);
    if (sel === 'fondo' && !canCompanies(m) && have > 0.5) el('p', '', 'Duerme y mañana verás cuánto se movió.', side);
    const act = (label: string, max: number, fn: (n: number) => void) => {
      el('span', 'lab', label, side); const r = el('div', 'row', '', side);
      for (const n of [20, 100, -1]) { const v = n < 0 ? max : n, b = el('button', 'alt', n < 0 ? 'Todo' : money(n), r); b.disabled = max < 1 || v > max + 0.001; b.onclick = () => { fn(v); sfx(label === 'Retirar' || label === 'Vender' ? 'coin' : 'cash'); onChange(); draw(); }; }
    };
    act(isA ? 'Comprar' : 'Depositar', wallet.cash, (n) => { wallet.cash -= n; if (sel === 'ahorro') m.ahorro += n; else if (sel === 'plazo') m.term.push({ amount: n, until: wallet.day + RATE.plazoDays }); else buy(m, id, n); });
    if (sel !== 'plazo' && have > 0.5) act(isA ? 'Vender' : 'Retirar', have, (n) => { if (sel === 'ahorro') { const v = Math.min(n, m.ahorro); m.ahorro -= v; wallet.cash += v; } else wallet.cash += sell(m, id, n); });
    el('p', 'foot', 'Los precios cambian cada noche. Un día del juego equivale a unos 3 meses de bolsa. Es un juego, no consejo financiero.', p);
  };
  draw(); return p;
}
export const holdings = (m: Market) => assets(m).length;
