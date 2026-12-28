// Los 10 idiomas con más hablantes, más el catalán. Cada archivo de /lang tiene una frase por línea, en el mismo orden que es.txt.
export const LANGS = { es: 'Español', ca: 'Català', en: 'English', zh: '中文', hi: 'हिन्दी', fr: 'Français', ar: 'العربية', bn: 'বাংলা', pt: 'Português', ru: 'Русский', id: 'Bahasa Indonesia' };
export const pickLang = (list) => { for (const x of list) { const l = String(x).toLowerCase().split('-')[0]; if (Object.hasOwn(LANGS, l)) return l; if (l === 'in') return 'id'; } return 'en'; };
export const parse = (txt) => txt.replace(/\r/g, '').trim().split('\n').map((l) => l.replace(/^\d+ /, ''));
export const fill = (s, a) => s.replace(/\{(\d)\}/g, (m, i) => a[i] ?? m);
let map = new Map(), lang = 'es';
export const t = (k, ...a) => fill(map.get(k) || k, a);
export const has = (k) => lang === 'es' || map.has(k);
export async function setLang(l) {
  const get = async (x) => parse(await (await fetch(new URL(`lang/${x}.txt`, import.meta.url))).text());
  const [k, v] = await Promise.all([get('es'), get(l)]); map = new Map(k.map((x, i) => [x, v[i]])); lang = l;
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}
