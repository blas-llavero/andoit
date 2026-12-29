// Foto redonda, o las iniciales si no hay foto.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TONES = ['#0e6b53', '#a93315', '#1f5f86', '#7a4a86', '#8a5a00', '#3d5a57'];
export const avatar = (c, px) => c?.photo ? `<img class="av" src="${esc(c.photo)}" alt="" width="${px}" height="${px}">` : `<span class="av" aria-hidden="true" style="width:${px}px;height:${px}px;font-size:${Math.round(px * .42)}px;background:${TONES[parseInt((c?.pid || '0').slice(-2), 16) % 6 || 0]}">${esc([...(c?.name || '?')][0].toUpperCase())}</span>`;
