// Cada idioma debe tener todas las frases, en orden y con los mismos huecos {0}.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, parse, pickLang } from '../public/i18n.js';
const root = join(import.meta.dirname, '..'), raw = (l) => readFileSync(join(root, 'public/lang', l + '.txt'), 'utf8').trim().split('\n');
test('idiomas completos', () => {
  const es = raw('es'), holes = (s) => (s.match(/\{\d\}/g) || []).sort().join();
  assert.equal(new Set(parse(es.join('\n'))).size, es.length);
  for (const l of Object.keys(LANGS)) { const v = raw(l); assert.equal(v.length, es.length, l); v.forEach((x, i) => { assert.equal(parseInt(x), i + 1, `${l} línea ${i + 1}`); assert.equal(holes(x), holes(es[i]), `${l} línea ${i + 1}`); }); }
});
test('todas las frases usadas están en la lista', () => {
  const keys = new Set(parse(raw('es').join('\n'))), miss = new Set();
  for (const f of ['public/app.js', 'public/index.html', 'lib/page.js', 'lib/people.js', 'server.js', 'public/community.js', 'public/privacy.js', 'public/menu.js', 'index.html']) { const s = readFileSync(join(root, f), 'utf8');
    for (const m of s.matchAll(/\bt\(([^()]*?)'([^']+)'(?:\s*:\s*'([^']+)')?/g)) for (const k of [m[2], m[3]]) if (k && /[a-zñ≈{]/i.test(k) && !keys.has(k)) miss.add(k);
    for (const m of s.matchAll(/data-t="([^"]+)"/g)) if (!keys.has(m[1])) miss.add(m[1]); }
  for (const f of ['lib/ai.js', 'lib/settings.js', 'lib/demo.js', 'lib/donations.js']) for (const m of readFileSync(join(root, f), 'utf8').matchAll(/Error\('([^']+)'\)/g)) if (!keys.has(m[1])) console.log('# sin traducir (error poco frecuente):', m[1]);
  assert.deepEqual([...miss], []);
});
test('elige el idioma del dispositivo', () => { assert.equal(pickLang(['ca-ES', 'es']), 'ca'); assert.equal(pickLang(['de-DE', 'pt-BR']), 'pt'); assert.equal(pickLang(['ja']), 'en'); });

test('los ejemplos están traducidos a todos los idiomas y coinciden con los del servidor', async () => {
  const { readFileSync } = await import('node:fs'), { LANGS, parse } = await import('../public/i18n.js'), { demoProject } = await import('../lib/demo.js');
  const get = (l) => parse(readFileSync(new URL(`../public/demo/${l}.txt`, import.meta.url), 'utf8')), es = get('es');
  assert.deepEqual(es, ['dron', 'riego', 'robot', 'lámpara'].flatMap((k) => { const p = demoProject(k); return [p.title, p.summary, ...p.components.flatMap((c) => [c.name, c.role])]; }));
  for (const l of Object.keys(LANGS)) { const v = get(l); assert.equal(v.length, es.length, l); assert.ok(v.every(Boolean), l); }
});

test('la política de privacidad tiene la misma estructura en todos los idiomas', () => {
  const form = (l) => readFileSync(join(root, 'public/legal', l + '.txt'), 'utf8').trim().split('\n').map((x) => (/^(# |- )/.exec(x)?.[0] || 'p') + (x.match(/\{\w+\}/g) || []).sort().join());
  for (const l of Object.keys(LANGS)) assert.deepEqual(form(l), form('es'), l);
});
