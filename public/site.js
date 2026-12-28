// Páginas públicas: formularios, importes rápidos y subida del vídeo.
const lang = document.documentElement.lang;
for (const b of document.querySelectorAll('[data-amount]')) b.onclick = () => { document.getElementById('amount').value = b.dataset.amount; };
for (const f of document.querySelectorAll('form[data-json]')) f.onsubmit = async (e) => {
  e.preventDefault(); if (f.dataset.sure && !confirm(f.dataset.sure)) return;
  const data = Object.fromEntries(new FormData(f)); if (e.submitter?.name) data[e.submitter.name] = e.submitter.value;
  let m = f.querySelector('[role=status]'); if (!m) { m = document.createElement('p'); m.setAttribute('role', 'status'); m.className = 'err'; f.append(m); }
  const bs = [...f.querySelectorAll('button')]; m.textContent = ''; bs.forEach((b) => { b.disabled = true; });
  try {
    const r = await fetch(f.getAttribute('action'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-lang': lang }, body: JSON.stringify(data) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status);
    if (data.want) location.href = f.dataset.next ? f.dataset.next + '?lang=' + lang : data.want; else location.reload();
  } catch (x) { m.textContent = x.message; bs.forEach((b) => { b.disabled = false; }); }
};
const v = document.getElementById('video');
if (v) v.onchange = () => {
  const file = v.files[0], m = document.getElementById('videomsg'), x = new XMLHttpRequest(); if (!file) return; v.disabled = true; m.className = '';
  x.upload.onprogress = (e) => { m.textContent = v.dataset.busy.replace('{0}', Math.floor(e.loaded / e.total * 100)); };
  x.onloadend = () => { if (x.status === 200) return location.reload(); let t = ''; try { t = JSON.parse(x.responseText).error; } catch { /* sin respuesta */ } m.className = 'err'; m.textContent = t || '×'; v.disabled = false; v.value = ''; };
  x.open('POST', v.dataset.to); x.setRequestHeader('content-type', /^video\//.test(file.type) ? file.type : 'video/mp4'); x.setRequestHeader('x-lang', lang); x.send(file);
};
