// Dibuja al personaje en estilo caricatura: cuerpo masculino o femenino,
// ropa con estilos distintos, peinados, parpadeo y animaciones simples.
import { HAIRS, PANTS, SHIRTS, SKINS } from '../game/data';
import { CLOTH_BY_ID, STARTER_OUTFIT } from '../game/clothes';
import type { Avatar } from '../game/types';

export type Facing = 'front' | 'back';
export type AvatarAction = 'none' | 'eat' | 'type' | 'remote' | 'wave';

export interface Pose {
  /** Mirar a la izquierda (true) o a la derecha. */
  left: boolean;
  facing: Facing;
  /** Fase del paso al caminar (0 = quieto). */
  step: number;
  sitting?: boolean;
  action?: AvatarAction;
  /** Tiempo en segundos (para parpadear, respirar y animar acciones). */
  t?: number;
}

const OUTLINE = 'rgba(30,20,20,0.55)';
const LONG_SLEEVES = new Set(['hoodie', 'shirt', 'blazer']);

interface Look {
  skin: string;
  hair: string;
  body: 'm' | 'f';
  top: { style: string; c: string; c2: string };
  bottom: { style: string; c: string; c2: string };
  shoes: { style: string; c: string; c2: string };
  extra: { style: string; c: string };
  eyes: number;
  faceExtra: number;
}

function lookOf(a: Avatar): Look {
  const o = { ...STARTER_OUTFIT, ...(a.outfit ?? {}) };
  const top = CLOTH_BY_ID[o.top] ?? CLOTH_BY_ID.tee;
  const bot = CLOTH_BY_ID[o.bottom] ?? CLOTH_BY_ID.jeans;
  const sh = CLOTH_BY_ID[o.shoes] ?? CLOTH_BY_ID.sneakers;
  const ex = CLOTH_BY_ID[o.extra] ?? CLOTH_BY_ID.none;
  return {
    skin: SKINS[a.skin] ?? SKINS[0],
    hair: HAIRS[a.hair] ?? HAIRS[0],
    body: a.body === 'f' ? 'f' : 'm',
    top: { style: top.style, c: top.color ?? SHIRTS[a.shirt] ?? SHIRTS[0], c2: top.color2 ?? '#f8fafc' },
    bottom: { style: bot.style, c: bot.color ?? PANTS[a.pants] ?? PANTS[0], c2: bot.color2 ?? '#f8fafc' },
    shoes: { style: sh.style, c: sh.color ?? '#334155', c2: sh.color2 ?? '#f8fafc' },
    extra: { style: ex.style, c: ex.color ?? '#111827' },
    eyes: a.eyes ?? 0,
    faceExtra: a.faceExtra ?? 0,
  };
}

/** Dibuja al personaje con los pies en (x, y). Mide unos 64 px de alto. */
export function drawAvatar(g: CanvasRenderingContext2D, a: Avatar, x: number, y: number, pose: Pose) {
  const L = lookOf(a);
  const t = pose.t ?? 0;
  const act = pose.action ?? 'none';
  const walk = pose.step ? Math.sin(pose.step) : 0;
  const bob = pose.step ? Math.abs(Math.sin(pose.step)) * 2 : 0;
  const breath = Math.sin(t * 2.2) * 0.5;
  const front = pose.facing === 'front';
  const dress = L.top.style === 'dress';

  g.save();
  g.translate(x, y);
  if (pose.left) g.scale(-1, 1);

  // Sombra
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.beginPath();
  g.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
  g.fill();

  g.translate(0, -bob + (pose.sitting ? 10 : 0));
  g.lineWidth = 1.4;
  g.strokeStyle = OUTLINE;
  g.lineJoin = 'round';

  // Brazo de atrás
  drawArm(g, L, -1, walk, act, t, front);

  // Pelo largo cae por detrás de la espalda (vista de frente)
  if (front) hairBack(g, a.hairStyle, L.hair);

  // Piernas y zapatos
  if (pose.sitting) { if (front) drawSittingLegs(g, L, dress); }
  else {
    drawLeg(g, L, -3.5, -walk * 0.32, true, dress);
    drawLeg(g, L, 3.5, walk * 0.32, false, dress);
  }
  if (dress) skirt(g, L.top.c, L.top.c2, pose.sitting);
  else if (L.bottom.style === 'skirt') skirt(g, L.bottom.c, shade(L.bottom.c, -20), pose.sitting);

  // Cuerpo
  g.save();
  g.translate(0, breath * 0.3);
  drawTorso(g, L, front);
  g.restore();

  // Cuello y cabeza
  g.fillStyle = L.skin;
  rr(g, -3, -42, 6, 5, 2, false);
  g.save();
  g.translate(0, breath * 0.5);
  if (!front) {
    head(g, L.skin);
    hairFull(g, a.hairStyle, L.hair);
    if (a.hairStyle === 1 || a.hairStyle === 4) hairBack(g, a.hairStyle, L.hair, true);
  } else {
    head(g, L.skin);
    face(g, L, t, act);
    hairFront(g, a.hairStyle, L.hair);
  }
  drawExtraHead(g, L, front);
  g.restore();

  // Lo que sostiene la mano de atrás al comer: un plato.
  if (act === 'eat' && front) {
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.ellipse(4, -25, 9, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#f59e0b';
    g.beginPath();
    g.ellipse(4, -26.2, 5.5, 1.8, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Brazo de adelante
  drawArm(g, L, 1, walk, act, t, front);
  g.restore();
}

/** Cabeza dormida sobre la almohada (para la cama). */
export function drawSleepingHead(g: CanvasRenderingContext2D, a: Avatar, t: number) {
  const L = lookOf(a);
  g.save();
  g.lineWidth = 1.4;
  g.strokeStyle = OUTLINE;
  g.translate(0, 51 + Math.sin(t * 1.5) * 0.4);
  head(g, L.skin);
  // Ojos cerrados y boca tranquila
  g.strokeStyle = '#2b1d14';
  g.lineWidth = 1.3;
  for (const ex of [3.5, 9]) {
    g.beginPath();
    g.arc(ex, -52, 2, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }
  g.beginPath();
  g.arc(6.5, -45, 1.6, 0, Math.PI * 2);
  g.strokeStyle = '#7a3b2e';
  g.stroke();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.4;
  hairFront(g, a.hairStyle, L.hair);
  g.restore();
}

// ---------- Partes del cuerpo ----------

function drawLeg(g: CanvasRenderingContext2D, L: Look, x: number, ang: number, back: boolean, bare: boolean) {
  g.save();
  g.translate(x, -18);
  g.rotate(ang);
  const st = L.bottom.style;
  const legC = bare || st === 'skirt' ? L.skin : L.bottom.c;
  const c = back ? shade(legC, -12) : legC;
  // Pierna
  g.fillStyle = c;
  rr(g, -3, 0, 6.2, 17, 3);
  if (!bare) {
    if (st === 'shorts') {
      g.fillStyle = back ? shade(L.skin, -12) : L.skin;
      rr(g, -2.6, 8, 5.4, 9, 2.5);
    } else if (st === 'joggers') {
      g.fillStyle = L.bottom.c2;
      g.fillRect(1.6, 1, 1.2, 13);
      g.fillStyle = shade(L.bottom.c, -25);
      rr(g, -3, 13.5, 6.2, 3.5, 1.5, false);
    } else if (st === 'suit') {
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.moveTo(0.2, 1);
      g.lineTo(0.2, 16);
      g.stroke();
      g.strokeStyle = OUTLINE;
    } else if (st === 'jeans') {
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.beginPath();
      g.moveTo(2, 1);
      g.lineTo(2, 16);
      g.stroke();
      g.strokeStyle = OUTLINE;
    }
  }
  shoe(g, L, back);
  g.restore();
}

function shoe(g: CanvasRenderingContext2D, L: Look, back: boolean) {
  const s = L.shoes;
  const c = back ? shade(s.c, -15) : s.c;
  if (s.style === 'boots') {
    g.fillStyle = c;
    rr(g, -3.6, 10, 7.4, 8, 2);
    rr(g, -3.6, 15, 9.5, 4, 2);
    return;
  }
  g.fillStyle = c;
  rr(g, -3.6, 14.5, 9.6, 4.5, 2.2);
  if (s.style === 'formal') {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(1.5, 15.2, 3, 1);
  } else {
    // Suela blanca
    g.fillStyle = s.style === 'running' ? s.c2 : '#e5e7eb';
    g.fillRect(-3.4, 17.6, 9.2, 1.4);
    if (s.style === 'running') {
      g.fillStyle = s.c2;
      g.fillRect(-0.5, 15.5, 3.5, 1);
    }
  }
}

function drawSittingLegs(g: CanvasRenderingContext2D, L: Look, dress: boolean) {
  const bare = dress || L.bottom.style === 'skirt';
  const thigh = bare ? L.skin : L.bottom.c;
  const shin = bare || L.bottom.style === 'shorts' ? L.skin : L.bottom.c;
  for (const [dx, dk] of [[-2, -12], [2, 0]] as const) {
    g.fillStyle = shade(thigh, dk);
    rr(g, -6 + dx, -19, 17, 6.5, 3);
    g.fillStyle = shade(shin, dk);
    rr(g, 7 + dx, -16, 6.2, 13, 3);
    g.save();
    g.translate(10 + dx, -14);
    shoe(g, L, dk < 0);
    g.restore();
  }
}

function skirt(g: CanvasRenderingContext2D, c: string, c2: string, sitting?: boolean) {
  g.fillStyle = c;
  g.beginPath();
  if (sitting) {
    g.moveTo(-10, -22);
    g.lineTo(10, -22);
    g.lineTo(14, -12);
    g.lineTo(-9, -12);
  } else {
    g.moveTo(-9.5, -22);
    g.lineTo(9.5, -22);
    g.lineTo(13, -8);
    g.quadraticCurveTo(0, -5.5, -13, -8);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = c2;
  g.globalAlpha = 0.5;
  g.beginPath();
  g.moveTo(-3, -20);
  g.lineTo(-5, -9);
  g.moveTo(4, -20);
  g.lineTo(6, -9);
  g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = OUTLINE;
}

function torsoPath(g: CanvasRenderingContext2D, body: 'm' | 'f', narrow = false) {
  g.beginPath();
  if (body === 'f') {
    const sh = narrow ? 8 : 9.5;
    g.moveTo(-sh, -37);
    g.quadraticCurveTo(-sh - 1, -40, -5, -40);
    g.lineTo(5, -40);
    g.quadraticCurveTo(sh + 1, -40, sh, -37);
    g.quadraticCurveTo(6.5, -29, 7.5, -27);
    g.quadraticCurveTo(10.5, -21, 10, -17);
    g.lineTo(-10, -17);
    g.quadraticCurveTo(-10.5, -21, -7.5, -27);
    g.quadraticCurveTo(-6.5, -29, -sh, -37);
  } else {
    const sh = narrow ? 9.5 : 11;
    g.moveTo(-sh, -34);
    g.quadraticCurveTo(-sh, -40, -sh + 6, -40);
    g.lineTo(sh - 6, -40);
    g.quadraticCurveTo(sh, -40, sh, -34);
    g.lineTo(sh - 0.5, -19);
    g.quadraticCurveTo(sh - 1, -16.5, sh - 4, -16.5);
    g.lineTo(-sh + 4, -16.5);
    g.quadraticCurveTo(-sh + 1, -16.5, -sh + 0.5, -19);
    g.closePath();
  }
}

function drawTorso(g: CanvasRenderingContext2D, L: Look, front: boolean) {
  const st = L.top.style;
  const c = L.top.c, c2 = L.top.c2;
  // Capucha detrás del cuello
  if (st === 'hoodie' && front) {
    g.fillStyle = shade(c, -18);
    g.beginPath();
    g.ellipse(0, -40, 9, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  torsoPath(g, L.body, st === 'sport');
  g.fillStyle = c;
  g.fill();
  g.stroke();
  // Sombra suave del lado de atrás
  g.save();
  torsoPath(g, L.body, st === 'sport');
  g.clip();
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(-12, -42, 6, 28);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(4, -40, 3, 20);
  g.restore();

  if (!front) {
    if (st === 'hoodie') {
      g.fillStyle = shade(c, -15);
      rr(g, -7, -40, 14, 9, 4);
    }
    if (st === 'shirt' || st === 'polo' || st === 'blazer') {
      g.fillStyle = st === 'blazer' ? c2 : c2 === '#b91c1c' ? '#f8fafc' : c2;
      rr(g, -5, -41, 10, 3, 1.5);
    }
    return;
  }

  switch (st) {
    case 'tee':
      g.fillStyle = shade(c, -20);
      g.beginPath();
      g.ellipse(1, -39.5, 4, 1.6, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 'hoodie':
      g.fillStyle = shade(c, -14);
      rr(g, -5, -27, 12, 7, 3);
      g.strokeStyle = c2;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(-1, -39); g.lineTo(-1.5, -32);
      g.moveTo(3, -39); g.lineTo(3.5, -32);
      g.stroke();
      g.lineWidth = 1.4;
      g.strokeStyle = OUTLINE;
      break;
    case 'polo':
      g.fillStyle = c2;
      tri(g, -4, -40.5, 1, -40.5, -1, -36);
      tri(g, 1, -40.5, 6, -40.5, 3, -36);
      g.fillStyle = shade(c, -25);
      dot(g, 1, -34, 0.9);
      dot(g, 1, -31, 0.9);
      break;
    case 'shirt':
      g.fillStyle = '#e2e8f0';
      tri(g, -4, -40.5, 1, -40.5, -1, -36.5);
      tri(g, 1, -40.5, 6, -40.5, 3, -36.5);
      g.fillStyle = c2;
      g.beginPath();
      g.moveTo(0, -39.5); g.lineTo(2, -39.5); g.lineTo(3, -36);
      g.lineTo(2.2, -24); g.lineTo(1, -22.5); g.lineTo(-0.2, -24); g.lineTo(-1, -36);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    case 'blazer':
      g.fillStyle = c2;
      g.beginPath();
      g.moveTo(-3.5, -40); g.lineTo(5.5, -40); g.lineTo(1, -25);
      g.closePath();
      g.fill();
      g.fillStyle = '#b91c1c';
      g.beginPath();
      g.moveTo(0.4, -39); g.lineTo(1.8, -39); g.lineTo(1.6, -30); g.lineTo(1, -28.5); g.lineTo(0.3, -30);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.moveTo(-3.5, -40); g.lineTo(1, -25); g.lineTo(5.5, -40);
      g.stroke();
      g.strokeStyle = OUTLINE;
      g.fillStyle = '#f5b942';
      dot(g, 1.2, -22.5, 1);
      dot(g, 1.2, -19.5, 1);
      break;
    case 'sport':
      g.fillStyle = c2;
      g.beginPath();
      g.moveTo(-8, -25); g.lineTo(8, -31); g.lineTo(8, -28); g.lineTo(-8, -22);
      g.closePath();
      g.fill();
      g.fillStyle = shade(c, -25);
      g.beginPath();
      g.ellipse(1, -39.5, 4.5, 2, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 'dress':
      g.fillStyle = c2;
      g.fillRect(-8.5, -24, 17, 2.2);
      g.fillStyle = shade(c, -22);
      g.beginPath();
      g.ellipse(1, -39.3, 4.5, 2, 0, 0, Math.PI * 2);
      g.fill();
      break;
  }
}

function drawArm(g: CanvasRenderingContext2D, L: Look, side: -1 | 1, walk: number, act: AvatarAction, t: number, front: boolean) {
  const st = L.top.style;
  const shoulderX = side * (L.body === 'f' ? 10 : 12);
  let ang = -walk * 0.4 * side;
  if (act === 'eat' && front && side === -1) ang = -1.2;
  else if (act === 'type') ang = (side === -1 ? -0.55 : 0.55) + Math.sin(t * 18 + side) * 0.12;
  else if (act === 'remote' && side === 1) ang = -0.9;
  else if (act === 'wave' && side === 1) ang = -2.6 + Math.sin(t * 8) * 0.35;
  const eatArm = act === 'eat' && front && side === 1;
  g.save();
  g.translate(shoulderX - side * 2, -37);
  if (!eatArm) g.rotate(ang);
  const back = side === -1;
  const sleeve = back ? shade(L.top.c, -14) : L.top.c;
  const skin = back ? shade(L.skin, -12) : L.skin;
  const long = LONG_SLEEVES.has(st);
  const bare = st === 'sport';
  if (eatArm) {
    // Brazo doblado: lleva el tenedor a la boca y vuelve al plato.
    const k = 0.5 + 0.5 * Math.sin(t * 5);
    g.rotate(-0.35);
    g.fillStyle = bare || !long ? (bare ? skin : sleeve) : sleeve;
    rr(g, -2.8, 0, 5.6, 9, 2.8);
    g.translate(0, 8);
    g.rotate(-2.2 - 0.9 * k);
    g.fillStyle = long ? sleeve : skin;
    rr(g, -2.6, 0, 5.2, 9, 2.6);
    g.fillStyle = skin;
    circ(g, 0, 10, 3);
    g.strokeStyle = '#94a3b8';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(0, 11);
    g.lineTo(0, 16);
    g.stroke();
    g.fillStyle = '#f59e0b';
    circ(g, 0, 16.5, 1.6, false);
    g.restore();
    return;
  }
  // Brazo (manga + piel)
  g.fillStyle = bare ? skin : long ? sleeve : skin;
  rr(g, -2.8, 0, 5.6, 15, 2.8);
  if (!bare && !long) {
    g.fillStyle = sleeve;
    rr(g, -3.2, -0.5, 6.4, 6.5, 2.8);
  }
  if (long && st === 'shirt') {
    g.fillStyle = '#e2e8f0';
    g.fillRect(-2.8, 12, 5.6, 1.6);
  }
  // Mano
  g.fillStyle = skin;
  circ(g, 0, 16.5, 3);
  // Reloj
  if (L.extra.style === 'watch' && side === -1) {
    g.fillStyle = L.extra.c;
    g.fillRect(-3, 12.5, 6, 2);
  }
  // Control remoto en la mano
  if (side === 1 && act === 'remote') {
    g.fillStyle = '#1f2937';
    rr(g, -1.6, 16, 3.2, 7, 1, false);
    g.fillStyle = '#ef4444';
    dot(g, 0, 17.5, 0.7);
  }
  g.restore();
}

function head(g: CanvasRenderingContext2D, skin: string) {
  g.fillStyle = skin;
  circ(g, 0, -52, 12.5);
  // Oreja (del lado de atrás)
  circ(g, -9.5, -50.5, 3);
  g.fillStyle = shade(skin, -18);
  circ(g, -9.5, -50.5, 1.4, false);
}

function face(g: CanvasRenderingContext2D, L: Look, t: number, act: AvatarAction) {
  const blink = t % 3.7 < 0.12;
  const eyes: [number, number][] = [[3.2, -52.5], [9, -52.5]];
  for (const [ex, ey] of eyes) {
    if (L.eyes === 1 && !blink) {
      // Ojos felices
      g.strokeStyle = '#1b1b1b';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(ex, ey + 0.8, 1.9, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    } else if (blink) {
      g.strokeStyle = '#1b1b1b';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(ex - 1.8, ey);
      g.lineTo(ex + 1.8, ey);
      g.stroke();
    } else {
      const big = L.eyes === 2 ? 1.25 : 1;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(ex, ey, 2.1 * big, 2.7 * big, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1b1b1b';
      circ(g, ex + 0.6, ey + 0.2, 1.45 * big, false);
      g.fillStyle = '#ffffff';
      circ(g, ex + 1.1, ey - 0.6, 0.5, false);
    }
    if (L.body === 'f') {
      g.strokeStyle = '#1b1b1b';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ex + 1.6, ey - 2);
      g.lineTo(ex + 2.8, ey - 3.2);
      g.stroke();
    }
  }
  // Cejas
  g.strokeStyle = shade(L.hair, -10);
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(1.4, -56.8); g.lineTo(5, -57.4);
  g.moveTo(7.4, -57.4); g.lineTo(10.8, -56.8);
  g.stroke();
  // Nariz
  g.strokeStyle = shade(L.skin, -28);
  g.beginPath();
  g.arc(7.2, -49.5, 1.3, -0.2, Math.PI * 0.7);
  g.stroke();
  // Boca
  const chewing = act === 'eat' && Math.sin(t * 5) > 0.3;
  if (chewing) {
    g.fillStyle = '#7a3b2e';
    g.beginPath();
    g.ellipse(6.5, -45.6, 1.8, 1.4, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    g.strokeStyle = L.body === 'f' ? '#c2415b' : '#7a3b2e';
    g.lineWidth = L.body === 'f' ? 1.7 : 1.4;
    g.beginPath();
    g.arc(6.5, -47.5, 2.8, 0.25, Math.PI - 0.5);
    g.stroke();
  }
  // Mejilla
  g.fillStyle = 'rgba(240,120,110,0.33)';
  circ(g, 10.5, -48, 2.1, false);
  faceDetail(g, L);
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.4;
}

/** Detalle elegido en el creador: barba, bigote, pecas, lunar o maquillaje. */
function faceDetail(g: CanvasRenderingContext2D, L: Look) {
  const k = L.faceExtra;
  if (!k) return;
  const hair = shade(L.hair, -5);
  if (L.body === 'm' && k === 1) {
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(6.5, -48.6, 3.6, 1.2, 0, 0, Math.PI * 2);
    g.fill();
  } else if (L.body === 'm' && k === 2) {
    g.fillStyle = hair;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.moveTo(-1, -51);
    g.quadraticCurveTo(-1, -40, 6, -40);
    g.quadraticCurveTo(12.5, -40, 12, -50);
    g.quadraticCurveTo(9, -45, 6.5, -45.4);
    g.quadraticCurveTo(3, -45, 1, -51);
    g.fill();
    g.globalAlpha = 1;
  } else if ((L.body === 'm' && k === 3) || (L.body === 'f' && k === 1)) {
    g.fillStyle = 'rgba(150,80,40,0.55)';
    for (const [x, y] of [[2, -49], [3.6, -48.2], [10, -49.8], [11.4, -48.8], [9.4, -48.2]]) circ(g, x, y, 0.55, false);
  } else if (L.body === 'f' && k === 2) {
    g.fillStyle = '#3b2416';
    circ(g, 11, -46.2, 0.75, false);
  } else if (L.body === 'f' && k === 3) {
    g.fillStyle = 'rgba(168,85,247,0.35)';
    for (const ex of [3.2, 9]) {
      g.beginPath();
      g.ellipse(ex, -55, 2.4, 1.1, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

// ---------- Peinados ----------
// 0 corto, 1 largo, 2 gorra, 3 rapado, 4 cola, 5 moño, 6 rizado

function hairBack(g: CanvasRenderingContext2D, style: number, c: string, overBack = false) {
  g.fillStyle = c;
  if (style === 1) {
    g.beginPath();
    g.moveTo(-12.5, -54);
    g.quadraticCurveTo(-15, -38, -12, overBack ? -30 : -33);
    g.lineTo(overBack ? 12 : 8, overBack ? -30 : -33);
    g.quadraticCurveTo(13, -40, 12.5, -52);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (style === 4) {
    g.beginPath();
    g.moveTo(-10, -56);
    g.quadraticCurveTo(-21, -52, -16, overBack ? -32 : -36);
    g.quadraticCurveTo(-12, -44, -9, -50);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#ec4899';
    circ(g, -10.5, -54, 2, false);
  }
}

function hairFront(g: CanvasRenderingContext2D, style: number, c: string) {
  g.fillStyle = c;
  switch (style) {
    case 1: // largo
      g.beginPath();
      g.arc(0, -53, 13, Math.PI * 0.92, Math.PI * 2.02);
      g.quadraticCurveTo(8, -60, 1, -57);
      g.quadraticCurveTo(-5, -55, -8, -48);
      g.lineTo(-10, -40);
      g.lineTo(-13.5, -42);
      g.closePath();
      g.fill();
      g.stroke();
      return;
    case 2: // gorra
      shortHair(g);
      cap(g, c, true);
      return;
    case 3: // rapado
      g.globalAlpha = 0.75;
      g.beginPath();
      g.arc(0, -52, 12.7, Math.PI * 1.02, Math.PI * 1.98);
      g.quadraticCurveTo(0, -60, -12.6, -53);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      return;
    case 4: // cola
    case 5: // moño
      g.beginPath();
      g.arc(0, -53, 13, Math.PI * 0.95, Math.PI * 2.02);
      g.quadraticCurveTo(6, -58, -3, -58);
      g.quadraticCurveTo(-9, -55, -12, -48);
      g.closePath();
      g.fill();
      g.stroke();
      if (style === 5) {
        circ(g, -3, -66.5, 5.5);
        g.fillStyle = shade(c, 20);
        circ(g, -1.5, -67.5, 1.5, false);
      }
      return;
    case 6: // rizado
      for (const [dx, dy, r] of [[-9, -55, 5.5], [-4, -61, 6], [3, -62, 6], [9, -58, 5.5], [12, -52, 4], [-12, -49, 4.5], [-1, -57, 6]]) circ(g, dx, dy, r);
      g.fillStyle = shade(c, 18);
      for (const [dx, dy] of [[-4, -62], [4, -63], [9, -59]]) circ(g, dx, dy, 1.3, false);
      return;
    default:
      shortHair(g);
  }
}

function shortHair(g: CanvasRenderingContext2D) {
  g.beginPath();
  g.arc(0, -53, 13, Math.PI * 0.95, Math.PI * 2.02);
  g.quadraticCurveTo(9, -56, 4, -57);
  g.quadraticCurveTo(-2, -58, -6, -54);
  g.quadraticCurveTo(-9, -52, -12, -47);
  g.closePath();
  g.fill();
  g.stroke();
}

function hairFull(g: CanvasRenderingContext2D, style: number, c: string) {
  g.fillStyle = c;
  if (style === 3) g.globalAlpha = 0.75;
  if (style === 6) {
    for (const [dx, dy, r] of [[-8, -56, 6], [0, -61, 6.5], [8, -56, 6], [-10, -48, 5], [10, -48, 5], [0, -50, 8]]) circ(g, dx, dy, r);
    return;
  }
  g.beginPath();
  g.arc(0, -52, 13, Math.PI * 0.85, Math.PI * 2.15);
  g.quadraticCurveTo(10, -43, 0, -42);
  g.quadraticCurveTo(-10, -43, -12, -47);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
  g.stroke();
  if (style === 5) circ(g, 0, -65.5, 5.5);
  if (style === 2) cap(g, c, false);
}

function cap(g: CanvasRenderingContext2D, c: string, front: boolean) {
  g.fillStyle = c;
  g.beginPath();
  g.arc(0, -55, 13, Math.PI, Math.PI * 2);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  if (front) g.roundRect(3, -57, 17, 4, 2);
  else g.roundRect(9, -58, 11, 3.5, 2); // de espaldas: la visera apunta hacia donde mira
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  circ(g, 0, -67.5, 1.6, false);
}

function drawExtraHead(g: CanvasRenderingContext2D, L: Look, front: boolean) {
  const e = L.extra;
  if (e.style === 'cap') cap(g, e.c, front);
  else if (e.style === 'glasses' && front) {
    g.strokeStyle = e.c;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(3.2, -52.5, 3.4, 0, Math.PI * 2);
    g.moveTo(12.4, -52.5);
    g.arc(9, -52.5, 3.4, 0, Math.PI * 2);
    g.moveTo(5.9, -53);
    g.lineTo(6.3, -53);
    g.moveTo(-0.2, -53);
    g.lineTo(-8, -52);
    g.stroke();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.4;
  } else if (e.style === 'headphones') {
    g.strokeStyle = e.c;
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(-1, -53, 13.5, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    g.lineWidth = 1.4;
    g.strokeStyle = OUTLINE;
    g.fillStyle = e.c;
    rr(g, -13, -55, 6, 9, 3);
  }
}

// ---------- Ayudas ----------

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, stroke = true) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  if (stroke) g.stroke();
}

function circ(g: CanvasRenderingContext2D, x: number, y: number, r: number, stroke = true) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (stroke) g.stroke();
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  circ(g, x, y, r, false);
}

function tri(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  g.fill();
  g.stroke();
}

export function shade(color: string, pct: number) {
  if (!color.startsWith('#')) return color;
  const n = parseInt(color.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (pct > 0 ? (255 - c) : c) * (pct / 100))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
