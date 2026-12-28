// Idiomas en el servidor: las páginas públicas salen en el idioma del navegador.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, pickLang, parse, fill } from '../public/i18n.js';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'lang'), read = (l) => parse(readFileSync(join(dir, l + '.txt'), 'utf8'));
const keys = read('es'), maps = {};
for (const l of Object.keys(LANGS)) { const v = l === 'es' ? keys : read(l); maps[l] = new Map(keys.map((k, i) => [k, v[i]])); }
export { LANGS };
export const langOf = (req, wanted) => Object.hasOwn(LANGS, wanted || '') ? wanted : pickLang(String(req.headers['accept-language'] || '').split(',').map((x) => x.split(';')[0].trim()));
export const translator = (l) => (k, ...a) => fill(maps[l].get(k) || k, a);
