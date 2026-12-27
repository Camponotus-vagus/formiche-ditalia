/**
 * Generatore procedurale di formiche. Unità: millimetri.
 * Assi: la formica guarda verso -X, +Y è il dorso, +Z è il suo lato sinistro
 * (la stessa disposizione delle foto di profilo di AntWeb, testa a sinistra).
 *
 * Ogni pezzo è un "loft": una fila di sezioni superellittiche. Una sezione va dal punto `a`
 * (margine dorsale) al punto `b` (margine ventrale), con semilarghezza `h`: così il profilo
 * e la vista dorsale si ricalcano direttamente dalle foto.
 */
import * as THREE from 'three';

export const rad = (d) => (d * Math.PI) / 180;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bell = (x, w) => Math.exp(-((x / w) ** 2));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const hex = (h) => new THREE.Color(h).toArray(); // sRGB -> lineare

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vec = { add, sub, dot, cross, len, unit };

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
/** Rumore di valore 3D, 0..1 */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  let r = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++)
    r += hash3(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  return r;
}

/** Distanza di (x,y) da una polilinea [[x,y],...] */
export function distPoly(x, y, L) {
  let m = 1e9;
  for (let i = 0; i + 1 < L.length; i++) {
    const [ax, ay] = L[i], dx = L[i + 1][0] - ax, dy = L[i + 1][1] - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
    m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return m;
}

/** Converte pixel di una foto in mm locali: s = px/mm, (ox,oy) origine, rot = gradi antiorari. */
export function tracer(s, ox, oy, rot = 0) {
  const c = Math.cos(rad(rot)), k = Math.sin(rad(rot));
  return (px, py) => { const x = (px - ox) / s, y = -(py - oy) / s; return [x * c - y * k, x * k + y * c]; };
}
/** Righe [xt,yt, xb,yb, h, e?] in pixel -> sezioni */
export const trace = (T, rows) => rows.map(([xt, yt, xb, yb, h, e = 2.1]) => ({ a: [...T(xt, yt), 0], b: [...T(xb, yb), 0], h, e }));

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}
function stationAt(st, s) {
  const n = st.length, i = Math.min(n - 2, Math.max(0, Math.floor(s))), t = s - i;
  const at = (j) => st[clamp(j, 0, n - 1)], q = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const f = (g) => catmull(g(q[0]), g(q[1]), g(q[2]), g(q[3]), t);
  return {
    a: [0, 1, 2].map((k) => f((o) => o.a[k])), b: [0, 1, 2].map((k) => f((o) => o.b[k])),
    d: unit([0, 1, 2].map((k) => f((o) => (o.d || [0, 0, 1])[k]))),
    h: Math.max(1e-5, f((o) => o.h)), e: f((o) => o.e || 2), m: f((o) => o.m || 0),
  };
}
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;

export class Ant {
  constructor(quality = 1, seed = 7) {
    this.q = quality; this.rand = rng(seed);
    this.pos = []; this.nor = []; this.col = []; this.scu = []; this.dir = []; this.ao = []; this.rug = []; this.pid = []; this.idx = []; this.idxF = []; // idxF: triangoli del tessuto spongioso, con materiale proprio
    this.parts = {}; this.balls = []; this.hairs = {}; this.lenses = []; this.np = 0;
  }

  /**
   * opt: nu,nv risoluzione; cap:[l0,l1] lunghezza delle calotte; warp(p,s,ang) deforma; disp(p,s,ang,n) sposta lungo la normale;
   * rug(p,s,ang,n) [fase, intensità] di rughe parallele: una cresta per ogni unità di fase;
   * col(p,s,ang,n) colore lineare; sc(p,s,ang,n) [reticolo, strie, punteggiatura, opacità]; M matrice locale->corpo.
   */
  loft(name, st, opt = {}) {
    const q = Math.sqrt(this.q);
    const nu = Math.max(4, Math.round((opt.nu || 60) * q)), nv = Math.max(8, Math.round((opt.nv || 48) * q));
    const nc = Math.max(3, Math.round((opt.nc || 9) * q)), cap = opt.cap || [0, 0];
    const rows = [], N = st.length - 1;
    const ends = [0, 1].map((k) => {
      const s0 = stationAt(st, k ? N : 0), s1 = stationAt(st, k ? N - 0.05 : 0.05);
      const c = (s) => [0, 1, 2].map((i) => (s.a[i] + s.b[i]) / 2);
      return { s: s0, out: unit(sub(c(s0), c(s1))) };
    });
    for (let i = 0; i < nc; i++) { const th = (i / nc) * Math.PI / 2; rows.push({ s: 0, st: ends[0].s, k: Math.max(1e-4, Math.sin(th)), o: ends[0].out, l: cap[0] * Math.cos(th) }); }
    for (let i = 0; i <= nu; i++) { const s = (i / nu) * N; rows.push({ s, st: stationAt(st, s), k: 1, o: [0, 0, 0], l: 0 }); }
    for (let i = nc - 1; i >= 0; i--) { const th = (i / nc) * Math.PI / 2; rows.push({ s: N, st: ends[1].s, k: Math.max(1e-4, Math.sin(th)), o: ends[1].out, l: cap[1] * Math.cos(th) }); }
    const R = rows.length, P = new Array(R * nv), C = [];
    rows.forEach((r, i) => {
      const { a, b, h, e, d, m } = r.st, c = [0, 1, 2].map((k) => (a[k] + b[k]) / 2 + r.o[k] * r.l);
      C.push(c);
      for (let j = 0; j < nv; j++) {
        const g = (j / nv) * Math.PI * 2, cs = spow(Math.cos(g), 2 / e), sn = spow(Math.sin(g), 2 / e) * (1 + m * Math.cos(g));
        let p = [0, 1, 2].map((k) => c[k] + r.k * (((a[k] - b[k]) / 2) * cs + d[k] * h * sn));
        if (opt.warp) p = opt.warp(p, r.s, g);
        P[i * nv + j] = p;
      }
    });
    const normals = () => {
      const out = new Array(R * nv);
      for (let i = 0; i < R; i++) for (let j = 0; j < nv; j++) {
        const u = sub(P[Math.min(R - 1, i + 1) * nv + j], P[Math.max(0, i - 1) * nv + j]);
        const v = sub(P[i * nv + ((j + 1) % nv)], P[i * nv + ((j - 1 + nv) % nv)]);
        out[i * nv + j] = unit(cross(u, v));
      }
      for (const i of [0, R - 1]) { // poli: media dell'anello vicino
        const k = i ? R - 2 : 1; let s = [0, 0, 0];
        for (let j = 0; j < nv; j++) s = add(s, out[k * nv + j]);
        for (let j = 0; j < nv; j++) out[i * nv + j] = unit(s);
      }
      // verso l'esterno
      const mid = R >> 1; let t = 0;
      for (let j = 0; j < nv; j++) t += dot(out[mid * nv + j], sub(P[mid * nv + j], C[mid]));
      const flip = t < 0; if (flip) out.forEach((n, i) => { out[i] = [-n[0], -n[1], -n[2]]; });
      return { out, flip };
    };
    let { out: nn, flip } = normals();
    const dd = new Float32Array(R * nv);
    if (opt.disp) {
      for (let i = 0; i < R * nv; i++) dd[i] = opt.disp(P[i], rows[(i / nv) | 0].s, ((i % nv) / nv) * Math.PI * 2, nn[i]);
      for (let i = 0; i < R * nv; i++) P[i] = add(P[i], nn[i], dd[i]);
      ({ out: nn, flip } = normals());
    }
    const M = opt.M || new THREE.Matrix4(), v3 = new THREE.Vector3(), base = this.pos.length / 3, id = this.np++, tri = opt.foam ? this.idxF : this.idx;
    const NM = new THREE.Matrix3().setFromMatrix4(M);
    const part = { id, name, nv, R, base, t0: tri.length, local: P, ln: nn, S: rows.map((r) => r.s), M };
    for (let i = 0; i < R * nv; i++) {
      const s = rows[(i / nv) | 0].s, g = ((i % nv) / nv) * Math.PI * 2;
      const c = opt.col ? opt.col(P[i], s, g, nn[i]) : [0.2, 0.1, 0.05], k = opt.sc ? opt.sc(P[i], s, g, nn[i]) : [0, 0, 0, 0];
      const ax = opt.axis ? opt.axis(P[i], s, g) : [1, 0, 0];
      v3.set(...P[i]).applyMatrix4(M); this.pos.push(v3.x, v3.y, v3.z);
      v3.set(...nn[i]).applyMatrix3(NM).normalize(); this.nor.push(v3.x, v3.y, v3.z);
      v3.set(...ax).applyMatrix3(NM).normalize(); this.dir.push(v3.x, v3.y, v3.z);
      this.col.push(...c); this.scu.push(...k); this.rug.push(...(opt.rug ? opt.rug(P[i], s, g, nn[i]) : [0, 0])); this.pid.push(id);
      this.ao.push(1 - 0.6 * clamp(-dd[i] / (opt.aoDepth || 0.03)));
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * nv + j, b = base + i * nv + ((j + 1) % nv), c = a + nv, d = b + nv;
      if (flip) tri.push(a, b, c, b, d, c); else tri.push(a, c, b, b, c, d);
    }
    part.t1 = tri.length;
    if (!opt.noBall) for (let i = nc; i < R - nc; i += Math.max(1, Math.floor((R - 2 * nc) / 8))) {
      const s = rows[i].st, r = Math.min(s.h, len(sub(s.a, s.b)) / 2);
      v3.set(...C[i]).applyMatrix4(M); this.balls.push([v3.x, v3.y, v3.z, r, id]);
    }
    return (this.parts[name] = part);
  }

  /** Arto affusolato da p a q. r: [[t, rDorsoventrale, rLaterale], ...]; bow: freccia (mm) verso `up`. */
  limb(name, p, q, r, opt = {}) {
    const ax = unit(sub(q, p)); let up = opt.up || [0, 1, 0];
    up = unit(sub(up, ax.map((v) => v * dot(up, ax)))); const d = unit(cross(ax, up)), L = len(sub(q, p));
    const st = r.map(([t, rv, rl = rv]) => {
      const c = add(add(p, ax, t * L), up, (opt.bow || 0) * 4 * t * (1 - t));
      return { a: add(c, up, rv), b: add(c, up, -rv), d, h: rl, e: 2 };
    });
    const f = r[0][1], g = r[r.length - 1][1];
    return this.loft(name, st, { nu: 16, nv: 14, nc: 4, cap: [f, g], axis: () => ax, ...opt });
  }

  /** Punto e normale (corpo) sulla superficie di un pezzo: il vertice che minimizza f(p,n) in coordinate locali. */
  find(name, f) {
    const P = this.parts[name]; let m = 1e9, k = 0;
    P.local.forEach((p, i) => { const v = f(p, P.ln[i]); if (v < m) { m = v; k = i; } });
    const i = (P.base + k) * 3;
    return { p: this.pos.slice(i, i + 3), n: this.nor.slice(i, i + 3), x: this.dir.slice(i, i + 3) };
  }

  /** Occhio composto: cupola ellittica con ommatidi disposti a esagoni. ra lungo l'asse, rb trasverso, bulge altezza. */
  eye(at, ra, rb, bulge, nAcross, color, tilt = 0, sink = 0.35) {
    const n = unit(at.n); let x = unit(sub(at.x, n.map((v) => v * dot(at.x, n)))); let y = cross(n, x);
    const c = Math.cos(tilt), s = Math.sin(tilt); [x, y] = [add(x.map((v) => v * c), y, s), add(y.map((v) => v * c), x, -s)];
    const o = add(at.p, n, -bulge * sink), to = (u, v, h) => add(add(add(o, x, u), y, v), n, h);
    const st = []; for (let i = 0; i <= 14; i++) { const t = -Math.cos(0.12 + (2.9 * i) / 14), k = Math.sqrt(1 - t * t); st.push({ a: to(ra * t, 0, bulge * k * 0.97), b: to(ra * t, 0, -bulge * k * 0.97), d: y, h: rb * k, e: 2 }); }
    (this.eyes ||= []).push([at.p, Math.max(ra, rb) * 1.05]);
    const part = 'eye' + this.np;
    this.loft(part, st, { nu: 18, nv: 24, nc: 4, cap: [ra * 0.006, ra * 0.006], col: () => color.map((v) => v * 0.5), sc: () => [0, 0, 0, 0], noBall: true });
    const step = (2 * ra) / nAcross;
    for (let i = -nAcross; i <= nAcross; i++) for (let j = -nAcross; j <= nAcross; j++) {
      const u = (i + (j & 1) / 2) * step, v = j * step * 0.866, k = (u / ra) ** 2 + (v / rb) ** 2;
      if (k > 0.985) continue;
      const h = bulge * Math.sqrt(1 - k), m = unit(add(add(n.map((w) => (w * h) / (bulge * bulge)), x, u / (ra * ra)), y, v / (rb * rb)));
      this.lenses.push({ p: to(u, v, h), n: m, r: step * 0.54, c: color, part });
    }
    return part;
  }

  /**
   * Semina peli su uno o più pezzi. dens(p,n,s) peli/mm² in coordinate locali; len [min,max]; w spessore; incl gradi dalla normale;
   * kind: 'hair' | 'scale' | 'spat'; ds = verso lungo l'asse del pezzo; gap = distanza minima.
   */
  fur(kind, names, { dens, L, w, incl = 40, jit = 12, ds = 1, col, gap = 0, lat = 0, tilt = 0, rnd = .5 }) {
    const ratio = kind === 'scale' ? 1 : w / ((L[0] + L[1]) / 2);
    const out = (this.hairs[`${kind}|${ratio.toFixed(4)}`] ||= []), R = this.rand, kept = [];
    for (const nm of names) {
      const P = this.parts[nm]; if (!P) throw new Error('pezzo mancante: ' + nm);
      for (let t = P.t0; t < P.t1; t += 3) {
        const I = [0, 1, 2].map((k) => this.idx[t + k]), [A, B, C] = I.map((i) => this.pos.slice(i * 3, i * 3 + 3));
        const area = len(cross(sub(B, A), sub(C, A))) / 2, li = I[0] - P.base;
        let k = area * dens(P.local[li], P.ln[li], P.S[(li / P.nv) | 0]); k = Math.floor(k) + (R() < k % 1 ? 1 : 0);
        while (k-- > 0) {
          let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
          const p = add(add(A, sub(B, A), u), sub(C, A), v), n = this.nor.slice(I[0] * 3, I[0] * 3 + 3), x = this.dir.slice(I[0] * 3, I[0] * 3 + 3);
          if (this.eyes?.some(([c, r]) => len(sub(c, p)) < r)) continue;
          if (gap) { if (kept.some((o) => len(sub(o, p)) < gap)) continue; kept.push(p); }
          let d = x.map((c) => c * ds); if (lat) d = add(d, [0, 0, Math.sign(p[2])], lat);
          d = add(d, [R() - 0.5, R() - 0.5, R() - 0.5], rnd); d = unit(sub(d, n.map((c) => c * dot(d, n))));
          out.push({ p, n, d, l: L[0] + (L[1] - L[0]) * R(), w, i: rad(incl + (R() - 0.5) * 2 * jit), k: rad(tilt * (.7 + .6 * R())), c: col, pz: nm, incl });
        }
      }
    }
  }

  /** Occlusione ambientale approssimata: ogni pezzo è un insieme di sfere che oscurano gli altri pezzi. */
  bake(groundY) {
    const { pos, nor, ao, pid, balls } = this;
    for (let i = 0; i < pid.length; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let o = 0;
      for (const b of balls) {
        if (b[4] === pid[i]) continue;
        const dx = b[0] - x, dy = b[1] - y, dz = b[2] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = b[3];
        if (d > r * 7) continue;
        const c = (dx * nor[i * 3] + dy * nor[i * 3 + 1] + dz * nor[i * 3 + 2]) / (d || 1);
        o += clamp(0.35 + 0.65 * c) * Math.min(1, (r * r) / (d * d)) * 0.38;
      }
      const g = clamp(-nor[i * 3 + 1]) * 0.35 * Math.exp(-Math.max(0, y - groundY) * 0.6);
      ao[i] *= Math.exp(-o) * (1 - g);
    }
  }

  build() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('color', F(this.col, 3));
    g.setAttribute('scu', F(this.scu, 4)); g.setAttribute('sdir', F(this.dir, 3)); g.setAttribute('occ', F(this.ao, 1)); g.setAttribute('rug', F(this.rug, 2));
    g.setIndex(this.idx); g.computeBoundingBox();
    return g;
  }
}

/* ---------------------------------------------------------------- materiali */

const NOISE = /* glsl */`
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec4 noised(vec3 x){vec3 i=floor(x),w=fract(x),u=w*w*(3.-2.*w),du=6.*w*(1.-w);
 float a=h31(i),b=h31(i+vec3(1,0,0)),c=h31(i+vec3(0,1,0)),d=h31(i+vec3(1,1,0)),e=h31(i+vec3(0,0,1)),f=h31(i+vec3(1,0,1)),g=h31(i+vec3(0,1,1)),h=h31(i+vec3(1));
 float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
 return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
  du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));}
/* cella di Voronoi più vicina: xyz = p - centro, w = distanza */
vec4 rete(vec3 p){vec3 i=floor(p),f=fract(p),m=vec3(0),m2=vec3(0);float a=9.,b=9.; // gradiente di una cresta tonda lungo i confini delle maglie, altezza in w
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=g+.5+.38*sin(6.2831*fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453))-f;float d=dot(r,r);if(d<a){b=a;m2=m;a=d;m=r;}else if(d<b){b=d;m2=r;}}
  vec3 n=normalize(m2-m);float d=dot(.5*(m+m2),n),t=clamp(d/.24,0.,1.);return vec4(n*sin(3.14159*t)*step(d,.24),.5+.5*cos(3.14159*t));}
vec4 cell(vec3 p){vec3 i=floor(p),f=fract(p),m=vec3(0);float b=9.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=f-g-(.18+.64*h33(i+g));float d=dot(r,r);if(d<b){b=d;m=r;}}
 return vec4(m,sqrt(b));}
`;

/** Cuticola: colore ai vertici, microscultura procedurale (reticolo fine, strie, punteggiatura) e luce che attraversa i bordi. */
export function cuticle({ rough = 0.35, freq = [40, 20, 30], amp = [0.5, 0.6, 0.9], coat = 0.3, trans = 0, env = 1, wave = 1.5, vary = 0, rugH = 0, mark = false }) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.28, specularIntensity: 0.9, envMapIntensity: env });
  if (mark) m.userData.mark = { value: 0 }; // prima della compilazione: serve già alla prima selezione
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uF: { value: new THREE.Vector3(...freq) }, uA: { value: new THREE.Vector3(...amp) }, uT: { value: trans }, uW: { value: wave }, uV: { value: vary }, uR: { value: rugH } });
    if (mark) { s.uniforms.uM = m.userData.mark; s.uniforms.uMc = { value: new THREE.Color('#e8112d') }; }
    const D = mark ? '#define EVIDENZA\n' : '';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + D + 'attribute vec2 rug;varying vec2 vR;\n#ifdef EVIDENZA\nattribute float hl;varying float vH;\n#endif\nattribute vec4 scu;attribute vec3 sdir;attribute float occ;varying vec4 vS;varying vec3 vD,vO,vN;varying float vAo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=scu;vD=sdir;vO=position;vN=normal;vAo=occ;vR=rug;\n#ifdef EVIDENZA\nvH=hl;\n#endif\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + D + 'varying vec2 vR;uniform float uV,uR;\n#ifdef EVIDENZA\nvarying float vH;uniform float uM;uniform vec3 uMc;\n#endif\nuniform vec3 uF,uA;uniform float uT,uW;uniform mat3 normalMatrix;varying vec4 vS;varying vec3 vD,vO,vN;varying float vAo;float gFade;' + NOISE)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 dO=fwidth(vO);float px=max(dO.x,max(dO.y,dO.z));
        float mott=noised(vO*uF.x*.12).x;diffuseColor.rgb*=.86+.28*mott;
        vec3 gR=vec3(0);if(vR.y>.01){ // rughe parallele: pendenza calcolata, non per differenze tra pixel
          vec4 n1=noised(vO*uF.y*.3),n2=noised(vO*uF.y*1.2),n3=noised(vO*uF.y*.8+7.);float ph=vR.x+(n1.x-.5)*.55+(n2.x-.5)*.22;
          vec3 sx=dFdx(vO),sy=dFdy(vO),nn=normalize(vN),r1=cross(sy,nn),r2=cross(nn,sx);float dt=dot(sx,r1);
          vec3 gp=(dFdx(vR.x)*r1+dFdy(vR.x)*r2)/(abs(dt)>1e-14?dt:1e-14)+n1.yzw*uF.y*.165+n2.yzw*uF.y*.264;
          float k=(1.-smoothstep(.22,.6,fwidth(ph)))*vR.y,cs=cos(3.14159*ph),t=clamp((abs(cs)-.3)/.68,0.,1.),c=t*t*(3.-2.*t),am=.75+.5*n3.x;
          gR=gp*(6.*t*(1.-t)/.68)*(-3.14159*sin(3.14159*ph)*sign(cs))*am*k*uR;diffuseColor.rgb*=mix(1.,.72+.5*c*am,k);}
        vec3 gr=gR;gFade=uV*(noised(vO*uF.x*.05+3.).x+.5*noised(vO*uF.x*.3).x-.75);
        if(vS.x>.01){float k=1.-smoothstep(.25,.8,px*uF.x);if(k>0.){vec4 c=cell(vO*uF.x);gr-=c.xyz*smoothstep(.75,.35,c.w)*k*vS.x*uA.x*1.4;}gFade+=(1.-k)*vS.x*.12;}
        if(vS.x<-.01){float k=1.-smoothstep(.25,.8,px*uF.x);if(k>0.){vec3 st=vec3(.72,1.15,1.15);vec4 c=rete((vO+.004*noised(vO*uF.x*.4).yzw)*uF.x*st);gr-=c.xyz*st*k*vS.x*uA.x*.9;diffuseColor.rgb*=1.-.35*k*vS.x*(c.w-.35);}gFade-=(1.-k)*vS.x*.12;} // negativo: rete di creste con maglie incavate
        if(vS.y>.01){float k=1.-smoothstep(.25,.8,px*uF.y);vec3 ax=normalize(vD),q=vO-ax*dot(vO,ax)*.9;vec4 w=noised(q*uF.y+noised(vO*uF.y*.2).x*uW);vec3 g=w.yzw-ax*dot(ax,w.yzw)*.9;gr+=g*k*vS.y*uA.y;diffuseColor.rgb*=mix(1.,.72+.5*w.x,k*vS.y);gFade+=(1.-k)*vS.y*.18;}
        if(vS.z>.01){float fz=vS.z>1.1?uF.z*.42:uF.z,k=1.-smoothstep(.3,.9,px*fz);vec4 c=cell(vO*fz);gr+=c.xyz*smoothstep(.72,.38,c.w)*k*vS.z*uA.z*1.4;diffuseColor.rgb*=max(.08,mix(1.,.62+.75*smoothstep(.1,.6,c.w),k*vS.z));gFade+=(1.-k)*vS.z*.25;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+vS.w+gFade,.08,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 n0=normalize(vN);gr-=n0*dot(gr,n0);normal=normalize(normalMatrix*normalize(n0-gr));}')
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.7));')
      .replace('#include <clearcoat_normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=vAo*vAo;reflectedLight.directDiffuse*=mix(1.,vAo,.35);reflectedLight.directSpecular*=mix(1.,vAo,.5);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=vAo*vAo;clearcoatSpecularDirect*=mix(1.,vAo,.5);
        #endif
        {float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*uT*(.25+rim)*vAo;}`)
      .replace('#include <opaque_fragment>', /* glsl */`
        #ifdef EVIDENZA
        {float w=clamp(vH,0.,1.),e=fwidth(vH)+.02,in1=smoothstep(.5-e,.5+e,w)*uM,lu=dot(outgoingLight,vec3(.3,.59,.11));
         vec3 rosso=uMc*(.2+2.5*lu)+vec3(.9)*max(0.,lu-.32);outgoingLight=mix(outgoingLight*mix(1.,.72,uM),rosso,in1*.92);}
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cuticola' + mark;
  return m;
}

/** Tessuto spongioso: celle con pareti chiare e finestre translucide. Usa gli stessi vertici del corpo, con triangoli propri. */
export function foamMesh(A, geo, freq) {
  const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'occ']) g.setAttribute(k, geo.getAttribute(k)); g.setIndex(A.idxF);
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .35, clearcoatRoughness: .25, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uQ = { value: freq };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float occ;varying vec3 vO,vN;varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vN=normal;vAo=occ;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uQ;uniform mat3 normalMatrix;varying vec3 vO,vN;varying float vAo;vec3 gF;' + NOISE + `
vec4 wall(vec3 p){vec3 i=floor(p),f=fract(p),a=vec3(0),b=vec3(0);float d1=9.,d2=9.; /* xyz = verso la parete più vicina, w = distanza da essa */
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=g+(.12+.76*h33(i+g))-f;float d=dot(r,r);if(d<d1){d2=d1;b=a;d1=d;a=r;}else if(d<d2){d2=d;b=r;}}
 vec3 e=normalize(b-a);return vec4(e,dot(.5*(a+b),e));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {vec3 q=fwidth(vO);float px=max(q.x,max(q.y,q.z))*uQ,far=smoothstep(.35,1.1,px);vec4 c=wall(vO*uQ+.45*noised(vO*uQ*.4).yzw);
        float w=1.-smoothstep(.05,.13+px*.7,c.w),rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);
        gF=c.xyz*smoothstep(.04,.12,c.w)*(1.-smoothstep(.12,.3,c.w))*(1.-far)*.8;w=mix(w,.42,far);
        diffuseColor.rgb*=mix(vec3(.5,.42,.3),vec3(1.02),w);diffuseColor.a=clamp(mix(.4,.92,w)+rim*.3,0.,1.);}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+normalMatrix*gF*.6);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.,vAo,.7);reflectedLight.indirectDiffuse+=diffuseColor.rgb*.12;');
  };
  m.customProgramCacheKey = () => 'spugna';
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 1; return mesh;
}

/* ---------------------------------------------------------------- setole */

function ribbon(rows, sides, closed = true) { // rows: [y, x, rx, rz]
  const p = [], ix = [];
  rows.forEach(([y, x, rx, rz]) => { for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; p.push(x + Math.cos(a) * rx, y, Math.sin(a) * rz); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); ix.push(a, a + sides, b, b, a + sides, b + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// lunghezza 1 lungo +Y, punta curvata verso +X; k = spessore/lunghezza
const SHAPES = {
  hair: (k) => ribbon([[0, 0, .5, .5], [.4, .035, .42, .42], [.75, .13, .28, .28], [1, .25, .03, .03]].map(([y, c, a, b]) => [y, c, a * k, b * k]), 4),
  blunt: (k) => ribbon([[0, 0, .5, .5], [.5, .02, .52, .52], [.9, .05, .52, .52], [1, .06, .34, .34]].map(([y, c, a, b]) => [y, c, a * k, b * k]), 5),
  spat: (k) => ribbon([[0, 0, .3, .3], [.45, .03, .26, .3], [.75, .09, .24, .6], [.93, .15, .22, 1.15], [1, .18, .1, .9]].map(([y, c, a, b]) => [y, c, a * k, b * k]), 6),
  scale: () => { // conchiglia a goccia: attaccata per la punta (origine), libera e rialzata verso +X; velo translucido e costole che convergono sulla punta
    const p = [], ix = [], co = [], R = 6, S = 40, A = rad(54);
    for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
      const t = i / R, a = -A + (2 * A * j) / S, s2 = Math.sin(a) ** 2, l = t * (.55 * Math.cos(a) + Math.sqrt(Math.max(0, .2025 - .3025 * s2)));
      const rib = Math.max(0, Math.cos(a * 17)) ** 2 * smooth(.1, .3, t) * smooth(1, .72, t), rim = smooth(.8, 1, t), x = l * Math.cos(a), z = l * Math.sin(a);
      p.push(x, .035 + .3 * x * (1 - .62 * x) - .32 * z * z + rib * .03, z);
      const k = .8 + .75 * rib + .22 * rim; co.push(k, k * (.88 + .04 * rib), k * (.8 - .22 * rib), .42 + .5 * rib + .22 * rim + .3 * smooth(.25, 0, t));
    }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j; ix.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
  },
};

export function furMesh(key, list, opt = {}) {
  const [kind, k] = key.split('|'), geo = SHAPES[kind](+k), curved = kind !== 'scale';
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.45, side: THREE.DoubleSide, vertexColors: kind === 'scale', transparent: kind === 'scale', ...opt });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((h, i) => {
    const n = new THREE.Vector3(...h.n), d = new THREE.Vector3(...h.d);
    if (curved) { // Y = direzione del pelo, X = verso la punta che si china
      Y.copy(n).multiplyScalar(Math.cos(h.i)).addScaledVector(d, Math.sin(h.i)).normalize();
      X.copy(d).addScaledVector(Y, -d.dot(Y)).normalize(); if (X.lengthSq() < 0.5) X.set(1, 0, 0);
      Z.crossVectors(X, Y);
      M.makeBasis(X.multiplyScalar(h.l), Y.multiplyScalar(h.l), Z.multiplyScalar(h.l));
    } else { const c = Math.cos(h.k), s = Math.sin(h.k); X.copy(d).multiplyScalar(c).addScaledVector(n, s); Y.copy(n).multiplyScalar(c).addScaledVector(d, -s); Z.crossVectors(X, Y); M.makeBasis(X.multiplyScalar(h.l), Y.multiplyScalar(h.l), Z.multiplyScalar(h.l)); }
    M.setPosition(...h.p); mesh.setMatrixAt(i, M); mesh.setColorAt(i, c.setRGB(...h.c));
  });
  mesh.castShadow = kind !== 'hair'; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

export function lensMesh(list) {
  const geo = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 }), list.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach((l, i) => { q.setFromUnitVectors(up, new THREE.Vector3(...l.n)); M.compose(new THREE.Vector3(...l.p), q, new THREE.Vector3(l.r, l.r * 0.55, l.r)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, c.setRGB(...l.c)); });
  mesh.frustumCulled = false; return mesh;
}
