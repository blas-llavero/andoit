// Menú de tres líneas, rueda de ajustes y ayuda, iguales en la portada, la app y las páginas de proyectos.
// Recientes y compartidos se guardan solo en este navegador.
import { LANGS, t } from './i18n.js';
const get = (k) => { try { return JSON.parse(localStorage.getItem('andoit.' + k)); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem('andoit.' + k, JSON.stringify(v)); return true; } catch { return false; } };
const list = (k) => { const v = get(k); return Array.isArray(v) ? v.filter((x) => x && /^[a-zá]{1,12}$|^[a-z0-9]{8,24}$/.test(x.id)) : []; };
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
const put = (key, x, max = 30) => set(key, [{ ...x, at: Date.now() }, ...list(key).filter((y) => y.k !== x.k || y.id !== x.id)].slice(0, max));

// k: «c» proyecto publicado, «d» diseño propio, «e» ejemplo.
export const seen = (k, id, title) => put('recent', { k, id, title: String(title || '').slice(0, 100) });
export const sharedWithMe = (id, title) => put('shared', { k: 'c', id, title: String(title || '').slice(0, 100) });
// Copias de los diseños recientes para poder reabrirlos sin cuenta. Si no caben, se quitan los más antiguos.
export function keepDoc(p) { let d = list('docs').filter((x) => x.id !== p.id); d = [{ id: p.id, p }, ...d].slice(0, 8); while (d.length && !set('docs', d)) d.pop(); }
export const openDoc = (id) => list('docs').find((x) => x.id === id)?.p || null;

// at: { app: dirección de la app, page: (ruta) => dirección, account: async () => ({ saved, owned }) o null, settings: función propia, lang: (l) => cambia el idioma, home }
export function menu(at) {
  const css = 'inset-inline-start', dlg = el('dialog', { className: 'am' }), side = el('dialog', { className: 'am am-side' });
  if (!document.getElementById('am-css')) document.head.append(el('style', { id: 'am-css', textContent: `
.am-ic{all:unset;box-sizing:border-box;width:44px;height:44px;min-height:44px;flex:none;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:#1b2a29;font:700 20px/1 system-ui,sans-serif}.am-ic:hover{background:#1b2a2914}.am-ic:focus-visible{outline:3px solid #0e6b53;outline-offset:2px}.am-ic svg{width:24px;height:24px;display:block}
.am-q{box-shadow:inset 0 0 0 1.5px #b9c2b9;background:#fff}.am-gear{position:fixed;${css}:16px;bottom:16px;z-index:15;background:#fff;box-shadow:0 2px 12px #1b2a2930,inset 0 0 0 1.5px #cbd2cb}.am-gear:hover{background:#e9ede7}body.cam .am-gear{display:none}
.am-back{position:absolute;${css}:16px;top:16px;z-index:5;background:#fff;box-shadow:0 2px 12px #1b2a2930,inset 0 0 0 1.5px #cbd2cb;text-decoration:none}.am-back:hover{background:#e9ede7}[dir=rtl] .am-back svg{transform:scaleX(-1)}
dialog.am{border:0;border-radius:18px;padding:22px 24px 24px;background:#f3f4ef;color:#1b2a29;width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;font:17px/1.5 system-ui,"Segoe UI",Roboto,sans-serif}dialog.am::backdrop{background:#1b2a2999}
dialog.am-side{margin:0;margin-inline-end:auto;height:100dvh;max-height:none;width:min(300px,84vw);border-radius:0;padding:14px 12px}.am-side nav{display:grid;gap:2px;margin-top:10px;padding:0;max-width:none}.am-side nav button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:14px;min-height:50px;padding:0 12px;border-radius:12px;font-weight:600}.am-side nav button:hover{background:#e3e8e0}.am-side nav button:focus-visible{outline:3px solid #0e6b53}.am-side nav svg{width:24px;height:24px;flex:none}
.am-h{display:flex;align-items:center;justify-content:space-between;gap:12px}.am-h h2{margin:0;font-size:24px;letter-spacing:-.01em;line-height:1.2}.am h3{font-size:18px;margin:20px 0 4px;line-height:1.3}.am p{margin:0 0 4px;max-width:60ch}.am .am-s{color:#566562;font-size:15px}
.am ul{list-style:none;margin:6px 0 0;padding:0}.am li{margin:0;padding:0;border:0;max-width:none}.am li a{display:flex;justify-content:space-between;gap:14px;align-items:baseline;padding:11px 10px;border-radius:10px;color:#1b2a29;text-decoration:none;font-weight:600}.am li+li{border-top:1px solid #cbd2cb}.am li a:hover{background:#e3e8e0}.am li small{color:#566562;font-weight:400;font-size:14px;white-space:nowrap}
.am label{display:block;font-weight:650;margin:16px 0 6px}.am select{font:inherit;width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #cbd2cb;background:#fff;color:inherit}.am label.am-c{display:flex;align-items:center;gap:10px;min-height:44px;margin:8px 0 0}.am-c input{width:22px;height:22px;accent-color:#0e6b53}.am .am-b{all:unset;cursor:pointer;color:#0e6b53;text-decoration:underline;font-weight:600;margin-top:18px;display:inline-block;padding:6px 0}.am .am-b:focus-visible{outline:3px solid #0e6b53}` }));
  const svg = (d) => { const s = document.createElement('span'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return s.firstChild; };
  const ICON = { bars: '<path d="M4 6h16M4 12h16M4 18h16"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', share: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3.200-6 6.500-6s5.900 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.100 2.700 3.500 5.500"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.800v.1"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M19 12H5M11 5l-7 7 7 7"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.1a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-2.900 1.200V21a2 2 0 1 1-4 0v-.1A1.700 1.700 0 0 0 7 19.700l-.1.1a2 2 0 1 1-2.800-2.800l.1-.1A1.700 1.700 0 0 0 3 14H3a2 2 0 1 1 0-4h.1A1.700 1.700 0 0 0 4.300 7l-.1-.1a2 2 0 1 1 2.800-2.800l.1.1A1.700 1.700 0 0 0 10 3.100V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 2.900 1.200l.1-.1a2 2 0 1 1 2.800 2.800l-.1.1a1.700 1.700 0 0 0 1.200 2.900h.1a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/>' };
  const icon = (d, cls, fn) => el('button', { type: 'button', className: 'am-ic ' + cls, onclick: fn }, svg(ICON[d]));
  const bars = icon('bars', 'am-bars', () => { drawSide(); side.showModal(); }), gear = icon('gear', 'am-gear', () => settings()), help = el('button', { type: 'button', className: 'am-ic am-q', textContent: '?', onclick: () => showHelp() });
  document.body.append(gear, dlg, side); for (const d of [dlg, side]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  const head = (title, d) => el('div', { className: 'am-h' }, el('h2', { textContent: title }), Object.assign(icon('close', '', () => d.close()), { ariaLabel: t('Cerrar') }));
  const show = (title, ...kids) => { side.close(); dlg.ariaLabel = title; dlg.replaceChildren(head(title, dlg), ...kids); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
  const P = (text, cls = '') => el('p', { textContent: text, className: cls });

  const day = (n) => n ? new Intl.DateTimeFormat(document.documentElement.lang, { day: 'numeric', month: 'short' }).format(new Date(n)) : '';
  const href = (x) => x.k === 'c' ? at.page('/c/' + x.id) : at.app + (x.k === 'e' ? '?ex=' : '?open=') + encodeURIComponent(x.id);
  const items = (l) => el('ul', {}, ...l.map((x) => el('li', {}, el('a', { href: href(x) }, el('span', { textContent: x.title || '—' }), el('small', { textContent: day(x.at) })))));
  const mine = async () => { try { return await at.account?.() || null; } catch (e) { console.warn(e.message); return null; } };
  function recent() {
    const l = list('recent'), box = el('div');
    show(t('Recientes'), l.length ? items(l) : P(t('Los proyectos que abras o crees saldrán aquí.')), box, P(t('Esta lista se guarda solo en este navegador.'), 'am-s'), l.length ? el('button', { type: 'button', className: 'am-b', textContent: t('Vaciar la lista'), onclick: () => { set('recent', []); set('docs', []); recent(); } }) : '');
    mine().then((a) => { const more = (a?.saved || []).filter((x) => !l.some((y) => y.id === x.id)); if (more.length) box.replaceChildren(el('h3', { textContent: t('Guardados en tu cuenta') }), items(more.map((x) => ({ k: 'd', id: x.id, title: x.title })))); });
  }
  function shared() {
    const l = list('shared'), box = el('div', {}, P('…'));
    show(t('Compartidos conmigo'), l.length ? items(l) : P(t('Cuando abras un enlace que alguien ha compartido, saldrá aquí.')), at.account ? el('h3', { textContent: t('Proyectos que he compartido') }) : '', at.account ? box : '', P(' '));
    if (at.account) mine().then((a) => box.replaceChildren(a ? a.owned?.length ? items(a.owned.map((c) => ({ k: 'c', id: c.id, title: c.name, at: Date.parse(c.created) }))) : P(t('Publica un proyecto y saldrá aquí.')) : el('p', {}, el('a', { href: at.page('/account'), textContent: t('Inicia sesión para ver los proyectos que has publicado.') }))));
  }
  function settings() {
    side.close(); if (at.settings) return at.settings();
    const o = { music: true, eco: true, ...get('settings') }, save = (k, v) => { set('settings', { ...get('settings'), [k]: v }); };
    const lang = el('select', { id: 'am-l', onchange: (e) => { set('lang', e.target.value); at.lang(e.target.value); } }, ...Object.entries(LANGS).map(([k, v]) => new Option(v, k, k === document.documentElement.lang, k === document.documentElement.lang)));
    const box = (k, text) => el('label', { className: 'am-c' }, el('input', { type: 'checkbox', checked: o[k], onchange: (e) => save(k, e.target.checked) }), el('span', { textContent: text }));
    show(t('Ajustes'), el('label', { htmlFor: 'am-l', textContent: t('Idioma') }), lang, box('music', t('Música')), box('eco', t('Priorizar materiales ecológicos')), el('ul', {}, el('li', {}, el('a', { href: at.app + '?ai' }, t('Configurar IA'))), el('li', {}, el('a', { href: at.app + '?set' }, t('Más opciones')))));
  }
  function showHelp() {
    const s = (h, b) => [el('h3', { textContent: h }), P(b)], more = el('p', { style: 'margin-top:20px' });
    show(t('Ayuda'), ...s(t('Buscar proyectos'), t('Escribe una palabra en el buscador para encontrar proyectos que necesitan ayuda. Si lo dejas vacío, los verás todos.')),
      ...s(t('Crea tu proyecto'), t('Describe qué quieres construir. La IA deduce los componentes, calcula los precios y diseña los modelos 3D. Antes tienes que conectar tu IA; los ejemplos funcionan sin ella.')),
      ...s(t('Mirar las piezas en 3D'), t('Toca una pieza para ver su precio, sus medidas y dónde comprarla. Arrástrala para girarla y usa «Ampliar» y «Reducir». La flecha de arriba te lleva atrás.')),
      ...s(t('Financiar el proyecto'), t('Inicia sesión, abre tu proyecto, pulsa «Financiar el proyecto» y explica para quién es. Se verá en la lista cuando se revise.')),
      ...s(t('Apoyar un proyecto'), t('Abre un proyecto, elige una pieza o el proyecto entero y aporta 1 € o más. De momento es una simulación: no se mueve dinero.')),
      ...s(t('Hablar con el grupo'), t('Si has aportado, puedes escribir comentarios. También puedes seguir proyectos y enviar mensajes a sus miembros. Los avisos salen en tu foto.')),
      ...s(t('Usar el visor o el móvil'), t('En Meta Quest 3, abre esta página en el navegador del visor y entra en realidad mixta o virtual. En el móvil, pulsa «Realidad mixta» y permite usar la cámara.')), more);
    fetch(new URL('legal.json', import.meta.url)).then((r) => r.json()).then(({ contact }) => { if (/^https:/.test(contact)) more.append(el('a', { href: contact, target: '_blank', rel: 'noopener noreferrer', textContent: t('¿Necesitas más ayuda? Escríbenos.') })); }).catch(() => {});
  }
  function drawSide() {
    const b = (d, k, fn) => el('button', { type: 'button', onclick: fn }, svg(ICON[d]), t(k));
    side.ariaLabel = t('Menú'); side.replaceChildren(el('div', { className: 'am-h' }, el('h2', { textContent: 'Andoit', style: 'padding-inline-start:12px' }), Object.assign(icon('close', '', () => side.close()), { ariaLabel: t('Cerrar') })), el('nav', {}, b('clock', 'Recientes', recent), b('share', 'Compartidos conmigo', shared), b('gear', 'Ajustes', settings), b('help', 'Ayuda', showHelp)));
  }
  const relabel = () => { bars.ariaLabel = bars.title = t('Menú'); gear.ariaLabel = gear.title = t('Ajustes'); help.ariaLabel = help.title = t('Ayuda'); if (dlg.open && document.getElementById('am-l')) settings(); }; relabel();
  return { bars, gear, help, relabel, back: (tag) => { const e = el(tag, { className: 'am-ic am-back' }, svg(ICON.back)); if (tag === 'button') e.type = 'button'; e.ariaLabel = e.title = t('Volver'); return e; } };
}
