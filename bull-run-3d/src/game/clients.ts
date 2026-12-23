// Clientes de LM3 Capital: el trabajo es darle a cada uno el producto que le conviene.
export const ANSWERS = [
  { name: 'Cuenta de ahorro', hint: 'Sacas tu dinero cuando quieras. Gana poco.' },
  { name: 'Plazo fijo', hint: 'No lo tocas hasta una fecha. Ganancia fija.' },
  { name: 'Fondo diversificado', hint: 'Muchas empresas. Sube y baja; es para años.' },
  { name: '¡Alto! Todavía no', hint: 'Hay deudas caras o es una estafa.' },
] as const;

export interface Client { say: string; a: 0 | 1 | 2 | 3; why: string }

export const CLIENTS: Client[] = [
  { say: 'Quiero guardar plata para emergencias. No sé cuándo la voy a necesitar.', a: 0, why: 'Un fondo de emergencia tiene que estar disponible siempre.' },
  { say: 'El próximo mes pago la matrícula. ¿Dónde dejo el dinero mientras?', a: 0, why: 'En un mes no hay tiempo para recuperarse de una caída: mejor disponible.' },
  { say: 'Mi auto falla cada rato y nunca sé cuándo tendré que pagar el taller.', a: 0, why: 'Gastos que llegan sin avisar piden dinero disponible.' },
  { say: 'Trabajo por mi cuenta. Hay semanas en que no entra nada y vivo de lo guardado.', a: 0, why: 'Si tus ingresos varían, primero va un colchón que puedas sacar cualquier día.' },
  { say: 'Estoy buscando depa y podría dar la inicial en cualquier momento.', a: 0, why: 'Si puede necesitarlo cualquier día, no conviene amarrarlo ni arriesgarlo.' },
  { say: 'Me caso en exactamente un año. No quiero ningún susto con este dinero.', a: 1, why: 'Fecha conocida y cero sustos: el plazo fijo asegura la ganancia.' },
  { say: 'En 12 meses viajo. Hasta entonces no toco nada y quiero saber cuánto tendré.', a: 1, why: 'El plazo fijo te dice desde hoy cuánto vas a recibir.' },
  { say: 'Vendí mi moto. Compro otra en seis meses y quiero ganar algo seguro.', a: 1, why: 'Seis meses sin tocarlo: gana más que el ahorro y no baja.' },
  { say: 'Si dejo la plata a la mano me la gasto. La necesito recién en un año.', a: 1, why: 'El plazo fijo la guarda hasta la fecha y paga más que el ahorro.' },
  { say: 'Pago la inicial de mi local en diez meses. La fecha ya está firmada.', a: 1, why: 'Con fecha fija y sin margen de error, mejor ganancia asegurada.' },
  { say: 'Tengo 25 años y quiero invertir para cuando me jubile.', a: 2, why: 'Con décadas por delante, las caídas tienen tiempo de recuperarse.' },
  { say: 'Mi hija nació ayer. Quiero juntar para su universidad.', a: 2, why: 'Son unos 18 años: tiempo de sobra para un fondo que crece a largo plazo.' },
  { say: 'No necesito este dinero en 15 años y no me asusta que a veces baje.', a: 2, why: 'Plazo largo y tolerancia a las bajadas: el perfil ideal.' },
  { say: 'Puse todo en una sola empresa y no duermo. Es dinero para dentro de 20 años.', a: 2, why: 'Repartir en muchas empresas baja el riesgo de que una te hunda.' },
  { say: 'Ya tengo mis emergencias cubiertas. Quiero invertir cada mes por 10 años.', a: 2, why: 'Primero el colchón y luego invertir cada mes a largo plazo. Muy bien.' },
  { say: 'Debo la tarjeta al 90% anual, pero quiero invertir en la bolsa.', a: 3, why: 'Ninguna inversión normal gana 90% al año: primero se paga esa deuda.' },
  { say: 'Un señor me garantiza 20% mensual si meto a tres amigos.', a: 3, why: 'Ganancia alta garantizada y traer gente: así funcionan las pirámides.' },
  { say: 'Quiero pedir un préstamo carísimo para comprar PerroCoin hoy mismo.', a: 3, why: 'Si la moneda cae, pierdes el dinero y te quedas con la deuda.' },
  { say: 'Me escribieron: duplican mi dinero en una semana, pero solo si pago ya.', a: 3, why: 'Apuro más ganancia imposible es señal clara de estafa.' },
  { say: 'Voy a invertir la plata del alquiler de este mes para ver si crece.', a: 3, why: 'El dinero de tus gastos básicos no se invierte.' },
  { say: 'Un "asesor" me pide mi clave del banco para invertir por mí.', a: 3, why: 'Nadie serio te pide tu clave. Es una estafa.' },
];

export const RANKS = [
  { at: 0, name: 'Practicante', base: 70 },
  { at: 10, name: 'Asesor', base: 95 },
  { at: 25, name: 'Asesor senior', base: 130 },
  { at: 45, name: 'Socio', base: 180 },
];
export const rankOf = (hits: number) => [...RANKS].reverse().find((r) => hits >= r.at)!;
