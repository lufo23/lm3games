// Dibuja al personaje en estilo caricatura con formas simples.
import { HAIRS, PANTS, SHIRTS, SKINS } from '../game/data';
import type { Avatar } from '../game/types';

export type Facing = 'front' | 'back';

export interface Pose {
  /** Mirar a la izquierda (true) o a la derecha. */
  left: boolean;
  facing: Facing;
  /** Fase del paso al caminar (0 = quieto). */
  step: number;
  sitting?: boolean;
}

/** Dibuja al personaje con los pies en (x, y). Mide unos 60 px de alto. */
export function drawAvatar(g: CanvasRenderingContext2D, a: Avatar, x: number, y: number, pose: Pose) {
  const skin = SKINS[a.skin] ?? SKINS[0];
  const hair = HAIRS[a.hair] ?? HAIRS[0];
  const shirt = SHIRTS[a.shirt] ?? SHIRTS[0];
  const pants = PANTS[a.pants] ?? PANTS[0];
  const bob = pose.step ? Math.abs(Math.sin(pose.step)) * 2 : 0;
  const sit = pose.sitting ? 12 : 0;

  g.save();
  g.translate(x, y);
  if (pose.left) g.scale(-1, 1);

  // Sombra
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.beginPath();
  g.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
  g.fill();

  g.translate(0, -bob + sit);
  const outline = 'rgba(30,20,20,0.55)';
  g.lineWidth = 1.5;
  g.strokeStyle = outline;

  // Piernas
  const swing = pose.step ? Math.sin(pose.step) * 4 : 0;
  g.fillStyle = pants;
  if (pose.sitting) {
    round(g, -8, -18, 16, 8, 3);
  } else {
    round(g, -7 + swing * 0.5, -18, 6, 18, 3);
    round(g, 1 - swing * 0.5, -18, 6, 18, 3);
    g.fillStyle = '#2b2b2b';
    round(g, -8 + swing * 0.5, -3, 8, 4, 2);
    round(g, 1 - swing * 0.5, -3, 8, 4, 2);
  }

  // Cuerpo
  g.fillStyle = shirt;
  round(g, -11, -38, 22, 22, 7);
  // Brazos
  g.fillStyle = shirt;
  round(g, -15, -36 - swing * 0.3, 6, 15, 3);
  round(g, 9, -36 + swing * 0.3, 6, 15, 3);
  g.fillStyle = skin;
  circle(g, -12, -20 - swing * 0.3, 3.2);
  circle(g, 12, -20 + swing * 0.3, 3.2);

  // Cabeza
  g.fillStyle = skin;
  circle(g, 0, -50, 12);

  // Pelo
  g.fillStyle = hair;
  drawHair(g, a.hairStyle, pose.facing);

  // Cara
  if (pose.facing === 'front') {
    g.fillStyle = '#1b1b1b';
    circle(g, 3, -51, 1.7, false);
    circle(g, 8, -51, 1.7, false);
    g.strokeStyle = '#7a3b2e';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(6, -46, 3, 0.2, Math.PI - 0.6);
    g.stroke();
    g.fillStyle = 'rgba(240,120,110,0.35)';
    circle(g, 10, -47, 2, false);
  }
  g.restore();
}

function drawHair(g: CanvasRenderingContext2D, style: number, facing: Facing) {
  g.beginPath();
  switch (style) {
    case 1: // largo
      g.arc(0, -52, 12.5, Math.PI * 0.95, Math.PI * 2.05);
      g.lineTo(13, -38);
      g.lineTo(facing === 'back' ? -13 : -8, -38);
      g.lineTo(-13, -46);
      g.closePath();
      break;
    case 2: // gorra
      g.arc(0, -53, 12.5, Math.PI, Math.PI * 2);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      if (facing === 'front') round(g, 2, -55, 16, 4, 2);
      else round(g, -18, -55, 16, 4, 2);
      return;
    case 3: // rapado
      g.arc(0, -51, 12.3, Math.PI * 1.05, Math.PI * 1.95);
      g.closePath();
      g.globalAlpha = 0.7;
      g.fill();
      g.globalAlpha = 1;
      return;
    default: // corto
      g.arc(0, -52, 12.5, Math.PI * 0.95, Math.PI * 2.05);
      g.quadraticCurveTo(6, -56, facing === 'back' ? 12 : -2, -50);
      g.quadraticCurveTo(-8, -50, -12, -46);
      g.closePath();
  }
  g.fill();
  g.stroke();
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  g.stroke();
}

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number, stroke = true) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (stroke) g.stroke();
}
