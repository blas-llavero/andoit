// Sustituye a lib/i18n.js en el navegador: usa las frases que ya ha cargado i18n.js.
import { LANGS, t } from './i18n.js';
export { LANGS };
export const translator = () => t;
