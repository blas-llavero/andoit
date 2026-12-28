// Biblioteca propia de piezas (licencia CC0). Se usa cuando no hay un modelo libre que encaje.
import { Builder } from './engine.js';
import { LIB, build, sample } from './library.js';
const BLACK = 0x23272b, DARK = 0x3a4046, STEEL = 0xb9c0c6, GOLD = 0xd9a63a, COPPER = 0xc27a45, WHITE = 0xeef0ee, PCB = 0x0e6b53, BLUE = 0x1f5fa8, RED = 0xc93a34, WOOD = 0xc99a62, YEL = 0xf0b92e;
const pcb = (b, w, d, color = PCB) => {
  b.box(w, .05, d, 0, 0, 0, color, .012);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.cyl(.035, .056, x * (w / 2 - .07), 0, z * (d / 2 - .07), GOLD);
  return b;
};
const pins = (b, n, x, z, y = .08) => { b.box(n * .055, .1, .06, x, y, z, BLACK, .008); for (let k = 0; k < n; k++) b.box(.014, .09, .014, x + (k - (n - 1) / 2) * .055, y + .06, z, GOLD, .002); return b; };
const ratio = ([w, h, d], min = .02) => { const m = Math.max(w, h, d); return [w, h, d].map((v) => Math.max(min, v / m)); };
const P = {
  board(b, s) {
    const [w, , d] = ratio(s, .45); pcb(b, w, d);
    b.box(.24, .06, .24, .04, .055, .02, BLACK, .01).box(.13, .1, .15, -w / 2 + .05, .07, -d * .2, STEEL, .015);
    b.box(.1, .05, .1, .26, .05, -d * .22, DARK, .01).cyl(.045, .11, -.18, .08, d * .22, STEEL).cyl(.045, .11, -.06, .08, d * .22, STEEL);
    pins(b, 8, .1, d / 2 - .06); pins(b, 8, .1, -d / 2 + .06);
    b.box(.04, .03, .02, .3, .04, d * .1, RED, .004).box(.04, .03, .02, .3, .04, d * .17, 0x55c46a, .004);
  },
  breadboard(b) {
    b.box(1, .1, .62, 0, 0, 0, WHITE, .02).box(.98, .02, .03, 0, .045, 0, 0xc9ccc9, .004);
    for (let r = 0; r < 10; r++) for (let k = 0; k < 24; k++) b.box(.014, .006, .014, (k - 11.5) * .039, .051, (r < 5 ? -.05 - r * .036 : .05 + (r - 5) * .036), BLACK, .001);
    for (const z of [-.27, .27]) b.box(.95, .004, .008, 0, .051, z, RED, .001).box(.95, .004, .008, 0, .051, z * .9, BLUE, .001);
  },
  motor(b) {
    b.cyl(.3, .5, 0, 0, 0, STEEL).cyl(.302, .1, 0, -.1, 0, DARK).cyl(.27, .06, 0, .28, 0, BLACK).cyl(.1, .05, 0, .33, 0, STEEL).cyl(.035, .3, 0, .46, 0, 0xdfe3e6);
    for (let k = 0; k < 3; k++) b.wire([[(k - 1) * .06, -.24, .25], [(k - 1) * .07, -.32, .4], [(k - 1) * .1, -.3, .58]], .018, [RED, BLACK, YEL][k]);
  },
  servo(b) {
    b.box(.72, .5, .32, 0, 0, 0, 0x2a66b5, .03).box(1, .05, .32, 0, .12, 0, 0x2a66b5, .015).cyl(.15, .12, .18, .3, 0, 0x2a66b5).cyl(.055, .1, .18, .4, 0, WHITE);
    b.box(.62, .045, .11, .18, .45, 0, WHITE, .02).cyl(.05, .05, .4, .125, .0, STEEL);
    for (let k = 0; k < 3; k++) b.wire([[-.34, -.18, (k - 1) * .04], [-.55, -.24, (k - 1) * .05], [-.7, -.14, (k - 1) * .05]], .018, [0x7a4a2a, RED, 0xe98a2c][k]);
  },
  battery(b) {
    b.box(1, .42, .46, 0, 0, 0, BLUE, .05).box(.5, .425, .465, -.05, 0, 0, YEL, .05).box(.12, .43, .47, .43, 0, 0, BLACK, .05);
    b.wire([[.48, .08, .08], [.68, .14, .1], [.82, .02, .08]], .03, RED).wire([[.48, .08, -.06], [.68, .12, -.06], [.82, 0, -.04]], .03, BLACK).box(.16, .11, .2, .9, .0, .02, YEL, .02);
  },
  cell(b) { b.cyl(.16, .86, 0, 0, 0, 0x2f9e6b).cyl(.162, .22, 0, .2, 0, WHITE).cyl(.155, .03, 0, -.44, 0, STEEL).cyl(.155, .02, 0, .44, 0, STEEL).cyl(.07, .05, 0, .47, 0, 0xdfe3e6); },
  led(b) { b.cyl(.2, .3, 0, 0, 0, 0xff5a4a).sph(.2, 0, .15, 0, 0xff5a4a).cyl(.24, .05, 0, -.16, 0, 0xe04238).box(.025, .6, .025, -.07, -.48, 0, STEEL, .004).box(.025, .48, .025, .07, -.42, 0, STEEL, .004); },
  bulb(b) {
    b.sph(.32, 0, .22, 0, 0xfff1c4, 1.05).cyl(.16, .2, 0, -.13, 0, 0xfff1c4, 'y', .26).cyl(.17, .08, 0, -.26, 0, WHITE);
    for (let k = 0; k < 5; k++) b.torus(.135, .024, 0, -.32 - k * .045, 0, GOLD); b.cyl(.13, .24, 0, -.41, 0, GOLD).cyl(.06, .05, 0, -.55, 0, BLACK);
  },
  sensor(b) {
    pcb(b, 1, .46, 0x1d5c9c);
    for (const x of [-.27, .27]) b.cyl(.18, .26, x, .15, 0, STEEL).cyl(.145, .02, x, .28, 0, DARK).torus(.165, .02, x, .28, 0, STEEL);
    b.box(.14, .04, .1, 0, .045, -.12, BLACK, .008); pins(b, 4, 0, .19, .05);
  },
  display(b) { b.box(1, .66, .07, 0, 0, 0, PCB, .015).box(.94, .5, .1, 0, 0, .05, BLACK, .02).box(.84, .4, .02, 0, 0, .1, 0x10324c, .006); for (let k = 0; k < 4; k++) b.box([.5, .64, .36, .56][k], .035, .012, -.4 + [.5, .64, .36, .56][k] / 2, .13 - k * .09, .11, k ? 0x7fd6e8 : YEL, .004); },
  wheel(b) {
    b.torus(.38, .12, 0, 0, 0, BLACK, 'z').cyl(.3, .16, 0, 0, 0, YEL, 'z').cyl(.09, .24, 0, 0, 0, DARK, 'z');
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.cyl(.055, .18, Math.cos(a) * .19, Math.sin(a) * .19, 0, DARK, 'z'); }
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; b.box(.035, .035, .2, Math.cos(a) * .492, Math.sin(a) * .492, 0, DARK, .01); }
  },
  propeller(b) {
    b.cyl(.07, .1, 0, 0, 0, DARK).cyl(.03, .12, 0, 0, 0, STEEL);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (const f of [1, -1]) b.grid(12, 6, (u, v) => { const r = .05 + u * .45, w = (.05 + .1 * Math.sin(Math.min(1, u * 1.15 + .1) * Math.PI)) * (v - .5) * (u > .93 ? .5 : 1), y = w * (.55 - u * .35) + f * .008; const l = w + .03 * Math.sin(u * 3); return [[c * r - s * l, y, s * r + c * l], [0, f, 0]]; }, 0xe8542f); }
  },
  screw(b) {
    b.cyl(.2, .16, 0, .42, 0, STEEL).cyl(.1, .01, 0, .502, 0, BLACK, 'y', .1, 6).cyl(.095, .84, 0, -.06, 0, STEEL);
    for (let k = 0; k < 13; k++) b.torus(.1, .018, 0, -.44 + k * .055, 0, 0x9aa2a9);
    b.cyl(.2, .1, .42, -.4, 0, STEEL, 'y', .2, 6).cyl(.1, .104, .42, -.4, 0, BLACK);
  },
  cable(b) {
    [RED, BLACK, YEL, BLUE].forEach((c, k) => { const o = k * .05; b.torus(.32 - o * .4, .022, 0, o - .07, 0, c, 'y', .92, .04); b.wire([[.3 - o * .4, o - .07, -.08], [.42, o - .06, -.2], [.56, o - .07, -.18 + o]], .022, c).box(.11, .04, .04, .61, o - .07, -.17 + o, BLACK, .008); });
  },
  metal_plate(b, s) { const [w, h, d] = ratio(s, .035); b.box(w, h, d, 0, 0, 0, 0x9fb4bd, .01); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.cyl(.022, h * 1.03, x * (w / 2 - .06), 0, z * (d / 2 - .06), BLACK, 'y'); },
  wood(b, s) { const [w, h, d] = ratio(s, .05); b.box(w, h, d, 0, 0, 0, WOOD, .008); const long = w >= d; for (let k = 0; k < 6; k++) { const o = (k - 2.5) / 6; for (const f of [1, -1]) long ? b.box(w * .985, .003, .006, 0, f * h / 2, o * d, 0xa97844, .001) : b.box(.006, .003, d * .985, o * w, f * h / 2, 0, 0xa97844, .001); } },
  tube(b, s) {
    const [w, h, d] = ratio(s, .04), a = w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z', r = Math.max(.03, [w, h, d].sort()[1] / 2);
    const turn = (p) => a === 'y' ? p : a === 'x' ? [p[1], -p[0], p[2]] : [p[0], -p[2], p[1]];
    for (const [k, f] of [[1, 1], [.78, -1]]) b.grid(28, 1, (u, v) => { const t = u * Math.PI * 2; return [turn([Math.cos(t) * r * k, v - .5, Math.sin(t) * r * k]), turn([Math.cos(t) * f, 0, Math.sin(t) * f])]; }, STEEL);
    for (const y of [-.5, .5]) b.grid(28, 1, (u, v) => { const t = u * Math.PI * 2, k = r * (v ? 1 : .78); return [turn([Math.cos(t) * k, y, Math.sin(t) * k]), turn([0, y, 0])]; }, 0xd4d9dd);
  },
  pump(b) { b.cyl(.28, .5, -.08, 0, 0, WHITE, 'x').cyl(.285, .1, -.3, 0, 0, BLUE, 'x').cyl(.24, .2, .26, 0, 0, BLUE, 'x').cyl(.07, .28, .26, .32, 0, BLUE).cyl(.07, .22, .46, 0, 0, BLUE, 'x').wire([[-.35, .05, .04], [-.52, .15, .1], [-.66, .05, .16]], .02, RED).wire([[-.35, .05, -.04], [-.52, .12, -.05], [-.66, .02, .02]], .02, BLACK); },
  camera(b) { b.box(.8, .62, .34, 0, 0, -.1, BLACK, .06).cyl(.25, .26, .04, 0, .18, DARK, 'z').cyl(.2, .03, .04, 0, .32, STEEL, 'z').sph(.15, .04, 0, .26, 0x1c3a63).box(.08, .08, .03, -.3, .2, .08, RED, .02); },
  device_box(b, s) { const [w, h, d] = ratio(s, .12); b.box(w, h, d, 0, 0, 0, 0x5d6d78, .035).box(w * .7, h * .5, .012, 0, 0, d / 2, WHITE, .005).box(w * .35, h * .06, .014, -w * .14, h * .12, d / 2 + .002, 0xe8542f, .003); },
  speaker(b) { b.box(.8, .8, .16, 0, 0, -.12, DARK, .05).torus(.33, .045, 0, 0, 0, BLACK, 'z').cyl(.3, .1, 0, 0, -.03, 0x565e66, 'z', .16).sph(.12, 0, 0, .02, STEEL); },
  button(b) { b.cyl(.36, .12, 0, .06, 0, STEEL).cyl(.25, .16, 0, .16, 0, RED).cyl(.29, .34, 0, -.17, 0, BLACK).cyl(.36, .08, 0, -.1, 0, DARK, 'y', .36, 6).box(.05, .18, .12, -.12, -.42, 0, GOLD, .006).box(.05, .18, .12, .12, -.42, 0, GOLD, .006); },
  gear(b) { b.cyl(.38, .14, 0, 0, 0, GOLD, 'z').cyl(.14, .24, 0, 0, 0, GOLD, 'z').cyl(.07, .245, 0, 0, 0, BLACK, 'z'); for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * Math.PI * 2; b.cyl(.055, .143, Math.cos(a) * .25, Math.sin(a) * .25, 0, BLACK, 'z'); }
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), t = new Builder().box(.15, .07, .14, .41, 0, 0, GOLD, .015), base = b.v.length / 9; for (let q = 0; q < t.v.length; q += 9) { const e = t.v; b.v.push(e[q] * c - e[q + 1] * s, e[q] * s + e[q + 1] * c, e[q + 2], e[q + 3] * c - e[q + 4] * s, e[q + 3] * s + e[q + 4] * c, e[q + 5], e[q + 6], e[q + 7], e[q + 8]); } for (let q = 0; q < t.v.length; q += 9) b.m.push(t.v[q], t.v[q + 1], t.v[q + 2], 3); b.i.push(...t.i.map((x) => x + base)); } },
  bearing(b) { b.torus(.4, .09, 0, 0, 0, STEEL, 'z').torus(.2, .07, 0, 0, 0, STEEL, 'z'); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; b.sph(.065, Math.cos(a) * .295, Math.sin(a) * .295, 0, 0xe6eaed); } },
  resistor(b) { b.cyl(.1, .4, 0, 0, 0, 0xd9bd8b, 'x').sph(.125, -.19, 0, 0, 0xd9bd8b).sph(.125, .19, 0, 0, 0xd9bd8b).cyl(.014, 1, 0, 0, 0, STEEL, 'x'); [[-.1, 0x7a4a2a], [-.03, BLACK], [.04, RED], [.13, GOLD]].forEach(([x, c]) => b.cyl(.103, .03, x, 0, 0, c, 'x')); },
  solar(b) { b.box(1, .04, .7, 0, 0, 0, STEEL, .012); for (let x = 0; x < 6; x++) for (let z = 0; z < 4; z++) b.box(.148, .012, .148, (x - 2.5) * .157, .02, (z - 1.5) * .158, 0x17386b, .004); },
  fan(b) { for (const s of [1, -1]) b.box(1, .09, .24, 0, s * .455, 0, BLACK, .03).box(.09, 1, .24, s * .455, 0, 0, BLACK, .03); b.torus(.45, .05, 0, 0, 0, BLACK, 'z').cyl(.14, .2, 0, 0, 0, DARK, 'z');
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; b.grid(8, 4, (u, v) => { const r = .13 + u * .28, t = a + (v - .5) * .62 + u * .3; return [[Math.cos(t) * r, Math.sin(t) * r, (v - .5) * .16], [-Math.sin(t) * .5, Math.cos(t) * .5, 1]]; }, 0x5a636b); } },
  antenna(b) { b.box(.4, .06, .28, 0, -.4, 0, PCB, .01).box(.16, .05, .14, 0, -.35, 0, STEEL, .01).cyl(.05, .14, .13, -.3, 0, GOLD).cyl(.04, .66, .13, .1, 0, BLACK, 'y', .028).sph(.03, .13, .43, 0, BLACK); },
  water_drum(b) { b.cyl(.36, .72, 0, -.08, 0, 0x8fc6d8).cyl(.36, .1, 0, .33, 0, 0x8fc6d8, 'y', .2).cyl(.17, .12, 0, .43, 0, BLUE); for (const y of [-.32, -.08, .16]) b.torus(.36, .014, 0, y, 0, 0x6fa9bc); },
  fabric(b) { [0xd95d4e, 0xe9dfc8, 0x3f7f86].forEach((c, k) => b.box(.92 - k * .05, .11, .66 - k * .04, 0, -.12 + k * .115, 0, c, .05)); },
  drone_frame(b) { for (const s of [1, -1]) b.wire([[-.42, 0, -.42 * s], [0, 0, 0], [.42, 0, .42 * s]], .045, BLACK); b.box(.34, .035, .46, 0, .06, 0, DARK, .012).box(.34, .035, .46, 0, -.05, 0, DARK, .012); for (const x of [1, -1]) for (const z of [1, -1]) b.cyl(.095, .07, x * .42, 0, z * .42, BLACK).cyl(.04, .075, x * .42, 0, z * .42, 0xe8542f).cyl(.018, .16, x * .13, .01, z * .18, 0xe8542f); },
  tool(b) { b.cyl(.1, .42, -.29, 0, 0, 0xe8542f, 'x').sph(.1, -.5, 0, 0, 0xe8542f).cyl(.07, .06, -.06, 0, 0, BLACK, 'x').cyl(.032, .46, .2, 0, 0, STEEL, 'x').box(.08, .018, .08, .45, 0, 0, STEEL, .004); }
};
const OLD = { plate: 'metal_plate', box: 'device_box', tank: 'water_drum' }; // proyectos guardados con versiones anteriores
export function part(c) {
  if (c.solids) return build(c.solids);
  const k = OLD[c.shape] || c.shape;
  if (LIB[k]) return build(LIB[k]());
  if (P[k]) { const b = new Builder(); P[k](b, c.size); return b; }
  return build(sample(c.material || 'plastic', c.size));
}
export const PART_NAMES = [...Object.keys(P), ...Object.keys(LIB)];
