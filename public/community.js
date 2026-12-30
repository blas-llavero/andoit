// Proyectos, perfil, avisos, grupos y mensajes en una página estática. Reutiliza las páginas de /lib y pide los datos a Supabase.
import { LANGS, pickLang, setLang, t } from './i18n.js';
globalThis.process ||= { env: {} };
const [P, H, C] = await Promise.all([import('../lib/page.js'), import('../lib/people.js'), import('./cloud.js')]);
const q = new URLSearchParams(location.search), store = { get: () => { try { return JSON.parse(localStorage.getItem('andoit.lang')); } catch { return null; } }, set: (l) => { try { localStorage.setItem('andoit.lang', JSON.stringify(l)); } catch { /* sin almacenamiento */ } } };
const l = [q.get('lang'), store.get()].find((x) => Object.hasOwn(LANGS, x || '')) || pickLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
await setLang(l); if (q.get('lang') === l) store.set(l);

// Las páginas se escriben con direcciones de servidor (/c/…): aquí se convierten a community.html?p=/c/…
const link = (href) => { const u = new URL(href, 'http://x'); if (u.pathname === '/') return './'; const s = new URLSearchParams({ p: u.pathname }); for (const [k, v] of u.searchParams) s.set(k, v); return 'community.html?' + s.toString().replaceAll('%2F', '/') + u.hash; };
const path = q.get('p') || '/projects', back = /^\/(c\/[a-f0-9]{12}(\/people)?|projects|profile|notices|groups|messages(\/[a-f0-9]{16})?)$/;
async function page() {
  const mail = C.fromMail(); if (mail === 'recovery') { sessionStorage.setItem('andoit.recover', '1'); location.replace(link('/profile?lang=' + l)); return null; } if (mail) { location.replace(link('/projects?lang=' + l)); return null; }
  if (!C.cloudOn) return P.messagePage(t('Algo ha fallado.'), l, false);
  const x = await C.me(), user = x.name ? { ...x, card: x } : null, o = { user, t, l };
  if (!user && /^\/(profile|notices|groups|messages|c\/\w+\/people)/.test(path)) { location.replace(link(`/account?lang=${l}&next=${path}`)); return null; }
  let m;
  if (path === '/projects') { const s = (q.get('q') || '').slice(0, 60); return P.projectsPage((await C.call('list', { q: s })).map(C.full), s, o); }
  if (path === '/account') return P.accountPage({ ...o, cloud: true, mail: C.mailOn, next: back.test(q.get('next') || '') ? q.get('next') : '', given: [], owned: [], queue: [], ...(user && await C.call('account')) });
  if (path === '/profile') return H.profilePage({ ...o, recover: sessionStorage.getItem('andoit.recover') === '1' });
  if (path === '/notices') { const notes = await C.call('notes'); user.unread = 0; return H.noticesPage({ ...o, notes }); }
  if (path === '/groups') return H.groupsPage({ ...o, groups: await C.call('groups') });
  if (path === '/messages') return H.chatsPage({ ...o, chats: await C.call('chats') });
  if ((m = /^\/messages\/([a-f0-9]{16})$/.exec(path))) { const c = await C.call('chat', { pid: m[1] }); user.unread = (await C.call('unread')).unread; return H.chatPage({ ...o, ...c }); }
  if ((m = /^\/c\/([a-f0-9]{12})\/people$/.exec(path))) { const { c, members } = await C.call('people', { id: m[1] }); return H.membersPage({ ...o, c, members }); }
  if ((m = /^\/c\/([a-f0-9]{12})$/.exec(path))) {
    const c = C.full(await C.call('project', { id: m[1] })), g = c.group; shown = c; seen('c', c.id, c.name); if (q.get('s') === '1' && g.role !== 'owner') sharedWithMe(c.id, c.name); if (q.has('s')) { q.delete('s'); history.replaceState(null, '', '?' + q.toString().replaceAll('%2F', '/') + location.hash); }
    return P.campaignPage(c, { ...o, origin: '', url: C.pageOf(c.id) + '&s=1', organizer: '', notice: '', vote: c.vote && { key: '', said: c.vote.said }, manage: c.manage && { ...c.manage, untold: [], link: true },
      group: { ...g, user, comments: g.comments.map((k) => ({ ...k, uid: k.pid, author: k.pid ? { pid: k.pid, name: k.name, photo: g.faces[k.pid] || '' } : null })) } });
  }
  return P.messagePage(t('Página no encontrada.'), l, false);
}
import { menu, seen, sharedWithMe } from './menu.js';
let shown = null, html;
try { html = await page(); } catch (e) { html = P.messagePage(t(e.message), l, false); if (!/\.$/.test(e.message)) console.error(e); }
if (html) {
  const d = new DOMParser().parseFromString(html, 'text/html'); // no ejecuta nada ni pide imágenes
  for (const s of d.querySelectorAll('script')) s.remove();
  for (const a of d.querySelectorAll('a[href^="/"]')) a.setAttribute('href', link(a.getAttribute('href')));
  for (const i of d.querySelectorAll('img[src^="/img/"]')) { const c = i.dataset.src; if (c) i.src = c; else i.remove(); }
  for (const f of d.querySelectorAll('form:not([data-json])')) if (f.method === 'get') { const s = new URL(f.getAttribute('action') || path, 'http://x').pathname; f.setAttribute('action', 'community.html'); f.prepend(Object.assign(d.createElement('input'), { type: 'hidden', name: 'p', value: s })); } else f.setAttribute('data-json', '');
  document.title = d.title; document.body.className = d.body.className; document.body.replaceChildren(...d.body.childNodes);
  const legal = document.createElement('p'); legal.className = 'foot small'; legal.append(Object.assign(document.createElement('a'), { href: 'privacy.html?lang=' + l, textContent: t('Política de privacidad') })); document.body.append(legal);
  if (d.querySelector('meta[name=robots]')) document.head.append(d.querySelector('meta[name=robots]'));
  // site.js y viewer.js usan esto en lugar de pedir los datos al servidor.
  globalThis.andoit = { link, project: shown, post: async (a, b) => { try { return await C.cloudApi(a, b); } catch (e) { throw new Error(t(e.message)); } } };
  const ui = menu({ app: './', page: (p) => link(p + '?lang=' + l), lang: (x) => { const s = new URLSearchParams(location.search); s.set('lang', x); location.search = s; }, account: async () => { if (!C.signedIn()) return null; const [x, a] = await Promise.all([C.me(), C.call('account')]); return { saved: x.projects || [], owned: a.owned }; } });
  const top = document.querySelector('nav.top'); if (top) { top.prepend(ui.bars); top.querySelector('.brand').href = '../'; const u = top.lastElementChild; u.before(ui.help); }
  if (document.getElementById('v')) { const b = ui.back('a'); b.href = link('/projects?lang=' + l); document.getElementById('v').parentElement.append(b); }
  await import('./site.js'); if (document.getElementById('v')) import('./viewer.js'); if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
