// Política de privacidad. El texto está en legal/XX.txt y los datos del responsable, en legal.json.
import { LANGS, pickLang, setLang, t } from './i18n.js';
let saved; try { saved = JSON.parse(localStorage.getItem('andoit.lang')); } catch { /* sin almacenamiento */ }
const l = [new URLSearchParams(location.search).get('lang'), saved].find((x) => Object.hasOwn(LANGS, x || '')) || pickLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
const get = async (f) => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(f); return r; };
const [who, text] = await Promise.all([get('legal.json').then((r) => r.json()), get(`legal/${l}.txt`).then((r) => r.text()), setLang(l)]);
const el = (tag, text, cls) => Object.assign(document.createElement(tag), text === undefined ? {} : { textContent: text }, cls ? { className: cls } : {});
const main = document.querySelector('main'), pick = el('select'); pick.ariaLabel = 'Language'; pick.append(...Object.entries(LANGS).map(([k, v]) => new Option(v, k, k === l, k === l))); pick.onchange = () => location.replace('privacy.html?lang=' + pick.value);
document.title = `${t('Política de privacidad')} · Andoit`;
const top = el('nav', undefined, 'top'), home = el('a', 'Andoit', 'brand'); home.href = '../'; top.append(home, pick); document.body.prepend(top);
const fill = (e, s) => { for (const x of s.split(/(\{\w+\})/)) { const k = /^\{(\w+)\}$/.exec(x)?.[1]; if (!k) e.append(x); else if (!who[k]) e.append(el('mark', `[${t('pendiente')}]`)); else e.append(k === 'date' ? new Intl.DateTimeFormat(l, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(who.date)) : k === 'contact' ? Object.assign(el('a', t('contacto')), { href: who.contact, target: '_blank', rel: 'noopener noreferrer' }) : who[k]); } return e; };
const out = [el('h1', t('Política de privacidad'))]; if (who.draft) out.push(el('p', t('Borrador: falta la revisión de un profesional.'), 'sim')); let ul = null;
for (const s of text.trim().split('\n')) { if (s.startsWith('- ')) { if (!ul) out.push(ul = el('ul')); ul.append(fill(el('li'), s.slice(2))); continue; } ul = null; out.push(s.startsWith('# ') ? el('h2', s.slice(2)) : fill(el('p'), s)); }
main.replaceChildren(...out);
