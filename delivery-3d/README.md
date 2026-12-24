# Al Toque Delivery (prueba)

Simulador cómico de delivery en moto por una ciudad peruana de caricatura. El nombre es provisional. Juego nuevo: no toca `bull-run/` ni `bull-run-3d/`, aunque nació de la ciudad y el tránsito de Bull Run 3D.

- `npm install`, `npm run dev` para jugar en local; `npm run build` genera un solo HTML en `dist/`.
- `npm test -- 2 legal` y `npm test -- 2 tramposo`: un robot juega turnos completos (necesita Playwright y un build previo).
- Hecho con Three.js. Todo el arte, la música y el sonido se generan con código.

| Archivo | Qué tiene |
| --- | --- |
| `src/game/data.ts` | Locales, direcciones, clientes, policías, precios y frases: aquí se cambia el humor y el balance |
| `src/game/game.ts` | Pedidos, trampas, policía, conversaciones, taller y cámara |
| `src/actors/moto.ts` | Moto, maleta, manejo y caídas |
| `src/actors/police.ts` | Patrulleros y persecución |
| `src/world` | Ciudad, semáforos, huecos y rompemuelles |
| `src/ui` | Pantallas, controles táctiles, minimapa y sonido |

## Prueba 2

- Ciudad de 30 manzanas en 11 distritos: `src/world/grid.ts` (plano, distritos, rampas, huecos, rutas), `src/world/city.ts` (manzanas), `src/world/lima.ts` (casonas, ladrillo, galerías, catedral, huaca, faro).
- Tránsito en `src/actors/vehicles.ts`: buses, combis, mototaxis, taxis y repartidores de apps inventadas.
- Reloj y estrellas por pedido (`STAR_AT` y `LIVES` en `src/game/data.ts`); tres pedidos perdidos cierran el turno.
- Piruetas y combos en `src/game/tricks.ts` (Espacio o botón Truco).
- Nombre y colores de la app del juego: `src/brand.ts`.
- Robot: `npm test -- 1 legal | tramposo | acrobata`.

## Prueba 3

- Manejo (`src/actors/moto.ts`): arranque y freno más fuertes, se planta antes de retroceder, curvas más cerradas, turbo. "Con ayuda" equilibra el caballito y perdona caídas chuecas; "Libre" no.
- 13 piruetas en `LIST` de `src/game/tricks.ts`, con multiplicador hasta x10 y rangos.
