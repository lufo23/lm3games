// El celular de Wilmer: el único menú del juego. Desde aquí se sale a trabajar, se pasea, se ven los retos y se cambia de moto.
import { el } from './hud';
import { drawLogo } from '../brand';

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICO = {
  retos: svg('<path d="M12 2l3 6.300 6.900.9-5 4.800 1.200 6.900L12 17.600 5.900 20.900l1.200-6.900-5-4.800 6.900-.9z"/>'),
  moto: svg('<path d="M5.500 12a4.500 4.500 0 104.400 5.500H14a4.500 4.500 0 103.300-5.300L15.700 7H19V4h-5.300l1.500 4.600L12 11 7.500 9H3v2.500h4z"/>'),
  zonas: svg('<path d="M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7zm0 4.500A2.500 2.500 0 1012 11.500 2.500 2.500 0 0012 6.500z"/>'),
  trucos: svg('<path d="M13 2L4 14h6l-1 8 10-13h-6.500z"/>'),
  piques: svg('<path d="M4 2h2v20H4zM7 3h13v11H7zm0 0v3.700h4.300V3zm4.300 3.700v3.600h4.400V6.700zM7 10.300V14h4.300v-3.700zM15.700 3v3.700H20V3zm0 7.300V14H20v-3.700z" fill-rule="evenodd"/>'),
  ayuda: svg('<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm-1.300 15.500h2.600v2.300h-2.600zM12 5.500c2.500 0 4.200 1.400 4.200 3.500 0 3-2.900 3.200-2.900 6h-2.600c0-3.700 2.800-4 2.800-5.900 0-.9-.6-1.400-1.600-1.400s-1.700.7-1.800 1.900H7.500C7.600 7 9.300 5.500 12 5.500z" fill-rule="evenodd"/>'),
  ajustes: svg('<path d="M10 2h4l.6 2.700 1.900.8 2.400-1.500 2.800 2.800-1.500 2.400.8 1.900L23.500 12l-2.500 1-.8 1.900 1.500 2.400-2.800 2.800-2.400-1.500-1.900.8L14 22h-4l-.6-2.600-1.900-.8-2.400 1.500-2.800-2.800 1.500-2.400L3 13 .500 12 3 11l.8-1.900-1.500-2.400 2.800-2.800 2.400 1.500 1.900-.8zM12 8.200a3.800 3.800 0 100 7.600 3.800 3.800 0 000-7.600z" fill-rule="evenodd"/>'),
  salir: svg('<path d="M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z"/>'),
};
export interface App { id: keyof typeof ICO; name: string; color: string; badge?: string; go(): void }
export interface Tile { title: string; sub: string; go(): void }

export class Cel {
  root = el('div', 'cel'); private screen: HTMLElement; private bar: HTMLElement;
  /** Volver: a la pantalla de inicio del celular o a la calle. */
  back?: () => void;

  constructor(status: string, close?: () => void) {
    this.root.innerHTML = '<div class="marco"><div class="estado"><span></span><b></b></div><div class="pant"></div></div>'; this.screen = this.root.querySelector('.pant')!; this.bar = this.root.querySelector('.estado')!; this.bar.children[0].textContent = status; this.back = close;
    if (close) { const x = el('button', 'cerrar', 'Guardar celular', this.bar); x.onclick = close; }
  }
  home(work: Tile, free: Tile, apps: App[]) {
    const s = this.screen; s.className = 'pant inicio'; s.innerHTML = ''; const tiles = el('div', 'tiles', '', s), grid = el('div', 'apps', '', s);
    const a = el('button', 'tile trabajar', '<canvas width="320" height="256"></canvas><b></b><small></small>', tiles), b = el('button', 'tile libre', `${ICO.zonas}<b></b><small></small>`, tiles); drawLogo(a.querySelector('canvas')!.getContext('2d')!);
    for (const [e, t] of [[a, work], [b, free]] as const) { e.querySelector('b')!.textContent = t.title; e.querySelector('small')!.textContent = t.sub; e.onclick = t.go; }
    for (const q of apps) { const e = el('button', 'app', `<i style="background:${q.color}">${ICO[q.id]}${q.badge ? `<em>${q.badge}</em>` : ''}</i><span>${q.name}</span>`, grid); e.onclick = q.go; } a.focus({ preventScroll: true });
  }
  /** Abre una app: título, contenido y flecha para volver al inicio del celular. */
  app(title: string, html: string, back: () => void) {
    const s = this.screen; this.back = back; s.className = 'pant'; s.innerHTML = ''; const h = el('div', 'cab', '<button class="atras" aria-label="Volver"><svg viewBox="0 0 24 24"><path d="M15.500 3L6.500 12l9 9 2.200-2.200L10.900 12l6.800-6.800z"/></svg></button><h2></h2>', s); h.querySelector('h2')!.textContent = title; const b = h.querySelector('button')!; b.onclick = back; b.focus({ preventScroll: true });
    return el('div', 'cuerpo', html, s);
  }
  remove() { this.root.remove(); }
}
