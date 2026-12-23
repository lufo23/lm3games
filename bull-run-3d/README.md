# Bull Run 3D (prueba)

Prueba corta en tercera persona: sales de tu casa, manejas a la oficina, asesoras clientes, cobras, cambias la fachada, inviertes desde la PC de tu casa y duermes. En la calle hay repartos, una carrera contra el tiempo y autos en venta en Voltio Motors. Vive aparte del juego actual (`bull-run/`, rama `bull-run-vida`).

- `npm install`, `npm run dev` para jugar en local; `npm run build` genera un solo HTML en `dist/`.
- `npm test` hace que un robot juegue días completos con las teclas (necesita Playwright y un build previo).
- Hecho con Three.js. Todo el arte y el sonido se generan con código, sin archivos externos.

| Carpeta | Qué tiene |
| --- | --- |
| `src/world` | Barrio, casa, oficina, cielo y materiales |
| `src/actors` | Personaje, autos, tránsito, peatones y objetos que salen volando |
| `src/game` | Reglas: metas, trabajo, clientes, fachada, mercado y guardado |
| `src/ui` | Pantallas, minimapa y sonido |
