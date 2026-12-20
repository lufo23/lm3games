// La casa en vista isométrica: dibuja el cuarto, los muebles y al personaje,
// y maneja el movimiento (clic/toque, WASD y joystick).

import { clockMinutes, homeOf, netWorth } from '../game/engine';
import { viewTier } from '../game/progress';
import type { ActivityKind, GameState } from '../game/types';
import { drawAvatar, drawSleepingHead, type AvatarAction } from './avatar';
import { VISITORS } from '../game/career';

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
  shower: 'shower', relax: 'balcony', gym: 'gym', game: 'sofa', pet: 'sofa',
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
  /** Modo de muestra (pantalla de inicio): el personaje pasea solo. */
  setDemo(on: boolean): void;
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
  let demo = false;
  let nextDemo = 0;
  const cat = { x: 5.5, y: 5.5, tx: 5.5, ty: 5.5, wait: 2, left: false };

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
    if (demo || (e.target as HTMLElement)?.closest?.('input,textarea,.pc')) return;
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
    if (demo && !path.length && time > nextDemo) {
      nextDemo = time + 2 + Math.random() * 3;
      const h = homeOf(s);
      const b = blockedSet(s);
      for (let i = 0; i < 20; i++) {
        const tx = Math.floor(Math.random() * h.w), ty = Math.floor(Math.random() * h.h);
        if (free(b, tx, ty)) { goTo([tx, ty], null); break; }
      }
    }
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
    const P = (a: number, b: number, c: number) => toScreen(a, b, c);
    const edge = 'rgba(40,25,20,0.35)';
    poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], left, edge);
    poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], right, edge);
    poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top, edge);
    // Brillo en la arista de arriba
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1;
    g.beginPath();
    const a = P(x, y + d, z + h), b = P(x + w, y + d, z + h), c = P(x + w, y, z + h);
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.lineTo(c.x, c.y);
    g.stroke();
  }

  /** Caja con un color: calcula sola las caras oscuras. */
  function cbox(x: number, y: number, w: number, d: number, h: number, c: string, z = 0) {
    box(x, y, w, d, h, shade(c, 6), shade(c, -22), shade(c, -10), z);
  }

  /** Cuatro patas delgadas. */
  function legs(x: number, y: number, w: number, d: number, h: number, c: string, z = 0) {
    const t = 0.08;
    for (const [lx, ly] of [[x, y], [x + w - t, y], [x, y + d - t], [x + w - t, y + d - t]]) cbox(lx, ly, t, t, h, c, z);
  }

  /** Rectángulo sobre la cara frontal izquierda (plano y fijo). */
  function faceY(x1: number, x2: number, y: number, z1: number, z2: number, fill: string, stroke?: string) {
    poly([toScreen(x1, y, z1), toScreen(x2, y, z1), toScreen(x2, y, z2), toScreen(x1, y, z2)], fill, stroke);
  }
  /** Rectángulo sobre la cara frontal derecha (plano x fijo). */
  function faceX(x: number, y1: number, y2: number, z1: number, z2: number, fill: string, stroke?: string) {
    poly([toScreen(x, y1, z1), toScreen(x, y2, z1), toScreen(x, y2, z2), toScreen(x, y1, z2)], fill, stroke);
  }
  /** Elipse acostada (sobre una superficie horizontal), radio en baldosas. */
  function flatEllipse(cx: number, cy: number, z: number, r: number, fill: string, stroke?: string) {
    const p = toScreen(cx, cy, z);
    g.beginPath();
    g.ellipse(p.x, p.y, r * 45 * view.scale, r * 22.6 * view.scale, 0, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    }
  }

  /** Rectángulo pegado a la pared izquierda (x = 0). */
  function wallL(y1: number, y2: number, z1: number, z2: number, fill: string) {
    poly([toScreen(0, y1, z1), toScreen(0, y2, z1), toScreen(0, y2, z2), toScreen(0, y1, z2)], fill, 'rgba(40,25,20,0.3)');
  }
  /** Rectángulo pegado a la pared derecha (y = 0). */
  function wallR(x1: number, x2: number, z1: number, z2: number, fill: string) {
    poly([toScreen(x1, 0, z1), toScreen(x2, 0, z1), toScreen(x2, 0, z2), toScreen(x1, 0, z2)], fill, 'rgba(40,25,20,0.3)');
  }

  // Dibujar "sobre" una pared, como en un papel: u = px a lo largo de la pared, v = px hacia abajo.
  const SEG = Math.hypot(TW / 2, TH / 2); // px de pared por baldosa
  const KX = TW / 2 / SEG, KY = TH / 2 / SEG;
  function onWallR(x: number, z: number, fn: () => void) {
    const p = toScreen(x, 0, z);
    g.save();
    g.translate(p.x, p.y);
    g.transform(KX * view.scale, KY * view.scale, 0, view.scale, 0, 0);
    fn();
    g.restore();
  }
  /** En la pared izquierda u avanza hacia la esquina (y más chico), así el texto se lee bien. */
  function onWallL(y: number, z: number, fn: () => void) {
    const p = toScreen(0, y, z);
    g.save();
    g.translate(p.x, p.y);
    g.transform(KX * view.scale, -KY * view.scale, 0, view.scale, 0, 0);
    fn();
    g.restore();
  }
  function rect(x: number, y: number, w: number, h: number, fill: string, stroke?: string, r = 0) {
    g.beginPath();
    if (r) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1.2;
      g.stroke();
    }
  }

  function skyColors(night: number): [string, string] {
    if (night > 0.5) return ['#0f1733', '#24305c'];
    if (night > 0.15) return ['#f59e6b', '#fcd38d'];
    return ['#5fb8f5', '#bfe6ff'];
  }

  /** Una ventana con marco, cielo, cortinas y repisa. w y h en px de pared. */
  function windowArt(w: number, h: number, night: number, opts: { curtains?: string; city?: boolean; door?: boolean; tier?: number } = {}) {
    const [s1, s2] = skyColors(night);
    rect(-4, -4, w + 8, h + 8, '#f8fafc', 'rgba(40,25,20,0.35)', 3);
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, s1);
    grd.addColorStop(1, s2);
    rect(0, 0, w, h, grd as unknown as string);
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    if (night > 0.5) {
      g.fillStyle = '#fff8c7';
      for (let i = 0; i < 9; i++) g.fillRect((i * 37) % w, (i * 23) % (h * 0.6), 1.6, 1.6);
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(w * 0.72, h * 0.25, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = s1;
      g.beginPath();
      g.arc(w * 0.72 + 3.5, h * 0.25 - 2, 6, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = night > 0.15 ? '#ffb347' : '#fff3a6';
      g.beginPath();
      g.arc(w * 0.7, h * (0.3 + night), 8, 0, Math.PI * 2);
      g.fill();
      // Nubes que se mueven despacio
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [k, yy] of [[0, 0.22], [0.5, 0.45]]) {
        const cx = ((time * 3 + k * w * 2) % (w + 40)) - 20;
        g.beginPath();
        g.arc(cx, h * yy, 5, 0, Math.PI * 2);
        g.arc(cx + 6, h * yy - 3, 6, 0, Math.PI * 2);
        g.arc(cx + 12, h * yy, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Vista según tu patrimonio: muro → barrio → ciudad → rascacielos → mar con yate.
    const tier = opts.tier ?? 2;
    const lit = night > 0.3;
    if (tier === 0) {
      rect(0, h * 0.12, w, h, '#9c4a2f');
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let yy = h * 0.12; yy < h; yy += 6) {
        g.fillRect(0, yy, w, 1);
        const off = Math.round(yy / 6) % 2 ? 0 : 7;
        for (let xx = off; xx < w; xx += 14) g.fillRect(xx, yy, 1, 6);
      }
      if (lit) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, h); }
    } else if (tier === 1) {
      const hs: [number, number, string][] = [[-2, 16, '#e9c46a'], [14, 20, '#f4a261'], [30, 14, '#90be6d'], [44, 22, '#e5989b'], [60, 17, '#a8dadc'], [74, 19, '#f6bd60']];
      for (const [hx, hh, col] of hs) {
        if (hx > w) continue;
        const by = h - hh;
        rect(hx, by, 15, hh, lit ? '#3b3f5c' : col);
        g.fillStyle = lit ? '#2a2d45' : '#9b2c2c';
        g.beginPath(); g.moveTo(hx - 1, by); g.lineTo(hx + 7.5, by - 7); g.lineTo(hx + 16, by); g.closePath(); g.fill();
        g.fillStyle = lit ? '#fde68a' : '#dbeafe';
        g.fillRect(hx + 4, by + 4, 3, 3);
      }
    } else if (tier === 2) {
      const bs = [[0, 30], [12, 46], [26, 22], [36, 55], [50, 34], [62, 48], [74, 28]];
      for (const [bx, bh] of bs) {
        if (bx > w) continue;
        rect(bx, h - bh, 11, bh, lit ? '#1e2440' : '#7b8db5');
        if (lit) {
          g.fillStyle = '#fde68a';
          for (let wy = h - bh + 5; wy < h - 4; wy += 7) for (let wx = bx + 2; wx < bx + 9; wx += 4) if ((wx * 7 + wy * 3) % 5 < 2) g.fillRect(wx, wy, 1.6, 2.4);
        }
      }
    } else if (tier === 3) {
      const bs = [[-2, 70, 12], [9, 92, 10], [18, 60, 9], [26, 104, 13], [38, 80, 10], [47, 112, 12], [58, 74, 9], [66, 96, 12], [77, 66, 10]];
      for (const [bx, bhp, bw] of bs) {
        if (bx > w) continue;
        const bh = Math.min(h * 0.95, (bhp / 112) * h * 0.92);
        const grd = g.createLinearGradient(bx, 0, bx + bw, 0);
        grd.addColorStop(0, lit ? '#1b2346' : '#8fb3d9');
        grd.addColorStop(1, lit ? '#141a36' : '#6b8fb8');
        rect(bx, h - bh, bw, bh, grd as unknown as string);
        g.fillStyle = lit ? '#fde68a' : 'rgba(255,255,255,0.55)';
        for (let wy = h - bh + 4; wy < h - 3; wy += 5) for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) if (!lit || (wx * 5 + wy * 7) % 4 < 2) g.fillRect(wx, wy, 1.3, 2);
        if (bhp > 100) { g.fillStyle = lit ? '#ef4444' : '#94a3b8'; g.fillRect(bx + bw / 2 - 0.5, h - bh - 6, 1, 6); }
      }
    } else {
      const sea = h * 0.58;
      const sg = g.createLinearGradient(0, sea, 0, h);
      sg.addColorStop(0, lit ? '#1e3a8a' : '#38bdf8');
      sg.addColorStop(1, lit ? '#0f172a' : '#0369a1');
      rect(0, sea, w, h - sea, sg as unknown as string);
      g.fillStyle = lit ? 'rgba(253,230,138,0.5)' : 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 6; i++) g.fillRect(((i * 17 + time * 4) % (w + 10)) - 5, sea + 5 + (i % 3) * 6, 6, 1);
      // Yate
      const yx = w * 0.3 + Math.sin(time * 0.4) * 3, yy = sea + 4 + Math.sin(time * 1.3) * 0.8;
      g.fillStyle = '#f8fafc';
      g.beginPath(); g.moveTo(yx, yy); g.lineTo(yx + 22, yy); g.lineTo(yx + 18, yy + 5); g.lineTo(yx + 3, yy + 5); g.closePath(); g.fill();
      rect(yx + 6, yy - 5, 10, 5, '#e2e8f0');
      g.fillStyle = '#38bdf8'; g.fillRect(yx + 8, yy - 4, 6, 2);
      // Isla con palmera
      g.fillStyle = lit ? '#14532d' : '#65a30d';
      g.beginPath(); g.ellipse(w * 0.82, sea + 1, 12, 4, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#78350f'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(w * 0.82, sea - 2); g.quadraticCurveTo(w * 0.84, sea - 10, w * 0.83, sea - 16); g.stroke();
      g.fillStyle = lit ? '#166534' : '#22c55e';
      for (const a of [-0.9, -0.3, 0.3, 0.9]) { g.beginPath(); g.ellipse(w * 0.83 + Math.sin(a) * 5, sea - 16 + Math.abs(a) * 2, 6, 2, a, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
    // Marco en cruz
    g.fillStyle = '#f8fafc';
    g.fillRect(w / 2 - 1.5, 0, 3, h);
    if (!opts.door) g.fillRect(0, h * 0.45 - 1.5, w, 3);
    g.strokeStyle = 'rgba(40,25,20,0.3)';
    g.lineWidth = 1;
    g.strokeRect(0, 0, w, h);
    if (opts.door) {
      g.fillStyle = '#94a3b8';
      g.fillRect(w / 2 - 6, h * 0.55, 2, 10);
      g.fillRect(w / 2 + 4, h * 0.55, 2, 10);
    }
    // Cortinas
    if (opts.curtains) {
      const c = opts.curtains;
      for (const side of [0, 1]) {
        const x0 = side ? w - 6 : -10;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x0, -10);
        g.lineTo(x0 + 16, -10);
        g.quadraticCurveTo(x0 + (side ? 2 : 14), h * 0.5, x0 + 16, h + 12);
        g.lineTo(x0, h + 12);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.15)';
        g.stroke();
      }
      rect(-14, -14, w + 28, 4, '#8b5a3c', undefined, 2);
    }
  }

  function drawRoom(s: GameState, night: number) {
    const home = homeOf(s);
    const W = home.w, H = home.h;
    const [wl, wr] = home.walls;
    // Paredes
    poly([toScreen(0, 0), toScreen(0, H), toScreen(0, H, WALL), toScreen(0, 0, WALL)], wl);
    poly([toScreen(0, 0), toScreen(W, 0), toScreen(W, 0, WALL), toScreen(0, 0, WALL)], wr);
    // Rayas suaves del papel tapiz
    for (let i = 0.5; i < H; i += 0.5) wallL(i, i + 0.03, 48, WALL - 6, 'rgba(255,255,255,0.06)');
    for (let i = 0.5; i < W; i += 0.5) wallR(i, i + 0.03, 48, WALL - 6, 'rgba(255,255,255,0.06)');
    // Friso de abajo más oscuro con moldura
    wallL(0, H, 0, 46, shade(wl, -7));
    wallR(0, W, 0, 46, shade(wr, -7));
    wallL(0, H, 44, 48, '#fdfaf3');
    wallR(0, W, 44, 48, '#fdfaf3');
    wallL(0, H, 0, 9, '#9c6b47');
    wallR(0, W, 0, 9, '#8a5d3d');
    // Borde superior
    wallL(0, H, WALL - 6, WALL, shade(wl, -14));
    wallR(0, W, WALL - 6, WALL, shade(wr, -14));
    // Esquina
    poly([toScreen(0, 0, 0), toScreen(0.04, 0, 0), toScreen(0.04, 0, WALL), toScreen(0, 0, WALL)], 'rgba(0,0,0,0.08)');

    // Azulejos del baño
    if (home.places.includes('shower')) {
      onWallR(8, 98, () => {
        const w = SEG * 2;
        rect(0, 0, w, 88, '#e0f2fe');
        g.strokeStyle = '#bae6fd';
        g.lineWidth = 1;
        for (let yy = 0; yy <= 88; yy += 11) { g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); }
        for (let xx = 0; xx <= w; xx += 11) { g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, 88); g.stroke(); }
        // Espejo
        rect(w - 28, 8, 20, 26, '#cbd5e1', 'rgba(40,25,20,0.3)', 4);
        rect(w - 26, 10, 16, 22, '#e0f2fe', undefined, 3);
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(w - 22, 12, 2, 16);
      });
    }
    // Ventanal / puerta del balcón
    if (home.places.includes('balcony')) {
      onWallL(H - 0.4, 122, () => windowArt(SEG * 2.1, 112, night, { city: true, door: true, tier: viewTier(netWorth(s)) }));
    }
    // Ventana con cortinas en la pared derecha
    onWallR(1, 120, () => windowArt(SEG * 1.6, 64, night, { curtains: '#e76f51', tier: viewTier(netWorth(s)) }));
    // Repisa de la ventana
    cbox(0.92, 0, 1.76, 0.14, 3, '#f8fafc', 52);

    // Puerta con tableros
    onWallL(0.98, 110, () => {
      const w = SEG * 0.86;
      rect(-3, -3, w + 6, 113, '#6f452c', 'rgba(40,25,20,0.4)', 2);
      rect(0, 0, w, 110, '#9a6440');
      rect(4, 6, w - 8, 40, '#a8714b', 'rgba(60,35,20,0.35)', 2);
      rect(4, 54, w - 8, 48, '#a8714b', 'rgba(60,35,20,0.35)', 2);
      g.fillStyle = '#f5c542';
      g.beginPath();
      g.arc(w - 6, 54, 2.6, 0, Math.PI * 2);
      g.fill();
      // Felpudo
    });
    poly([toScreen(0.05, 0.15), toScreen(0.55, 0.15), toScreen(0.55, 0.95), toScreen(0.05, 0.95)], '#7c5b3a');

    // Póster del toro
    if (s.deco.includes('poster')) {
      onWallL(6.6, 128, () => {
        const w = SEG * 1.5;
        rect(-3, -3, w + 6, 64, '#0f172a', 'rgba(0,0,0,0.4)', 2);
        rect(0, 0, w, 58, '#111827');
        g.strokeStyle = '#22c55e';
        g.lineWidth = 2.2;
        g.beginPath();
        for (let i = 0; i <= 8; i++) {
          const xx = 4 + (i / 8) * (w - 8);
          const yy = 48 - i * 3.5 - (i % 2 ? 6 : 0);
          i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();
        g.fillStyle = '#22c55e';
        g.font = 'bold 12px system-ui';
        g.textAlign = 'center';
        g.fillText('BULL RUN', w / 2, 16);
      });
    }
    // Cuadro con paisaje
    onWallR(5.4, 120, () => {
      const w = SEG;
      rect(-3, -3, w + 6, 42, '#b8860b', 'rgba(40,25,20,0.4)', 2);
      rect(0, 0, w, 36, '#9ad0f5');
      g.fillStyle = '#4ade80';
      g.fillRect(0, 26, w, 10);
      g.fillStyle = '#64748b';
      g.beginPath();
      g.moveTo(2, 28); g.lineTo(13, 10); g.lineTo(22, 26); g.lineTo(27, 16); g.lineTo(w - 1, 28);
      g.closePath();
      g.fill();
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.moveTo(10, 15); g.lineTo(13, 10); g.lineTo(16, 15);
      g.closePath();
      g.fill();
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(w - 8, 8, 4, 0, Math.PI * 2);
      g.fill();
    });
    // Diplomas de los cursos que terminaste
    if (s.courses.length) {
      onWallL(3.7, 124, () => {
        s.courses.slice(0, 4).forEach((_, i) => {
          const x = i * 20;
          rect(x - 1.5, -1.5, 18, 22, '#b8860b', 'rgba(40,25,20,0.4)', 1);
          rect(x, 0, 15, 19, '#fffbeb');
          g.fillStyle = '#94a3b8';
          g.fillRect(x + 3, 4, 9, 1);
          g.fillRect(x + 3, 7, 9, 1);
          g.fillRect(x + 3, 10, 6, 1);
          g.fillStyle = '#dc2626';
          g.beginPath(); g.arc(x + 10.5, 14.5, 2.4, 0, Math.PI * 2); g.fill();
        });
      });
    }
    // Reloj de pared con la hora del juego
    onWallR(3.85, 136, () => {
      const m = clockMinutes(s);
      const cx = 12, cy = 12;
      g.fillStyle = '#1f2937';
      g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffdf5';
      g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1f2937';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.fillRect(cx + Math.sin(a) * 8 - 0.6, cy - Math.cos(a) * 8 - 0.6, 1.2, 1.2);
      }
      const hA = ((m / 60) % 12) / 12 * Math.PI * 2, mA = (m % 60) / 60 * Math.PI * 2;
      g.strokeStyle = '#111827';
      g.lineCap = 'round';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(hA) * 5, cy - Math.cos(hA) * 5); g.stroke();
      g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(mA) * 8, cy - Math.cos(mA) * 8); g.stroke();
      g.lineCap = 'butt';
      g.fillStyle = '#ef4444';
      g.beginPath(); g.arc(cx, cy, 1.4, 0, Math.PI * 2); g.fill();
    });

    // Piso
    const ZONE_FLOOR = { bath: ['#f8fafc', '#dbeafe'], balcony: ['#9ca3af', '#a8b0bb'], gym: ['#374151', '#3f4a5a'], office: ['#5b4636', '#54402f'] } as const;
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        const z = zoneOf(s, x, y);
        if (z) {
          const pal = ZONE_FLOOR[z];
          poly([toScreen(x, y), toScreen(x + 1, y), toScreen(x + 1, y + 1), toScreen(x, y + 1)], (x + y) % 2 ? pal[0] : pal[1], 'rgba(0,0,0,0.12)');
          continue;
        }
        // Tablones de madera: 3 por baldosa, con uniones alternadas.
        const pal = home.floor;
        for (let k = 0; k < 3; k++) {
          const v = (x * 7 + y * 13 + k * 5) % 4;
          const c = shade(v % 2 ? pal[0] : pal[1], v === 3 ? -5 : v === 0 ? 4 : 0);
          const y0 = y + k / 3, y1 = y + (k + 1) / 3;
          poly([toScreen(x, y0), toScreen(x + 1, y0), toScreen(x + 1, y1), toScreen(x, y1)], c);
          // Unión del tablón
          const sx = x + ((x * 3 + y * 5 + k * 2) % 3 + 0.5) / 3;
          const a = toScreen(sx, y0), b = toScreen(sx, y1);
          g.strokeStyle = 'rgba(90,50,20,0.25)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        g.strokeStyle = 'rgba(90,50,20,0.18)';
        for (let k = 0; k <= 3; k++) {
          const a = toScreen(x, y + k / 3), b = toScreen(x + 1, y + k / 3);
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      }
    }
    // Sombra suave donde el piso toca las paredes
    poly([toScreen(0, 0), toScreen(W, 0), toScreen(W, 0.25), toScreen(0.25, 0.25)], 'rgba(0,0,0,0.10)');
    poly([toScreen(0, 0), toScreen(0.25, 0.25), toScreen(0.25, H), toScreen(0, H)], 'rgba(0,0,0,0.10)');
    // Luz del sol que entra por la ventana
    if (night < 0.6) {
      const a = 0.2 * (1 - night / 0.6);
      poly([toScreen(1.1, 0.1), toScreen(2.5, 0.1), toScreen(3.6, 2.6), toScreen(2.2, 2.6)], `rgba(255,244,200,${a})`);
    }
    // Alfombra
    if (s.deco.includes('rug')) {
      flatEllipse(5.3, 5.3, 0.5, 1.25, '#e07a5f');
      flatEllipse(5.3, 5.3, 0.6, 1.0, '#f2cc8f');
      flatEllipse(5.3, 5.3, 0.7, 0.7, '#81b29a');
      flatEllipse(5.3, 5.3, 0.8, 0.35, '#f2cc8f');
    }
    furnitureShadows(s);
  }

  /** Sombras de los muebles en el piso (antes que todo lo demás). */
  function furnitureShadows(s: GameState) {
    const sh = (x: number, y: number, w: number, d: number) =>
      poly([toScreen(x + 0.08, y + 0.08), toScreen(x + w + 0.12, y + 0.08), toScreen(x + w + 0.12, y + d + 0.12), toScreen(x + 0.08, y + d + 0.12)], 'rgba(0,0,0,0.16)');
    sh(0, 5, 2, 2);
    sh(3, 0.05, 2, 0.9);
    sh(3.2, 1.1, 0.7, 0.7);
    sh(6, 0.05, 2, 0.9);
    sh(0.05, 2.1, 0.7, 1.8);
    if (s.furniture.sofa === 0) flatEllipse(3.55, 3, 0, 0.55, 'rgba(0,0,0,0.16)');
    else sh(3.05, 2.05, 0.9, 1.9);
  }

  type Drawable = { depth: number; draw: () => void };

  function furniture(s: GameState, act: ActivityKind | undefined): Drawable[] {
    const out: Drawable[] = [];
    const F = s.furniture;
    const t = time;

    // ----- Cama -----
    out.push({
      depth: 0 + 2 + 5 + 2 - 1.5,
      draw: () => {
        const blanket = ['#5b8def', '#e76f51', '#7c3aed', '#0f766e'][F.bed] ?? '#5b8def';
        let mz = 0; // altura del colchón
        if (F.bed === 0) {
          // Colchón en el piso
          cbox(0.1, 5.1, 1.8, 1.8, 12, '#f4f1ea');
          faceY(0.1, 1.9, 6.9, 5, 6.5, '#c9d4e8');
          mz = 12;
        } else {
          const wood = F.bed >= 2 ? '#5b3a29' : '#9c6a48';
          legs(0.12, 5.08, 1.82, 1.84, 8, shade(wood, -15));
          cbox(0.08, 5.04, 1.88, 1.92, 12, wood, 8);
          cbox(0.12, 5.08, 1.8, 1.84, 10, '#f8f6f0', 20);
          mz = 30;
          // Cabecera con tablero
          const hh = F.bed >= 2 ? 72 : 50;
          cbox(0, 5, 0.16, 2, hh, wood);
          faceX(0.16, 5.18, 6.82, 26, hh - 8, shade(wood, 12), 'rgba(40,25,20,0.3)');
          if (F.bed >= 2) {
            faceX(0.16, 5.3, 5.95, 32, hh - 14, shade(wood, 22));
            faceX(0.16, 6.05, 6.7, 32, hh - 14, shade(wood, 22));
            // Velador con lamparita
            cbox(0.05, 4.3, 0.6, 0.6, 30, wood);
            faceY(0.12, 0.58, 4.9, 12, 24, shade(wood, 12), 'rgba(40,25,20,0.3)');
            cbox(0.25, 4.5, 0.2, 0.2, 14, '#fbbf24', 30);
          }
        }
        // Almohada
        cbox(0.18, 5.2, 0.55, 1.6, 7, '#ffffff', mz);
        flatEllipse(0.45, 6, mz + 7.2, 0.22, 'rgba(0,0,0,0.05)');
        // Persona dormida
        if (act === 'sleep' || act === 'nap') {
          const head = toScreen(0.5, 6, mz + 6);
          g.save();
          g.translate(head.x, head.y);
          g.scale(view.scale * 0.95, view.scale * 0.95);
          drawSleepingHead(g, s.avatar, t);
          g.restore();
        }
        // Frazada con doblez
        const bz = mz + (act === 'sleep' || act === 'nap' ? 3 + Math.sin(t * 1.5) * 1 : 0);
        cbox(0.78, 5.12, 1.16, 1.76, 6, blanket, bz);
        cbox(0.78, 5.12, 0.13, 1.76, 6.6, shade(blanket, 25), bz);
        for (let i = 1; i < 4; i++) faceY(0.95 + i * 0.24, 1.0 + i * 0.24, 6.88, bz, bz + 6, 'rgba(255,255,255,0.18)');
        if (act === 'sleep' || act === 'nap') {
          const z = toScreen(0.8, 5.6, mz + 60);
          g.fillStyle = '#ffffff';
          g.font = `bold ${(14 + Math.sin(t * 3) * 2) * view.scale}px system-ui`;
          g.fillText('Z', z.x + Math.sin(t * 2) * 4, z.y);
          g.font = `bold ${(10 + Math.sin(t * 3 + 1) * 2) * view.scale}px system-ui`;
          g.fillText('z', z.x + 12 * view.scale + Math.sin(t * 2 + 1) * 4, z.y - 14 * view.scale);
        }
      },
    });

    // ----- Escritorio, PC y silla -----
    out.push({
      depth: 3 + 0 + 2 + 1 - 1.4,
      draw: () => {
        const wood = F.desk >= 2 ? '#3f3f46' : '#b07d52';
        const on = act === 'pc' || act === 'study';
        legs(3.02, 0.08, 1.2, 0.84, 38, shade(wood, -20));
        // Cajonera
        cbox(4.3, 0.08, 0.66, 0.84, 38, shade(wood, -6));
        for (let i = 0; i < 3; i++) {
          faceY(4.35, 4.91, 0.92, 3 + i * 12, 13 + i * 12, shade(wood, 8), 'rgba(40,25,20,0.3)');
          const k = toScreen(4.63, 0.92, 8 + i * 12);
          g.fillStyle = '#e5e7eb';
          g.fillRect(k.x - 3 * view.scale, k.y - 1 * view.scale, 6 * view.scale, 2 * view.scale);
        }
        // Tablero
        cbox(3, 0.05, 2, 0.9, 4, wood, 38);
        const top = 42;
        const scr = (x: number, w: number) => {
          cbox(x + w / 2 - 0.12, 0.2, 0.24, 0.2, 2, '#334155', top);
          cbox(x + w / 2 - 0.04, 0.24, 0.08, 0.06, 10, '#334155', top + 2);
          cbox(x, 0.18, w, 0.08, 30, '#1f2937', top + 8);
          const glow = on ? '#1d4ed8' : '#0f172a';
          faceY(x + 0.04, x + w - 0.04, 0.26, top + 10, top + 36, glow);
          if (on) {
            // Gráfico que se mueve en la pantalla
            g.strokeStyle = '#22c55e';
            g.lineWidth = 1.5 * view.scale;
            g.beginPath();
            for (let i = 0; i <= 6; i++) {
              const p = toScreen(x + 0.08 + (i / 6) * (w - 0.16), 0.26, top + 16 + (Math.sin(i * 1.7 + t * 2) + 1) * 7);
              i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
            }
            g.stroke();
            const glowP = toScreen(x + w / 2, 0.5, top + 20);
            const grd = g.createRadialGradient(glowP.x, glowP.y, 2, glowP.x, glowP.y, 60 * view.scale);
            grd.addColorStop(0, 'rgba(96,165,250,0.25)');
            grd.addColorStop(1, 'rgba(96,165,250,0)');
            g.fillStyle = grd;
            g.fillRect(glowP.x - 60 * view.scale, glowP.y - 60 * view.scale, 120 * view.scale, 120 * view.scale);
          }
        };
        if (F.desk === 0) {
          // Laptop vieja
          cbox(3.55, 0.35, 0.75, 0.45, 2, '#9ca3af', top);
          cbox(3.55, 0.3, 0.75, 0.05, 24, '#6b7280', top + 2);
          faceY(3.6, 4.25, 0.35, top + 5, top + 23, on ? '#60a5fa' : '#1f2937');
        } else if (F.desk === 1) {
          scr(3.45, 0.85);
          cbox(4.45, 0.2, 0.25, 0.5, 34, '#374151', top);
          if (Math.floor(t * 2) % 2) cbox(4.5, 0.7, 0.04, 0.02, 2, '#22c55e', top + 6);
        } else {
          scr(3.1, 0.78);
          scr(3.98, 0.78);
        }
        // Teclado, mouse y taza
        cbox(3.4, 0.55, 0.75, 0.2, 2, F.desk >= 2 ? '#111827' : '#e5e7eb', top);
        if (F.desk >= 3) {
          const hue = (t * 120) % 360;
          cbox(3.4, 0.55, 0.75, 0.2, 1, `hsl(${hue},90%,60%)`, top + 2);
          box(3, 0.93, 2, 0.03, 3, `hsl(${hue},90%,60%)`, `hsl(${hue},90%,55%)`, `hsl(${hue},90%,50%)`, 35);
        }
        cbox(4.25, 0.6, 0.12, 0.16, 2, '#374151', top);
        cbox(3.12, 0.55, 0.14, 0.14, 8, '#ef4444', top);
        // Silla de oficina
        const chair = F.desk >= 3 ? '#dc2626' : F.desk >= 1 ? '#1f2937' : '#6b7280';
        cbox(3.5, 1.38, 0.1, 0.1, 18, '#4b5563');
        cbox(3.3, 1.18, 0.5, 0.5, 4, '#374151');
        cbox(3.22, 1.12, 0.66, 0.62, 7, chair, 18);
        if (!on) {
          cbox(3.22, 1.66, 0.66, 0.1, 34, chair, 26);
          faceY(3.3, 3.8, 1.76, 32, 54, shade(chair, 15));
        }
      },
    });

    // ----- Cocina -----
    out.push({
      depth: 6 + 0 + 2 + 1 - 1.4,
      draw: () => {
        const cab = F.kitchen === 0 ? '#d6c3a5' : F.kitchen === 1 ? '#f1f5f9' : '#1e293b';
        const stone = F.kitchen >= 2 ? '#e2e8f0' : '#78716c';
        // Muebles de abajo con puertas
        cbox(6, 0.08, 1.1, 0.86, 38, cab);
        for (const [x1, x2] of [[6.05, 6.52], [6.58, 7.05]]) {
          faceY(x1, x2, 0.94, 4, 34, shade(cab, F.kitchen >= 2 ? 10 : -6), 'rgba(40,25,20,0.3)');
          const k = toScreen(x1 < 6.5 ? x2 - 0.07 : x1 + 0.07, 0.94, 26);
          g.fillStyle = '#94a3b8';
          g.fillRect(k.x - 1 * view.scale, k.y - 4 * view.scale, 2 * view.scale, 8 * view.scale);
        }
        // Mesada de piedra
        cbox(5.97, 0.04, 1.16, 0.94, 4, stone, 38);
        // Cocina: hornillas
        flatEllipse(6.3, 0.42, 42.2, 0.13, '#1f2937');
        flatEllipse(6.75, 0.42, 42.2, 0.13, '#1f2937');
        if (act === 'eat' || act === 'coffee') {
          flatEllipse(6.3, 0.42, 42.4, 0.09, `rgba(249,115,22,${0.6 + Math.sin(t * 10) * 0.2})`);
        }
        // Olla
        if (F.kitchen >= 1) {
          cbox(6.62, 0.3, 0.26, 0.26, 10, '#9ca3af', 42);
          cbox(6.6, 0.28, 0.3, 0.3, 2, '#6b7280', 52);
        }
        // Vapor al cocinar
        if (act === 'eat' || act === 'coffee') {
          for (let i = 0; i < 3; i++) {
            const k = (t * 0.6 + i / 3) % 1;
            const p = toScreen(6.4 + i * 0.12, 0.4, 56 + k * 40);
            g.fillStyle = `rgba(255,255,255,${0.5 * (1 - k)})`;
            g.beginPath();
            g.arc(p.x + Math.sin(t * 3 + i) * 3 * view.scale, p.y, (4 + k * 6) * view.scale, 0, Math.PI * 2);
            g.fill();
          }
        }
        // Mueble de arriba
        if (F.kitchen >= 1) {
          cbox(6, 0.02, 1.1, 0.42, 30, cab, 92);
          faceY(6.05, 6.52, 0.44, 96, 118, shade(cab, F.kitchen >= 2 ? 10 : -6), 'rgba(40,25,20,0.3)');
          faceY(6.58, 7.05, 0.44, 96, 118, shade(cab, F.kitchen >= 2 ? 10 : -6), 'rgba(40,25,20,0.3)');
        }
        // Refrigeradora
        const fridgeH = F.kitchen === 0 ? 72 : F.kitchen === 1 ? 98 : 116;
        const fridge = F.kitchen === 2 ? '#cbd5e1' : '#f8fafc';
        cbox(7.12, 0.06, 0.84, 0.84, fridgeH, fridge);
        const split = fridgeH * 0.66;
        faceY(7.14, 7.94, 0.9, split - 1, split + 1, 'rgba(0,0,0,0.25)');
        for (const [z1, z2] of [[split - 30, split - 8], [split + 6, fridgeH - 8]]) {
          const a = toScreen(7.86, 0.9, z1), b = toScreen(7.86, 0.9, z2);
          g.strokeStyle = '#64748b';
          g.lineWidth = 2.4 * view.scale;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        // Imanes
        for (const [mx, mz, c] of [[7.3, split + 12, '#ef4444'], [7.5, split + 20, '#22c55e'], [7.4, split - 20, '#3b82f6']] as const) {
          const p = toScreen(mx, 0.9, mz);
          g.fillStyle = c;
          g.beginPath();
          g.arc(p.x, p.y, 2 * view.scale, 0, Math.PI * 2);
          g.fill();
        }
      },
    });

    // ----- Mueble de la tele y TV -----
    out.push({
      depth: 0 + 2 + 1 + 2 - 1.5,
      draw: () => {
        const wood = '#7b4e33';
        cbox(0.05, 2.1, 0.7, 1.8, 28, wood);
        faceX(0.75, 2.16, 2.97, 4, 24, shade(wood, 10), 'rgba(40,25,20,0.35)');
        faceX(0.75, 3.03, 3.84, 4, 24, shade(wood, 10), 'rgba(40,25,20,0.35)');
        for (const yy of [2.9, 3.1]) {
          const k = toScreen(0.75, yy, 15);
          g.fillStyle = '#e5e7eb';
          g.fillRect(k.x - 1 * view.scale, k.y - 3 * view.scale, 2 * view.scale, 6 * view.scale);
        }
        if (F.sofa === 0) {
          // Tele vieja con antena
          cbox(0.12, 2.5, 0.58, 0.95, 38, '#4b5563', 28);
          faceX(0.7, 2.58, 3.25, 33, 62, '#111827');
          if (act === 'tv' || act === 'game') tvShow(0.71, 2.6, 3.23, 34, 61);
          const a = toScreen(0.4, 2.95, 66);
          g.strokeStyle = '#6b7280';
          g.lineWidth = 1.5 * view.scale;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(a.x - 10 * view.scale, a.y - 22 * view.scale);
          g.moveTo(a.x, a.y);
          g.lineTo(a.x + 12 * view.scale, a.y - 20 * view.scale);
          g.stroke();
        } else {
          const w = F.sofa === 2 ? 1.9 : 1.5;
          const y0 = 3 - w / 2;
          cbox(0.18, y0, 0.1, w, 52, '#111827', 36);
          faceX(0.28, y0 + 0.06, y0 + w - 0.06, 40, 84, '#0f172a');
          if (act === 'tv' || act === 'game') tvShow(0.29, y0 + 0.08, y0 + w - 0.08, 41, 83);
          else {
            // Reflejo de la pantalla apagada
            poly([toScreen(0.29, y0 + 0.2, 80), toScreen(0.29, y0 + 0.5, 80), toScreen(0.29, y0 + 0.25, 44), toScreen(0.29, y0 + 0.1, 44)], 'rgba(255,255,255,0.06)');
          }
          if (F.sofa === 2) {
            cbox(0.3, 2.15, 0.28, 0.28, 8, '#111827', 28);
            cbox(0.3, 3.57, 0.28, 0.28, 8, '#111827', 28);
          }
        }
        if (s.owned.includes('console')) {
          // Consola sobre el mueble de la tele
          cbox(0.2, 3.4, 0.4, 0.3, 5, '#0f172a', 28);
          const led = toScreen(0.6, 3.55, 30.5);
          g.fillStyle = act === 'game' ? '#22c55e' : '#38bdf8';
          g.fillRect(led.x - 1.2 * view.scale, led.y - 1.2 * view.scale, 2.4 * view.scale, 2.4 * view.scale);
        }
        if (act === 'tv' || act === 'game') {
          // Luz de la tele en el piso
          const p = toScreen(1.6, 3, 0);
          const grd = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, 90 * view.scale);
          grd.addColorStop(0, `rgba(147,197,253,${0.18 + Math.sin(t * 7) * 0.05})`);
          grd.addColorStop(1, 'rgba(147,197,253,0)');
          g.fillStyle = grd;
          g.fillRect(p.x - 90 * view.scale, p.y - 90 * view.scale, 180 * view.scale, 180 * view.scale);
        }
      },
    });

    // ----- Sofá -----
    out.push({
      depth: 3 + 2 + 1 + 2 - 1.5,
      draw: () => {
        if (F.sofa === 0) {
          // Puf (bolsa grande)
          const p = toScreen(3.55, 3, 0);
          const sx = view.scale;
          g.fillStyle = '#e9c46a';
          g.strokeStyle = 'rgba(40,25,20,0.35)';
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(p.x, p.y - 12 * sx, 30 * sx, 16 * sx, 0, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = '#d4a944';
          g.beginPath();
          g.ellipse(p.x, p.y - 6 * sx, 30 * sx, 10 * sx, 0, 0, Math.PI);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.3)';
          g.beginPath();
          g.ellipse(p.x - 8 * sx, p.y - 18 * sx, 10 * sx, 4 * sx, -0.3, 0, Math.PI * 2);
          g.fill();
          return;
        }
        const c = F.sofa === 2 ? '#b91c1c' : '#2a9d8f';
        legs(3.1, 2.1, 0.8, 1.8, 5, '#3f2a1e');
        cbox(3.05, 2.05, 0.9, 1.9, 12, shade(c, -8), 5);
        // Cojines del asiento
        cbox(3.1, 2.3, 0.62, 0.68, 7, shade(c, 8), 17);
        cbox(3.1, 3.02, 0.62, 0.68, 7, shade(c, 8), 17);
        // Respaldo
        cbox(3.68, 2.05, 0.27, 1.9, 34, c, 5);
        cbox(3.6, 2.3, 0.1, 0.68, 16, shade(c, 14), 24);
        cbox(3.6, 3.02, 0.1, 0.68, 16, shade(c, 14), 24);
        // Brazos
        cbox(3.05, 2.05, 0.9, 0.24, 26, shade(c, -4), 5);
        cbox(3.05, 3.71, 0.9, 0.24, 26, shade(c, -4), 5);
        // Cojín decorativo
        cbox(3.5, 2.32, 0.14, 0.34, 14, '#fbbf24', 24);
      },
    });

    const home = homeOf(s);
    // ----- Baño: ducha con mampara e inodoro -----
    if (home.places.includes('shower')) {
      out.push({
        depth: 9 + 0 + 1 + 1 - 1.4,
        draw: () => {
          cbox(9.05, 0.05, 0.9, 0.9, 6, '#e2e8f0');
          cbox(9.5, 0.08, 0.06, 0.06, 6, '#94a3b8', 6);
          cbox(9.45, 0.08, 0.16, 0.25, 4, '#94a3b8', 112);
          if (act === 'shower') {
            g.fillStyle = 'rgba(147,197,253,0.85)';
            for (let i = 0; i < 14; i++) {
              const p = toScreen(9.3 + ((i * 37) % 5) / 10, 0.3 + ((i * 13) % 5) / 10, 108 - ((time * 160 + i * 23) % 100));
              g.fillRect(p.x, p.y, 1.6 * view.scale, 6 * view.scale);
            }
            for (let i = 0; i < 3; i++) {
              const st = toScreen(9.5, 0.5, 120 + i * 14 + Math.sin(time * 2 + i) * 6);
              g.fillStyle = 'rgba(255,255,255,0.4)';
              g.beginPath();
              g.arc(st.x + Math.sin(time + i) * 8 * view.scale, st.y, (16 + i * 4) * view.scale, 0, Math.PI * 2);
              g.fill();
            }
          }
          // Mampara de vidrio
          box(9.02, 0.95, 0.95, 0.03, 118, 'rgba(186,230,253,0.5)', 'rgba(186,230,253,0.28)', 'rgba(186,230,253,0.4)', 6);
          // Inodoro
          cbox(8.2, 1.3, 0.45, 0.5, 20, '#f8fafc');
          flatEllipse(8.42, 1.55, 20.5, 0.17, '#e2e8f0');
          cbox(8.15, 1.25, 0.14, 0.6, 46, '#f8fafc');
        },
      });
    }
    // ----- Oficina -----
    if (home.places.includes('office')) {
      out.push({
        depth: 10 + 0 + 2 + 1 - 1.4,
        draw: () => {
          const wd = '#6b3f26';
          cbox(10.05, 0.05, 1.9, 0.08, 130, shade(wd, -15));
          for (let r = 0; r < 4; r++) {
            cbox(10.05, 0.05, 1.9, 0.6, 3, wd, 4 + r * 32);
            ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'].forEach((c, i) => {
              if ((i + r) % 3 === 0) return;
              cbox(10.15 + i * 0.28, 0.14, 0.16, 0.4, 20 + ((i * 3 + r) % 3) * 3, c, 7 + r * 32);
            });
          }
          cbox(10.05, 0.05, 0.06, 0.6, 130, wd);
          cbox(11.89, 0.05, 0.06, 0.6, 130, wd);
          cbox(10.05, 0.05, 1.9, 0.6, 4, wd, 128);
          legs(11.15, 1.25, 0.6, 0.6, 8, '#3f2a1e');
          cbox(11.1, 1.2, 0.7, 0.7, 18, '#7c2d12', 8);
          cbox(11.6, 1.2, 0.2, 0.7, 52, '#7c2d12', 8);
        },
      });
    }
    // ----- Gimnasio -----
    if (home.places.includes('gym')) {
      out.push({
        depth: 11 + 4 + 1 + 2 - 1.4,
        draw: () => {
          cbox(11.05, 3.9, 0.9, 1.9, 14, '#111827');
          const belt = act === 'gym' ? `hsl(0,0%,${20 + ((time * 400) % 20)}%)` : '#1f2937';
          box(11.15, 4.0, 0.7, 1.6, 2, belt, belt, belt, 14);
          cbox(11.1, 3.9, 0.1, 0.1, 80, '#6b7280', 14);
          cbox(11.8, 3.9, 0.1, 0.1, 80, '#6b7280', 14);
          cbox(11.1, 3.9, 0.8, 0.25, 8, '#374151', 94);
          if (act === 'gym') faceY(11.3, 11.6, 4.15, 98, 100, '#22c55e');
          // Pesas en su soporte
          cbox(10.15, 3.1, 0.8, 0.3, 16, '#374151');
          for (const xx of [10.25, 10.55]) {
            cbox(xx, 3.15, 0.2, 0.2, 10, '#ef4444', 16);
          }
        },
      });
    }
    // ----- Balcón -----
    if (home.places.includes('balcony')) {
      const bx = home.w - 2, by = home.h - 2;
      out.push({
        depth: bx + by + 3.5,
        draw: () => {
          legs(bx + 1.2, by + 1.2, 0.6, 0.6, 14, '#b45309');
          cbox(bx + 1.15, by + 1.15, 0.7, 0.7, 5, '#f59e0b', 14);
          cbox(bx + 1.7, by + 1.15, 0.15, 0.7, 36, '#f59e0b', 14);
          plantPot(bx + 0.32, by + 1.62, 0.22, '#a0522d');
        },
      });
      out.push({
        depth: bx + by + 4.5,
        draw: () => {
          const rail = '#e5e7eb';
          cbox(bx, by + 1.95, 2, 0.05, 6, rail, 36);
          cbox(bx + 1.95, by, 0.05, 2, 6, rail, 36);
          for (let i = 0; i <= 8; i++) {
            cbox(bx + i * 0.24, by + 1.95, 0.03, 0.03, 36, rail);
            cbox(bx + 1.95, by + i * 0.24, 0.03, 0.03, 36, rail);
          }
        },
      });
    }

    // ----- Decoración -----
    if (s.deco.includes('plant')) out.push({ depth: 7 + 7 + 1, draw: () => plantPot(7.5, 7.5, 0.28, '#c2410c') });
    if (s.deco.includes('lamp')) out.push({
      depth: 5 + 0 + 1,
      draw: () => {
        const night = nightLevel(s);
        flatEllipse(5.5, 0.45, 0, 0.2, '#374151');
        cbox(5.47, 0.42, 0.06, 0.06, 92, '#4b5563', 2);
        // Pantalla de la lámpara (cono)
        const a = toScreen(5.5, 0.45, 112), b = toScreen(5.5, 0.45, 92);
        const sx = view.scale;
        g.fillStyle = night > 0.2 ? '#fff1b8' : '#fde68a';
        g.strokeStyle = 'rgba(40,25,20,0.35)';
        g.beginPath();
        g.moveTo(a.x - 9 * sx, a.y);
        g.lineTo(a.x + 9 * sx, a.y);
        g.lineTo(b.x + 16 * sx, b.y);
        g.lineTo(b.x - 16 * sx, b.y);
        g.closePath();
        g.fill();
        g.stroke();
        if (night > 0.2) {
          const p = toScreen(5.5, 0.45, 90);
          const grd = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 150 * view.scale);
          grd.addColorStop(0, `rgba(255,220,130,${0.38 * night})`);
          grd.addColorStop(1, 'rgba(255,220,130,0)');
          g.fillStyle = grd;
          g.fillRect(p.x - 160 * view.scale, p.y - 160 * view.scale, 320 * view.scale, 320 * view.scale);
        }
      },
    });
    if (s.deco.includes('shelf')) out.push({
      depth: 7 + 3 + 1,
      draw: () => {
        const wood = '#8b5a3c';
        cbox(7.1, 3.1, 0.8, 0.8, 90, wood);
        for (let r = 0; r < 3; r++) {
          faceX(7.9, 3.15, 3.85, 8 + r * 28, 32 + r * 28, shade(wood, -30));
          ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'].forEach((c, i) => {
            if ((i + r) % 4 === 3) return;
            faceX(7.91, 3.2 + i * 0.12, 3.29 + i * 0.12, 8 + r * 28, 26 + r * 28 - (i % 2) * 3, c, 'rgba(0,0,0,0.25)');
          });
        }
        plantPot(7.5, 3.5, 0.12, '#f8fafc', 90);
      },
    });
    return out;
  }

  /** Maceta con hojas. r = tamaño en baldosas. */
  function plantPot(x: number, y: number, r: number, pot: string, z = 0) {
    const h = r * 80;
    cbox(x - r, y - r, r * 2, r * 2, h, pot, z);
    flatEllipse(x, y, z + h + 0.3, r * 0.8, '#5b3a29');
    const p = toScreen(x, y, z + h);
    const sx = view.scale * (r / 0.25);
    const sway = Math.sin(time * 1.2 + x) * 1.5;
    const leaves: [number, number, number, string][] = [[0, -26, 9, '#2f9e44'], [-10, -16, 9, '#37b24d'], [10, -16, 9, '#2b8a3e'], [-6, -32, 7, '#40c057'], [7, -30, 7, '#2f9e44'], [0, -10, 8, '#37b24d']];
    for (const [dx, dy, rr, c] of leaves) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(p.x + (dx + sway * (-dy / 30)) * sx, p.y + dy * sx, rr * sx, rr * 0.7 * sx, dx * 0.04, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.ellipse(p.x - 3 * sx, p.y - 30 * sx, 3 * sx, 1.6 * sx, -0.4, 0, Math.PI * 2);
    g.fill();
  }

  function playerDrawable(s: GameState, act: ActivityKind | undefined): Drawable | null {
    if (act === 'work' || act === 'sleep' || act === 'nap' || act === 'out' || act === 'hospital') return null;
    let px = player.x, py = player.y, sitting = false, left = player.left, facing = player.facing;
    let lift = 0;
    if (act === 'tv' || act === 'game') {
      sitting = true; left = true; facing = 'front';
      if (s.furniture.sofa === 0) { px = 3.55; py = 3; }
      // En el sofá: sentado sobre el cojín (24 de alto) mirando hacia la tele.
      else { px = 3.38; py = 2.68; lift = 16; facing = 'back'; }
    }
    if (act === 'pet') { facing = 'front'; }
    if (act === 'pc' || act === 'study') { px = 3.6; py = 1.4; sitting = true; left = false; facing = 'back'; }
    if (act === 'study' && player.x >= 9.5 && homeOf(s).places.includes('office')) { px = 11.45; py = 1.55; left = true; facing = 'front'; }
    if (act === 'shower') { px = 9.5; py = 0.55; facing = 'front'; }
    if (act === 'relax') { const h = homeOf(s); px = h.w - 0.55; py = h.h - 0.5; sitting = true; left = true; facing = 'front'; }
    if (act === 'gym') { px = 11.5; py = 4.7; facing = 'back'; left = true; }
    const busy = !!act && act !== 'pc' && act !== 'gym';
    let action: AvatarAction = 'none';
    if (act === 'eat') { action = 'eat'; facing = 'front'; left = true; }
    if (act === 'coffee') { action = 'eat'; facing = 'front'; left = true; }
    if (act === 'tv' || act === 'game') action = 'remote';
    if (act === 'pet') action = 'wave';
    if (act === 'pc' || act === 'study') action = 'type';
    return {
      depth: px + py + (sitting ? 0.2 : 0) + (lift ? 0.5 : 0),
      draw: () => {
        const p = toScreen(px, py);
        g.save();
        g.translate(p.x, p.y - (act === 'gym' ? 14 * view.scale : 0) - lift * view.scale);
        g.scale(view.scale, view.scale);
        drawAvatar(g, s.avatar, 0, 0, { left, facing, step: act === 'gym' ? time * 14 : busy ? 0 : player.step, sitting, action, t: time });
        g.restore();
      },
    };
  }

  function catDrawable(s: GameState, act: ActivityKind | undefined, dt: number): Drawable {
    const h = homeOf(s);
    if (act === 'pet') { cat.tx = player.x + 0.6; cat.ty = player.y + 0.4; cat.wait = 1; }
    const dx = cat.tx - cat.x, dy = cat.ty - cat.y;
    const d = Math.hypot(dx, dy);
    let walking = false;
    if (d > 0.05) {
      const sp = Math.min(d, dt * 0.7);
      cat.x += (dx / d) * sp;
      cat.y += (dy / d) * sp;
      cat.left = dx - dy < 0;
      walking = true;
    } else if ((cat.wait -= dt) <= 0) {
      const bl = blockedSet(s);
      for (let i = 0; i < 12; i++) {
        const x = 1 + Math.floor(Math.random() * (h.w - 2)), y = 1 + Math.floor(Math.random() * (h.h - 2));
        if (!bl.has(`${x},${y}`)) { cat.tx = x + 0.5; cat.ty = y + 0.5; break; }
      }
      cat.wait = 3 + Math.random() * 6;
    }
    return {
      depth: cat.x + cat.y,
      draw: () => {
        const p = toScreen(cat.x, cat.y);
        const k = view.scale;
        g.save();
        g.translate(p.x, p.y);
        g.scale(cat.left ? -k : k, k);
        const hop = walking ? Math.abs(Math.sin(time * 10)) * 1.5 : 0;
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.beginPath(); g.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2); g.fill();
        const fur = '#f59e0b', dark = '#b45309';
        // Cola
        g.strokeStyle = fur; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-8, -8 - hop); g.quadraticCurveTo(-16, -14 + Math.sin(time * 3) * 4, -12, -22 + Math.sin(time * 3) * 3); g.stroke();
        // Cuerpo
        g.fillStyle = fur;
        g.beginPath(); g.ellipse(0, -8 - hop, 10, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = dark;
        g.fillRect(-4, -14 - hop, 2, 5); g.fillRect(1, -14 - hop, 2, 5);
        // Patas
        g.fillStyle = fur;
        const st = walking ? Math.sin(time * 12) * 2 : 0;
        g.fillRect(-7 + st, -4, 3, 4); g.fillRect(4 - st, -4, 3, 4);
        // Cabeza
        g.beginPath(); g.arc(10, -14 - hop, 6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(6, -18 - hop); g.lineTo(7, -24 - hop); g.lineTo(10, -19 - hop); g.fill();
        g.beginPath(); g.moveTo(11, -19 - hop); g.lineTo(14, -24 - hop); g.lineTo(15, -17 - hop); g.fill();
        g.fillStyle = '#1b1b1b';
        const blink = time % 4 < 0.15;
        if (blink) { g.fillRect(9, -15 - hop, 2, 0.8); g.fillRect(12.5, -15 - hop, 2, 0.8); }
        else { g.beginPath(); g.arc(10, -15 - hop, 1, 0, Math.PI * 2); g.arc(13.5, -15 - hop, 1, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#f472b6';
        g.beginPath(); g.arc(12, -12.5 - hop, 0.9, 0, Math.PI * 2); g.fill();
        if (act === 'pet') {
          g.fillStyle = '#ef4444';
          g.font = 'bold 10px system-ui';
          g.fillText('♥', 4, -30 - Math.abs(Math.sin(time * 3)) * 6);
        }
        g.restore();
      },
    };
  }

  function visitorDrawable(s: GameState): Drawable {
    const v = VISITORS[s.visitor!.who % VISITORS.length];
    const look = { ...s.avatar, ...v, outfit: { top: 'tee', bottom: v.body === 'f' ? 'skirt' : 'jeans', shoes: 'sneakers', extra: 'none' } };
    const bl = blockedSet(s);
    let px = 4.5, py = 4.5, best = 1e9;
    const h = homeOf(s);
    for (let x = 1; x < Math.min(h.w, 8) - 1; x++) for (let y = 1; y < h.h - 1; y++) {
      if (bl.has(`${x},${y}`)) continue;
      const d = Math.hypot(x + 0.5 - 5.6, y + 0.5 - 3.9) + (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) < 1.6 ? 10 : 0) + (Math.abs(x - y - 0.55) < 1.2 ? 10 : 0);
      if (d < best) { best = d; px = x + 0.5; py = y + 0.5; }
    }
    return {
      depth: px + py,
      draw: () => {
        const p = toScreen(px, py);
        g.save();
        g.translate(p.x, p.y);
        g.scale(view.scale, view.scale);
        drawAvatar(g, look, 0, 0, { left: true, facing: 'front', step: 0, t: time + 1.3, action: Math.floor(time / 3) % 3 === 0 ? 'wave' : 'none' });
        g.restore();
        const q = toScreen(px, py, 80);
        g.font = `bold ${11 * view.scale}px system-ui`;
        g.textAlign = 'center';
        g.fillStyle = 'rgba(15,23,42,0.75)';
        const w = g.measureText(v.name).width + 10 * view.scale;
        g.fillRect(q.x - w / 2, q.y - 12 * view.scale, w, 16 * view.scale);
        g.fillStyle = '#fff';
        g.fillText(v.name, q.x, q.y);
        g.textAlign = 'start';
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
    if (s.owned.includes('cat')) items.push(catDrawable(s, act, dt));
    if (s.visitor) items.push(visitorDrawable(s));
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
    setDemo: (on) => { demo = on; if (!on) { path = []; target = null; } },
  };
}


function shade(hex: string, pct: number) {
  if (!hex.startsWith('#')) return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (c * pct) / 100)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
