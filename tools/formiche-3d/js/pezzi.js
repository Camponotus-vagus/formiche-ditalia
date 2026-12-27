/** Pezzi comuni a tutte le specie: agganci, zampe, antenne, mandibole, suture. */
import * as THREE from 'three';
import { rad, clamp, smooth, mix, distPoly, vec } from './gen.js';
const { add, sub, unit, cross, dot, len } = vec;

const T = (x, y, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z), Rz = (d) => new THREE.Matrix4().makeRotationZ(rad(d));
/** Aggancia un pezzo: il punto `own` del pezzo va su `at` del corpo, ruotato di `deg` attorno a Z. */
export const joint = (at, deg, own = [0, 0]) => T(at[0], at[1]).multiply(Rz(deg)).multiply(T(-own[0], -own[1]));
export const ap = (M, p) => new THREE.Vector3(...p).applyMatrix4(M).toArray();
export const polar = (az, el) => [-Math.cos(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el)), Math.sin(rad(az)) * Math.cos(rad(el))]; // az 0 = avanti, 90 = lato sinistro

/** Zampa completa: coxa, trocantere, femore, tibia (con sperone), 5 tarsomeri, unghie. Il ginocchio sta nel piano verticale. */
export function leg(A, i, s, o) {
  const n = `${s > 0 ? 'S' : 'D'}${i + 1}`, z = (p) => [p[0], p[1], p[2] * s], dirz = (v) => [v[0], v[1], v[2] * s];
  const c0 = z(o.at), c1 = add(c0, dirz(unit(o.coxDir)), o.cox), az = o.az, { fem: F, tib: B, tar: W } = o, r = o.r;
  const c2 = add(c1, dirz(polar(az, 12)), o.tro);
  const D = Math.sqrt(F * F + B * B - 2 * F * B * Math.cos(rad(o.knee))), lift = o.ground + W * (o.lift || .2), H = c2[1] - lift;
  const hz = Math.sqrt(Math.max(0.01, D * D - H * H)), out = dirz(polar(az, 0)), t = add([c2[0], lift, c2[2]], out, hz);
  const u = unit(sub(t, c2)), cosA = clamp((F * F + D * D - B * B) / (2 * F * D), -1, 1), up = unit(sub([0, 1, 0], u.map((v) => v * u[1])));
  const k = add(add(c2, u, F * cosA), up, F * Math.sqrt(1 - cosA * cosA));
  const L = { col: o.col, sc: o.sc, nv: o.nv || 16 };
  const rc = r * (o.cr || 1), V = o.fine, jt = (N) => (p, S, g, n) => mix(o.col(p, S, g, n), V.joint, .75 * Math.max(smooth(.35, 0, S), smooth(N - .3, N, S))); // articolazioni più scure
  if (V) {
    A.limb('coxa' + n, c0, c1, [[0, rc * 1.12, rc * .95], [.12, rc * 1.36, rc * 1.12], [.35, rc * 1.38, rc * 1.12], [.65, rc * 1.08, rc * .9], [.86, rc * .76, rc * .7], [.94, rc * .7, rc * .64], [1, rc * .74, rc * .66]], { ...L, nv: 26, nu: 34, bow: o.cox * .05, up: dirz([1, 0, .2]), col: (p, S) => mix(o.col(p), V.joint, .7 * smooth(4.4, 5.6, S)), axis: () => unit(sub(c1, c0)) });
    A.limb('troc' + n, c1, c2, [[0, r * .46], [.2, r * .6, r * .54], [.62, r * .66, r * .58], [.9, r * .52], [1, r * .48]], { ...L, nv: 18, nu: 14, col: jt(4) });
    A.limb('fem' + n, c2, k, [[0, r * .46, r * .4], [.08, r * .62, r * .52], [.22, r * .9, r * .74], [.45, r * (o.fat || 1.05), r * .84], [.72, r * .86, r * .7], [.9, r * .6, r * .52], [.965, r * .62, r * .56], [1, r * .54, r * .5]], { ...L, nv: 22, nu: 40, bow: F * .025, col: jt(7) });
    A.limb('tib' + n, k, t, [[0, r * .36, r * .34], [.035, r * .48, r * .42], [.1, r * .4, r * .36], [.3, r * .5, r * .42], [.62, r * (o.tibFat || .64), r * .5], [.88, r * .58, r * .48], [.97, r * .56, r * .5], [1, r * .44, r * .4]], { ...L, nv: 20, nu: 40, bow: B * .015, col: jt(7) });
  } else {
  A.limb('coxa' + n, c0, c1, [[0, rc * 1.25, rc * 1.15], [.35, rc * 1.4, rc * 1.3], [.75, rc * 1.0, rc * .95], [1, r * .62]], { ...L, nu: 14 });
  A.limb('troc' + n, c1, c2, [[0, r * .55], [.5, r * .68], [1, r * .5]], { ...L, nu: 8 });
  A.limb('fem' + n, c2, k, [[0, r * .5, r * .42], [.12, r * .72, r * .6], [.4, r * (o.fat || 1.05), r * .82], [.75, r * .88, r * .7], [.93, r * .66, r * .56], [1, r * .56, r * .5]], { ...L, nu: 26, bow: F * .025 });
  A.limb('tib' + n, k, t, [[0, r * .38, r * .36], [.05, r * .5, r * .44], [.14, r * .42, r * .4], [.55, r * (o.tibFat || .64), r * .5], [.9, r * .56, r * .48], [1, r * .44]], { ...L, nu: 26, bow: B * .015 });
  }
  const td = unit(sub(t, k)), back = unit(add(td, unit(sub([0, -1, 0], td.map((v) => v * -td[1]))), .35));
  if (V) { // sperone apicale: pettinato e ricurvo sulla zampa anteriore, con cui la formica pulisce l'antenna
    const S0 = add(t, td, -r * .35), sl = W * (i ? .16 : .3), sd = i ? back : unit(add(td, out, .55)), su = unit(sub([0, 1, 0], sd.map((v) => v * sd[1])));
    A.limb('spur' + n, S0, add(S0, sd, sl), i ? [[0, r * .15, r * .13], [.5, r * .1, r * .09], [1, r * .012]] : [[0, r * .15, r * .13], [.3, r * .15, r * .09], [.65, r * .11, r * .06], [.9, r * .05, r * .03], [1, r * .012]], { ...L, col: V.spur || o.col, nv: 10, nu: 12, nc: 3, bow: i ? 0 : -sl * .16, noBall: true });
    if (!i) for (let q = 1; q < 15; q++) { const h = .14 + q * .054, a = add(add(S0, sd, sl * h), su, -sl * .16 * 4 * h * (1 - h)); A.limb(`pett${q}${n}`, a, add(add(a, su, r * (.36 - .22 * h)), sd, r * .1), [[0, r * .03], [1, r * .006]], { col: V.spur || o.col, nv: 5, nu: 2, nc: 2, noBall: true }); }
  } else if (o.spur !== 0) A.limb('spur' + n, add(t, td, -r * .3), add(add(t, td, -r * .3), i ? back : unit(add(back, out, -.4)), W * .13), [[0, r * .14], [.6, r * .09], [1, r * .015]], { ...L, nv: 6, nu: 4, nc: 2, noBall: true });
  let p = t; const seg = [.46, .19, .13, .08, .14], hy = [.3, .1, .03, 0, 0], ta = dirz(polar(az + (o.toe || 0), 0));
  seg.forEach((f, j) => {
    const e = add(p, ta, W * f); e[1] = o.ground + r * .22 + (lift - o.ground) * hy[j];
    A.limb(`tar${j}${n}`, p, e, V ? [[0, r * .15], [.08, r * .21], [.5, r * (j ? .25 : .24)], [.88, r * (j ? .33 : .3)], [1, r * .27]] : [[0, r * .2], [.15, r * .27], [.85, r * (j ? .31 : .28)], [1, r * .24]], { ...L, col: o.tcol || o.col, nv: 10, nu: 8, nc: 3, noBall: true });
    p = e;
  });
  if (o.fine) A.limb(`arol${n}`, add(p, ta, r * .1), add(p, ta, r * .5), [[0, r * .1, r * .1], [.6, r * .1, r * .17], [1, r * .05, r * .1]], { col: () => [.3, .2, .1], nv: 10, nu: 6, noBall: true });
  for (const q of [1, -1]) {
    const v = cross(ta, [0, 1, 0]), m = add(add(p, ta, r * .45), v, q * r * .22), e = add(add(p, ta, r * .75), v, q * r * .34); m[1] += r * .1; e[1] = o.ground;
    if (o.fine) { A.limb(`clawA${n}${q}`, p, e, [[0, r * .13], [.5, r * .095], [.85, r * .05], [1, r * .01]], { col: o.tcol || o.col, nv: 10, nu: 14, nc: 3, bow: r * .13, up: v.map((c, i) => c * q * .6 + (i === 1 ? .8 : 0)), noBall: true }); continue; }
    A.limb(`clawA${n}${q}`, p, m, [[0, r * .12], [1, r * .09]], { col: o.tcol || o.col, nv: 6, nu: 3, nc: 2, noBall: true });
    A.limb(`clawB${n}${q}`, m, e, [[0, r * .09], [1, r * .012]], { col: o.tcol || o.col, nv: 6, nu: 3, nc: 2, noBall: true });
  }
}
export const legNames = (pre) => ['S1', 'S2', 'S3', 'D1', 'D2', 'D3'].flatMap((n) => pre.map((p) => p + n));

/** Antenna: scapo e articoli del funicolo lungo un arco. seg = [[lunghezza, raggio], ...]; d0,d1 = direzioni iniziale e finale. */
export function antenna(A, s, o) {
  const n = s > 0 ? 'S' : 'D', z = (v) => [v[0], v[1], v[2] * s], p0 = o.at, sd = z(unit(o.dir));
  A.limb('radic' + n, add(p0, sd, -o.r * .8), add(p0, sd, o.r * .9), [[0, o.r * .95], [.45, o.r * .95], [.7, o.r * .5], [1, o.r * .55]], { col: o.jcol || o.col, nv: 14, nu: 8, noBall: true });
  const b0 = add(p0, sd, o.r * .7), e = add(b0, sd, o.scape);
  A.limb('scapo' + n, b0, e, o.shape || [[0, o.r * .55], [.12, o.r * .72], [.5, o.r * .8], [.88, o.r * 1.05], [1, o.r * .8]], { col: o.col, sc: o.sc, nv: 18, nu: 30, bow: o.bow || 0, up: z(o.up || [0, 1, 0]) });
  let p = add(e, sd, o.r * .25); const N = o.seg.length;
  o.seg.forEach(([l, r], j) => {
    const t = N > 1 ? j / (N - 1) : 0, d = z(unit(mix(unit(o.d0), unit(o.d1), smooth(0, 1, t)))), q = add(p, d, l);
    A.limb(`fun${j}${n}`, p, q, o.tip && j === N - 1 ? o.tip.map(([t, k]) => [t, r * k]) : [[0, r * .55], [.1, r * .88], [.55, r], [.92, r * .97], [1, r * (j === N - 1 ? .5 : .84)]], { col: (P, S) => o.fcol(P, t, j < N - 1 ? smooth(2.35, 2.9, S) : 0), sc: o.fsc || o.sc, nv: 16, nu: 12, noBall: true, cap: j === N - 1 ? [r * .3, r * (o.tip ? .25 : .55)] : [r * .3, r * .3] });
    p = add(p, d, l * .985);
  });
}

/** Mandibola a lamina: outer/inner = margine esterno e interno [[x,y,z],...] in coordinate del capo. */
/** opt.apri: gradi di apertura attorno all'articolazione, per mostrare i denti. */
export function mandible(A, s, M, outer, inner, th, opt, teeth) {
  if (opt.apri) { // ogni punto ruota attorno all'articolazione con il capo
    const [hx, , hz] = outer[0], c = Math.cos(rad(opt.apri)), k = Math.sin(rad(opt.apri)), g = ([x, y, z]) => [hx + (x - hx) * c + (z - hz) * k, y, hz - (x - hx) * k + (z - hz) * c];
    inner = inner.map((p, i) => { const q = g(p), w = Math.min(1, i / 2); return p.map((v, j) => v + (q[j] - v) * w); }); outer = outer.map(g); teeth = teeth.map(([p, q, r], i) => [g(p), g(i ? add(p, sub(q, p), opt.denti || 1.5) : q), r * (i ? 1.15 : 1)]);
  }
  const n = s > 0 ? 'S' : 'D', z = (p) => [p[0], p[1], p[2] * s];
  (A.mast ||= {})[s] = teeth.map(([p]) => z(p)).map((p) => [p[0], p[2]]); // linea dei denti, per evidenziare il margine masticatorio
  const st = outer.map((o, i) => { const a = z(o), b = z(inner[i]), m = i + 1 < outer.length ? i + 1 : i, l = m === i ? i - 1 : i;
    const ax = sub(add(outer[m], inner[m]), add(outer[l], inner[l])); return { a, b, d: unit(cross(z(ax), sub(a, b))).map((v) => v * s), h: th[i], e: 2.2 }; });
  A.loft('mand' + n, st, { M, nu: 30, nv: 28, nc: 5, cap: [th[0] * .5, th[th.length - 1] * .5], ...opt });
  teeth.forEach(([p, q, r], i) => A.limb(`dente${i}${n}`, z(p), z(q), [[0, r], [.55, r * .62], [1, r * .1]], { M, col: opt.tcol || opt.col, nv: 8, nu: 5, nc: 3, noBall: true }));
}

/** Prossimità a un taglio sul profilo: 0..1 */
export const cut = (p, L, w) => Math.exp(-((distPoly(p[0], p[1], L) / w) ** 2));
/** Bordo dei tergiti: ogni segmento finisce con un labbro sul successivo. */
export const lip = (s, edges, h, w) => edges.reduce((o, e) => o + (s < e ? h * smooth(e - w, e, s) : -h * .6 * Math.exp(-(s - e) / (w * .6))), 0);
