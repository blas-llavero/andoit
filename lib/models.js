import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const env = process.env;
const MAX = 25 * 1024 * 1024;
const cache = new Map();
const words = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2).map((w) => w.replace(/s$/, ''));

// Busca en Poly Pizza un modelo CC0/CC-BY cuyo título coincida de verdad con la pieza.
export async function findModel(query) {
  const q = String(query || '').trim().toLowerCase().slice(0, 40);
  if (!env.POLYPIZZA_API_KEY || !q) return null;
  if (cache.has(q)) return cache.get(q);
  const base = env.POLYPIZZA_API || 'https://api.poly.pizza/v1.1';
  const r = await fetch(`${base}/search/${encodeURIComponent(q)}?Limit=12`, {
    headers: { 'x-auth-token': env.POLYPIZZA_API_KEY }, signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) { console.error('Poly Pizza', r.status); return null; }
  const want = words(q);
  const best = ((await r.json()).results || [])
    .filter((m) => m.Download && !(m['Tri Count'] > 80000))
    .map((m) => ({ m, s: words(m.Title).filter((w) => want.includes(w)).length / want.length }))
    .filter((x) => x.s >= 1).sort((a, b) => words(a.m.Title).length - words(b.m.Title).length)[0]?.m;
  const out = best ? {
    file: '/api/glb?u=' + encodeURIComponent(best.Download), title: best.Title,
    author: best.Creator?.Username || '', license: String(best.Licence || 'CC-BY'),
    credit: best.Attribution || `${best.Title} (Poly Pizza)`, page: best.ID ? 'https://poly.pizza/m/' + best.ID : 'https://poly.pizza'
  } : null;
  if (cache.size > 500) cache.clear();
  cache.set(q, out);
  return out;
}

// Sirve el GLB desde aquí (evita CORS) y lo guarda en disco. Solo admite el servidor de Poly Pizza.
export async function getGlb(u, dir) {
  const url = new URL(u);
  const allowed = env.POLYPIZZA_STATIC || 'https://static.poly.pizza';
  if (url.origin !== allowed || !url.pathname.endsWith('.glb')) throw Object.assign(new Error('Origen de modelo no permitido'), { status: 400 });
  const file = join(dir, createHash('sha256').update(url.origin + url.pathname).digest('hex') + '.glb');
  try { return await readFile(file); } catch { /* no está en caché */ }
  const r = await fetch(url.origin + url.pathname, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!r.ok || +r.headers.get('content-length') > MAX) throw Object.assign(new Error('Modelo no disponible'), { status: 502 });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX || buf.toString('latin1', 0, 4) !== 'glTF') throw Object.assign(new Error('Modelo no válido'), { status: 502 });
  await mkdir(dir, { recursive: true });
  await writeFile(file, buf);
  return buf;
}
