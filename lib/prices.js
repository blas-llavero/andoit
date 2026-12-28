import { amazonSearch, country, isShopUrl } from './countries.js';

const env = process.env;
const base = () => env.EBAY_API || 'https://api.ebay.com';
export const pricesOn = () => !!(env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET);
let token = null;
const cache = new Map();

async function getToken() {
  if (token && token.until > Date.now()) return token.value;
  const r = await fetch(base() + '/identity/v1/oauth2/token', {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      authorization: 'Basic ' + Buffer.from(`${env.EBAY_CLIENT_ID}:${env.EBAY_CLIENT_SECRET}`).toString('base64')
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' })
  });
  if (!r.ok) throw new Error('eBay token ' + r.status);
  const j = await r.json();
  token = { value: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 };
  return token.value;
}

export async function getPrice(query, cc, estimate) {
  const c = country(cc);
  const fallback = { real: false, price: estimate, currency: c.currency, shop: 'Amazon', url: amazonSearch(cc, query), amazon: amazonSearch(cc, query) };
  if (!pricesOn()) return fallback;
  const key = [cc, query.toLowerCase(), estimate].join('|');
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.v;
  try {
    // Ventana amplia alrededor de la estimación para descartar accesorios y lotes.
    const filter = ['buyingOptions:{FIXED_PRICE}', 'conditions:{NEW}',
      `price:[${(estimate * 0.25).toFixed(2)}..${(estimate * 4).toFixed(2)}]`, `priceCurrency:${c.currency}`];
    if (cc !== 'XX') filter.push('deliveryCountry:' + cc);
    const r = await fetch(`${base()}/buy/browse/v1/item_summary/search?` + new URLSearchParams({ q: query, limit: '20', filter: filter.join(',') }), {
      headers: { authorization: 'Bearer ' + await getToken(), 'X-EBAY-C-MARKETPLACE-ID': c.ebay }, signal: AbortSignal.timeout(15000)
    });
    if (!r.ok) throw new Error('eBay ' + r.status);
    const offers = ((await r.json()).itemSummaries || [])
      .filter((i) => i.price?.currency === c.currency && isShopUrl(i.itemWebUrl))
      .map((i) => {
        const cost = i.shippingOptions?.[0]?.shippingCost;
        const shipping = cost && cost.currency === c.currency ? +cost.value : null;
        return { title: String(i.title).slice(0, 120), price: +i.price.value, shipping, url: i.itemWebUrl };
      })
      .sort((a, b) => a.price + (a.shipping || 0) - b.price - (b.shipping || 0));
    const v = offers.length
      ? { real: true, price: offers[0].price, shipping: offers[0].shipping, currency: c.currency, shop: 'eBay', title: offers[0].title, url: offers[0].url, amazon: fallback.amazon }
      : fallback;
    if (cache.size > 1000) cache.clear();
    cache.set(key, { v, until: Date.now() + 30 * 60000 });
    return v;
  } catch (e) { console.error(e.message); return fallback; }
}
