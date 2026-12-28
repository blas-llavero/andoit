// Motor WebGL2 mínimo: matrices, mallas, GLB, paneles y rayos. Sin dependencias.
export const mat = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  // Posición, giro (yaw, pitch) y escala uniforme.
  trs([x, y, z], yaw = 0, pitch = 0, s = 1) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return new Float32Array([cy * s, 0, -sy * s, 0, sy * sp * s, cp * s, cy * sp * s, 0, sy * cp * s, -sp * s, cy * cp * s, 0, x, y, z, 1]);
  },
  quat([x, y, z], [a, b, c, w], [i, j, k]) {
    return new Float32Array([(1 - 2 * (b * b + c * c)) * i, 2 * (a * b + c * w) * i, 2 * (a * c - b * w) * i, 0,
      2 * (a * b - c * w) * j, (1 - 2 * (a * a + c * c)) * j, 2 * (b * c + a * w) * j, 0,
      2 * (a * c + b * w) * k, 2 * (b * c - a * w) * k, (1 - 2 * (a * a + b * b)) * k, 0, x, y, z, 1]);
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  inv(m) {
    const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m;
    const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g;
    const G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p;
    const t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
    return new Float32Array([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (o * F - p * E + q * D) * t, (k * E - j * F - l * D) * t,
      (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (p * C - n * F - q * B) * t, (i * F - k * C + l * B) * t,
      (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (n * E - o * C + q * A) * t, (j * C - i * E - l * A) * t,
      (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (o * B - n * D - p * A) * t, (i * D - j * B + k * A) * t]);
  },
  axis([x, y, z], a) {
    const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return new Float32Array([t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]);
  },
  // Solo el giro de una matriz, sin escala ni posición.
  rot(m) {
    const x = v3.norm([m[0], m[1], m[2]]), y0 = [m[4], m[5], m[6]], d = x[0] * y0[0] + x[1] * y0[1] + x[2] * y0[2], y = v3.norm(v3.sub(y0, v3.mul(x, d)));
    return new Float32Array([...x, 0, ...y, 0, x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0], 0, 0, 0, 0, 1]);
  },
  // Giro más corto que lleva la dirección a hasta b.
  between(a, b) {
    a = v3.norm(a); b = v3.norm(b);
    const k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = v3.len(k);
    return s < 1e-6 ? mat.id() : mat.axis(v3.mul(k, 1 / s), Math.atan2(s, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  },
  angle: (m) => Math.acos(Math.max(-1, Math.min(1, (m[0] + m[5] + m[10] - 1) / 2))),
  pt: (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]],
  dir: (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]
};
export const v3 = {
  add: (a, b) => a.map((x, i) => x + b[i]), sub: (a, b) => a.map((x, i) => x - b[i]), mul: (a, s) => a.map((x) => x * s),
  len: (a) => Math.hypot(...a), norm(a) { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); },
  lerp: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
};

const lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const rgb = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((x) => lin(x / 255));

export const MATS = { wood: 1, concrete: 2, metal: 3, plastic: 4, glass: 5, brick: 6, insulation: 7, plaster: 8, rooftile: 9, rubber: 10, fabric: 11, grass: 12, soil: 13, stone: 14, cardboard: 15, water: 16, light: 17, ceramic: 18, foliage: 19 };
const BLEND = [MATS.glass, MATS.water];
// Colores de la biblioteca que delatan su material.
const BY_COLOR = { 0xb9c0c6: 3, 0xdfe3e6: 3, 0xd9a63a: 3, 0xc27a45: 3, 0x9aa2a9: 3, 0xd4d9dd: 3, 0xc99a62: 1, 0x23272b: 10 };

// Constructor de piezas a partir de sólidos sencillos.
export class Builder {
  constructor() { this.v = []; this.i = []; this.m = []; }
  grid(nu, nv, fn, color) {
    const c = rgb(color), base = this.v.length / 9;
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) { const [p, n] = fn(a / nu, b / nv); this.v.push(...p, ...v3.norm(n), ...c); this.m.push(...p, BY_COLOR[color] || 0); }
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      const k = base + a * (nv + 1) + b; this.i.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2);
    }
    return this;
  }
  // Caja con aristas redondeadas: se proyecta un cubo sobre su núcleo interior.
  box(w, h, d, x, y, z, color, r = Math.min(w, h, d) * 0.12, N = Math.max(w, h, d) < .13 ? 1 : 4) {
    const H = [w / 2, h / 2, d / 2], q = H.map((k) => k - r), at = [x, y, z];
    const ticks = (a) => { const o = []; for (let s = 0; s <= N; s++) { const t = s / N * Math.PI / 4; o.push(q[a] + r * Math.tan(t)); } return [...o.map((k) => -k).reverse(), ...o]; };
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const u = (a + 1) % 3, w2 = (a + 2) % 3, tu = ticks(u), tw = ticks(w2), n = tu.length - 1;
      this.grid(n, n, (i, j) => {
        const p = []; p[a] = H[a] * s; p[u] = tu[Math.round((s > 0 ? i : 1 - i) * n)]; p[w2] = tw[Math.round(j * n)];
        const core = p.map((k, m) => Math.max(-q[m], Math.min(q[m], k))), nn = v3.norm(v3.sub(p, core));
        return [core.map((k, m) => k + nn[m] * r + at[m]), nn];
      }, color);
    }
    return this;
  }
  cyl(r, h, x, y, z, color, axis = 'y', r2 = r, seg = 32) {
    const turn = (p) => axis === 'y' ? p : axis === 'x' ? [p[1], -p[0], p[2]] : [p[0], -p[2], p[1]];
    const put = (p) => { const t = turn(p); return [t[0] + x, t[1] + y, t[2] + z]; };
    const slope = (r - r2) / h;
    const at = (t) => [Math.cos(-t * 2 * Math.PI), Math.sin(-t * 2 * Math.PI)];
    this.grid(seg, 1, (a, b) => { const [c, s] = at(a), k = b ? r2 : r; return [put([c * k, (b - 0.5) * h, s * k]), turn([c, slope, s])]; }, color);
    if (r2) this.grid(seg, 1, (a, b) => { const [c, s] = at(a), k = (1 - b) * r2; return [put([c * k, h / 2, s * k]), turn([0, 1, 0])]; }, color);
    if (r) this.grid(seg, 1, (a, b) => { const [c, s] = at(1 - a), k = (1 - b) * r; return [put([c * k, -h / 2, s * k]), turn([0, -1, 0])]; }, color);
    return this;
  }
  // Tubo hueco vertical y prismas de tejado, de tamaño 1.
  pipe(R, r, h, color, seg) {
    for (const [k, f] of [[R, 1], [r, -1]]) this.grid(seg, 1, (u, v) => { const t = -u * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); return [[c * k, (v - .5) * h, s * k], [c * f, 0, s * f]]; }, color);
    for (const y of [-.5, .5]) this.grid(seg, 1, (u, v) => { const t = u * 2 * Math.PI, k = v ? R : r; return [[Math.cos(t) * k, y * h, Math.sin(t) * k], [0, y, 0]]; }, color);
    return this;
  }
  prism(kind, color) {
    // Perfil en el plano (a, y), extruido a lo largo del otro eje.
    const pts = kind === 'wedge' ? [[-.5, -.5], [.5, -.5], [-.5, .5]] : [[-.5, -.5], [.5, -.5], [0, .5]];
    const at = kind === 'roof_z' ? (a, y, e) => [a, y, e] : (a, y, e) => [e, y, a];
    for (let k = 0; k < 3; k++) { const p = pts[k], q = pts[(k + 1) % 3], n = at(q[1] - p[1], p[0] - q[0], 0); this.grid(1, 1, (u, v) => { const [a, y] = u ? q : p; return [at(a, y, v - .5), n]; }, color); }
    for (const e of [-.5, .5]) this.grid(1, 1, (u, v) => { const [a, y] = u ? pts[v ? 2 : 1] : pts[v ? 2 : 0]; return [at(a, y, e), at(0, 0, e)]; }, color);
    return this;
  }
  sph(r, x, y, z, color, sy = 1, nu = 28, nv = 16) {
    return this.grid(nu, nv, (a, b) => {
      const t = -a * 2 * Math.PI, f = (b - 0.5) * Math.PI, n = [Math.cos(t) * Math.cos(f), Math.sin(f), Math.sin(t) * Math.cos(f)];
      return [[n[0] * r + x, n[1] * r * sy + y, n[2] * r + z], [n[0], n[1] / sy, n[2]]];
    }, color);
  }
  torus(R, r, x, y, z, color, axis = 'y', arc = 1, start = 0, nu = 40, nv = 12) {
    return this.grid(Math.ceil(nu * arc), nv, (a, b) => {
      const t = -(start + a * arc) * 2 * Math.PI, f = b * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
      const n = [Math.cos(f) * c, Math.sin(f), Math.cos(f) * s], p = [(R + r * Math.cos(f)) * c, r * Math.sin(f), (R + r * Math.cos(f)) * s];
      const turn = (q) => axis === 'y' ? q : axis === 'x' ? [q[1], -q[0], q[2]] : [q[0], -q[2], q[1]];
      return [v3.add(turn(p), [x, y, z]), turn(n)];
    }, color);
  }
  // Cable: tubo que sigue una curva.
  wire(pts, r, color) {
    const P = (t) => { const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), u = t * (pts.length - 1) - k;
      const [a, b, c, d] = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(pts.length - 1, k + 2)]];
      return a.map((_, i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u ** 3)); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return this.grid((pts.length - 1) * 8, 8, (a, b) => {
      const p = P(a), d = v3.norm(v3.sub(P(Math.min(1, a + 0.01)), P(Math.max(0, a - 0.01))));
      const u = v3.norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u), f = -b * 2 * Math.PI;
      const n = v3.add(v3.mul(u, Math.cos(f)), v3.mul(w, Math.sin(f)));
      return [v3.add(p, v3.mul(n, r)), n];
    }, color);
  }
}

const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aU; layout(location=4) in vec4 aL;
uniform mat4 uM,uVP; out vec3 vN,vC,vW,vO; out vec2 vU; out vec4 vL;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; vC=aC; vU=aU; vL=aL; vO=aN; gl_Position=uVP*w; }`;
const FS = `#version 300 es
precision highp float; in vec3 vN,vC,vW,vO; in vec2 vU; in vec4 vL; out vec4 o;
uniform sampler2D uT; uniform vec4 uC; uniform vec3 uEye; uniform vec3 uTint; uniform float uGlow,uRough; uniform int uMode;
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
// Color y brillo de cada material. l: posición propia de la pieza; x sigue su lado más largo.
void material(int m,vec3 l,inout vec3 c,inout float rough,inout float metal,inout float glow){
  if(m==1){ float w=ns(vec3(l.x*3.,l.y*26.,l.z*26.)); float g=sin((l.y*34.+l.z*23.+w*5.)*2.); c*=mix(.62,1.12,smoothstep(-1.,1.,g)*.55+w*.45); c*=.9+.16*ns(vec3(l.x*9.,l.y*210.,l.z*210.)); rough=.7; }
  else if(m==2){ float a=ns(l*16.),b=ns(l*95.); c*=.72+.24*a+.24*b; c*=1.-.4*smoothstep(.8,.9,ns(l*48.+9.)); rough=1.; }
  else if(m==3){ c*=.86+.18*ns(vec3(l.x*8.,l.yz*150.)); rough=.22; metal=1.; }
  else if(m==4){ rough=.3; }
  else if(m==6||m==9){ vec3 an=abs(vO); vec2 q=an.y>.8?l.xz:(an.x>an.z?l.zy:l.xy);
    if(m==6){ float r=floor(q.y); vec2 f=vec2(fract(q.x/3.+mod(r,2.)*.5),fract(q.y)); float j=step(.05,f.x)*step(.13,f.y); c=mix(vec3(.56,.54,.5),c*(.72+.5*h3(vec3(floor(q.x/3.+mod(r,2.)*.5),r,2.))),j); }
    else { vec2 t=an.x>an.z?l.zx:l.xz; float u=fract(t.x),r=fract(t.y*1.1); c*=.55+.6*sin(u*3.1416); c*=.7+.35*smoothstep(0.,.18,r); c*=.85+.3*h3(vec3(floor(t.x),floor(t.y*1.1),4.)); } rough=.95; }
  else if(m==7){ float a=ns(vec3(l.x*20.,l.y*70.,l.z*50.)),b=ns(l*140.); c*=.6+.4*a+.35*b; rough=1.; }
  else if(m==8){ c*=.95+.07*ns(l*70.); rough=.95; }
  else if(m==10){ rough=.75; }
  else if(m==11){ vec3 q=l*260.; c*=.78+.24*(sin(q.x)*sin(q.y+q.z)*.5+.5); rough=1.; }
  else if(m==12||m==19){ c*=.6+.45*ns(l*60.)+.35*ns(l*150.); rough=1.; }
  else if(m==13){ c*=.6+.4*ns(l*40.)+.35*ns(l*120.); rough=1.; }
  else if(m==14){ c*=.68+.4*ns(l*11.)+.2*ns(l*60.); rough=.95; }
  else if(m==15){ c*=.93+.12*ns(vec3(l.x*12.,l.yz*90.)); rough=.95; }
  else if(m==16){ rough=.05; }
  else if(m==17){ glow=1.; }
  else if(m==18){ rough=.14; c*=.97+.05*ns(l*30.); }
}
void main(){
  vec4 t=texture(uT,vU);
  if(uMode==1){ if(t.a<.02) discard; o=t*uC.a; return; }
  if(uMode==2){ o=vec4(uC.rgb*uC.a,uC.a); return; }
  if(uMode==3){ float d=1.-smoothstep(0.,1.,length(vU*2.-1.)); float a=d*d*uC.a; o=vec4(uC.rgb*a,a); return; }
  vec3 c=t.rgb*uC.rgb*vC; float a=t.a*uC.a; if(uMode==0&&a<.4) discard;
  float rough=uRough,metal=0.,lit=0.; int m=int(vL.w+.5); if(m>0) material(m,vL.xyz,c,rough,metal,lit);
  vec3 n=normalize(vN), v=normalize(uEye-vW); if(dot(n,v)<0.) n=-n;
  vec3 l=normalize(vec3(.45,.9,.55)), l2=normalize(vec3(-.7,.25,.4));
  float d=max(dot(n,l),0.), d2=max(dot(n,l2),0.);
  vec3 amb=mix(vec3(.24,.23,.22),vec3(.52,.54,.57),n.y*.5+.5);
  float s=pow(max(dot(n,normalize(l+v)),0.),mix(90.,10.,rough))*mix(.55,.05,rough);
  float rim=pow(1.-max(dot(n,v),0.),3.);
  vec3 r=c*(amb+d*.95+d2*.28)+s+rim*(.05+uGlow*vec3(1.,.5,.05));
  // Reflejo sencillo de una habitación: claro arriba, oscuro abajo.
  vec3 e=reflect(-v,n); float sky=smoothstep(-.35,.75,e.y)+.6*smoothstep(.55,.95,e.x*.5+e.y*.6);
  if(metal>0.) r=mix(r,c*(.22+1.05*sky)+s*1.4,.72);
  r+=uGlow*c*.18; r=mix(r,c*1.9,lit*.85)*uTint;
  vec3 f=pow(r/(1.+r*.12),vec3(1./2.2));
  if(uMode==4){ float k=clamp(.3+rim*.55+s,0.,.92); f=mix(f,vec3(.93,.97,1.),clamp(sky*.25+s,0.,1.)); o=vec4(f*k,k); return; }
  o=vec4(f,1.);
}`;

export class Engine {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, xrCompatible: true });
    if (!gl) throw new Error('Este navegador no admite WebGL 2.');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = this.p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    this.u = Object.fromEntries(['uM', 'uVP', 'uT', 'uC', 'uEye', 'uGlow', 'uRough', 'uMode', 'uTint'].map((n) => [n, gl.getUniformLocation(p, n)]));
    this.white = this.texture(null, new Uint8Array([255, 255, 255, 255]));
    this.quad = this.mesh({ p: new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), n: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), u: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), i: new Uint16Array([0, 1, 2, 0, 2, 3]) });
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  }
  texture(src, pixel) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (pixel) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    else this.upload(t, src);
    return t;
  }
  upload(t, src, { premult = false, srgb = false } = {}) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premult);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  mesh({ p, n, c, u, i, m }) {
    const gl = this.gl, vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const attr = (loc, data, size, def) => {
      if (!data) return gl.vertexAttrib3f(loc, ...def);
      const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    attr(0, p, 3); attr(1, n, 3, [0, 1, 0]); attr(2, c, 3, [1, 1, 1]); attr(3, u, 2, [0, 0, 0]); if (m) attr(4, m, 4);
    const ib = gl.createBuffer(); bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, bufs, count: i.length, type: i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, hasC: !!c, hasM: !!m };
  }
  model(prims) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const { p } of prims) for (let k = 0; k < p.length; k++) { const a = k % 3; if (p[k] < lo[a]) lo[a] = p[k]; if (p[k] > hi[a]) hi[a] = p[k]; }
    const size = v3.sub(hi, lo), max = Math.max(...size);
    if (!(max > 0) || !Number.isFinite(max)) throw new Error('Modelo vacío');
    return { center: v3.lerp(lo, hi, 0.5), size, max, prims: prims.map((x) => ({ mesh: this.mesh(x), color: x.color || [1, 1, 1, 1], tex: x.tex || this.white, rough: x.rough ?? 0.5, blend: !!x.blend })) };
  }
  fromBuilder(b) {
    const n = b.v.length / 9, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { p[k * 3 + j] = b.v[k * 9 + j]; nn[k * 3 + j] = b.v[k * 9 + 3 + j]; c[k * 3 + j] = b.v[k * 9 + 6 + j]; }
    // Las piezas de la biblioteca miden cerca de 1; los sólidos ya traen su escala.
    const m = new Float32Array(b.m), solid = [], clear = [];
    for (let k = 0; k < b.i.length; k += 3) (BLEND.includes(m[b.i[k] * 4 + 3]) ? clear : solid).push(b.i[k], b.i[k + 1], b.i[k + 2]);
    return this.model([[solid, false], [clear, true]].filter(([i]) => i.length).map(([i, blend]) => ({ p, n: nn, c, m, i: new Uint32Array(i), rough: 0.45, blend })));
  }
  free(m) {
    const gl = this.gl;
    for (const { mesh, tex } of m.prims) { gl.deleteVertexArray(mesh.vao); mesh.bufs.forEach((b) => gl.deleteBuffer(b)); if (tex !== this.white) gl.deleteTexture(tex); }
  }
  async glb(buffer) {
    const dv = new DataView(buffer);
    if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) throw new Error('No es GLB 2');
    let js, bin;
    for (let o = 12; o + 8 <= buffer.byteLength;) {
      const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true);
      if (type === 0x4e4f534a) js = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, o + 8, len))); else if (type === 0x004e4942) bin = o + 8;
      o += 8 + len;
    }
    const bad = (js.extensionsRequired || []).filter((x) => !/^KHR_(materials_|texture_transform|mesh_quantization)/.test(x));
    if (bad.length) throw new Error('Extensión GLB no admitida: ' + bad);
    const K = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] };
    const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
    const read = (idx) => {
      const a = js.accessors[idx], n = N[a.type], [fn, bytes, max] = K[a.componentType], out = a.componentType === 5125 ? new Uint32Array(a.count * n) : new Float32Array(a.count * n);
      if (a.bufferView === undefined) return { data: out, n };
      const bv = js.bufferViews[a.bufferView], stride = bv.byteStride || n * bytes, start = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
      for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) { const v = dv[fn](start + k * stride + j * bytes, true); out[k * n + j] = a.normalized ? Math.max(-1, v / max) : v; }
      return { data: out, n };
    };
    const local = js.nodes.map((n) => n.matrix ? new Float32Array(n.matrix) : mat.quat(n.translation || [0, 0, 0], n.rotation || [0, 0, 0, 1], n.scale || [1, 1, 1]));
    const world = [], roots = js.scenes?.[js.scene || 0]?.nodes || js.nodes.map((_, k) => k), order = [];
    const walk = (k, parent) => { world[k] = mat.mul(parent, local[k]); order.push(k); (js.nodes[k].children || []).forEach((c) => walk(c, world[k])); };
    roots.forEach((k) => walk(k, mat.id()));
    const images = new Map();
    const image = async (ti) => {
      const im = js.images?.[js.textures[ti].source]; if (!im || im.bufferView === undefined) return this.white;
      if (!images.has(im)) images.set(im, (async () => {
        const bv = js.bufferViews[im.bufferView];
        const bmp = await createImageBitmap(new Blob([new Uint8Array(buffer, bin + (bv.byteOffset || 0), bv.byteLength)], { type: im.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const t = this.gl.createTexture(); this.upload(t, bmp, { srgb: true }); return t;
      })());
      return images.get(im);
    };
    const prims = [];
    for (const k of order) {
      const node = js.nodes[k]; if (node.mesh === undefined) continue;
      let joints = null;
      if (node.skin !== undefined) {
        const s = js.skins[node.skin], ibm = s.inverseBindMatrices === undefined ? null : read(s.inverseBindMatrices).data;
        joints = s.joints.map((j, q) => ibm ? mat.mul(world[j] || mat.id(), ibm.subarray(q * 16, q * 16 + 16)) : world[j] || mat.id());
      }
      for (const pr of js.meshes[node.mesh].primitives) {
        if ((pr.mode ?? 4) !== 4 || pr.attributes.POSITION === undefined) continue;
        const A = pr.attributes, p = read(A.POSITION).data, cnt = p.length / 3, n = A.NORMAL === undefined ? null : read(A.NORMAL).data;
        const idx = pr.indices === undefined ? Uint32Array.from({ length: cnt }, (_, q) => q) : Uint32Array.from(read(pr.indices).data);
        const J = joints && A.JOINTS_0 !== undefined ? read(A.JOINTS_0).data : null, W = J && read(A.WEIGHTS_0).data;
        const P = new Float32Array(cnt * 3), Nn = new Float32Array(cnt * 3);
        for (let q = 0; q < cnt; q++) {
          let m = world[k];
          if (J) { m = new Float32Array(16); for (let w = 0; w < 4; w++) { const wt = W[q * 4 + w]; if (wt) { const jm = joints[J[q * 4 + w]]; for (let e = 0; e < 16; e++) m[e] += jm[e] * wt; } } }
          P.set(mat.pt(m, p.subarray(q * 3, q * 3 + 3)), q * 3);
          if (n) { const im = mat.inv(m), x = n[q * 3], y = n[q * 3 + 1], z = n[q * 3 + 2]; Nn.set(v3.norm([im[0] * x + im[1] * y + im[2] * z, im[4] * x + im[5] * y + im[6] * z, im[8] * x + im[9] * y + im[10] * z]), q * 3); }
        }
        if (!n) for (let q = 0; q < idx.length; q += 3) {
          const [a, b, c] = [0, 1, 2].map((e) => { const v = idx[q + e] * 3; return [P[v], P[v + 1], P[v + 2]]; }), e1 = v3.sub(b, a), e2 = v3.sub(c, a);
          const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
          for (let e = 0; e < 3; e++) for (let x = 0; x < 3; x++) Nn[idx[q + e] * 3 + x] += f[x];
        }
        let c; if (A.COLOR_0 !== undefined) { const r = read(A.COLOR_0); c = new Float32Array(cnt * 3); for (let q = 0; q < cnt; q++) for (let e = 0; e < 3; e++) c[q * 3 + e] = r.data[q * r.n + e]; }
        const mt = js.materials?.[pr.material] || {}, pbr = mt.pbrMetallicRoughness || {}, bt = pbr.baseColorTexture;
        const uvAttr = A['TEXCOORD_' + (bt?.texCoord || 0)];
        prims.push({ p: P, n: Nn, c, u: uvAttr === undefined ? null : read(uvAttr).data, i: idx, color: (pbr.baseColorFactor || [1, 1, 1, 1]).map((v, q) => q === 3 ? Math.max(0.41, v) : v),
          tex: bt && uvAttr !== undefined ? await image(bt.index) : this.white, rough: pbr.roughnessFactor ?? 0.8 });
      }
    }
    if (!prims.length) throw new Error('GLB sin mallas');
    return this.model(prims);
  }
  begin(vp, eye, tint = [1, 1, 1]) {
    const gl = this.gl, u = this.u;
    gl.useProgram(this.p); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uTint, tint); gl.uniform1i(u.uT, 0); gl.activeTexture(gl.TEXTURE0);
  }
  drawMesh(m, M, mode, color, tex = this.white, rough = 0.5, glow = 0) {
    const gl = this.gl, u = this.u;
    gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1i(u.uMode, mode); gl.uniform4fv(u.uC, color); gl.uniform1f(u.uRough, rough); gl.uniform1f(u.uGlow, glow);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(m.vao);
    if (!m.hasC) gl.vertexAttrib3f(2, 1, 1, 1);
    if (!m.hasM) gl.vertexAttrib4f(4, 0, 0, 0, 0);
    gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
  }
  drawModel(model, M, glow = 0, clear = false) {
    if (clear) this.gl.depthMask(false);
    for (const q of model.prims) if (q.blend === clear) this.drawMesh(q.mesh, M, clear ? 4 : 0, q.color, q.tex, q.rough, glow);
    if (clear) this.gl.depthMask(true);
  }
}

// Panel: un lienzo 2D con botones, colocado en el espacio.
export class Panel {
  constructor(eng, w, h, px, paint) {
    Object.assign(this, { eng, w, h, paint, hover: null, dirty: true, visible: true, M: mat.id(), buttons: [] });
    this.cv = document.createElement('canvas'); this.cv.width = px; this.cv.height = Math.round(px * h / w);
    this.g = this.cv.getContext('2d'); this.tex = eng.gl.createTexture();
  }
  refresh() {
    if (!this.dirty) return; this.dirty = false; this.buttons = [];
    this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.paint(this.g, this, this.cv.width, this.cv.height);
    this.eng.upload(this.tex, this.cv, { premult: true });
  }
  draw(root) { this.refresh(); this.eng.drawMesh(this.eng.quad, mat.mul(mat.mul(root, this.M), this.size()), 1, [1, 1, 1, 1], this.tex); }
  size() { const s = mat.id(); s[0] = this.w; s[5] = this.h; return s; }
  hit(o, d) {
    const im = mat.inv(this.M), a = mat.pt(im, o), b = mat.dir(im, d);
    if (b[2] >= 0) return null;
    const t = -a[2] / b[2]; if (t < 0) return null;
    const x = (a[0] + b[0] * t) / this.w + 0.5, y = 0.5 - (a[1] + b[1] * t) / this.h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    const px = x * this.cv.width, py = y * this.cv.height;
    return { t, button: this.buttons.find((k) => px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h) };
  }
  setHover(id) { if (this.hover !== id) { this.hover = id; this.dirty = true; } }
  destroy() { this.eng.gl.deleteTexture(this.tex); }
}
export function hitBox(M, half, o, d) {
  const im = mat.inv(M), a = mat.pt(im, o), b = mat.dir(im, d); let n = 0, f = 1e9;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(b[i]) < 1e-9) { if (Math.abs(a[i]) > half[i]) return null; continue; }
    let t1 = (-half[i] - a[i]) / b[i], t2 = (half[i] - a[i]) / b[i]; if (t1 > t2) [t1, t2] = [t2, t1];
    n = Math.max(n, t1); f = Math.min(f, t2); if (n > f) return null;
  }
  return n;
}
