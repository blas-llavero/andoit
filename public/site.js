// Páginas públicas: formularios, importes rápidos y subida del vídeo.
const lang = document.documentElement.lang, web = globalThis.andoit; // en la página estática, community.js hace de servidor
const post = async (path, data) => { if (web) return web.post(path, data); const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-lang': lang }, body: JSON.stringify(data) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; };
const go = (href) => { location.href = web ? web.link(href) : href; };
for (const b of document.querySelectorAll('[data-amount]')) b.onclick = () => { document.getElementById('amount').value = b.dataset.amount; };
for (const f of document.querySelectorAll('form[data-json]')) f.onsubmit = async (e) => {
  e.preventDefault(); if (f.dataset.sure && !confirm(f.dataset.sure)) return;
  const data = Object.fromEntries(new FormData(f)); if (e.submitter?.name) data[e.submitter.name] = e.submitter.value;
  let m = f.querySelector('[role=status]'); if (!m) { m = document.createElement('p'); m.setAttribute('role', 'status'); m.className = 'err'; f.append(m); }
  const bs = [...f.querySelectorAll('button')]; m.textContent = ''; bs.forEach((b) => { b.disabled = true; });
  try {
    await post(f.getAttribute('action'), data);
    if (data.want) go(f.dataset.next ? f.dataset.next + '?lang=' + lang : data.want); else location.reload();
  } catch (x) { m.textContent = x.message; bs.forEach((b) => { b.disabled = false; }); }
};
// Foto de perfil: se recorta y se reduce aquí, así no se sube la original ni sus datos ocultos.
const ph = document.getElementById('photo');
if (ph) ph.onchange = async () => {
  const m = document.getElementById('photomsg'); m.textContent = '';
  try {
    const b = await createImageBitmap(ph.files[0]), s = Math.min(b.width, b.height), c = document.createElement('canvas'); const N = web ? 160 : 320; c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, N, N);
    await post('/api/profile', { do: 'photo', image: c.toDataURL('image/jpeg', .85) }); location.reload();
  } catch (e) { m.textContent = e.message; }
};
for (const b of document.querySelectorAll('[data-yt]')) b.onclick = () => b.replaceWith(Object.assign(document.createElement('iframe'), { src: `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1`, title: 'YouTube', allow: 'autoplay; fullscreen', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' }));
document.querySelector('.chat')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
document.addEventListener('click', (e) => { for (const d of document.querySelectorAll('.memenu[open]')) if (!d.contains(e.target)) d.open = false; });
const v = document.getElementById('video');
if (v) v.onchange = () => {
  const file = v.files[0], m = document.getElementById('videomsg'), x = new XMLHttpRequest(); if (!file) return; v.disabled = true; m.className = '';
  x.upload.onprogress = (e) => { m.textContent = v.dataset.busy.replace('{0}', Math.floor(e.loaded / e.total * 100)); };
  x.onloadend = () => { if (x.status === 200) return location.reload(); let t = ''; try { t = JSON.parse(x.responseText).error; } catch { /* sin respuesta */ } m.className = 'err'; m.textContent = t || '×'; v.disabled = false; v.value = ''; };
  x.open('POST', v.dataset.to); x.setRequestHeader('content-type', /^video\//.test(file.type) ? file.type : 'video/mp4'); x.setRequestHeader('x-lang', lang); x.send(file);
};
