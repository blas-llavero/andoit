// Envío de correo por SMTP, sin dependencias. Solo se usa para avisar a quien ha aportado.
import net from 'node:net';
import tls from 'node:tls';
const env = process.env, b64 = (s) => Buffer.from(s).toString('base64');
export const mailOn = () => !!(env.SMTP_HOST && env.SMTP_FROM);
const ADDR = /^[^\s<>",;:@()\\]+@[^\s<>",;:@()\\]+$/;
export async function sendMail(to, subject, text) {
  const from = /<([^>]+)>\s*$/.exec(env.SMTP_FROM)?.[1] || env.SMTP_FROM.trim(), port = +env.SMTP_PORT || 465, host = env.SMTP_HOST, plain = env.SMTP_TLS === '0'; // sin cifrar: solo pruebas
  if (!ADDR.test(to) || !ADDR.test(from)) throw new Error('Dirección de correo no válida');
  let s = port === 465 && !plain ? tls.connect({ host, port, servername: host }) : net.connect({ host, port }), buf = '', wake = null, dead = null;
  const listen = () => { s.setEncoding('utf8'); s.setTimeout(20000, () => s.destroy(new Error('SMTP sin respuesta'))); s.on('data', (d) => { buf += d; wake?.(); }); s.on('error', (e) => { dead = e; wake?.(); }); s.on('close', () => { dead ||= new Error('SMTP cerrado'); wake?.(); }); };
  listen();
  const read = async (want) => { let m; while (!(m = /^(?:\d{3}-.*\r?\n)*(\d{3})(?: .*)?\r?\n/.exec(buf))) { if (dead) throw dead; await new Promise((ok) => { wake = ok; }); } buf = buf.slice(m[0].length); if (!want.includes(m[1][0])) throw new Error('SMTP ' + m[1]); return m[0]; };
  const cmd = (c, want = '2') => { s.write(c + '\r\n'); return read(want); };
  try {
    await read('2'); await cmd('EHLO andoit');
    if (port !== 465 && !plain) { await cmd('STARTTLS'); s.removeAllListeners(); buf = ''; s = tls.connect({ socket: s, servername: host }); listen(); await cmd('EHLO andoit'); }
    if (env.SMTP_USER) { await cmd('AUTH LOGIN', '3'); await cmd(b64(env.SMTP_USER), '3'); await cmd(b64(env.SMTP_PASS || '')); }
    await cmd(`MAIL FROM:<${from}>`); await cmd(`RCPT TO:<${to}>`); await cmd('DATA', '3');
    const subj = `=?utf-8?B?${b64(subject.replace(/\s+/g, ' ').slice(0, 40))}?=`;
    await cmd([`From: ${env.SMTP_FROM.replace(/[\r\n]/g, '')}`, `To: <${to}>`, `Subject: ${subj}`, `Date: ${new Date().toUTCString()}`, `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@${from.split('@')[1]}>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text).replace(/.{76}/g, '$&\r\n'), '.'].join('\r\n'));
    s.write('QUIT\r\n');
  } finally { s.on('error', () => {}); s.end(); }
}
