// Zona euro -> 1 €. Resto -> 1 $. Los nombres los pone el navegador en el idioma del usuario.
const eu = (amazon, ebay) => ({ currency: 'EUR', amazon, ebay }), us = (amazon, ebay = 'EBAY_US') => ({ currency: 'USD', amazon, ebay });
export const COUNTRIES = {
  ES: eu('www.amazon.es', 'EBAY_ES'), AD: eu('www.amazon.es', 'EBAY_ES'), FR: eu('www.amazon.fr', 'EBAY_FR'), DE: eu('www.amazon.de', 'EBAY_DE'), IT: eu('www.amazon.it', 'EBAY_IT'), PT: eu('www.amazon.es', 'EBAY_ES'),
  IE: eu('www.amazon.ie', 'EBAY_IE'), NL: eu('www.amazon.nl', 'EBAY_NL'), BE: eu('www.amazon.com.be', 'EBAY_BE'), AT: eu('www.amazon.de', 'EBAY_AT'),
  US: us('www.amazon.com'), MX: us('www.amazon.com.mx'), BR: us('www.amazon.com.br'), CA: us('www.amazon.ca'), GB: us('www.amazon.co.uk'), IN: us('www.amazon.in'), EG: us('www.amazon.eg'), SA: us('www.amazon.sa'), AE: us('www.amazon.ae'),
  ...Object.fromEntries('AR BD BO CL CN CO CR CU DO DZ EC GT HN ID MA NI PA PE PY RU SN SV TN UA UY VE ZA'.split(' ').map((c) => [c, us('www.amazon.com')])),
  XX: us('www.amazon.com')
};
export const country = (c) => Object.hasOwn(COUNTRIES, c || '') ? COUNTRIES[c] : COUNTRIES.XX;
export const countryName = (c) => c === 'XX' || !c ? 'cualquiera' : new Intl.DisplayNames('es', { type: 'region' }).of(c);
export const amazonSearch = (c, q) => `https://${country(c).amazon}/s?k=${encodeURIComponent(q)}`;
export function isShopUrl(u) {
  try { const { protocol, hostname } = new URL(u); return protocol === 'https:' && /^(www\.)?ebay\.(es|fr|de|it|ie|nl|be|at|com)$/.test(hostname); } catch { return false; }
}
export function isWebUrl(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.port && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(x.hostname) && u.length < 2000; } catch { return false; }
}
