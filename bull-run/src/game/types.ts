// Tipos del juego. Todo el estado de una partida cabe en GameState,
// que se guarda tal cual en el dispositivo.

export type Lang = 'es' | 'en';
/** Texto en los dos idiomas. */
export type T = { es: string; en: string };

export type SectorId = 'tech' | 'food' | 'energy' | 'fun' | 'health' | 'crypto' | 'commodity';
export type AssetKind = 'stock' | 'crypto' | 'commodity';
/** Grupos de inversión que se desbloquean poco a poco. */
export type AssetGroup = 'safe' | 'risky' | 'commodity' | 'crypto';
export type ExpenseCat = 'housing' | 'transport' | 'food' | 'leisure' | 'insurance';
export type Speed = 0 | 1 | 2 | 4;

export interface StockDef {
  id: string;
  ticker: string;
  name: T;
  sector: SectorId;
  desc: T;
  basePrice: number;
  /** Tendencia anual (0.1 = +10% al año). */
  mu: number;
  /** Volatilidad anual. */
  sigma: number;
  /** Dividendo anual como fracción del precio. */
  dividend: number;
  risk: 1 | 2 | 3 | 4;
  kind?: AssetKind;
  /** Sube cuando hay pánico (refugio, como el oro). */
  haven?: boolean;
}

export interface StockState {
  price: number;
  /** Precio de cierre de cada día (últimos 120). */
  history: number[];
  /** Precios del día en curso, uno por tick. */
  intraday: number[];
  /** Impacto pendiente (en logaritmo) que se reparte en los próximos ticks. */
  pending: number;
  pendingTicks: number;
  /** Velas diarias: apertura, máximo, mínimo y cierre. */
  candles?: { o: number; h: number; l: number; c: number }[];
}

export interface Holding {
  shares: number;
  /** Lo que costó en total (para saber cuánto ganas o pierdes). */
  cost: number;
}

export type NewsKind = 'news' | 'rumor' | 'event' | 'life';
export type Tone = 'good' | 'bad' | 'neutral';

export interface NewsItem {
  id: number;
  day: number;
  kind: NewsKind;
  tone: Tone;
  text: T;
  /** Para rumores: si al final era verdad (se revela después). */
  truth?: boolean;
  revealed?: boolean;
  /** Pista de confiabilidad (con el curso de análisis de noticias). */
  hint?: number;
}

export interface Scheduled {
  day: number;
  /** id de acción, 'sector:<id>' o 'all'. */
  target: string;
  impact: number;
  ticks: number;
  /** Rumor que se resuelve con este efecto. */
  rumorId?: number;
}

export type FurnitureSlot = 'bed' | 'kitchen' | 'sofa' | 'desk';
export type ActivityKind = 'sleep' | 'nap' | 'eat' | 'tv' | 'work' | 'study' | 'pc' | 'coffee' | 'out' | 'hospital' | 'shower' | 'relax' | 'gym' | 'game' | 'pet';

export type PhoneFrom = 'mom' | 'friend' | 'boss' | 'bank' | 'shop' | 'sec';

export interface PhoneOffer {
  kind: 'furn' | 'gig' | 'job';
  arg: string;
  amount: number;
  /** Último día en que se puede aceptar. */
  until: number;
  done?: boolean;
}

export interface PhoneMsg {
  id: number;
  from: PhoneFrom;
  text: T;
  day: number;
  read: boolean;
  offer?: PhoneOffer;
  /** Chat con respuestas (id de CHATS) y la respuesta elegida. */
  chat?: string;
  answered?: number;
}

export interface Needs {
  hunger: number;
  energy: number;
  fun: number;
  /** Salud: baja si pasas hambre, no duermes o estás triste mucho tiempo. */
  health: number;
}

export interface Activity {
  kind: ActivityKind;
  ticksLeft: number;
  total: number;
}

export interface Avatar {
  name: string;
  skin: number;
  hair: number;
  hairStyle: number;
  shirt: number;
  pants: number;
  /** Cuerpo: masculino o femenino. */
  body: 'm' | 'f';
  /** Ropa puesta (ids de CLOTHES). */
  outfit: Record<'top' | 'bottom' | 'shoes' | 'extra', string>;
  /** Ojos (0 normal, 1 felices, 2 grandes) y detalle de la cara (barba, pecas...). */
  eyes?: number;
  faceExtra?: number;
}

export interface Notice {
  kind: 'learn' | 'info' | 'good' | 'bad';
  text: T;
  title?: T;
}

export interface WeekSummary {
  salary: number;
  dividends: number;
  interest: number;
  expenses: number;
  surprise: number;
}

export interface GameState {
  version: 2;
  rng: number;
  tick: number;
  /** Días del juego transcurridos (con decimales). */
  day: number;
  cash: number;
  savings: number;
  debt: number;
  stocks: Record<string, StockState>;
  holdings: Record<string, Holding>;
  jobId: string;
  jobDays: number;
  courses: string[];
  /** Curso inscrito; progress en horas de estudio. */
  studying: { id: string; progress: number } | null;
  needs: Needs;
  /** Nivel de cada mueble principal. */
  furniture: Record<FurnitureSlot, number>;
  /** Decoraciones compradas. */
  deco: string[];
  avatar: Avatar;
  /** Lo que el personaje está haciendo ahora (dormir, comer, trabajar...). */
  activity: Activity | null;
  shifts: number;
  /** Paso del tutorial (-1 = terminado o saltado). */
  tutorial: number;
  stats: { meals: number; sleeps: number; pcUses: number; moved: boolean; missions: number; outings: number; gigs: number; paydays: number; bestMult: number; hospital: number; maxWorth: number; profit: number; dividends: number; casesOpened: number; caught: number; interest: number };
  unlocked: AssetGroup[];
  /** Sueldo ganado en la semana que se cobra el viernes. */
  pendingPay: number;
  /** Multiplicador del turno actual (según el minijuego). */
  workMult: number;
  coffeeToday: number;
  /** Día en que ya se trabajó (un turno por día). */
  shiftDay: number;
  /** Decisión de vida esperando respuesta. */
  event: string | null;
  /** Préstamos a amigos: cuándo y cuánto devuelven (si devuelven). */
  loans: { day: number; amount: number; repay: boolean }[];
  /** Eventos ya vistos (algunos ocurren una sola vez). */
  seenEvents: string[];
  /** Piloto automático: come, duerme y trabaja solo hasta el día de pago. */
  autopilot: boolean;
  /** Día (a las 7:00) en que se apaga el piloto. */
  autoUntil: number;
  /** Semana del último pago (para no pagar dos veces). */
  lastPayWeek: number;
  /** Sobras en el refri (llenan muy poco). */
  fridge: number;
  /** Mensajes del celular (los más nuevos primero). */
  phone: PhoneMsg[];
  nextMsgId: number;
  /** Trabajos conseguidos por recomendación de amigos. */
  referrals: string[];
  lastMomGift: number;
  /** Bancarrota: la partida terminó. */
  gameOver: boolean;
  /** Misión del día. */
  mission: { id: string; done: boolean } | null;
  /** Contadores de hoy (para las misiones). */
  today: { meals: number; deposit: number; study: number; buys: number; bestMult: number; outings: number; gigs: number; park: number };
  /** Salida o cachuelo en curso. */
  outing: string | null;
  /** Noticia grande del mercado esperando decisión. */
  crisis: { id: string; up: boolean; pct: number; good: boolean } | null;
  expenses: Record<ExpenseCat, string>;
  owned: string[];
  wellbeing: number;
  contacts: number;
  news: NewsItem[];
  nextNewsId: number;
  nextNewsDay: number;
  scheduled: Scheduled[];
  regime: { kind: 'normal' | 'boom' | 'panic'; until: number };
  /** Patrimonio al final de cada día (últimos 180). */
  netHistory: number[];
  week: WeekSummary;
  lastWeek: WeekSummary | null;
  /** Conceptos del modo educativo ya explicados. */
  learned: string[];
  inbox: Notice[];
  /** Capítulo actual de la historia (0..7; 8 = terminada). */
  chapter: number;
  /** Continente donde vives (cambia la economía). */
  region: 'na' | 'eu' | 'as' | 'sa' | 'af';
  /** Índices de inflación: precios y sueldos (empiezan en 1). */
  priceIndex: number;
  payIndex: number;
  /** Ropa comprada (ids de CLOTHES). */
  wardrobe: string[];
  won: boolean;
  wonSeen: boolean;
  bestStage: number;
  /** Nivel del personaje y experiencia acumulada hacia el siguiente. */
  level: number;
  xp: number;
  /** Acciones favoritas y alertas de precio. */
  favs: string[];
  alerts: { id: string; price: number; dir: 'up' | 'down' }[];
  /** Salida a bolsa disponible y las que reservaste. */
  ipoOffer: { icon: string; name: T; until: number } | null;
  ipos: { icon: string; name: T; cost: number; resolveDay: number }[];
  /** Día con oportunidad de trading rápido y día en que ya se usó. */
  tradeDay: number;
  tradeUsed: number;
  /** Préstamo del banco para invertir (crece 1,5% por semana). */
  loan: number;
  /** Plazos fijos. */
  terms: { amount: number; start: number; end: number }[];
  /** Lujos comprados (ids de LUXURY). */
  luxury: string[];
  /** Fama: sube con lujos, fiestas y tu firma. Da contactos y clientes. */
  fame: number;
  /** Sospecha de las autoridades (0-100). En 100 te investigan. */
  suspicion: number;
  /** Dinero ganado con tratos turbios (la multa lo tiene en cuenta). */
  dirty: number;
  partyWeek: number;
  /** Tu firma de corredores. */
  firm: { brokers: number; office: number; morale: number; speechWeek: number; dirtyWeek: number; lastProfit: number; totalProfit: number; founded: number } | null;
  /** Maletines de premio sin abrir. */
  cases: { normal: number; gold: number };
  /** Subidas de nivel que la interfaz todavía no celebró. */
  levelUps: { level: number; cash: number; gold: boolean; case: boolean }[];
  /** Rango y puntos de desempeño en el trabajo actual. */
  jobRank: number;
  jobScore: number;
  /** Día de la última entrevista fallida por trabajo. */
  interviewBlock: Record<string, number>;
  /** Amigo de visita en tu casa. */
  visitor: { who: number; until: number } | null;
  origin: 'street' | 'student' | 'family';
  /** Ascenso recién ganado que la interfaz debe celebrar. */
  promo: number | null;
  settings: { lang: Lang; edu: boolean; speed: Speed; music: boolean; sfx: boolean; musicVol: number; sfxVol: number; startSpeed: Speed; bigText: boolean; joystick: 'auto' | 'on' | 'off' };
}
