// Sustitutos mínimos de los módulos de Node que usa /lib/settings.js cuando se ejecuta en el navegador.
export const existsSync = (f) => { try { return localStorage.getItem(f) !== null; } catch { return false; } };
export const readFileSync = (f) => localStorage.getItem(f);
export const writeFileSync = (f, s) => { try { localStorage.setItem(f, s); } catch { /* sin almacenamiento: dura hasta cerrar */ } };
export const mkdirSync = () => {}, chmodSync = () => {}, dirname = () => '';
export class AsyncLocalStorage { getStore() {} run(_, fn) { return fn(); } }
