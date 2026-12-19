// Contenido del juego: empresas, trabajos, cursos, gastos, etapas y noticias.
// Todo es ficticio. Las cifras son un punto de partida para ajustar probando.

import type { ExpenseCat, FurnitureSlot, SectorId, StockDef, T } from './types';

export const SECTORS: Record<SectorId, T> = {
  tech: { es: 'Tecnología', en: 'Tech' },
  food: { es: 'Comida', en: 'Food' },
  energy: { es: 'Energía', en: 'Energy' },
  fun: { es: 'Entretenimiento', en: 'Entertainment' },
  health: { es: 'Salud', en: 'Health' },
  crypto: { es: 'Cripto', en: 'Crypto' },
  commodity: { es: 'Materias primas', en: 'Commodities' },
};

export const STOCKS: StockDef[] = [
  {
    id: 'pxp', ticker: 'MZN', sector: 'tech', basePrice: 42, mu: 0.14, sigma: 0.55, dividend: 0, risk: 3,
    name: { es: 'Manzana Tech', en: 'Manzana Tech' },
    desc: { es: 'Celulares carísimos que la gente igual compra cada año.', en: 'Super pricey phones people buy every year anyway.' },
  },
  {
    id: 'nbl', ticker: 'ENV', sector: 'tech', basePrice: 18, mu: 0.2, sigma: 0.8, dividend: 0, risk: 4,
    name: { es: 'Envidia Chips', en: 'Envy Chips' },
    desc: { es: 'Hace los chips de la inteligencia artificial. Todos los quieren y nadie consigue.', en: 'Makes the chips for AI. Everyone wants them, nobody can get them.' },
  },
  {
    id: 'tcr', ticker: 'ARC', sector: 'food', basePrice: 12, mu: 0.08, sigma: 0.35, dividend: 0.03, risk: 2,
    name: { es: 'Arcos Burger', en: 'Arches Burger' },
    desc: { es: 'Hamburguesas rápidas en todo el mundo. Aburrida pero estable.', en: 'Fast burgers all over the world. Boring but steady.' },
  },
  {
    id: 'cfv', ticker: 'CFE', sector: 'food', basePrice: 7, mu: 0.07, sigma: 0.3, dividend: 0.04, risk: 1,
    name: { es: 'Café Estrellita', en: 'Little Star Coffee' },
    desc: { es: 'Cafeterías con tu nombre mal escrito en el vaso.', en: 'Coffee shops that misspell your name on the cup.' },
  },
  {
    id: 'sol', ticker: 'VLT', sector: 'energy', basePrice: 25, mu: 0.12, sigma: 0.45, dividend: 0.02, risk: 2,
    name: { es: 'Voltio Motors', en: 'Volt Motors' },
    desc: { es: 'Autos eléctricos. Su dueño tuitea mucho y la acción salta con cada tuit.', en: 'Electric cars. Its owner tweets a lot and the stock jumps with each tweet.' },
  },
  {
    id: 'ptp', ticker: 'PGG', sector: 'energy', basePrice: 55, mu: 0.05, sigma: 0.4, dividend: 0.05, risk: 2,
    name: { es: 'Petro Gigante', en: 'Petro Giant' },
    desc: { es: 'Petrolera antigua. Paga buenos dividendos.', en: 'Old oil company. Pays good dividends.' },
  },
  {
    id: 'stz', ticker: 'FLX', sector: 'fun', basePrice: 30, mu: 0.1, sigma: 0.6, dividend: 0, risk: 3,
    name: { es: 'Flixeo', en: 'Flixeo' },
    desc: { es: 'Series y películas para ver en tu sofá sin parar.', en: 'Shows and movies to binge on your couch.' },
  },
  {
    id: 'gts', ticker: 'CMG', sector: 'fun', basePrice: 9, mu: 0.15, sigma: 0.7, dividend: 0, risk: 3,
    name: { es: 'Castillo Mágico', en: 'Magic Castle' },
    desc: { es: 'Parques de diversiones, princesas y películas animadas.', en: 'Theme parks, princesses and animated movies.' },
  },
  {
    id: 'vtf', ticker: 'FFZ', sector: 'health', basePrice: 15, mu: 0.09, sigma: 0.3, dividend: 0.025, risk: 1,
    name: { es: 'Farma Feliz', en: 'Happy Pharma' },
    desc: { es: 'Medicinas y vacunas. Muy estable: la gente siempre se enferma.', en: 'Medicines and vaccines. Very steady: people always get sick.' },
  },
  {
    id: 'dbt', ticker: 'CRL', sector: 'tech', basePrice: 70, mu: 0.16, sigma: 0.65, dividend: 0, risk: 3,
    name: { es: 'CaraLibro', en: 'CaraLibro' },
    desc: { es: 'Red social donde tu tía comparte cadenas. Gana con publicidad.', en: 'Social network where your aunt shares chain posts. Makes money with ads.' },
  },
  // Oro y materias primas
  {
    id: 'oro', ticker: 'ORO', sector: 'commodity', kind: 'commodity', haven: true, basePrice: 180, mu: 0.05, sigma: 0.18, dividend: 0, risk: 1,
    name: { es: 'Oro', en: 'Gold' },
    desc: { es: 'El refugio clásico: cuando todos tienen miedo, el oro suele subir.', en: 'The classic safe haven: when everyone panics, gold tends to rise.' },
  },
  {
    id: 'pet', ticker: 'PET', sector: 'commodity', kind: 'commodity', basePrice: 70, mu: 0.03, sigma: 0.38, dividend: 0, risk: 2,
    name: { es: 'Petróleo', en: 'Oil' },
    desc: { es: 'Sube y baja con las noticias del mundo.', en: 'Moves with world news.' },
  },
  {
    id: 'cob', ticker: 'COB', sector: 'commodity', kind: 'commodity', basePrice: 9, mu: 0.06, sigma: 0.3, dividend: 0, risk: 2,
    name: { es: 'Cobre', en: 'Copper' },
    desc: { es: 'Todo lo eléctrico lleva cobre. Perú produce mucho.', en: 'Everything electric uses copper.' },
  },
  // Cripto
  {
    id: 'btz', ticker: 'BTM', sector: 'crypto', kind: 'crypto', basePrice: 900, mu: 0.35, sigma: 1.2, dividend: 0, risk: 4,
    name: { es: 'BitMoneda', en: 'BitMoneda' },
    desc: { es: 'La cripto más famosa del juego. Nadie sabe quién la creó.', en: "The game's most famous crypto. Nobody knows who made it." },
  },
  {
    id: 'etx', ticker: 'ETR', sector: 'crypto', kind: 'crypto', basePrice: 60, mu: 0.3, sigma: 1.4, dividend: 0, risk: 4,
    name: { es: 'Etherio', en: 'Etherio' },
    desc: { es: 'Promete contratos inteligentes. A veces son tontos.', en: 'Promises smart contracts. Sometimes they are dumb.' },
  },
  {
    id: 'prr', ticker: 'PRR', sector: 'crypto', kind: 'crypto', basePrice: 0.8, mu: 0.2, sigma: 2.2, dividend: 0, risk: 4,
    name: { es: 'PerroCoin', en: 'DoggoCoin' },
    desc: { es: 'Una memecoin con un perro. Puede multiplicarse o desaparecer.', en: 'A memecoin with a dog. It can moon or vanish.' },
  },
];

export const STOCK_BY_ID: Record<string, StockDef> = Object.fromEntries(STOCKS.map((s) => [s.id, s]));

export interface JobDef {
  id: string;
  name: T;
  pay: number;
  needCourse?: string;
  /** Con estos contactos, un amigo te recomienda aunque no tengas el curso. */
  altContacts?: number;
  /** Tipo de minijuego del trabajo. */
  game?: 'delivery' | 'cashier';
  needItem?: string;
  needTransport?: boolean;
  soon?: boolean;
}

export const JOBS: JobDef[] = [
  { id: 'courier_foot', name: { es: 'Repartidor a pie', en: 'Delivery on foot' }, pay: 120, game: 'delivery' },
  { id: 'courier_bike', name: { es: 'Repartidor en bici', en: 'Bike courier' }, pay: 180, needItem: 'bike', game: 'delivery' },
  { id: 'cashier', name: { es: 'Cajero', en: 'Cashier' }, pay: 250, needCourse: 'customer', altContacts: 6, needTransport: true, game: 'cashier' },
  { id: 'assistant', name: { es: 'Asistente administrativo', en: 'Office assistant' }, pay: 450, needCourse: 'technical', altContacts: 20, needTransport: true, game: 'cashier' },
  { id: 'analyst', name: { es: 'Analista', en: 'Analyst' }, pay: 900, needCourse: 'university', altContacts: 45, needTransport: true, game: 'cashier' },
  { id: 'broker', name: { es: 'Corredor de bolsa', en: 'Stockbroker' }, pay: 1400, needCourse: 'license', altContacts: 70, needTransport: true, game: 'cashier' },
  { id: 'manager', name: { es: 'Gerente', en: 'Manager' }, pay: 2000, soon: true },
];

export const JOB_BY_ID: Record<string, JobDef> = Object.fromEntries(JOBS.map((j) => [j.id, j]));

export interface CourseDef {
  id: string;
  name: T;
  desc: T;
  cost: number;
  days: number;
  kind: 'work' | 'money';
}

export const COURSES: CourseDef[] = [
  {
    id: 'finance', kind: 'money', cost: 40, days: 2,
    name: { es: 'Finanzas básicas', en: 'Money basics' },
    desc: { es: 'Abre tu cuenta de inversión para comprar acciones.', en: 'Opens your brokerage account to buy stocks.' },
  },
  {
    id: 'customer', kind: 'work', cost: 200, days: 7,
    name: { es: 'Atención al cliente', en: 'Customer service' },
    desc: { es: 'Te permite trabajar de cajero.', en: 'Lets you work as a cashier.' },
  },
  {
    id: 'crypto', kind: 'money', cost: 500, days: 3,
    name: { es: 'Cripto 101', en: 'Crypto 101' },
    desc: { es: 'Necesario para invertir en cripto (y tener $10.000 de patrimonio).', en: 'Needed to invest in crypto (plus $10,000 net worth).' },
  },
  {
    id: 'news', kind: 'money', cost: 400, days: 6,
    name: { es: 'Análisis de noticias', en: 'News analysis' },
    desc: { es: 'Muestra qué tan confiable parece cada rumor.', en: 'Shows how reliable each rumor looks.' },
  },
  {
    id: 'technical', kind: 'work', cost: 1500, days: 30,
    name: { es: 'Curso técnico', en: 'Technical course' },
    desc: { es: 'Te permite ser asistente administrativo.', en: 'Lets you become an office assistant.' },
  },
  {
    id: 'university', kind: 'work', cost: 8000, days: 120,
    name: { es: 'Carrera universitaria', en: 'University degree' },
    desc: { es: 'Te permite ser analista.', en: 'Lets you become an analyst.' },
  },
  {
    id: 'license', kind: 'work', cost: 3000, days: 25,
    name: { es: 'Licencia de corredor de bolsa', en: 'Stockbroker license' },
    desc: { es: 'Te permite trabajar como corredor de bolsa y fundar tu propia firma.', en: 'Lets you work as a stockbroker and found your own firm.' },
  },
];

export const COURSE_BY_ID: Record<string, CourseDef> = Object.fromEntries(COURSES.map((c) => [c.id, c]));

export interface ExpenseOpt {
  id: string;
  name: T;
  /** Costo semanal. */
  cost: number;
  /** Bienestar que suma o resta. */
  well: number;
  /** Bonus de velocidad de estudio. */
  study?: number;
  /** Contactos que gana por semana. */
  contacts?: number;
  /** Precio de compra (vivienda: se paga una vez, sin alquiler). */
  price?: number;
  /** Objeto que hay que comprar una vez. */
  item?: { id: string; price: number };
  note: T;
}

export const EXPENSES: Record<ExpenseCat, { name: T; options: ExpenseOpt[] }> = {
  housing: {
    name: { es: 'Vivienda', en: 'Housing' },
    options: [
      { id: 'parents', cost: 0, well: 0, name: { es: 'Casa de tus padres', en: "Parents' house" }, note: { es: 'Gratis, pero chiquito.', en: 'Free, but tiny.' } },
      { id: 'room', cost: 0, price: 800, well: 5, study: 0.1, name: { es: 'Cuarto propio', en: 'Your own room' }, note: { es: 'Más espacio y baño con ducha. +5 bienestar, estudias 10% más rápido.', en: 'More room and a shower. +5 wellbeing, study 10% faster.' } },
      { id: 'apartment', cost: 0, price: 6000, well: 12, study: 0.25, name: { es: 'Departamento', en: 'Apartment' }, note: { es: 'Ducha y balcón. +12 bienestar, estudias 25% más rápido.', en: 'Shower and balcony. +12 wellbeing, study 25% faster.' } },
      { id: 'house', cost: 0, price: 60000, well: 20, study: 0.35, contacts: 1, name: { es: 'Casa', en: 'House' }, note: { es: 'Ducha, balcón, gimnasio y oficina. +20 bienestar, estudio +35%, +1 contacto por semana.', en: 'Shower, balcony, gym and office. +20 wellbeing, study +35%, +1 contact per week.' } },
    ],
  },
  transport: {
    name: { es: 'Transporte', en: 'Transport' },
    options: [
      { id: 'foot', cost: 0, well: 0, name: { es: 'A pie', en: 'On foot' }, note: { es: 'Gratis. Solo trabajos cerca de casa.', en: 'Free. Only jobs near home.' } },
      { id: 'bike', cost: 5, well: 4, item: { id: 'bike', price: 150 }, name: { es: 'Bicicleta', en: 'Bicycle' }, note: { es: 'Compra única de $150. Desbloquea repartidor en bici.', en: 'One time $150. Unlocks bike courier.' } },
      { id: 'bus', cost: 20, well: 0, name: { es: 'Transporte público', en: 'Public transport' }, note: { es: 'Llegas a trabajos en la ciudad.', en: 'Reach jobs in the city.' } },
      { id: 'moto', cost: 35, well: 6, item: { id: 'moto', price: 1200 }, contacts: 1, name: { es: 'Moto', en: 'Motorbike' }, note: { es: 'Compra única de $1.200. +6 bienestar, +1 contacto por semana.', en: 'One time $1,200. +6 wellbeing, +1 contact per week.' } },
    ],
  },
  food: {
    name: { es: 'Comida', en: 'Food' },
    options: [
      { id: 'basic', cost: 0, well: 0, name: { es: 'Básica', en: 'Basic' }, note: { es: '$4 por comida. Llena lo justo.', en: '$4 per meal. Fills you up just enough.' } },
      { id: 'healthy', cost: 0, well: 12, name: { es: 'Saludable', en: 'Healthy' }, note: { es: '$8 por comida. Llena más y +12 bienestar.', en: '$8 per meal. Fills more and +12 wellbeing.' } },
      { id: 'restaurants', cost: 0, well: 15, contacts: 1, name: { es: 'Delivery de restaurante', en: 'Restaurant delivery' }, note: { es: '$16 por comida. Llena mucho, +15 bienestar y +1 contacto por semana.', en: '$16 per meal. Very filling, +15 wellbeing and +1 contact per week.' } },
    ],
  },
  leisure: {
    name: { es: 'Ocio', en: 'Leisure' },
    options: [
      { id: 'none', cost: 0, well: -8, name: { es: 'Nada', en: 'Nothing' }, note: { es: '-8 bienestar: el estrés se acumula.', en: '-8 wellbeing: stress builds up.' } },
      { id: 'gym', cost: 15, well: 12, name: { es: 'Gimnasio', en: 'Gym' }, note: { es: '+12 bienestar.', en: '+12 wellbeing.' } },
      { id: 'outings', cost: 45, well: 4, contacts: 2, name: { es: 'Salidas con amigos', en: 'Going out with friends' }, note: { es: '+4 bienestar, +2 contactos por semana: mejores rumores.', en: '+4 wellbeing, +2 contacts per week: better rumors.' } },
    ],
  },
  insurance: {
    name: { es: 'Seguro', en: 'Insurance' },
    options: [
      { id: 'none', cost: 0, well: 0, name: { es: 'Sin seguro', en: 'No insurance' }, note: { es: 'Pagas completos los gastos sorpresa.', en: 'You pay surprise costs in full.' } },
      { id: 'basic', cost: 10, well: 2, name: { es: 'Seguro básico', en: 'Basic insurance' }, note: { es: 'Cubre el 80% de los gastos sorpresa.', en: 'Covers 80% of surprise costs.' } },
    ],
  },
};

export const EXPENSE_CATS: ExpenseCat[] = ['housing', 'transport', 'food', 'leisure', 'insurance'];

export const STAGES: { min: number; name: T; life: T }[] = [
  { min: -Infinity, name: { es: 'Estudiante', en: 'Student' }, life: { es: 'Vives con tus padres y vas a pie.', en: 'You live with your parents and walk everywhere.' } },
  { min: 10_000, name: { es: 'Pequeño inversor', en: 'Small investor' }, life: { es: 'Tienes tu propio espacio y algo ahorrado.', en: 'You have your own place and some savings.' } },
  { min: 100_000, name: { es: 'Inversor serio', en: 'Serious investor' }, life: { es: 'Auto propio y oficina en casa.', en: 'Your own car and a home office.' } },
  { min: 1_000_000, name: { es: 'Millonario', en: 'Millionaire' }, life: { es: 'Casa grande y oficina en el centro.', en: 'Big house and a downtown office.' } },
  { min: 10_000_000, name: { es: 'Magnate', en: 'Tycoon' }, life: { es: 'Penthouse y yate.', en: 'Penthouse and a yacht.' } },
  { min: 100_000_000, name: { es: 'Leyenda', en: 'Legend' }, life: { es: 'Isla privada.', en: 'A private island.' } },
];

/** Noticias por sector. {n} se reemplaza por el nombre de la empresa. */
export const NEWS_GOOD: T[] = [
  { es: '{n} vende el doble de lo esperado este mes', en: '{n} sells twice as much as expected this month' },
  { es: '{n} firma un contrato gigante con el gobierno', en: '{n} signs a giant government contract' },
  { es: 'Un famoso influencer dice que ama {n}', en: 'A famous influencer says they love {n}' },
  { es: '{n} lanza un producto que se agota en 3 horas', en: '{n} launches a product that sells out in 3 hours' },
];
export const NEWS_BAD: T[] = [
  { es: '{n} retira un producto defectuoso del mercado', en: '{n} recalls a defective product' },
  { es: 'El jefe de {n} renuncia de sorpresa', en: 'The CEO of {n} quits by surprise' },
  { es: '{n} gana menos de lo esperado', en: '{n} earns less than expected' },
  { es: 'Multan a {n} por publicidad engañosa', en: '{n} fined for misleading ads' },
];
export const RUMORS_UP: T[] = [
  { es: 'Un amigo dice que {n} va a ser comprada por una gigante', en: 'A friend says {n} is about to be bought by a giant' },
  { es: 'En un foro aseguran que {n} tiene un invento secreto', en: 'A forum swears {n} has a secret invention' },
];
export const RUMORS_DOWN: T[] = [
  { es: 'Dicen que {n} está escondiendo pérdidas', en: 'People say {n} is hiding losses' },
  { es: 'Un primo jura que {n} va a cerrar tiendas', en: 'A cousin swears {n} is closing stores' },
];

export const SECTOR_NEWS: { tone: 'good' | 'bad'; text: T }[] = [
  { tone: 'good', text: { es: 'Boom en el sector {s}: todos quieren invertir', en: 'Boom in the {s} sector: everyone wants in' } },
  { tone: 'bad', text: { es: 'Nueva ley complica al sector {s}', en: 'New law hurts the {s} sector' } },
];

export const EVENTS = {
  boom: { es: 'EUFORIA EN LA BOLSA: todo sube y todos se creen genios', en: 'MARKET EUPHORIA: everything goes up and everyone feels like a genius' },
  panic: { es: 'PÁNICO MUNDIAL: los mercados caen en todo el planeta', en: 'GLOBAL PANIC: markets fall all over the planet' },
  calm: { es: 'El mercado vuelve a la calma', en: 'The market calms down again' },
} satisfies Record<string, T>;

/** Explicaciones del modo educativo: 2 líneas y un ejemplo. */
export const LESSONS: Record<string, { title: T; text: T }> = {
  salary: {
    title: { es: 'Sueldo', en: 'Salary' },
    text: { es: 'Es el dinero que recibes por trabajar. Al empezar es tu única fuente de dinero para invertir.', en: 'The money you get for working. At first it is your only source of money to invest.' },
  },
  expenses: {
    title: { es: 'Presupuesto', en: 'Budget' },
    text: { es: 'Primero cubre tus gastos, luego ahorra y después invierte. Si gastas más de lo que ganas, te endeudas.', en: 'Cover your costs first, then save, then invest. Spend more than you earn and you go into debt.' },
  },
  savings: {
    title: { es: 'Ahorro', en: 'Savings' },
    text: { es: 'El banco te paga un interés pequeño y tu dinero nunca baja. Ideal para tu fondo de emergencia.', en: 'The bank pays you a small interest and your money never goes down. Ideal for an emergency fund.' },
  },
  interest: {
    title: { es: 'Interés compuesto', en: 'Compound interest' },
    text: { es: 'Los intereses también ganan intereses. Con tiempo, un poco se vuelve mucho.', en: 'Interest earns interest too. Given time, a little becomes a lot.' },
  },
  stock: {
    title: { es: 'Acción', en: 'Stock' },
    text: { es: 'Es un pedacito de una empresa. Si la empresa vale más, tu acción vale más. Si vale menos, pierdes.', en: 'A tiny piece of a company. If the company is worth more, so is your share. If less, you lose.' },
  },
  commission: {
    title: { es: 'Comisión', en: 'Fee' },
    text: { es: 'Cada compra o venta cuesta $1. Comprar y vender muy seguido se come tus ganancias.', en: 'Each buy or sell costs $1. Trading too often eats your profits.' },
  },
  insider: {
    title: { es: 'Información privilegiada', en: 'Insider trading' },
    text: { es: 'Comprar o vender acciones usando un dato secreto que el público no conoce es ilegal. También lo es inflar una acción con mentiras para vendérsela cara a otros. Las autoridades vigilan y las multas son enormes: puedes perder mucho más de lo que ganaste.', en: 'Trading on secret information the public does not have is illegal. So is hyping a stock with lies to sell it high to others. Regulators watch, and fines are huge: you can lose far more than you made.' },
  },
  fame: {
    title: { es: 'Fama y contactos', en: 'Fame and contacts' },
    text: { es: 'Los lujos dan fama, y la fama trae contactos y clientes. Pero ojo: un lujo no es una inversión. Pierde valor y cuesta mantenerlo cada semana.', en: 'Luxuries bring fame, and fame brings contacts and clients. But careful: a luxury is not an investment. It loses value and costs upkeep every week.' },
  },
  inflation: {
    title: { es: 'Inflación', en: 'Inflation' },
    text: { es: 'Cuando los precios suben, tu dinero compra menos. Si tu sueldo sube más lento que los precios, te alcanza para menos cada semana. Por eso conviene invertir: el dinero quieto pierde valor.', en: 'When prices rise, your money buys less. If your pay rises slower than prices, it covers less each week. That is why investing helps: idle money loses value.' },
  },
  dividend: {
    title: { es: 'Dividendo', en: 'Dividend' },
    text: { es: 'Algunas empresas reparten parte de sus ganancias a sus accionistas. Te pagan solo por tener la acción.', en: 'Some companies share profits with shareholders. You get paid just for holding the stock.' },
  },
  rumor: {
    title: { es: 'Rumores', en: 'Rumors' },
    text: { es: 'Un rumor puede ser verdad o una trampa. Si todos compran por un rumor, el precio sube antes de que sepas la verdad.', en: 'A rumor can be true or a trap. If everyone buys on a rumor, the price rises before you know the truth.' },
  },
  panic: {
    title: { es: 'Pánico', en: 'Panic' },
    text: { es: 'En una crisis todo cae. Los que venden por miedo suelen vender barato.', en: 'In a crisis everything falls. Those who sell in fear usually sell cheap.' },
  },
  debt: {
    title: { es: 'Deuda', en: 'Debt' },
    text: { es: 'No alcanzó el dinero y el banco te prestó. La deuda cobra 1% por semana: págala pronto.', en: 'You ran short and the bank lent you money. Debt costs 1% per week: pay it off soon.' },
  },
  wellbeing: {
    title: { es: 'Bienestar', en: 'Wellbeing' },
    text: { es: 'Si tu bienestar baja de 30 te puedes enfermar y perder días de sueldo. Buena comida y ocio ayudan.', en: 'Below 30 wellbeing you may get sick and lose paid days. Good food and leisure help.' },
  },
};

// ---------- Casa: muebles, decoración y personaje ----------


export interface FurnitureLevel {
  name: T;
  price: number;
  /** Multiplicador del efecto del mueble (dormir, comer, ánimo, estudio). */
  power: number;
  note: T;
}

export const FURNITURE: Record<FurnitureSlot, { name: T; levels: FurnitureLevel[] }> = {
  bed: {
    name: { es: 'Cama', en: 'Bed' },
    levels: [
      { name: { es: 'Colchón en el piso', en: 'Floor mattress' }, price: 0, power: 1, note: { es: 'Descansas, pero poco.', en: 'You rest, barely.' } },
      { name: { es: 'Cama simple', en: 'Single bed' }, price: 180, power: 1.35, note: { es: 'Recuperas energía 35% más rápido.', en: 'Recover energy 35% faster.' } },
      { name: { es: 'Cama doble', en: 'Double bed' }, price: 650, power: 1.7, note: { es: 'Recuperas energía 70% más rápido.', en: 'Recover energy 70% faster.' } },
    ],
  },
  kitchen: {
    name: { es: 'Cocina', en: 'Kitchen' },
    levels: [
      { name: { es: 'Cocinita vieja', en: 'Old stove' }, price: 0, power: 1, note: { es: 'La comida llena lo justo.', en: 'Food fills you up just enough.' } },
      { name: { es: 'Cocina y refri nuevos', en: 'New stove and fridge' }, price: 300, power: 1.3, note: { es: 'Cada comida llena 30% más.', en: 'Each meal fills 30% more.' } },
      { name: { es: 'Cocina de chef', en: "Chef's kitchen" }, price: 1200, power: 1.6, note: { es: 'Cada comida llena 60% más y te sube el ánimo.', en: 'Meals fill 60% more and lift your mood.' } },
    ],
  },
  sofa: {
    name: { es: 'Sala', en: 'Living room' },
    levels: [
      { name: { es: 'Cojín y TV vieja', en: 'Cushion and old TV' }, price: 0, power: 1, note: { es: 'Te distrae un poco.', en: 'A little distraction.' } },
      { name: { es: 'Sofá y TV plana', en: 'Sofa and flat TV' }, price: 350, power: 1.4, note: { es: 'Ánimo 40% más rápido.', en: 'Mood 40% faster.' } },
      { name: { es: 'Sofá gamer y consola', en: 'Gamer sofa and console' }, price: 1400, power: 1.9, note: { es: 'Ánimo casi al doble de rápido.', en: 'Mood almost twice as fast.' } },
    ],
  },
  desk: {
    name: { es: 'Escritorio y PC', en: 'Desk and PC' },
    levels: [
      { name: { es: 'Mesa y laptop vieja', en: 'Table and old laptop' }, price: 0, power: 1, note: { es: 'Funciona... casi siempre.', en: 'Works... most of the time.' } },
      { name: { es: 'PC de escritorio', en: 'Desktop PC' }, price: 400, power: 1.25, note: { es: 'Estudias 25% más rápido.', en: 'Study 25% faster.' } },
      { name: { es: 'Setup con 2 monitores', en: 'Dual monitor setup' }, price: 1500, power: 1.5, note: { es: 'Estudias 50% más rápido y ves la confiabilidad de los rumores.', en: 'Study 50% faster and see rumor reliability.' } },
      { name: { es: 'Setup gamer RGB', en: 'RGB gamer setup' }, price: 5000, power: 1.8, note: { es: 'Estudias 80% más rápido y usar la PC te sube el ánimo.', en: 'Study 80% faster and using the PC lifts your mood.' } },
    ],
  },
};

export const FURNITURE_SLOTS: FurnitureSlot[] = ['bed', 'kitchen', 'sofa', 'desk'];

export const DECO: { id: string; name: T; price: number }[] = [
  { id: 'plant', name: { es: 'Planta', en: 'Plant' }, price: 40 },
  { id: 'poster', name: { es: 'Póster de toro', en: 'Bull poster' }, price: 60 },
  { id: 'rug', name: { es: 'Alfombra', en: 'Rug' }, price: 120 },
  { id: 'lamp', name: { es: 'Lámpara de pie', en: 'Floor lamp' }, price: 90 },
  { id: 'shelf', name: { es: 'Repisa con libros', en: 'Bookshelf' }, price: 200 },
];

/** Cada decoración suma ánimo extra a todo lo que haces. */
export const DECO_FUN_BONUS = 0.06;

export const SKINS = ['#f6d3b3', '#e8b48c', '#c98d5e', '#9c6640', '#6b4428'];
export const HAIRS = ['#2b1d14', '#5a3a22', '#a0522d', '#e2b659', '#1f1f1f', '#c0392b', '#7b5cd6'];
export const SHIRTS = ['#22c55e', '#3b82f6', '#ef4444', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f8fafc'];
export const PANTS = ['#1e3a8a', '#1f2937', '#78350f', '#4b5563', '#065f46'];
export const HAIR_STYLES: T[] = [
  { es: 'Corto', en: 'Short' },
  { es: 'Largo', en: 'Long' },
  { es: 'Gorra', en: 'Cap' },
  { es: 'Rapado', en: 'Buzz' },
  { es: 'Cola', en: 'Ponytail' },
  { es: 'Moño', en: 'Bun' },
  { es: 'Rizado', en: 'Curly' },
];

/** Precio de cada comida según el tipo de comida elegido. */
export const MEAL_PRICE: Record<string, number> = { basic: 4, healthy: 8, restaurants: 16 };
export const COFFEE_PRICE = 3;
export const COFFEE_PER_DAY = 3;
export const WEEKDAYS: T[] = [
  { es: 'Lunes', en: 'Monday' }, { es: 'Martes', en: 'Tuesday' }, { es: 'Miércoles', en: 'Wednesday' },
  { es: 'Jueves', en: 'Thursday' }, { es: 'Viernes', en: 'Friday' }, { es: 'Sábado', en: 'Saturday' }, { es: 'Domingo', en: 'Sunday' },
];
/** La partida empieza un miércoles. */
export const FIRST_WEEKDAY = 2;
/** Se puede dormir desde las 20:00 hasta las 5:00. */
export const SLEEP_FROM = 20 * 60;
export const SLEEP_UNTIL = 5 * 60;

export const GROUPS: { id: 'safe' | 'risky' | 'commodity' | 'crypto'; name: T; need: T; worth: number; course?: string }[] = [
  { id: 'safe', name: { es: 'Acciones seguras', en: 'Safe stocks' }, need: { es: 'Curso Finanzas básicas', en: 'Money basics course' }, worth: 0, course: 'finance' },
  { id: 'risky', name: { es: 'Acciones de riesgo', en: 'Risky stocks' }, need: { es: 'Patrimonio de $1.500', en: '$1,500 net worth' }, worth: 1500, course: 'finance' },
  { id: 'commodity', name: { es: 'Oro y materias primas', en: 'Gold and commodities' }, need: { es: 'Patrimonio de $5.000', en: '$5,000 net worth' }, worth: 5000, course: 'finance' },
  { id: 'crypto', name: { es: 'Cripto', en: 'Crypto' }, need: { es: 'Curso Cripto 101 y patrimonio de $10.000', en: 'Crypto 101 course and $10,000 net worth' }, worth: 10000, course: 'crypto' },
];

export const TUTORIAL: T[] = [
  { es: 'Camina: toca el piso, usa WASD o el joystick.', en: 'Walk: tap the floor, use WASD or the joystick.' },
  { es: 'Ve a la puerta y trabaja tu primer turno.', en: 'Go to the door and work your first shift.' },
  { es: 'Ve a la cocina y come algo (cada comida cuesta dinero).', en: 'Go to the kitchen and eat (each meal costs money).' },
  { es: 'Siéntate en el escritorio y usa la PC.', en: 'Sit at the desk and use the PC.' },
  { es: 'En la PC, entra a Trabajo e inscríbete en Finanzas básicas ($40).', en: 'On the PC, open Work and enroll in Money basics ($40).' },
  { es: 'Estudia en el escritorio hasta terminar el curso.', en: 'Study at the desk until you finish the course.' },
  { es: 'En la PC, entra a Mercado y compra tu primera acción.', en: 'On the PC, open Market and buy your first stock.' },
  { es: 'Cuando sea de noche (desde las 20:00), duerme en tu cama.', en: 'When it is night (from 20:00), sleep in your bed.' },
];

// ---------- Casas (mudanzas) ----------

export type Place = 'shower' | 'balcony' | 'gym' | 'office';

export interface HomeDef {
  /** Igual al id de la opción de vivienda en EXPENSES.housing. */
  id: string;
  /** Tamaño en baldosas (ancho x fondo). */
  w: number;
  h: number;
  places: Place[];
  walls: [string, string];
  floor: [string, string];
}

export const HOMES: HomeDef[] = [
  { id: 'parents', w: 8, h: 8, places: [], walls: ['#f1dfc0', '#e6cda4'], floor: ['#d29a63', '#cb9159'] },
  { id: 'room', w: 10, h: 8, places: ['shower'], walls: ['#d6e6f2', '#c3d7e6'], floor: ['#b9a58f', '#b09b84'] },
  { id: 'apartment', w: 10, h: 10, places: ['shower', 'balcony'], walls: ['#f3f4f6', '#e5e7eb'], floor: ['#e0c49a', '#d8ba8e'] },
  { id: 'house', w: 12, h: 10, places: ['shower', 'balcony', 'gym', 'office'], walls: ['#dfe9d8', '#cfdcc5'], floor: ['#9a6a45', '#8f603d'] },
];
export const HOME_BY_ID = Object.fromEntries(HOMES.map((h) => [h.id, h])) as Record<string, HomeDef>;

export const PLACE_NAME: Record<Place, T> = {
  shower: { es: 'Baño con ducha (+ánimo)', en: 'Bathroom with shower (+mood)' },
  balcony: { es: 'Balcón (+ánimo, +energía)', en: 'Balcony (+mood, +energy)' },
  gym: { es: 'Gimnasio (+salud)', en: 'Gym (+health)' },
  office: { es: 'Oficina (estudias más rápido)', en: 'Office (study faster)' },
};
