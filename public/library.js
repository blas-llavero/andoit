// Modelos hechos con sólidos y materiales. Los usan la biblioteca propia (CC0) y los diseños que genera la IA.
// Unidades: centímetros. Y hacia arriba, el objeto se apoya en Y=0 y mira a +Z.
import { Builder, mat, v3, MATS } from './engine.js';

const TINT = { wood: 0xc99a62, concrete: 0xa7a8a4, metal: 0xb9c0c6, plastic: 0xe9ebe8, glass: 0x9fd0de, brick: 0xb4583c, insulation: 0xe6c558, plaster: 0xeeebe3, rooftile: 0xb5553a, rubber: 0x2a2d30, fabric: 0x6d8795, grass: 0x6e9a45, soil: 0x7a5a40, stone: 0x9a958a, cardboard: 0xc4a173, water: 0x4fa3c7, light: 0xffe9b0, ceramic: 0xf4f5f3, foliage: 0x4f8a3f };

// Convierte una lista de sólidos en geometría. Devuelve también el tamaño real en cm.
export function build(solids) {
  const b = new Builder(), rad = Math.PI / 180;
  // Tamaño aproximado: hace falta antes para que las texturas tengan una escala legible.
  let M = 0; for (const s of solids) for (let a = 0; a < 3; a++) M = Math.max(M, 2 * Math.abs(s.pos[a] * (a === 1 ? .5 : 1)) + s.size[a], Math.abs(s.step[a] * (s.copies - 1)));
  let seed = 0;
  for (const s of solids) {
    const [w, h, d] = s.size, t = new Builder(), color = s.color ? parseInt(s.color.slice(1), 16) : TINT[s.material];
    if (s.shape === 'box') t.box(w, h, d, 0, 0, 0, color, Math.min(Math.min(w, h, d) * .12, M * .008), 1);
    else if (s.shape === 'cylinder') t.cyl(.5, 1, 0, 0, 0, color, 'y', .5, 24);
    else if (s.shape === 'cone') t.cyl(.5, 1, 0, 0, 0, color, 'y', 0, 24);
    else if (s.shape === 'sphere') t.sph(.5, 0, 0, 0, color, 1, 20, 12);
    else if (s.shape === 'torus') { const r = Math.min(h, Math.min(w, d) * .45) / 2; t.torus(Math.max(.01, Math.min(w, d) / 2 - r), r, 0, 0, 0, color, 'y', 1, 0, 28, 10); }
    else if (s.shape === 'tube') t.pipe(.5, .4, 1, color, 24);
    else t.prism(s.shape, color);
    const unit = !['box', 'torus'].includes(s.shape), S = unit ? [w, h, d] : [1, 1, 1];
    const R = mat.mul(mat.mul(mat.axis([0, 0, 1], s.rot[2] * rad), mat.axis([0, 1, 0], s.rot[1] * rad)), mat.axis([1, 0, 0], s.rot[0] * rad));
    // La veta sigue el lado más largo.
    const ax = [0, 1, 2].sort((p, q) => s.size[q] - s.size[p]), cell = { brick: Math.max(7, M / 40), rooftile: Math.max(22, M / 34) }[s.material] || M;
    for (let k = 0; k < s.copies; k++) {
      const at = v3.add(s.pos, v3.mul(s.step, k)), base = b.v.length / 9; seed += .37;
      for (let q = 0; q < t.v.length; q += 9) {
        const p = [t.v[q] * S[0], t.v[q + 1] * S[1], t.v[q + 2] * S[2]], n = v3.norm([t.v[q + 3] / S[0], t.v[q + 4] / S[1], t.v[q + 5] / S[2]]);
        b.v.push(...v3.add(mat.dir(R, p), at), ...mat.dir(R, n), t.v[q + 6], t.v[q + 7], t.v[q + 8]);
        if (cell !== M) b.m.push(p[0] / cell, p[1] / cell, p[2] / cell, MATS[s.material]);
        else b.m.push(p[ax[0]] / cell + seed % 7, p[ax[1]] / cell + seed % 3, p[ax[2]] / cell, MATS[s.material]);
      }
      for (const x of t.i) b.i.push(x + base);
    }
  }
  return b;
}
const S = (shape, material, color, pos, size, rot = [0, 0, 0], copies = 1, step = [0, 0, 0]) => ({ shape, material, color, pos, size, rot, copies, step });
const box = (m, c, p, s, n, st, r) => S('box', m, c, p, s, r, n, st), cyl = (m, c, p, s, n, st, r) => S('cylinder', m, c, p, s, r, n, st);
const X = [0, 0, 90], Z = [90, 0, 0];

export const LIB = {
  timber_frame: () => [box('wood', '', [0, 5, 0], [300, 10, 16]), box('wood', '', [0, 245, 0], [300, 10, 16]), box('wood', '', [0, 256, 0], [310, 12, 18]),
    box('wood', '', [-145, 125, 0], [10, 232, 15], 2, [290, 0, 0]), box('wood', '', [-95, 125, 0], [8, 232, 14], 2, [190, 0, 0]), box('wood', '', [-45, 185, 0], [8, 112, 14], 2, [90, 0, 0]),
    box('wood', '', [0, 132, 0], [190, 10, 14]), box('wood', '', [0, 66, 0], [8, 122, 14]), box('wood', '', [-120, 125, 0], [44, 8, 13], 2, [240, 0, 0]),
    box('wood', '', [0, 300, -90], [12, 12, 240], 1, [0, 0, 0]), box('wood', '', [-120, 278, -80], [8, 14, 190], 5, [60, 0, 0], [22, 0, 0])],
  timber_beam: () => [box('wood', '', [0, 10, -24], [240, 18, 20], 3, [0, 0, 24]), box('wood', '', [0, 30, -12], [240, 18, 20], 2, [0, 0, 24]), box('wood', '', [0, 50, 0], [240, 18, 20])],
  concrete: () => [box('concrete', '', [0, 30, 0], [150, 60, 100]), box('wood', '', [0, 9, -52], [160, 18, 4], 2, [0, 0, 104]), box('wood', '', [-77, 9, 0], [4, 18, 104], 2, [154, 0, 0]), S('sphere', 'concrete', '', [30, 60, 10], [70, 10, 50]),
    cyl('metal', '#8a5f48', [-55, 75, -35], [3, 90, 3], 5, [27, 0, 0]), cyl('metal', '#8a5f48', [-55, 75, 30], [3, 90, 3], 5, [27, 0, 0]), cyl('metal', '#8a5f48', [0, 95, -35], [2.6, 130, 2.6], 2, [0, 0, 65], X)],
  cement_sack: () => [box('cardboard', '#cbb79a', [0, 7, 0], [60, 14, 40]), box('cardboard', '#cbb79a', [2, 21, 1], [60, 14, 40]), box('cardboard', '#cbb79a', [-1, 35, -1], [60, 14, 40]), box('cardboard', '#5c7f73', [-1, 35, -1], [26, 14.6, 40.6]), box('cardboard', '#5c7f73', [2, 21, 1], [26, 14.4, 40.6]), box('cardboard', '#5c7f73', [0, 7, 0], [26, 14.4, 40.6])],
  rebar_mesh: () => [cyl('metal', '#9a7a66', [-105, 2, 0], [3, 140, 3], 15, [15, 0, 0], Z), cyl('metal', '#9a7a66', [0, 4.4, -60], [3, 220, 3], 9, [0, 0, 15], X)],
  steel_beam: () => [box('metal', '#8d969d', [0, 1.5, 0], [200, 3, 24]), box('metal', '#8d969d', [0, 15, 0], [200, 26, 2.4]), box('metal', '#8d969d', [0, 28.5, 0], [200, 3, 24])],
  sandwich_panel: () => [box('insulation', '#f0e2a8', [0, 6, 0], [200, 9, 100]), box('metal', '#a8483a', [0, 11, 0], [204, 1.4, 102]), box('metal', '#e9ebe8', [0, 1, 0], [204, 1.4, 102]), box('metal', '#a8483a', [0, 13.5, -45], [204, 5, 7], 4, [0, 0, 30])],
  insulation_roll: () => [cyl('insulation', '', [0, 25, -20], [50, 120, 50], 1, [0, 0, 0], X), S('torus', 'insulation', '#b9973a', [60.5, 25, -20], [40, 2, 40], X), S('torus', 'insulation', '#b9973a', [60.5, 25, -20], [22, 2, 22], X), box('insulation', '', [0, 5, 40], [120, 10, 110])],
  plasterboard: () => [box('plaster', '#d9d6cd', [0, 1.5, 0], [120, 2.4, 200], 5, [0, 2.7, 0]), box('cardboard', '#8fa7b0', [-60, 7, 0], [1, 13, 200], 2, [120, 0, 0]), box('plaster', '#f3f1ea', [20, 75, -60], [120, 2.4, 160], 1, [0, 0, 0], [68, 0, 0])],
  window: () => [box('plastic', '#f6f7f5', [-57, 60, 0], [8, 120, 9], 2, [114, 0, 0]), box('plastic', '#f6f7f5', [0, 4, 0], [120, 8, 9], 2, [0, 112, 0]), box('plastic', '#f6f7f5', [0, 60, 1], [11, 108, 9]),
    box('plastic', '#e4e7e4', [-49, 60, 2], [7, 104, 8], 2, [46, 0, 0]), box('plastic', '#e4e7e4', [3.5, 60, 2], [7, 104, 8], 2, [46, 0, 0]), box('plastic', '#e4e7e4', [-26.5, 11, 2], [50, 7, 8], 2, [53, 0, 0]), box('plastic', '#e4e7e4', [-26.5, 109, 2], [50, 7, 8], 2, [53, 0, 0]),
    box('glass', '', [-26, 60, 1], [41, 92, 2], 2, [52.5, 0, 0]), box('metal', '', [-4, 60, 8], [2.4, 14, 3]), box('plastic', '#f6f7f5', [0, -1.5, 6], [130, 4, 16])],
  door: () => [box('wood', '#8a6240', [-49, 105, 0], [8, 210, 14], 2, [98, 0, 0]), box('wood', '#8a6240', [0, 211, 0], [106, 8, 14]), box('wood', '#a5713f', [0, 104, 0], [90, 206, 6]), box('wood', '#8f5f34', [-21, 50, 2.6], [32, 70, 3], 2, [42, 0, 0]), box('wood', '#8f5f34', [-21, 145, 2.6], [32, 90, 3], 2, [42, 0, 0]), box('metal', '', [36, 102, 4], [5, 20, 2]), cyl('metal', '', [31, 106, 8], [2.4, 14, 2.4], 1, [0, 0, 0], X), box('metal', '#8d969d', [0, 1, 1], [92, 2, 12])],
  bricks: () => [box('ceramic', '#b4583c', [-26, 3, -7], [24, 6, 12], 3, [26, 0, 0]), box('ceramic', '#ad5237', [-26, 3, 7], [24, 6, 12], 3, [26, 0, 0]), box('ceramic', '#bb5f42', [-13, 9.4, -7], [24, 6, 12], 2, [26, 0, 0]), box('ceramic', '#b4583c', [-13, 9.4, 7], [24, 6, 12], 2, [26, 0, 0]), box('ceramic', '#ad5237', [0, 15.8, 0], [24, 6, 12])],
  roof_tiles: () => [0, 1, 2].flatMap((r) => [S('tube', 'ceramic', ['#b5553a', '#a94c33', '#bd6043'][r], [-36, 8 + r * 5, 28 - r * 28], [20, 36, 14], [82, 0, 0], 5, [18, 0, 0])]).concat(box('wood', '', [0, 5, 0], [96, 3, 92], 1, [0, 0, 0], [10, 0, 0])),
  ceramic_tiles: () => [0, 1, 2].map((r) => box('ceramic', r % 2 ? '#dfe5e4' : '#f4f5f3', [-31, 1, -31 + r * 31], [30, 2, 30], 3, [31, 0, 0])).concat(box('concrete', '', [0, -1, 0], [94, 2, 94]), box('ceramic', '#9fb9b7', [0, 1.1, 0], [30, 2, 30]), box('ceramic', '#f4f5f3', [34, 8, 40], [30, 2, 30], 3, [0, 2.4, 1], [0, 20, 0])),
  paint_bucket: () => [cyl('plastic', '#f4f5f3', [0, 15, 0], [28, 30, 28]), cyl('plastic', '#dfe3e0', [0, 30, 0], [30, 2.4, 30]), cyl('plastic', '#2f7f86', [0, 14, 0], [28.4, 14, 28.4]), S('torus', 'metal', '', [0, 24, 0], [32, 1, 32], [70, 0, 0])],
  electrical_kit: () => [box('plastic', '#f4f5f3', [-28, 32, -10], [44, 56, 12]), box('plastic', '#3a4046', [-28, 32, -3.5], [36, 18, 1.6]), box('plastic', '#f4f5f3', [-42, 32, -1.6], [4.6, 15, 4], 7, [4.7, 0, 0]), box('light', '#e8542f', [-42, 34, 1], [2, 5, 2], 7, [4.7, 0, 0]),
    S('torus', 'plastic', '#2563a8', [24, 3, 10], [40, 6, 40]), S('torus', 'plastic', '#2563a8', [24, 8.6, 10], [40, 6, 40]), S('torus', 'plastic', '#7a4a2a', [24, 14.2, 10], [40, 6, 40]), S('torus', 'plastic', '#5f9e3a', [24, 19.8, 10], [40, 6, 40]),
    box('plastic', '#fbfcfa', [24, 44, -10], [17, 17, 3]), cyl('plastic', '#e2e5e2', [24, 44, -8.4], [11, 2, 11], 1, [0, 0, 0], Z), cyl('plastic', '#2a2d30', [21.6, 44, -7.2], [1.6, 1, 1.6], 2, [4.8, 0, 0], Z), S('tube', 'plastic', '#6b7278', [-28, 3, 14], [5, 44, 5], X)],
  plumbing_kit: () => [cyl('metal', '#c27a45', [0, 4, -16], [5, 110, 5], 3, [0, 0, 7], X), S('tube', 'plastic', '#8d969d', [0, 7, 14], [14, 100, 14], X), S('tube', 'plastic', '#8d969d', [57, 15, 14], [15, 30, 15]), S('sphere', 'plastic', '#8d969d', [57, 7, 14], [16, 16, 16]), cyl('metal', '#d9a63a', [-30, 6, 32], [9, 22, 9], 1, [0, 0, 0], X), cyl('metal', '#d9a63a', [-30, 12, 32], [4, 9, 4]), box('metal', '#c93a34', [-24, 17, 32], [20, 2, 4]), S('torus', 'plastic', '#2563a8', [10, 4, 40], [30, 5, 30]), S('torus', 'plastic', '#c93a34', [10, 8.5, 40], [30, 5, 30])],
  water_heater: () => [cyl('metal', '#f2f4f2', [0, 78, 0], [58, 130, 58]), cyl('metal', '#5d666d', [0, 160, 0], [59, 36, 59]), box('metal', '#3a4046', [0, 150, 28.6], [34, 1.6, 3], 7, [0, 3.6, 0]), cyl('metal', '#f2f4f2', [0, 180, 0], [58, 4, 58]), S('tube', 'plastic', '#8d969d', [-14, 188, 0], [16, 16, 16], [0, 0, 0], 2, [28, 0, 0]),
    box('plastic', '#23272b', [0, 118, 28.8], [18, 11, 3]), box('light', '#7fd6e8', [0, 119, 30.6], [12, 5, .8]), cyl('metal', '#c27a45', [26, 40, 18], [4, 80, 4]), cyl('metal', '#c27a45', [-26, 60, 18], [4, 120, 4]), cyl('rubber', '', [-18, 6, 14], [7, 12, 7], 2, [36, 0, 0]), cyl('rubber', '', [0, 6, -20], [7, 12, 7])],
  heat_pump: () => [box('metal', '#eef0ee', [0, 41, 0], [92, 74, 34]), cyl('rubber', '#3a4046', [-14, 41, 17], [60, 3, 60], 1, [0, 0, 0], Z), box('plastic', '#5d666d', [-14, 41, 18.6], [54, 13, 1.4], 4, [0, 0, 0], [0, 0, 45]), box('plastic', '#5d666d', [-14, 41, 18.6], [54, 11, 1.4], 1, [0, 0, 0], [0, 0, -45]), S('torus', 'metal', '#d5dad6', [-14, 41, 20], [64, 2, 64], Z), S('torus', 'metal', '#d5dad6', [-14, 41, 20], [46, 1.4, 46], Z), S('torus', 'metal', '#d5dad6', [-14, 41, 20], [28, 1.4, 28], Z), cyl('metal', '#5d666d', [-14, 41, 20.4], [13, 2, 13], 1, [0, 0, 0], Z), box('metal', '#d5dad6', [33, 56, 17], [18, 1.6, 2], 8, [0, -4, 0]), cyl('metal', '#c27a45', [48, 18, -6], [3, 10, 3], 2, [0, 8, 0], X), box('rubber', '', [-30, 2, 0], [8, 5, 36], 2, [60, 0, 0])],
  // Proyectos de ejemplo ya terminados
  demo_drone: () => [box('rubber', '#2a2f33', [0, 7, 0], [7, .6, 14]), box('rubber', '#2a2f33', [0, 10.4, 0], [7, .5, 13]), box('rubber', '#2a2f33', [0, 7, 0], [31, .8, 2.6], 1, [0, 0, 0], [0, 45, 0]), box('rubber', '#2a2f33', [0, 7, 0], [31, .8, 2.6], 1, [0, 0, 0], [0, -45, 0]), cyl('metal', '#e8542f', [-2.6, 8.7, 5], [.7, 3.2, .7], 2, [5.2, 0, 0]), cyl('metal', '#e8542f', [-2.6, 8.7, -5], [.7, 3.2, .7], 2, [5.2, 0, 0]),
    box('plastic', '#0e6b53', [0, 8, -1], [4, .4, 4], 2, [0, .9, 0]), box('plastic', '#1f5fa8', [0, 12.3, -.5], [3.6, 3.2, 8]), box('fabric', '#e8542f', [0, 12.5, -.5], [3.9, 3.4, 1.8]), box('plastic', '#23272b', [0, 9, 6.4], [2.4, 2.4, 2]), cyl('glass', '#35506e', [0, 9, 7.6], [1.6, 1, 1.6], 1, [0, 0, 0], Z), cyl('rubber', '', [0, 11, -8], [.5, 8, .5], 1, [0, 0, 0], [-25, 0, 0]),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, c], k) => [cyl('metal', '#b9c0c6', [a * 10.2, 8.6, c * 10.2], [2.8, 2.4, 2.8]), cyl('metal', '#e8542f', [a * 10.2, 10, c * 10.2], [1.4, 1, 1.4]), ...[0, 60, 120].map((g) => box('plastic', c > 0 ? '#e8542f' : '#d5dad6', [a * 10.2, 10.1, c * 10.2], [12.7, .25, 1.4], 1, [0, 0, 0], [8, g + k * 20, 0])), cyl('rubber', '', [a * 10.2, 3.6, c * 10.2], [1.2, 7, 1.2])])],
  demo_robot: () => [box('plastic', '#9fb4bd', [0, 5, 0], [15, .5, 22]), box('plastic', '#9fb4bd', [0, 11, -1], [15, .5, 19]), cyl('metal', '#d9a63a', [-6, 8, 7], [.7, 6, .7], 2, [12, 0, 0]), cyl('metal', '#d9a63a', [-6, 8, -9], [.7, 6, .7], 2, [12, 0, 0]), cyl('rubber', '', [-9.4, 3.6, -4], [7.2, 2.8, 7.2], 2, [18.8, 0, 0], X), cyl('plastic', '#f0b92e', [-9.6, 3.6, -4], [4.6, 3, 4.6], 2, [19.2, 0, 0], X), box('plastic', '#f0b92e', [-5.6, 3.6, -2], [2.2, 2.4, 7], 2, [11.2, 0, 0]), S('sphere', 'metal', '', [0, 1.6, 8.4], [3.2, 3.2, 3.2]), box('metal', '', [0, 3.6, 8.4], [4, 2, 4]),
    box('plastic', '#0e6b53', [0, 12.4, -3], [6, .4, 7.4]), box('metal', '', [-1.6, 13.2, -6.6], [1.5, 1.2, 1.8]), box('rubber', '#23272b', [.6, 13, -2.6], [1.2, .6, 3.6]), box('rubber', '#23272b', [-2.7, 13, -3], [.5, .9, 6], 2, [5.4, 0, 0]), box('plastic', '#a83228', [0, 6, -3], [4.6, 2, 4.6]), cyl('plastic', '#2f9e6b', [-3.4, 6.4, 5], [1.9, 7, 1.9], 2, [2.2, 0, 0], X), box('plastic', '#2a66b5', [0, 12.6, 7.4], [2.4, 2.8, 1.4]), box('plastic', '#1d5c9c', [0, 16, 8], [5.4, 2.6, .4]), cyl('metal', '', [-1.4, 16, 8.8], [2, 1.6, 2], 2, [2.8, 0, 0], Z), cyl('rubber', '', [-1.4, 16, 9.5], [1.5, .4, 1.5], 2, [2.8, 0, 0], Z), box('light', '#e8542f', [-5.5, 11.8, 7.6], [1, 1, 1], 2, [11, 0, 0])],
  demo_garden: () => [box('wood', '#a9835a', [0, 1, 0], [90, 2, 42]), ...[-24, 6].flatMap((x, k) => [cyl('ceramic', '#a95636', [x, 10, 2], [20, 17, 20]), cyl('ceramic', '#b5603f', [x, 20, 2], [26, 5, 26]), cyl('soil', '', [x, 22, 2], [23, 1.6, 23]), cyl('foliage', '#4f7a37', [x, 34, 2], [1.6, 24, 1.6]), ...[0, 72, 144, 216, 288].map((g, i) => S('sphere', 'foliage', i % 2 ? '#5c9a45' : '#4f8a3f', [x + Math.cos(g / 57.3) * 7, 33 + i * 3 + k * 2, 2 + Math.sin(g / 57.3) * 7], [16, 3, 7], [0, -g, 24])), S('sphere', 'light', ['#d95d4e', '#f0b92e'][k], [x, 47 + k * 2, 2], [6, 6, 6]), box('plastic', '#1d5c9c', [x + 6, 26, 8], [2.3, 10, .6]), cyl('plastic', '#dfe9ea', [x - 5, 24, 8], [1, 8, 1])]),
    cyl('plastic', '#8fc6d8', [34, 16, 0], [20, 28, 20]), cyl('plastic', '#2563a8', [34, 31.5, 0], [10, 4, 10]), cyl('plastic', '#dfe9ea', [5, 28, 10], [1.1, 58, 1.1], 1, [0, 0, 0], X), cyl('plastic', '#dfe9ea', [34, 30, 6], [1.1, 9, 1.1], 1, [0, 0, 0], Z), box('plastic', '#f4f5f3', [-9, 6, 19], [16, 8, 5]), box('light', '#7fd6e8', [-9, 7, 21.8], [8, 3, .8]), cyl('rubber', '#2a2d30', [12, 3, 18], [.9, 26, .9], 1, [0, 0, 0], X)],
  demo_lamp: () => [box('wood', '', [0, 1.6, 0], [22, 3.2, 18]), box('wood', '', [-7, 21, 0], [3, 38, 4]), box('wood', '', [2, 40, 0], [24, 3, 4]), box('wood', '', [-2, 34, 0], [16, 2.2, 3], 1, [0, 0, 0], [0, 0, 42]), cyl('rubber', '#23272b', [11, 35.6, 0], [.7, 7, .7]), S('cone', 'metal', '#c8401d', [11, 29, 0], [17, 11, 17]), cyl('metal', '#d9a63a', [11, 34, 0], [4.4, 4, 4.4]), S('sphere', 'light', '', [11, 25, 0], [7.4, 8, 7.4]), cyl('plastic', '#23272b', [5, 3.8, 5], [4, 1.6, 4]), cyl('metal', '', [5, 4.9, 5], [2.4, 1, 2.4]), cyl('metal', '#d9a63a', [-7, 40, 2.4], [1.2, .8, 1.2], 1, [0, 0, 0], Z), S('torus', 'rubber', '#23272b', [-18, .6, -3], [15, 1, 15])]
};
// Muestra de material: lo mínimo que se enseña si una pieza no tiene modelo.
export function sample(material, size) {
  const m = Math.max(...size), [w, h, d] = size.map((v) => Math.max(v, m * .1) / 10);
  if (['wood', 'plaster', 'cardboard', 'metal'].includes(material)) return [0, 1, 2].map((k) => box(material, '', [k * w * .03, h * (k + .5) / 3, -k * d * .03], [w, h * .31, d]));
  return [box(material, '', [0, h / 2, 0], [w, h, d])];
}
