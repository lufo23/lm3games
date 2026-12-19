// La casa en vista isométrica: dibuja el cuarto, los muebles y al personaje,
// y maneja el movimiento (clic/toque, WASD y joystick).

import { clockMinutes, homeOf } from '../game/engine';
import type { ActivityKind, GameState } from '../game/types';
import { drawAvatar } from './avatar';

const TW = 64; // ancho de una baldosa en pantalla
const TH = 32;
const WALL = 150;
const SPEED = 3.2; // baldosas por segundo

export type ObjId = 'bed' | 'desk' | 'kitchen' | 'sofa' | 'door' | 'shower' | 'balcony' | 'gym' | 'office';

interface Obj {
  id: ObjId;
  /** Baldosas que ocupa (bloquean el paso). */
  tiles: [number, number][];
  /** Dónde se para el personaje para usarlo. */
  use: [number, number];
}

const OBJS: Obj[] = [
  { id: 'bed', tiles: [[0, 5], [1, 5], [0, 6], [1, 6]], use: [2, 5] },
  { id: 'desk', tiles: [[3, 0], [4, 0]], use: [3, 1] },
  { id: 'kitchen', tiles: [[6, 0], [7, 0]], use: [6, 1] },
  { id: 'sofa', tiles: [[3, 2], [3, 3], [0, 2], [0, 3]], use: [4, 3] },
  { id: 'door', tiles: [], use: [0, 0] },
];

/** Lugares extra según la casa. */
function objsOf(s: GameState): Obj[] {
  const h = homeOf(s);
  const out = [...OBJS];
  if (h.places.includes('shower')) out.push({ id: 'shower', tiles: [[9, 0]], use: [8, 0] });
  if (h.places.includes('balcony')) out.push({ id: 'balcony', tiles: [[h.w - 1, h.h - 1]], use: [h.w - 2, h.h - 1] });
  if (h.places.includes('gym')) out.push({ id: 'gym', tiles: [[11, 4], [11, 5]], use: [10, 4] });
  if (h.places.includes('office')) out.push({ id: 'office', tiles: [[10, 0], [11, 0]], use: [10, 1] });
  return out;
}

/** Zona del piso para pintarla distinta. */
function zoneOf(s: GameState, x: number, y: number): 'bath' | 'balcony' | 'gym' | 'office' | null {
  const h = homeOf(s);
  if (h.places.includes('shower') && x >= 8 && x <= 9 && y <= 1) return 'bath';
  if (h.places.includes('office') && x >= 10 && y <= 1) return 'office';
  if (h.places.includes('gym') && x >= 10 && y >= 3 && y <= 5) return 'gym';
  if (h.places.includes('balcony') && x >= h.w - 2 && y >= h.h - 2) return 'balcony';
  return null;
}

const DECO_TILES: Record<string, [number, number] | null> = {
  plant: [7, 7],
  lamp: [5, 0],
  shelf: [7, 3],
  rug: null,
  poster: null,
};

/** Qué mueble se usa para cada actividad. */
export const ACTIVITY_OBJ: Record<ActivityKind, ObjId> = {
  sleep: 'bed', nap: 'bed', eat: 'kitchen', tv: 'sofa', work: 'door', study: 'desk', pc: 'desk', coffee: 'kitchen', out: 'door', hospital: 'door',
  shower: 'shower', relax: 'balcony', gym: 'gym',
};

export interface SceneApi {
  render(dt: number): void;
  setJoystick(x: number, y: number): void;
  /** El mueble que está cerca para interactuar (o null). */
  nearby(): ObjId | null;
  walkTo(id: ObjId): void;
  /** Para mostrar el menú de acciones junto al personaje. */
  playerScreen(): { x: number; y: number };
  moving(): boolean;
}

export function createScene(canvas: HTMLCanvasElement, getState: () => GameState, onArrive: (id: ObjId) => void): SceneApi {
  const g = canvas.getContext('2d')!;
  const player = { x: 3.5, y: 5.5, left: false, facing: 'front' as 'front' | 'back', step: 0 };
  let path: [number, number][] = [];
  let target: ObjId | null = null;
  const keys = new Set<string>();
  const joy = { x: 0, y: 0 };
  let view = { scale: 1, ox: 0, oy: 0 };
  let time = 0;

  // ---------- Coordenadas ----------
  const iso = (x: number, y: number, z = 0) => ({ x: (x - y) * (TW / 2), y: (x + y) * (TH / 2) - z });
  const toScreen = (x: number, y: number, z = 0) => {
    const p = iso(x, y, z);
    return { x: p.x * view.scale + view.ox, y: p.y * view.scale + view.oy };
  };
  const toTile = (sx: number, sy: number) => {
    const px = (sx - view.ox) / view.scale;
    const py = (sy - view.oy) / view.scale;
    return { x: (px / (TW / 2) + py / (TH / 2)) / 2, y: (py / (TH / 2) - px / (TW / 2)) / 2 };
  };

  function blockedSet(s: GameState) {
    const b = new Set<string>();
    for (const o of objsOf(s)) for (const [x, y] of o.tiles) b.add(`${x},${y}`);
    for (const id of s.deco) {
      const t = DECO_TILES[id];
      if (t) b.add(`${t[0]},${t[1]}`);
    }
    return b;
  }
  const free = (b: Set<string>, x: number, y: number) => {
    const h = homeOf(getState());
    return x >= 0 && y >= 0 && x < h.w && y < h.h && !b.has(`${x},${y}`);
  };

  /** Camino más corto entre baldosas (8 direcciones, sin cortar esquinas). */
  function findPath(from: [number, number], to: [number, number]): [number, number][] {
    const b = blockedSet(getState());
    const key = (x: number, y: number) => `${x},${y}`;
    const prev = new Map<string, string | null>([[key(...from), null]]);
    const q: [number, number][] = [from];
    while (q.length) {
      const [x, y] = q.shift()!;
      if (x === to[0] && y === to[1]) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!free(b, nx, ny) || prev.has(key(nx, ny))) continue;
        if (dx && dy && (!free(b, x + dx, y) || !free(b, x, y + dy))) continue;
        prev.set(key(nx, ny), key(x, y));
        q.push([nx, ny]);
      }
    }
    if (!prev.has(key(...to))) return [];
    const out: [number, number][] = [];
    for (let k: string | null = key(...to); k; k = prev.get(k) ?? null) {
      const [x, y] = k.split(',').map(Number);
      out.unshift([x, y]);
    }
    return out.slice(1);
  }

  function goTo(tile: [number, number], obj: ObjId | null) {
    const s = getState();
    if (s.activity && s.activity.kind !== 'pc') return;
    const start: [number, number] = [Math.floor(player.x), Math.floor(player.y)];
    path = findPath(start, tile);
    target = obj;
    if (!path.length && start[0] === tile[0] && start[1] === tile[1] && obj) {
      onArrive(obj);
      target = null;
    }
  }

  // ---------- Entrada ----------
  canvas.addEventListener('pointerdown', (ev) => {
    const r = canvas.getBoundingClientRect();
    const sx = ev.clientX - r.left;
    const sy = ev.clientY - r.top;
    const hit = hitObject(sx, sy);
    if (hit) {
      const o = objsOf(getState()).find((x) => x.id === hit)!;
      goTo(o.use, o.id);
      return;
    }
    const t = toTile(sx, sy);
    const tx = Math.floor(t.x), ty = Math.floor(t.y);
    if (free(blockedSet(getState()), tx, ty)) goTo([tx, ty], null);
  });

  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.closest?.('input,textarea,.pc')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keys.add(k);
      path = [];
      target = null;
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  /** Qué mueble hay bajo el dedo o el mouse (por su silueta aproximada). */
  function hitObject(sx: number, sy: number): ObjId | null {
    const t = toTile(sx, sy);
    // Busca también un poco "detrás" para muebles altos.
    for (let up = 0; up <= 3; up += 0.5) {
      const tt = toTile(sx, sy + up * TH * view.scale);
      for (const o of objsOf(getState())) {
        for (const [x, y] of o.tiles) if (Math.floor(tt.x) === x && Math.floor(tt.y) === y) return o.id;
      }
    }
    // La puerta está en la pared izquierda, cerca de y = 0..1.
    if (t.x < 0.6 && t.y > -0.2 && t.y < 1.2) return 'door';
    const d = toScreen(0, 0.55, 60);
    if (Math.abs(sx - d.x) < 26 * view.scale && Math.abs(sy - d.y) < 60 * view.scale) return 'door';
    return null;
  }

  // ---------- Movimiento ----------
  function update(dt: number) {
    const s = getState();
    const busy = s.activity && s.activity.kind !== 'pc';
    let vx = 0, vy = 0;
    if (!busy) {
      // Teclado: W = arriba en la pantalla.
      let sx = 0, sy = 0;
      if (keys.has('w') || keys.has('arrowup')) sy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) sy += 1;
      if (keys.has('a') || keys.has('arrowleft')) sx -= 1;
      if (keys.has('d') || keys.has('arrowright')) sx += 1;
      sx += joy.x;
      sy += joy.y;
      if (sx || sy) {
        if (s.activity?.kind === 'pc') s.activity = null;
        // Pantalla -> isométrico.
        const ix = sx / 2 + sy;
        const iy = sy - sx / 2;
        const len = Math.hypot(ix, iy) || 1;
        const mag = Math.min(1, Math.hypot(sx, sy));
        vx = (ix / len) * SPEED * mag;
        vy = (iy / len) * SPEED * mag;
        path = [];
        target = null;
      } else if (path.length) {
        if (s.activity?.kind === 'pc') s.activity = null;
        const [tx, ty] = path[0];
        const dx = tx + 0.5 - player.x, dy = ty + 0.5 - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.08) {
          player.x = tx + 0.5;
          player.y = ty + 0.5;
          path.shift();
          if (!path.length && target) {
            const t = target;
            target = null;
            onArrive(t);
          }
        } else {
          vx = (dx / d) * SPEED;
          vy = (dy / d) * SPEED;
        }
      }
    }
    if (vx || vy) {
      const b = blockedSet(s);
      const nx = player.x + vx * dt, ny = player.y + vy * dt;
      const ok = (x: number, y: number) => {
        const r = 0.22;
        for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
          if (!free(b, Math.floor(cx), Math.floor(cy))) return false;
        }
        return true;
      };
      if (ok(nx, ny)) { player.x = nx; player.y = ny; }
      else if (ok(nx, player.y)) player.x = nx;
      else if (ok(player.x, ny)) player.y = ny;
      // Dirección en pantalla
      const sxv = vx - vy, syv = vx + vy;
      player.left = sxv < -0.01 ? true : sxv > 0.01 ? false : player.left;
      player.facing = syv < -0.01 ? 'back' : 'front';
      player.step += dt * 12;
    } else {
      player.step = 0;
    }
  }

  function nearby(): ObjId | null {
    let best: ObjId | null = null, bd = 0.9;
    for (const o of objsOf(getState())) {
      const d = Math.hypot(o.use[0] + 0.5 - player.x, o.use[1] + 0.5 - player.y);
      if (d < bd) { bd = d; best = o.id; }
    }
    return best;
  }

  // ---------- Dibujo ----------
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    // En pantallas angostas se recortan un poco las esquinas para ver la casa más grande.
    const home = homeOf(getState());
    const span = (home.w + home.h) / 2;
    const roomW = w < 600 ? span * TW * (home.w > 8 ? 1 : 0.94) : span * TW + 40, roomH = span * TH + WALL + 40;
    const scale = Math.min(w / roomW, h / roomH) * 1.0;
    const cx = ((home.w - home.h) * TW) / 4;
    view = { scale, ox: w / 2 - cx * scale, oy: (h - (span * TH + WALL) * scale) / 2 + WALL * scale };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Una mini tele animada: cambia de programa cada pocos segundos. */
  function tvShow(x: number, ya: number, yb: number, za: number, zb: number) {
    const P = (u: number, v: number) => toScreen(x, ya + (yb - ya) * u, za + (zb - za) * v);
    const quad = (u0: number, v0: number, u1: number, v1: number, c: string) => poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], c);
    const prog = Math.floor(time / 4) % 3;
    const k = time % 4;
    if (prog === 0) {
      // Caricatura: cielo, pasto y una pelota que rebota.
      quad(0, 0.3, 1, 1, '#7dd3fc');
      quad(0, 0, 1, 0.3, '#4ade80');
      const u = 0.1 + ((k / 4) * 0.8);
      const v = 0.32 + Math.abs(Math.sin(time * 4)) * 0.45;
      quad(u - 0.06, v, u + 0.06, v + 0.14, '#f97316');
      quad(0.75, 0.8, 0.9, 0.92, '#fde047');
    } else if (prog === 1) {
      // Noticias de la bolsa: una línea que sube y baja.
      quad(0, 0, 1, 1, '#1e3a8a');
      quad(0, 0, 1, 0.18, '#dc2626');
      let prev = 0.5;
      for (let i = 0; i < 10; i++) {
        const u = 0.08 + i * 0.09;
        const vv = 0.45 + Math.sin(i * 1.3 + time * 2) * 0.18;
        quad(u, Math.min(prev, vv), u + 0.07, Math.max(prev, vv) + 0.04, vv >= prev ? '#22c55e' : '#f87171');
        prev = vv;
      }
    } else {
      // Fútbol: cancha y jugadores que corren.
      quad(0, 0, 1, 1, '#16a34a');
      quad(0.49, 0, 0.51, 1, '#bbf7d0');
      const a = (Math.sin(time * 2) + 1) / 2;
      quad(0.15 + a * 0.3, 0.3, 0.22 + a * 0.3, 0.55, '#ef4444');
      quad(0.7 - a * 0.25, 0.4, 0.77 - a * 0.25, 0.65, '#3b82f6');
      const bu = 0.2 + a * 0.55;
      quad(bu, 0.12, bu + 0.05, 0.2, '#fff');
    }
    // Brillo de pantalla.
    quad(0, 0, 1, 1, `rgba(255,255,255,${0.04 + 0.04 * Math.sin(time * 9)})`);
  }

  function poly(pts: { x: number; y: number }[], fill: string, stroke?: string) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    }
  }

  /** Caja isométrica (mueble) desde (x, y) con ancho w, fondo d, alto h, sobre z. */
  function box(x: number, y: number, w: number, d: number, h: number, top: string, left: string, right: string, z = 0) {
    const P = (a: number, b: number, c: number) => toScreen(a, b, (c * 1));
    const edge = 'rgba(40,25,20,0.35)';
    poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], left, edge);
    poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], right, edge);
    poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top, edge);
  }

  /** Rectángulo pegado a la pared izquierda (x = 0). */
  function wallL(y1: number, y2: number, z1: number, z2: number, fill: string) {
    poly([toScreen(0, y1, z1), toScreen(0, y2, z1), toScreen(0, y2, z2), toScreen(0, y1, z2)], fill, 'rgba(40,25,20,0.3)');
  }
  /** Rectángulo pegado a la pared derecha (y = 0). */
  function wallR(x1: number, x2: number, z1: number, z2: number, fill: string) {
    poly([toScreen(x1, 0, z1), toScreen(x2, 0, z1), toScreen(x2, 0, z2), toScreen(x1, 0, z2)], fill, 'rgba(40,25,20,0.3)');
  }

  function drawRoom(s: GameState, night: number) {
    // Paredes
    const home = homeOf(s);
    const W = home.w, H = home.h;
    poly([toScreen(0, 0), toScreen(0, H), toScreen(0, H, WALL), toScreen(0, 0, WALL)], home.walls[0]);
    poly([toScreen(0, 0), toScreen(W, 0), toScreen(W, 0, WALL), toScreen(0, 0, WALL)], home.walls[1]);
    // Zócalo
    wallL(0, H, 0, 10, '#b98a5c');
    wallR(0, W, 0, 10, '#a77a4e');
    // Borde superior
    wallL(0, H, WALL - 6, WALL, shade(home.walls[0], -10));
    wallR(0, W, WALL - 6, WALL, shade(home.walls[1], -10));
    // Azulejos del baño en la pared
    if (home.places.includes('shower')) {
      wallR(8, 10, 10, 95, '#e0f2fe');
      for (let i = 0; i < 4; i++) wallR(8, 10, 10 + i * 21, 11 + i * 21, '#bae6fd');
    }
    // Ventana grande del balcón
    if (home.places.includes('balcony')) {
      const sky2 = night > 0.5 ? '#1b2340' : night > 0.15 ? '#f29b6b' : '#8fd3ff';
      wallL(H - 2.6, H - 0.4, 20, 125, '#ffffff');
      wallL(H - 2.5, H - 0.5, 26, 119, sky2);
    }

    // Ventana en la pared derecha
    const sky = night > 0.5 ? '#1b2340' : night > 0.15 ? '#f29b6b' : '#8fd3ff';
    wallR(1, 2.6, 55, 120, '#ffffff');
    wallR(1.12, 2.48, 62, 113, sky);
    if (night > 0.5) {
      g.fillStyle = '#fff8c7';
      for (const [a, z] of [[1.4, 100], [2.1, 80], [1.8, 108]]) {
        const p = toScreen(a, 0, z);
        g.fillRect(p.x, p.y, 2 * view.scale, 2 * view.scale);
      }
    } else {
      const sun = toScreen(2.15, 0, 100);
      g.fillStyle = night > 0.15 ? '#ffcf6b' : '#fff3a6';
      g.beginPath();
      g.arc(sun.x, sun.y, 7 * view.scale, 0, Math.PI * 2);
      g.fill();
    }
    wallR(1.79, 1.81, 62, 113, '#ffffff');

    // Puerta en la pared izquierda
    wallL(0.12, 0.98, 0, 108, '#8b5a3c');
    wallL(0.2, 0.9, 8, 100, '#a26a45');
    const knob = toScreen(0, 0.82, 52);
    g.fillStyle = '#f5c542';
    g.beginPath();
    g.arc(knob.x, knob.y, 3 * view.scale, 0, Math.PI * 2);
    g.fill();

    // Póster
    if (s.deco.includes('poster')) {
      wallL(5.1, 6.6, 70, 128, '#1f2937');
      const c = toScreen(0, 5.85, 99);
      g.fillStyle = '#22c55e';
      g.font = `bold ${13 * view.scale}px system-ui`;
      g.textAlign = 'center';
      g.fillText('BULL', c.x, c.y + 4 * view.scale);
    }
    // Cuadro simple siempre (decoración base)
    wallR(5.4, 6.4, 80, 118, '#fdf6e3');
    wallR(5.5, 6.3, 86, 112, '#7cc4a4');

    // Piso de madera
    const ZONE_FLOOR = { bath: ['#f8fafc', '#dbeafe'], balcony: ['#9ca3af', '#a8b0bb'], gym: ['#374151', '#3f4a5a'], office: ['#7c3aed', '#6d28d9'] } as const;
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        const z = zoneOf(s, x, y);
        const pal = z ? ZONE_FLOOR[z] : home.floor;
        const c = (x + y) % 2 ? pal[0] : pal[1];
        poly([toScreen(x, y), toScreen(x + 1, y), toScreen(x + 1, y + 1), toScreen(x, y + 1)], c, 'rgba(120,70,30,0.18)');
      }
    }
    // Alfombra
    if (s.deco.includes('rug')) {
      poly([toScreen(4.2, 4.2), toScreen(6.4, 4.2), toScreen(6.4, 6.4), toScreen(4.2, 6.4)], '#e07a5f');
      poly([toScreen(4.45, 4.45), toScreen(6.15, 4.45), toScreen(6.15, 6.15), toScreen(4.45, 6.15)], '#f2cc8f');
    }
  }

  type Drawable = { depth: number; draw: () => void };

  function furniture(s: GameState, act: ActivityKind | undefined): Drawable[] {
    const out: Drawable[] = [];
    const F = s.furniture;
    const t = time;

    // Cama
    out.push({
      depth: 0 + 2 + 5 + 2 - 1.5,
      draw: () => {
        const blanket = ['#5b8def', '#e76f51', '#c0392b'][F.bed] ?? '#5b8def';
        if (F.bed === 0) {
          box(0.1, 5.1, 1.8, 1.8, 10, '#f4f1ea', '#d9d4c7', '#e8e3d6');
          box(0.15, 5.15, 0.6, 1.7, 6, '#ffffff', '#ddd', '#eee', 10);
          box(0.8, 5.15, 1.05, 1.7, 4, blanket, '#3f6fc9', '#4b7ee0', 10);
        } else {
          const h = F.bed === 2 ? 70 : 45;
          box(0, 5, 0.25, 2, h, '#8b5a3c', '#6f452c', '#7b4e33');
          box(0.25, 5.05, 1.7, 1.9, 22, '#9c6a48', '#7d5136', '#8a5a3d');
          box(0.3, 5.1, 1.6, 1.8, 8, '#f4f1ea', '#ddd', '#eee', 22);
          box(0.35, 5.2, 0.5, 1.6, 7, '#ffffff', '#e5e5e5', '#f2f2f2', 30);
          box(0.9, 5.1, 1.05, 1.8, 5, blanket, 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.08)', 30);
        }
        if (act === 'sleep' || act === 'nap') {
          const head = toScreen(0.6, 6, F.bed === 0 ? 22 : 42);
          drawSleeper(s, head.x, head.y);
          const z = toScreen(0.8, 5.6, 90);
          g.fillStyle = '#ffffff';
          g.font = `bold ${(14 + Math.sin(t * 3) * 2) * view.scale}px system-ui`;
          g.fillText('Zzz', z.x + Math.sin(t * 2) * 4, z.y);
        }
      },
    });

    // Escritorio y PC
    out.push({
      depth: 3 + 0 + 2 + 1 - 1.4,
      draw: () => {
        box(3, 0.05, 2, 0.9, 40, '#b07d52', '#8f6140', '#9c6b47');
        const on = act === 'pc' || act === 'study';
        const scr = (x: number, w: number) => {
          box(x, 0.15, w, 0.12, 34, '#222', '#1a1a1a', '#2b2b2b', 46);
          const glow = on ? '#3b82f6' : '#0f172a';
          poly([toScreen(x + 0.05, 0.27, 50), toScreen(x + w - 0.05, 0.27, 50), toScreen(x + w - 0.05, 0.27, 76), toScreen(x + 0.05, 0.27, 76)], glow);
          if (on) {
            g.strokeStyle = '#22c55e';
            g.lineWidth = 1.5 * view.scale;
            g.beginPath();
            for (let i = 0; i <= 6; i++) {
              const p = toScreen(x + 0.1 + (i / 6) * (w - 0.2), 0.27, 58 + ((Math.sin(i * 1.7 + t * 2) + 1) * 7));
              i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
            }
            g.stroke();
          }
          box(x + w / 2 - 0.05, 0.18, 0.1, 0.08, 6, '#333', '#222', '#2a2a2a', 40);
        };
        if (F.desk === 0) {
          box(3.6, 0.35, 0.7, 0.4, 3, '#9ca3af', '#6b7280', '#7c8591', 40);
          box(3.6, 0.3, 0.7, 0.06, 26, '#4b5563', '#374151', '#4b5563', 43);
          poly([toScreen(3.65, 0.36, 46), toScreen(4.25, 0.36, 46), toScreen(4.25, 0.36, 66), toScreen(3.65, 0.36, 66)], on ? '#60a5fa' : '#1f2937');
        } else if (F.desk === 1) {
          scr(3.5, 0.9);
          box(4.6, 0.2, 0.3, 0.5, 40, '#374151', '#1f2937', '#2b3646', 40);
        } else {
          scr(3.15, 0.8);
          scr(4.05, 0.8);
        }
        if (F.desk >= 3) {
          const hue = (t * 120) % 360;
          box(3, 0.95, 2, 0.04, 3, `hsl(${hue},90%,60%)`, `hsl(${hue},90%,55%)`, `hsl(${hue},90%,50%)`, 36);
        }
        // Silla
        const chair = F.desk >= 3 ? '#dc2626' : '#4b5563';
        box(3.25, 1.15, 0.6, 0.6, 24, chair, shade(chair, -20), shade(chair, -10));
        if (!(act === 'pc' || act === 'study')) box(3.25, 1.65, 0.6, 0.12, 60, chair, shade(chair, -25), shade(chair, -15));
      },
    });

    // Cocina
    out.push({
      depth: 6 + 0 + 2 + 1 - 1.4,
      draw: () => {
        const counter = F.kitchen === 0 ? '#c7b299' : '#e5e7eb';
        box(6, 0.05, 1.1, 0.9, 42, counter, shade(counter, -25), shade(counter, -12));
        box(6.15, 0.2, 0.35, 0.3, 3, '#374151', '#1f2937', '#2b3646', 42);
        box(6.55, 0.2, 0.35, 0.3, 3, '#374151', '#1f2937', '#2b3646', 42);
        const fridgeH = F.kitchen === 0 ? 70 : F.kitchen === 1 ? 95 : 110;
        const fridge = F.kitchen === 2 ? '#cbd5e1' : '#f8fafc';
        box(7.1, 0.05, 0.85, 0.85, fridgeH, fridge, shade(fridge, -22), shade(fridge, -10));
        if (act === 'eat') {
          const p = toScreen(6.5, 0.5, 60 + Math.sin(t * 6) * 2);
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.beginPath();
          g.arc(p.x, p.y, 5 * view.scale, 0, Math.PI * 2);
          g.fill();
        }
      },
    });

    // Sala: TV en la pared izquierda y sofá
    out.push({
      depth: 0 + 2 + 1 + 2 - 1.5,
      draw: () => {
        box(0.05, 2.1, 0.7, 1.8, 30, '#7b4e33', '#5f3b26', '#6c442d');
        if (F.sofa === 0) {
          box(0.15, 2.5, 0.55, 0.9, 40, '#4b5563', '#374151', '#3f4855', 30);
          poly([toScreen(0.7, 2.6, 38), toScreen(0.7, 3.3, 38), toScreen(0.7, 3.3, 64), toScreen(0.7, 2.6, 64)], '#111827');
          if (act === 'tv') tvShow(0.71, 2.62, 3.28, 39, 63);
        } else {
          const w = F.sofa === 2 ? 1.9 : 1.5;
          const y0 = 3 - w / 2;
          box(0.2, y0, 0.12, w, 55, '#111', '#0b0b0b', '#1a1a1a', 34);
          poly([toScreen(0.32, y0 + 0.06, 38), toScreen(0.32, y0 + w - 0.06, 38), toScreen(0.32, y0 + w - 0.06, 86), toScreen(0.32, y0 + 0.06, 86)], '#0f172a');
          if (act === 'tv') tvShow(0.33, y0 + 0.08, y0 + w - 0.08, 39, 85);
          if (F.sofa === 2) box(0.35, 2.3, 0.3, 0.3, 6, '#111', '#000', '#222', 30);
        }
      },
    });
    out.push({
      depth: 3 + 2 + 1 + 2 - 1.5,
      draw: () => {
        if (F.sofa === 0) {
          box(3.1, 2.4, 0.8, 1.2, 12, '#e9c46a', '#c9a24a', '#d8b25a');
        } else {
          const c = F.sofa === 2 ? '#dc2626' : '#2a9d8f';
          box(3.05, 2.05, 0.9, 1.9, 22, c, shade(c, -25), shade(c, -12));
          box(3.6, 2.05, 0.35, 1.9, 48, c, shade(c, -25), shade(c, -12));
          box(3.05, 2.05, 0.9, 0.25, 34, c, shade(c, -25), shade(c, -12));
          box(3.05, 3.7, 0.9, 0.25, 34, c, shade(c, -25), shade(c, -12));
        }
      },
    });

    const home = homeOf(s);
    // Baño: ducha con mampara e inodoro
    if (home.places.includes('shower')) {
      out.push({
        depth: 9 + 0 + 1 + 1 - 1.4,
        draw: () => {
          box(9.05, 0.05, 0.9, 0.9, 6, '#e2e8f0', '#cbd5e1', '#d6dee8');
          box(9.05, 0.05, 0.05, 0.9, 120, 'rgba(186,230,253,0.5)', 'rgba(186,230,253,0.35)', 'rgba(186,230,253,0.45)', 6);
          box(9.5, 0.1, 0.1, 0.1, 10, '#94a3b8', '#64748b', '#7c8aa0', 110);
          if (act === 'shower') {
            g.fillStyle = 'rgba(147,197,253,0.8)';
            for (let i = 0; i < 12; i++) {
              const p = toScreen(9.3 + ((i * 37) % 5) / 10, 0.3 + ((i * 13) % 5) / 10, 100 - ((time * 160 + i * 23) % 90));
              g.fillRect(p.x, p.y, 2 * view.scale, 6 * view.scale);
            }
            const st = toScreen(9.5, 0.5, 130 + Math.sin(time * 2) * 6);
            g.fillStyle = 'rgba(255,255,255,0.5)';
            g.beginPath();
            g.arc(st.x, st.y, 18 * view.scale, 0, Math.PI * 2);
            g.fill();
          }
          box(8.15, 1.25, 0.5, 0.55, 24, '#f8fafc', '#e2e8f0', '#edf2f7');
          box(8.15, 1.25, 0.15, 0.55, 46, '#f8fafc', '#e2e8f0', '#edf2f7');
        },
      });
    }
    // Oficina: librero grande y sillón de lectura
    if (home.places.includes('office')) {
      out.push({
        depth: 10 + 0 + 2 + 1 - 1.4,
        draw: () => {
          box(10.05, 0.05, 1.9, 0.6, 130, '#6b3f26', '#4f2e1c', '#5d3621');
          for (let r = 0; r < 4; r++) {
            ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'].forEach((c, i) => {
              if ((i + r) % 3 === 0) return;
              box(10.15 + i * 0.28, 0.1, 0.2, 0.4, 22, c, shade(c, -25), shade(c, -12), 8 + r * 30);
            });
          }
          const lamp = toScreen(11.4, 1.3, 0);
          void lamp;
          box(11.1, 1.2, 0.7, 0.7, 26, '#7c2d12', '#5b210d', '#6b2810');
          box(11.6, 1.2, 0.2, 0.7, 55, '#7c2d12', '#5b210d', '#6b2810');
        },
      });
    }
    // Gimnasio: caminadora y pesas
    if (home.places.includes('gym')) {
      out.push({
        depth: 11 + 4 + 1 + 2 - 1.4,
        draw: () => {
          box(11.05, 3.9, 0.9, 1.9, 14, '#111827', '#0b1220', '#1f2937');
          const belt = act === 'gym' ? `hsl(0,0%,${20 + ((time * 400) % 20)}%)` : '#1f2937';
          box(11.15, 4.0, 0.7, 1.6, 2, belt, belt, belt, 14);
          box(11.1, 3.9, 0.1, 0.1, 80, '#6b7280', '#4b5563', '#555f6d', 14);
          box(11.8, 3.9, 0.1, 0.1, 80, '#6b7280', '#4b5563', '#555f6d', 14);
          box(11.1, 3.9, 0.8, 0.25, 8, '#374151', '#1f2937', '#2b3646', 94);
          box(10.2, 3.15, 0.25, 0.25, 12, '#ef4444', '#b91c1c', '#dc2626');
          box(10.6, 3.15, 0.25, 0.25, 12, '#ef4444', '#b91c1c', '#dc2626');
        },
      });
    }
    // Balcón: baranda, silla y plantas
    if (home.places.includes('balcony')) {
      const bx = home.w - 2, by = home.h - 2;
      out.push({
        depth: bx + by + 3.5,
        draw: () => {
          box(bx + 1.15, by + 1.15, 0.7, 0.7, 20, '#f59e0b', '#d97706', '#ea8a0c');
          box(bx + 1.7, by + 1.15, 0.15, 0.7, 50, '#f59e0b', '#d97706', '#ea8a0c');
          box(bx + 0.1, by + 1.4, 0.45, 0.45, 18, '#a0522d', '#7a3d21', '#8b4726');
          leaf(toScreen(bx + 0.32, by + 1.62, 34));
        },
      });
      out.push({
        depth: bx + by + 4.5,
        draw: () => {
          const rail = '#e5e7eb';
          box(bx, by + 1.95, 2, 0.05, 40, rail, shade(rail, -20), shade(rail, -10));
          box(bx + 1.95, by, 0.05, 2, 40, rail, shade(rail, -20), shade(rail, -10));
        },
      });
    }

    // Decoración
    if (s.deco.includes('plant')) out.push({ depth: 7 + 7 + 1, draw: () => { box(7.25, 7.25, 0.5, 0.5, 22, '#a0522d', '#7a3d21', '#8b4726'); leaf(toScreen(7.5, 7.5, 40)); } });
    if (s.deco.includes('lamp')) out.push({
      depth: 5 + 0 + 1,
      draw: () => {
        const night = nightLevel(s);
        box(5.4, 0.35, 0.2, 0.2, 95, '#374151', '#1f2937', '#2b3646');
        box(5.2, 0.15, 0.6, 0.6, 22, '#fde68a', '#f5c542', '#fbd44d', 95);
        if (night > 0.2) {
          const p = toScreen(5.5, 0.45, 90);
          const grd = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 140 * view.scale);
          grd.addColorStop(0, `rgba(255,220,130,${0.35 * night})`);
          grd.addColorStop(1, 'rgba(255,220,130,0)');
          g.fillStyle = grd;
          g.fillRect(p.x - 150 * view.scale, p.y - 150 * view.scale, 300 * view.scale, 300 * view.scale);
        }
      },
    });
    if (s.deco.includes('shelf')) out.push({
      depth: 7 + 3 + 1,
      draw: () => {
        box(7.1, 3.1, 0.8, 0.8, 90, '#8b5a3c', '#6f452c', '#7b4e33');
        ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'].forEach((c, i) => box(7.2 + i * 0.17, 3.15, 0.12, 0.6, 18, c, shade(c, -25), shade(c, -12), 60));
      },
    });
    return out;
  }

  function leaf(p: { x: number; y: number }) {
    g.fillStyle = '#2f9e44';
    for (const [dx, dy, r] of [[0, -14, 12], [-10, -4, 10], [10, -4, 10], [0, -26, 9]]) {
      g.beginPath();
      g.arc(p.x + dx * view.scale, p.y + dy * view.scale, r * view.scale, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawSleeper(s: GameState, x: number, y: number) {
    g.save();
    g.translate(x, y);
    g.scale(view.scale, view.scale);
    g.fillStyle = ['#f6d3b3', '#e8b48c', '#c98d5e', '#9c6640', '#6b4428'][s.avatar.skin];
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function playerDrawable(s: GameState, act: ActivityKind | undefined): Drawable | null {
    if (act === 'work' || act === 'sleep' || act === 'nap' || act === 'out' || act === 'hospital') return null;
    let px = player.x, py = player.y, sitting = false, left = player.left, facing = player.facing;
    if (act === 'tv') { px = 3.55; py = 3; sitting = true; left = true; facing = 'front'; }
    if (act === 'pc' || act === 'study') { px = 3.6; py = 1.4; sitting = true; left = false; facing = 'back'; }
    if (act === 'study' && player.x >= 9.5 && homeOf(s).places.includes('office')) { px = 11.45; py = 1.55; left = true; facing = 'front'; }
    if (act === 'eat') { left = false; facing = 'back'; }
    if (act === 'shower') { px = 9.5; py = 0.55; facing = 'front'; }
    if (act === 'relax') { const h = homeOf(s); px = h.w - 0.55; py = h.h - 0.5; sitting = true; left = true; facing = 'front'; }
    if (act === 'gym') { px = 11.5; py = 4.7; facing = 'back'; left = true; }
    const busy = !!act && act !== 'pc' && act !== 'gym';
    return {
      depth: px + py + (sitting ? 0.2 : 0),
      draw: () => {
        const p = toScreen(px, py);
        g.save();
        g.translate(p.x, p.y - (act === 'gym' ? 14 * view.scale : 0));
        g.scale(view.scale, view.scale);
        drawAvatar(g, s.avatar, 0, 0, { left, facing, step: act === 'gym' ? time * 14 : busy ? 0 : player.step, sitting });
        g.restore();
      },
    };
  }

  function nightLevel(s: GameState) {
    const m = clockMinutes(s);
    if (m >= 21 * 60 || m < 5 * 60) return 1;
    if (m >= 18 * 60) return (m - 18 * 60) / 180;
    if (m < 7 * 60) return 1 - (m - 5 * 60) / 120;
    return 0;
  }

  let lastAct: ActivityKind | undefined;
  let lastHome = '';
  function render(dt: number) {
    time += dt;
    const s = getState();
    // Con piloto automático el personaje aparece junto al mueble que usa.
    if (homeOf(s).id !== lastHome) {
      lastHome = homeOf(s).id;
      player.x = 3.5;
      player.y = 5.5;
      path = [];
      target = null;
    }
    const nowAct = s.activity?.kind;
    if (nowAct !== lastAct) {
      if (nowAct && s.autopilot && nowAct !== 'pc') {
        const o = objsOf(s).find((x) => x.id === ACTIVITY_OBJ[nowAct]) ?? OBJS[0];
        player.x = o.use[0] + 0.5;
        player.y = o.use[1] + 0.5;
        path = [];
        target = null;
      }
      lastAct = nowAct;
    }
    update(dt);
    resize();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const night = nightLevel(s);
    // Fondo
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, night > 0.5 ? '#141a2e' : '#2b3a55');
    bg.addColorStop(1, night > 0.5 ? '#0b0f1c' : '#1b2538');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    drawRoom(s, night);
    const act = s.activity?.kind;
    const items = furniture(s, act);
    const pd = playerDrawable(s, act);
    if (pd) items.push(pd);
    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) it.draw();

    // Indicador del destino
    if (path.length) {
      const [tx, ty] = path[path.length - 1];
      poly([toScreen(tx + 0.3, ty + 0.3), toScreen(tx + 0.7, ty + 0.3), toScreen(tx + 0.7, ty + 0.7), toScreen(tx + 0.3, ty + 0.7)], 'rgba(255,255,255,0.35)');
    }

    // Noche
    if (night > 0) {
      g.fillStyle = `rgba(10,14,40,${0.42 * night})`;
      g.fillRect(0, 0, w, h);
    }
  }

  return {
    render,
    setJoystick: (x, y) => { joy.x = x; joy.y = y; if (x || y) { path = []; target = null; } },
    nearby,
    walkTo: (id) => { const o = objsOf(getState()).find((x) => x.id === id); if (o) goTo(o.use, id); },
    playerScreen: () => toScreen(player.x, player.y, 70),
    moving: () => player.step > 0,
  };
}


function shade(hex: string, pct: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (c * pct) / 100)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
