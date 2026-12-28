// Comprueba que hay gráficos 3D antes de cargar la app; si no, lo explica en el idioma del dispositivo.
import { LANGS, pickLang, setLang, t } from './i18n.js';
const ok = (() => { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } })();
const stop = async (k) => {
  let l; try { l = JSON.parse(localStorage.getItem('andoit.lang')); } catch { /* sin almacenamiento */ }
  await setLang(Object.hasOwn(LANGS, l || '') ? l : pickLang(navigator.languages?.length ? navigator.languages : [navigator.language])).catch(() => {});
  document.querySelector('aside').replaceChildren(Object.assign(document.createElement('p'), { className: 'brand', textContent: 'Andoit' }), Object.assign(document.createElement('p'), { textContent: t(k) }));
};
if (ok) import('./app.js').catch((e) => { console.error(e); stop('Algo ha fallado.'); });
else stop('Este navegador no puede mostrar gráficos 3D (WebGL 2). Actualízalo, activa la aceleración por hardware o prueba con otro navegador.');
