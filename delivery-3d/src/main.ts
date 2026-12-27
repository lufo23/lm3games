import './style.css';
import { Game } from './game/game';
import { laneAt } from './world/grid';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.tabIndex = 0;

function boot() {
  let game: Game;
  try { game = new Game(canvas); } catch (e) {
    console.error(e);
    document.getElementById('ui')!.innerHTML = '<div class="card"><h2>No se pudo abrir en 3D</h2><p>Tu navegador tiene apagada la aceleración gráfica. Prueba en Chrome actualizado y activa "Usar aceleración por hardware" en su configuración.</p></div>';
    return;
  }
  let last = performance.now();
  const loop = (now: number) => {
    const ms = now - last; last = now;
    let dt = Math.min(0.1, ms / 1000);
    // Pasos cortos para que los choques sean firmes aunque el equipo vaya lento
    while (dt > 0) { const s = Math.min(dt, 1 / 50); game.update(s); dt -= s; }
    game.render(); game.measure(ms);
    requestAnimationFrame(loop);
  };
  if (!location.hash.startsWith('#test')) requestAnimationFrame(loop);
  // Para las pruebas automáticas (#test): el tiempo avanza solo cuando se le pide
  else (window as unknown as Record<string, unknown>).toque = { game, step: (sec: number) => { for (let t = 0; t < sec; t += 1 / 50) game.update(1 / 50); }, render: () => game.render(), lane: laneAt };
}
// Primero se pinta el aviso de carga y recién después se arma la ciudad, que ocupa todo el procesador
const load = document.getElementById('load')!, start = () => { boot(); load.classList.add('off'); setTimeout(() => load.remove(), 500); };
if (location.hash.startsWith('#test')) start(); else requestAnimationFrame(() => setTimeout(start, 30));
