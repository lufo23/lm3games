// Guardado en el dispositivo (localStorage). Más adelante: guardado en la nube.
import type { GameState } from './types';

const KEY = 'bullrun.save.v2';

export function saveGame(s: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, inbox: [] }));
  } catch {
    /* sin espacio o modo privado: se sigue jugando sin guardar */
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s.version === 2 ? s : null;
  } catch {
    return null;
  }
}

export function deleteSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
}
