// Todo el contenido del juego: locales, clientes, policías, mejoras y frases.
import type { MotoStats } from '../actors/moto';
export { APP } from '../brand';

export const HERO_NAME = 'Wilmer';
/** Ahorro que cierra la historia de la prueba. */
export const TICKET = 350;

export interface Food { name: string; bites: string[]; color: string }
export interface Rest { id: string; name: string; x: number; z: number; foods: Food[] }
export const RESTS: Rest[] = [
  { id: 'chifa', name: 'Chifa Dragón Gordo', x: 48.5, z: -35.6, foods: [{ name: 'Arroz chaufa con wantán', bites: ['un wantán', 'otro wantán', 'los pollitos', 'medio chaufa', 'casi todo el chaufa'], color: '#e8a53a' }, { name: 'Tallarín saltado', bites: ['un fideo largo', 'la carnecita', 'el pimiento', 'medio tallarín', 'casi todo el tallarín'], color: '#c98236' }] },
  { id: 'burger', name: 'Doña Grasa Burger', x: 62.6, z: -35.6, foods: [{ name: 'Hamburguesa con papas', bites: ['una papita', 'un puñado de papitas', 'las papitas que quedaban', 'media hamburguesa', 'casi toda la hamburguesa'], color: '#f2c44b' }] },
  { id: 'bodega', name: 'Bodega Doña Lucha', x: 52, z: -92.4, foods: [{ name: 'Pan con chicharrón', bites: ['un camotito', 'la sarsa', 'un chicharrón', 'medio pan', 'casi todo el pan'], color: '#c9803a' }] },
  { id: 'pollo', name: 'El Pollo Renegón', x: 73, z: -92.4, foods: [{ name: 'Pollo entero con papas', bites: ['una papita', 'la ensalada', 'un ala', 'una pierna', 'medio pollo'], color: '#d98a2b' }] },
  { id: 'ceviche', name: 'Cevichería El Puerto Seco', x: -35.6, z: 66, foods: [{ name: 'Ceviche mixto', bites: ['un choclito', 'la cancha', 'el camote', 'los langostinos', 'medio ceviche'], color: '#f3efe0' }, { name: 'Arroz con mariscos', bites: ['un chorito', 'un calamar', 'los langostinos', 'medio arroz', 'casi todo el arroz'], color: '#e2902f' }] },
  { id: 'anticucho', name: 'Anticuchos Tía Mecha', x: 0, z: -99.7, foods: [{ name: 'Anticuchos con papa', bites: ['una papita', 'el choclo', 'un palito', 'otro palito', 'casi todos los palitos'], color: '#a8552b' }] },
  { id: 'palta', name: 'Café Palta y Punto', x: -62, z: 99.7, foods: [{ name: 'Tostada de palta de S/ 38', bites: ['una hojita', 'el huevito', 'media palta', 'la otra media', 'casi toda la tostada'], color: '#8fbf5a' }] },
  { id: 'jugo', name: 'Juguería Vitamínica', x: 113.2, z: -35.7, foods: [{ name: 'Combo de jugo especial y triple', bites: ['un sorbito', 'la palta del triple', 'un triángulo', 'medio jugo', 'casi todo el combo'], color: '#ff9d3a' }] },
  { id: 'virrey', name: 'Sánguches El Exvirrey', x: 113, z: 28.3, foods: [{ name: 'Butifarra doble', bites: ['la cebollita', 'el jamón que sobra', 'un mordisco', 'media butifarra', 'casi toda la butifarra'], color: '#d9a066' }] },
  { id: 'broaster', name: 'Broaster El Cerrito', x: 241, z: -35.7, foods: [{ name: 'Mostrito familiar', bites: ['una papita', 'un poco de chaufa', 'el alita', 'la pierna', 'medio mostrito'], color: '#d98a2b' }] },
  { id: 'picaron', name: 'Picarones Doña Pocha', x: 241, z: 92.3, foods: [{ name: 'Docena de picarones', bites: ['un picarón', 'otro picarón', 'la mielcita', 'media docena', 'casi todos'], color: '#c9762b' }] },
];

export interface Drop { x: number; z: number; cx: number; cz: number; name: string; /** Lugar famoso. */ star?: string }
// bloque (centro), lado (0 sur, 1 este, 2 norte, 3 oeste) y posición a lo largo del lado
const D = (bx: number, bz: number, side: number, t: number, name: string, star?: string): Drop => {
  const dx = [0, 1, 0, -1][side], dz = [1, 0, -1, 0][side], ax = Math.abs(dz), az = Math.abs(dx);
  return { x: bx + dx * 28.3 + ax * t, z: bz + dz * 28.3 + az * t, cx: bx + dx * 24.4 + ax * t, cz: bz + dz * 24.4 + az * t, name, star };
};
export const DROPS: Drop[] = [
  { x: 257.3, z: 132.6, cx: 256.8, cz: 130.75, name: 'la cruz del cerro, "acá nomás subiendo"', star: 'cerro' },
  D(-64, -128, 0, 0, 'el Puente de los Suspiros, lado sur', 'puente'), D(-64, -128, 2, 0, 'el Puente de los Suspiros, lado norte', 'puente'),
  D(128, -64, 0, 2, 'el jirón Gamarra, entre las casacas y las medias', 'gamarra'), D(0, 0, 3, -13, 'la puerta de la iglesia, está en misa', 'kennedy'),
  D(-64, -64, 0, 10, 'la tienda del óvalo, caja 4', 'kennedy'), D(-64, -64, 2, -10, 'la casa al costado de la otra casa'), D(-64, -64, 1, 0, 'la salida de la tienda, con todas sus bolsas'),
  D(0, -64, 0, -10, 'la torre gris del óvalo, piso 20', 'kennedy'), D(0, -64, 2, 0, 'la casa con el foco prendido'), D(-64, 0, 1, -10, 'frente al parque, toca fuerte'),
  D(-64, 0, 3, 0, 'la casa de la playa (sin playa)'), D(0, 0, 0, -18, 'la banca del parque'), D(0, 0, 3, 10, 'la municipalidad, ventanilla 9'),
  D(64, 0, 3, 0, 'la torre, piso 14, sin ascensor'), D(64, 0, 2, 10, 'recepción, pero no te dejan subir'), D(64, 0, 1, -10, 'la puerta de atrás de la torre'),
  D(0, 64, 2, 0, 'la torre lila, "ya bajo"'), D(0, 64, 0, 19, 'la salida del estacionamiento'), D(64, 64, 3, -18, 'el edificio nuevo sin timbre'),
  D(64, 64, 0, 10, 'el edificio, portón chico'), D(-64, 64, 3, 0, 'el departamento con vista al mar'), D(-64, 64, 2, 10, 'el quiosco cerrado'),
  D(-64, -128, 0, 8, 'la casona celeste (son tres celestes)'), D(-64, -128, 3, 0, 'la bajada a los baños, sin bajar', 'puente'), D(0, -128, 1, 9, 'la casona del portón verde'), D(64, -128, 0, -9, 'el segundo piso en construcción desde 1998'), D(64, -128, 2, 9, 'donde la vecina que vende gelatina'),
  D(128, -128, 0, 9, 'la casa de ladrillo, al costado de la otra'), D(192, -128, 2, -9, 'subiendo, y después otra subida'), D(256, -128, 0, 0, 'la última casa antes del cerro'), D(256, -64, 1, 9, 'el portón con tres candados'), D(256, 0, 1, 0, 'la azotea, grita desde abajo'), D(256, 0, 3, -9, 'la tía del wifi libre'),
  D(128, -64, 2, 0, 'el puesto 418, piso 5, galería B', 'gamarra'), D(192, -64, 0, -10, 'el probador de El Jean Perdido'), D(192, -64, 2, 10, 'el almacén de la Ñata'), D(192, 0, 3, 0, 'la pileta de la Plaza Mayor'), D(192, 0, 2, 0, 'atrás de la catedral, con respeto'), D(128, 0, 2, 8, 'la notaría, cola B'),
  D(128, 64, 0, 0, 'la peluquería Glamur'), D(128, 64, 3, 0, 'el balcón que cruje'), D(192, 64, 0, 9, 'el billar, pregunta por el Zurdo'), D(256, 64, 1, 0, 'el Rímac, casa con vista al cerro'), D(256, 128, 3, 9, 'donde suena la cumbia'), D(192, 128, 0, -9, 'la casa del techo de mi tía'),
  D(128, 128, 2, 8, 'la boletería de Matute'), D(128, 128, 0, 0, 'la tribuna sur de Matute, fila 30'), D(64, 128, 2, 0, 'la lavandería La Espuma'), D(64, 128, 0, 9, 'el grifo, surtidor 3'), D(0, 128, 0, 9, 'la huaca, no toques nada'), D(0, 128, 3, 0, 'el arqueólogo de turno'), D(-64, 128, 0, -8, 'el faro, arriba'), D(-64, 128, 3, 9, 'la escultura del abrazo (los de verdad)'),
];

export type Excuse = 'verdad' | 'porcion' | 'perro';
export const EXCUSES: { id: Excuse; label: string; say: string }[] = [
  { id: 'verdad', label: 'Decirle la verdad', say: 'Le soy sincero: tenía hambre y me ganó.' },
  { id: 'porcion', label: '"Es la porción nueva"', say: 'Es la porción nueva, más ligera y moderna.' },
  { id: 'perro', label: '"Fue un perro"', say: 'Un perro me persiguió tres cuadras, se lo juro.' },
];

export interface Client { id: string; name: string; f: boolean; pitch: number; tip: number; caught: string; likes: Excuse; ok: string; mad: string; remarks: string[]; proud: boolean }
/** proud: le cae en gracia que le contesten. */
export const CLIENTS: Client[] = [
  { id: 'nelly', name: 'Señora Nelly', f: true, pitch: 1.35, tip: 3, caught: 'Mijito, acá falta comida. ¿Tú has almorzado hoy?', likes: 'verdad', ok: 'Ay, mi amor. Me hubieras dicho. Toma, para tu menú.', mad: 'A mí no me vengas con cuentos, que crié a cinco.', remarks: ['¿Eso es todo? Ay, qué flaquito estás, mijo.', 'Llegaste cuando ya estaba cocinando, mijo.'], proud: false },
  { id: 'fit', name: 'Bruno del gimnasio', f: false, pitch: 0.85, tip: 2, caught: 'Bro, esto pesa menos. Estoy contando mis calorías.', likes: 'porcion', ok: '¿Porción ligera? Bro, justo estoy en déficit.', mad: 'Bro, tengo balanza. No me la hagas.', remarks: ['Bro, pedí sin carbohidratos y me trajiste carbohidratos.', 'Subí al piso 14 corriendo. ¿Tú por qué no?'], proud: true },
  { id: 'charito', name: 'Doña Charito', f: true, pitch: 1.2, tip: 2.5, caught: '¡Acá hay una mordida! Mi Firulais también roba comida.', likes: 'perro', ok: '¡Ay, un perrito! ¿Y comió bien el pobrecito?', mad: 'Mi Firulais es más honesto que tú.', remarks: ['Habla bajito, que el perro está durmiendo.', '¿Y para Firulais no trajiste nada?'], proud: false },
  { id: 'regateo', name: 'Don Regateo', f: false, pitch: 0.95, tip: 0.5, caught: 'Falta comida. ¿Hay descuento o cómo es?', likes: 'porcion', ok: '¿Porción económica? A mí me gusta lo económico.', mad: 'Entonces no pago. Ni el vaso de agua te doy.', remarks: ['Tengo cupón, vale y tarjeta de la bodega. ¿Cuánto me haces?', 'No tengo sencillo. ¿Te lo dejo para la próxima?'], proud: true },
  { id: 'kiara', name: 'Kiara Influencer', f: true, pitch: 1.45, tip: 1.5, caught: 'Estoy en vivo y mi comida está mordida. ¡Explica!', likes: 'perro', ok: '¿Un perro? ¡Contenido! Repítelo mirando a la cámara.', mad: 'Mis 214 seguidores se van a enterar de esto.', remarks: ['¿Te puedo pagar con una mención?', 'Espera, grábame recibiéndolo otra vez. Más natural.'], proud: true },
  { id: 'inge', name: 'El Ingeniero', f: false, pitch: 0.75, tip: 2, caught: 'Según mis cálculos, falta el 23 % del pedido.', likes: 'verdad', ok: 'Valoro el dato exacto. Hambre: causa válida.', mad: 'Eso es estadísticamente imposible.', remarks: ['Demoraste dos minutos más que el promedio histórico.', 'La ruta óptima era por la otra calle.'], proud: false },
];

export const COMEBACKS = ['¡Vaya a que le den premio al más tacaño de la cuadra, vale!', '¡Con esa propina no me alcanza ni para el aire de la llanta!', '¡Usted pide como rey y paga como sapo!', '¡Le pongo una estrella a usted, y me sobra!', '¡Tremendo piso 14 para tan poquita vergüenza!'];
export const SHOUTS = ['¡Muévete, chamo, que se enfría la papa!', '¡Combi, decide tu vida!', '¡Eso no es un hueco, es una piscina!', '¡Quita, quita, que voy con sopa!', '¡Naguará, qué tráfico!', '¡La luz está en verde desde el año pasado!', '¡Épale! ¿Compraste el brevete en rifa?'];
export const HUNGRY = ['Mi barriga ya suena más que la moto.', 'Huele demasiado rico, vale.', 'Una papita nadie la cuenta.'];
export const WITNESS = ['¡Se está comiendo el pedido!', '¡Oe, ese pollo no es tuyo!', '¡Ya te vi, ah!'];
export const COMBI = ['¡Baja, baja, baja!', '¡Sube, sube, al fondo hay sitio!', '¡Pie derecho, pie derecho!'];

// ---------- Policías ----------
export interface Cop { id: 'cafe' | 'hambre' | 'recto' | 'apurado'; line: string; min: [number, number]; pitch: number }
/** Cada frase es la pista de lo que le conviene decir al jugador. */
export const COPS: Cop[] = [
  { id: 'cafe', line: 'Joven, luz roja. Y con este frío… no he tomado ni un cafecito.', min: [4, 9], pitch: 0.7 },
  { id: 'cafe', line: 'Grave falta, joven. Mi hijo cumple años y la torta está carísima.', min: [13, 19], pitch: 0.72 },
  { id: 'hambre', line: 'Documentos. Oiga… ¿y eso que huele tan rico en la maleta?', min: [14, 22], pitch: 0.8 },
  { id: 'recto', line: 'Buenas tardes. Le informo que esta intervención está siendo grabada.', min: [999, 999], pitch: 0.85 },
  { id: 'apurado', line: 'Rápido, rápido, que ya acaba mi turno y juega la selección.', min: [6, 12], pitch: 0.95 },
];
export const FINE = 25;

// ---------- Mejoras ----------
export interface MotoModel { name: string; price: number; note: string; /** Carrocería: 0 vieja, 1 urbana, 2 deportiva. */ shape: number; stats: MotoStats }
export const MOTOS: MotoModel[] = [
  { name: 'La Abuela', price: 0, note: 'Prende cuando quiere.', shape: 0, stats: { max: 15.5, acc: 10, stop: 25 } },
  { name: 'La Pulguita', price: 110, note: 'Corre más y frena bien.', shape: 1, stats: { max: 19, acc: 12.5, stop: 29 } },
  { name: 'La Pantera', price: 290, note: 'El patrullero ni te ve.', shape: 2, stats: { max: 23, acc: 15.5, stop: 34 } },
  { name: 'La Chichera', price: 180, note: 'Fosforescente. Se ve desde el cerro.', shape: 1, stats: { max: 21, acc: 14, stop: 31 } },
  { name: 'La Dorada', price: 460, note: 'Brilla más que tu futuro.', shape: 2, stats: { max: 24, acc: 16.5, stop: 35 } },
];
export interface Bag { name: string; price: number; note: string; dmg: number; hide: number }
export const BAGS: Bag[] = [
  { name: 'Maleta parchada', price: 0, note: 'Todo llega batido.', dmg: 1, hide: 1 },
  { name: 'Maleta nueva', price: 45, note: 'La comida sufre la mitad.', dmg: 0.5, hide: 0.9 },
  { name: 'Maleta térmica', price: 130, note: 'Aguanta golpes y disimula mordidas.', dmg: 0.25, hide: 0.65 },
];
export const RED_BONUS = 1;
/** Pedidos perdidos en un turno que te cuestan la cuenta. */
export const LIVES = 3;
/** Fracción del tiempo límite en que se apaga cada estrella; al llegar a 1 se pierde el pedido. */
export const STAR_AT = [0.5, 0.63, 0.76, 0.89];
export const LOST = ['Se cansó de esperar y pidió en otra app.', 'Ya cocinó fideos con atún. Canceló.', 'Canceló y te puso "nunca llegó".'];
export const CROWD = ['¡Bravo, causa!', '¡Otra, otra!', '¡Ese es mi delivery!', '¡Estás loco, chamo!'];
export const AREPA = 4;
/** Segundos de turbo por mordida al pedido, y por una arepa comprada. */
export const BITE = 3.5, AREPA_TURBO = 12;
/** Sospecha acumulada según cuántas mordidas llevas. */
export const SUSPICION = [0, 6, 22, 48, 78, 97];
export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export const soles = (n: number) => `${n < 0 ? '-' : ''}S/ ${Math.abs(n).toFixed(2)}`;
