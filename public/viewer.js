// Maqueta 3D giratoria de las páginas públicas.
import { Engine, mat, v3 } from './engine.js';
import { build } from './library.js';
const c = document.getElementById('v');
try {
  const j = globalThis.andoit?.project || await (await fetch('/api/campaigns/' + c.dataset.id)).json(), eng = new Engine(c), gl = eng.gl, m = eng.fromBuilder(build(j.solids)); let spin = -.5, tilt = .28, hold = null, last = 0;
  c.onpointerdown = (e) => { hold = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }; c.onpointerup = c.onpointercancel = () => { hold = null; };
  c.onpointermove = (e) => { if (!hold) return; spin += (e.clientX - hold[0]) * .01; tilt = Math.max(-.1, Math.min(1.2, tilt + (e.clientY - hold[1]) * .006)); hold = [e.clientX, e.clientY]; };
  const draw = (t) => {
    requestAnimationFrame(draw); if (document.hidden) return; if (!hold) spin += Math.min(.05, (t - last) / 1000) * .35; last = t;
    const q = Math.min(2, devicePixelRatio), W = Math.round(c.clientWidth * q), H = Math.round(c.clientHeight * q); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const M = mat.mul(mat.mul(mat.trs([0, 0, -2.1 * Math.max(1, 1.25 / (W / H))], 0, tilt, 1 / m.max), mat.trs([0, 0, 0], spin)), mat.trs(v3.mul(m.center, -1)));
    eng.begin(mat.persp(.62, W / H, .05, 50), [0, 0, 0]); eng.drawModel(m, M); eng.drawModel(m, M, 0, true);
  }; requestAnimationFrame(draw);
} catch (e) { console.warn(e); c.replaceWith(Object.assign(new Image(), { src: globalThis.andoit?.project?.img || `/img/${c.dataset.id}.jpg`, alt: '' })); }
