import type { Lang } from '../game/types';

const locale = (lang: Lang) => (lang === 'es' ? 'es-PE' : 'en-US');

export function money(n: number, lang: Lang, decimals?: number): string {
  const neg = n < 0;
  const a = Math.abs(n);
  let body: string;
  if (a >= 1e6) {
    body = (a / 1e6).toLocaleString(locale(lang), { maximumFractionDigits: 2 }) + 'M';
  } else {
    const d = decimals ?? (a < 1000 ? 2 : 0);
    body = a.toLocaleString(locale(lang), { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  return (neg ? '-$' : '$') + body;
}

export function pct(n: number, lang: Lang): string {
  const v = (n * 100).toLocaleString(locale(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (n > 0 ? '+' : '') + v + '%';
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Gráfico de línea simple en SVG. */
export function sparkline(values: number[], w: number, h: number, opts: { fill?: boolean; cls?: string } = {}): string {
  if (values.length < 2) values = [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 2 - ((v - min) / span) * (h - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const up = values[values.length - 1] >= values[0];
  const cls = opts.cls ?? (up ? 'up' : 'down');
  const area = opts.fill ? `<polygon class="area ${cls}" points="0,${h} ${pts.join(' ')} ${w},${h}"/>` : '';
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${area}<polyline points="${pts.join(' ')}"/></svg>`;
}
