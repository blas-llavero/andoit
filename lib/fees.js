// Comisiones estándar por pago con tarjeta (revísalas en stripe.com/es/pricing).
export const FEES = { EUR: [0.015, 25], USD: [0.029, 30] };
export const netOf = (cents, currency) => Math.max(0, cents - Math.ceil(cents * FEES[currency][0]) - FEES[currency][1]);
