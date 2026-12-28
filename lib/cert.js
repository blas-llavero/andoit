// Certificado autofirmado sin dependencias: WebXR exige HTTPS cuando no se abre en localhost.
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
const der = (tag, ...parts) => {
  const b = Buffer.concat(parts), n = b.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return Buffer.concat([Buffer.from([tag, ...len]), b]);
};
const seq = (...p) => der(0x30, ...p);
const oid = (hex) => der(0x06, Buffer.from(hex, 'hex'));
const time = (d) => der(0x17, Buffer.from(d.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'));
export function selfSigned(ips) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const alg = seq(oid('2a8648ce3d040302'));
  const name = seq(der(0x31, seq(oid('550403'), der(0x0c, Buffer.from('Andoit local')))));
  const san = seq(der(0x82, Buffer.from('localhost')), ...ips.map((ip) => der(0x87, Buffer.from(ip.split('.').map(Number)))));
  const now = Date.now();
  const tbs = seq(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.concat([Buffer.from([1]), randomBytes(12)])), alg, name,
    seq(time(new Date(now - 864e5)), time(new Date(now + 365 * 864e5))), name,
    publicKey.export({ type: 'spki', format: 'der' }),
    der(0xa3, seq(seq(oid('551d11'), der(0x04, san))))
  );
  const cert = seq(tbs, alg, der(0x03, Buffer.from([0]), sign('sha256', tbs, privateKey)));
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    cert: `-----BEGIN CERTIFICATE-----\n${cert.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`
  };
}
