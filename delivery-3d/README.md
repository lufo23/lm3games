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

## Prueba 7: pantalla limpia, celular y desbloqueos

- **Pantalla al manejar** (`src/ui/hud.ts`): solo reloj, dinero y mapa. Los textos esperan hasta 8 s a que la moto se detenga; el destino aparece unos segundos y se va.
- **Celular de Wilmer** (`src/ui/cel.ts`, `phone()` en `game.ts`): único menú, también es la pausa. Trabajar, Manejar libre, Retos, Zonas, Taller, Piques, Piruetas, Ayuda y Ajustes.
- **Retos** (`src/game/retos.ts`): tres por turno, con pago y premio si se cumplen los tres.
- **Niveles** (`src/game/nivel.ts`): cada entrega da 1 punto y cada reto 2. Abren zonas de trabajo y motos (`shape` en `data.ts` es la carrocería). Manejar libre tiene toda la ciudad abierta.
- **Fotos y objetos** (`src/assets/`, `src/world/objetos.ts`): texturas y objetos de Poly Haven, licencia CC0 (utility_box_01 y 02, metal_trash_can, trashbag, fire_hydrant, exterior_aircon_unit, covered_car, cardboard_box_01, old_tyre; asphalt_04, concrete_pavement_02, grey_plaster, red_brick_plaster_patch_02).
- **Celular real**: las sombras se redibujan un cuadro sí y uno no.

## Prueba 6: gráficos más realistas

- **Materiales** (`src/world/materials.ts`): asfalto, ladrillo, vitrinas con fondo, pintura de auto y hojas, todo por código. **Efectos** (`src/game/post.ts`, `src/game/fx.ts`): brillo, sombras de contacto, humo, chispas y luces de noche.
- **Moto y vehículos** (`src/actors/car.ts`, `vehicles.ts`, `moto.ts`): carrocerías curvas, llantas y detalles nuevos.
- **Tiendas parodia** (`src/world/tiendas.ts`): Menos, Adivas y Mike (nombres de Lufo) y otras. Nombre y logo propios.
- **Policía** (`src/actors/police.ts`, `character.ts`): uniforme verde olivo, chaleco y quepí, sin escudo oficial.
- **Celular**: menos caras, sin efectos pesados y vista más corta (`TOUCH`); si va lento, el juego baja la calidad solo. Los letreros se juntan en láminas grandes (`unirLetreros`).

## Prueba 5: piques en la Costa Verde

- **Piques** (`src/game/piques.ts`, `src/world/costa.ts` y `costaVerde.ts`): se baja desde el malecón (letrero PIQUES). 900 m contra 3 motorizados, con tránsito, derrumbes y rampas. Tres grupos: Novatos (S/ 5), Bravos (S/ 10) y Leyendas (S/ 20). El primero se lleva el pozo de 4, el segundo recupera su apuesta. Cada grupo apuesta hasta que le ganas; vuelve a apostar al día siguiente. Los combos dan turbo y el patrullero barre al último.
- **Valla del cerro**: desde el mirador, con vuelo y un brinco, se pasa la baranda y se baja rebotando por los techos (pirueta 14, "Vuelo del cerro").
- **Estadio Alejandro Villanueva, Matute**, sin escudo del club.
- **Marcas**: todos los locales llevan nombre inventado; LM3 Pool es la única marca real, de Lufo.

## Prueba 4.1: repartir o manejar libre

- Inicio con dos opciones: **Repartir** y **Manejar libre**. Se cambia de una a otra desde Pausa o desde el panel del juego; dejar un pedido por esta vía no castiga.
- Manejar libre: sin pedidos, reloj ni policía. Un panel lleva con GPS a los 4 lugares. Las piruetas dan combo y turbo, pero no pagan.
- Repartir: cae un solo pedido y se puede responder "Ahora no". El botón "Buscar pedido" lo vuelve a llamar.
- Ya no hay hambre. Morder el pedido da 3,5 s de turbo con el riesgo de siempre; la arepa (S/ 4) da 12 s sin riesgo.
- Logo de El Bigotes (`src/brand.ts`): bigotón chueco con migas y gota de ají. Es una sátira con dibujo propio; no copiar el trazo, la letra ni el naranja de Rappi.
- `npm test -- 1 paseo` recorre los 4 lugares en Manejar libre.

## Prueba 4: lugares reales de Lima

- `src/world/lugares.ts`: Parque Kennedy y óvalo, jirón y estación Gamarra, Puente de los Suspiros con su Bajada de los Baños, y Cerro San Cristóbal. Las fotos de Google Maps se miraron solo como referencia; todo está modelado por código y las marcas son inventadas.
- Relieve en `src/world/grid.ts`: `OVALO` (sin semáforo, se rodea), `BAJADA` (se pasa por debajo o por encima del puente) y `CERRO` (espiral de 12 m de alto; `cerroWall` hace de muro). La ruta del GPS rodea el óvalo y sube el cerro.
- Direcciones con `star` en `src/game/data.ts`: el juego las ofrece más seguido hasta que se visitan en el turno.
- Pendientes: Malecón de Miraflores, Mercado N.° 1 de Surquillo, Plaza Mayor y Vía Expresa.
