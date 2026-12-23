import './style.css';
import { Game } from './game/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.tabIndex = 0;

function boot() {
  let game: Game;
  try { game = new Game(canvas); } catch (e) {
    console.error(e);
    document.getElementById('ui')!.innerHTML = '<div class="card"><h2>No se pudo abrir en 3D</h2><p>Tu navegador tiene apagada la aceleración gráfica. Prueba en Chrome o Edge actualizado y activa "Usar aceleración por hardware" en su configuración.</p></div>';
    return;
  }
  const manual = location.hash === '#test';
  let last = performance.now();
  const loop = (now: number) => {
    const ms = now - last; last = now;
    let dt = Math.min(0.1, ms / 1000);
    // Pasos cortos para que los choques sean firmes aunque la computadora vaya lenta
    while (dt > 0) { const s = Math.min(dt, 1 / 50); game.update(s); dt -= s; }
    game.render(); game.measure(ms);
    requestAnimationFrame(loop);
  };
  if (!manual) requestAnimationFrame(loop);
  // Para las pruebas automáticas (#test): el tiempo avanza solo cuando se le pide
  else (window as unknown as Record<string, unknown>).bull = { game, step: (sec: number) => { for (let t = 0; t < sec; t += 1 / 50) game.update(1 / 50); }, render: () => game.render() };
}
boot();
