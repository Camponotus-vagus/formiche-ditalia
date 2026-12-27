/**
 * Le tre specie pilota. Le righe di numeri sono pixel letti sulle foto AntWeb indicate in `ref`
 * (coordinate delle tavole di lavoro), convertiti in mm con la barra di scala.
 * Le parti marcate "stima" non si leggono in nessuna delle tre viste.
 */
import * as THREE from 'three';
import { Ant, tracer, trace, rad, clamp, smooth, bell, mix, hex, noise, distPoly, vec, cuticle, furMesh, lensMesh, foamMesh } from './gen.js';
const { add, sub, unit, cross, dot, len } = vec;

const T = (x, y, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z), Rz = (d) => new THREE.Matrix4().makeRotationZ(rad(d));
/** Aggancia un pezzo: il punto `own` del pezzo va su `at` del corpo, ruotato di `deg` attorno a Z. */
const joint = (at, deg, own = [0, 0]) => T(at[0], at[1]).multiply(Rz(deg)).multiply(T(-own[0], -own[1]));
const ap = (M, p) => new THREE.Vector3(...p).applyMatrix4(M).toArray();
const polar = (az, el) => [-Math.cos(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el)), Math.sin(rad(az)) * Math.cos(rad(el))]; // az 0 = avanti, 90 = lato sinistro

/** Zampa completa: coxa, trocantere, femore, tibia (con sperone), 5 tarsomeri, unghie. Il ginocchio sta nel piano verticale. */
function leg(A, i, s, o) {
  const n = `${s > 0 ? 'S' : 'D'}${i + 1}`, z = (p) => [p[0], p[1], p[2] * s], dirz = (v) => [v[0], v[1], v[2] * s];
  const c0 = z(o.at), c1 = add(c0, dirz(unit(o.coxDir)), o.cox), az = o.az, { fem: F, tib: B, tar: W } = o, r = o.r;
  const c2 = add(c1, dirz(polar(az, 12)), o.tro);
  const D = Math.sqrt(F * F + B * B - 2 * F * B * Math.cos(rad(o.knee))), lift = o.ground + W * (o.lift || .2), H = c2[1] - lift;
  const hz = Math.sqrt(Math.max(0.01, D * D - H * H)), out = dirz(polar(az, 0)), t = add([c2[0], lift, c2[2]], out, hz);
  const u = unit(sub(t, c2)), cosA = clamp((F * F + D * D - B * B) / (2 * F * D), -1, 1), up = unit(sub([0, 1, 0], u.map((v) => v * u[1])));
  const k = add(add(c2, u, F * cosA), up, F * Math.sqrt(1 - cosA * cosA));
  const L = { col: o.col, sc: o.sc, nv: o.nv || 16 };
  const rc = r * (o.cr || 1);
  A.limb('coxa' + n, c0, c1, [[0, rc * 1.25, rc * 1.15], [.35, rc * 1.4, rc * 1.3], [.75, rc * 1.0, rc * .95], [1, r * .62]], { ...L, nu: 14 });
  A.limb('troc' + n, c1, c2, [[0, r * .55], [.5, r * .68], [1, r * .5]], { ...L, nu: 8 });
  A.limb('fem' + n, c2, k, [[0, r * .5, r * .42], [.12, r * .72, r * .6], [.4, r * (o.fat || 1.05), r * .82], [.75, r * .88, r * .7], [.93, r * .66, r * .56], [1, r * .56, r * .5]], { ...L, nu: 26, bow: F * .025 });
  A.limb('tib' + n, k, t, [[0, r * .38, r * .36], [.05, r * .5, r * .44], [.14, r * .42, r * .4], [.55, r * (o.tibFat || .64), r * .5], [.9, r * .56, r * .48], [1, r * .44]], { ...L, nu: 26, bow: B * .015 });
  const td = unit(sub(t, k)), back = unit(add(td, unit(sub([0, -1, 0], td.map((v) => v * -td[1]))), .35));
  if (o.spur !== 0) A.limb('spur' + n, add(t, td, -r * .3), add(add(t, td, -r * .3), i ? back : unit(add(back, out, -.4)), W * .13), [[0, r * .14], [.6, r * .09], [1, r * .015]], { ...L, nv: 6, nu: 4, nc: 2, noBall: true });
  let p = t; const seg = [.46, .19, .13, .08, .14], hy = [.3, .1, .03, 0, 0], ta = dirz(polar(az + (o.toe || 0), 0));
  seg.forEach((f, j) => {
    const e = add(p, ta, W * f); e[1] = o.ground + r * .22 + (lift - o.ground) * hy[j];
    A.limb(`tar${j}${n}`, p, e, [[0, r * .2], [.15, r * .27], [.85, r * (j ? .31 : .28)], [1, r * .24]], { ...L, col: o.tcol || o.col, nv: 10, nu: 8, nc: 3, noBall: true });
    p = e;
  });
  for (const q of [1, -1]) {
    const v = cross(ta, [0, 1, 0]), m = add(add(p, ta, r * .45), v, q * r * .22), e = add(add(p, ta, r * .75), v, q * r * .34); m[1] += r * .1; e[1] = o.ground;
    A.limb(`clawA${n}${q}`, p, m, [[0, r * .12], [1, r * .09]], { col: o.tcol || o.col, nv: 6, nu: 3, nc: 2, noBall: true });
    A.limb(`clawB${n}${q}`, m, e, [[0, r * .09], [1, r * .012]], { col: o.tcol || o.col, nv: 6, nu: 3, nc: 2, noBall: true });
  }
}
const legNames = (pre) => ['S1', 'S2', 'S3', 'D1', 'D2', 'D3'].flatMap((n) => pre.map((p) => p + n));

/** Antenna: scapo e articoli del funicolo lungo un arco. seg = [[lunghezza, raggio], ...]; d0,d1 = direzioni iniziale e finale. */
function antenna(A, s, o) {
  const n = s > 0 ? 'S' : 'D', z = (v) => [v[0], v[1], v[2] * s], p0 = o.at, sd = z(unit(o.dir));
  A.limb('radic' + n, add(p0, sd, -o.r * .8), add(p0, sd, o.r * .9), [[0, o.r * .95], [.45, o.r * .95], [.7, o.r * .5], [1, o.r * .55]], { col: o.jcol || o.col, nv: 14, nu: 8, noBall: true });
  const b0 = add(p0, sd, o.r * .7), e = add(b0, sd, o.scape);
  A.limb('scapo' + n, b0, e, o.shape || [[0, o.r * .55], [.12, o.r * .72], [.5, o.r * .8], [.88, o.r * 1.05], [1, o.r * .8]], { col: o.col, sc: o.sc, nv: 18, nu: 30, bow: o.bow || 0, up: z(o.up || [0, 1, 0]) });
  let p = add(e, sd, o.r * .25); const N = o.seg.length;
  o.seg.forEach(([l, r], j) => {
    const t = N > 1 ? j / (N - 1) : 0, d = z(unit(mix(unit(o.d0), unit(o.d1), smooth(0, 1, t)))), q = add(p, d, l);
    A.limb(`fun${j}${n}`, p, q, o.tip && j === N - 1 ? o.tip.map(([t, k]) => [t, r * k]) : [[0, r * .55], [.1, r * .88], [.55, r], [.92, r * .97], [1, r * (j === N - 1 ? .5 : .84)]], { col: (P) => o.fcol(P, t), sc: o.fsc || o.sc, nv: 16, nu: 12, noBall: true, cap: j === N - 1 ? [r * .3, r * (o.tip ? .25 : .55)] : [r * .3, r * .3] });
    p = add(p, d, l * .985);
  });
}

/** Mandibola a lamina: outer/inner = margine esterno e interno [[x,y,z],...] in coordinate del capo. */
function mandible(A, s, M, outer, inner, th, opt, teeth) {
  const n = s > 0 ? 'S' : 'D', z = (p) => [p[0], p[1], p[2] * s];
  const st = outer.map((o, i) => { const a = z(o), b = z(inner[i]), m = i + 1 < outer.length ? i + 1 : i, l = m === i ? i - 1 : i;
    const ax = sub(add(outer[m], inner[m]), add(outer[l], inner[l])); return { a, b, d: unit(cross(z(ax), sub(a, b))).map((v) => v * s), h: th[i], e: 2.2 }; });
  A.loft('mand' + n, st, { M, nu: 30, nv: 28, nc: 5, cap: [th[0] * .5, th[th.length - 1] * .5], ...opt });
  teeth.forEach(([p, q, r], i) => A.limb(`dente${i}${n}`, z(p), z(q), [[0, r], [.55, r * .62], [1, r * .1]], { M, col: opt.tcol || opt.col, nv: 8, nu: 5, nc: 3, noBall: true }));
}

/** Prossimità a un taglio sul profilo: 0..1 */
const cut = (p, L, w) => Math.exp(-((distPoly(p[0], p[1], L) / w) ** 2));
/** Bordo dei tergiti: ogni segmento finisce con un labbro sul successivo. */
const lip = (s, edges, h, w) => edges.reduce((o, e) => o + (s < e ? h * smooth(e - w, e, s) : -h * .6 * Math.exp(-(s - e) / (w * .6))), 0);

/* ================================================================== Camponotus vagus */
function camponotus(q) {
  const A = new Ant(q, 11), blk = hex('#17131a'), dark = hex('#100d12'), red = hex('#5a2417'), pale = hex('#8d7a5c'), gold = hex('#d2b678');
  const S = tracer(140, 235, 155, 12), P = (x, y) => S(x, y);
  const prom = [[412, 62], [436, 110], [460, 165], [466, 255]].map((p) => P(...p)), metan = [[572, 78], [566, 120], [580, 165]].map((p) => P(...p)), low = [[232, 160], [330, 208], [466, 250]].map((p) => P(...p));
  const spir = P(688, 238), spm = P(565, 156), gl = P(704, 306);
  A.loft('meso', trace(S, [[232, 145, 246, 168, .26], [262, 112, 292, 200, .56], [310, 88, 345, 230, .8, 2.2], [370, 73, 410, 246, .91, 2.2], [425, 68, 470, 266, .87, 2.2], [480, 66, 525, 292, .77, 2.2], [540, 75, 590, 318, .68, 2.3], [595, 94, 650, 330, .62, 2.4], [645, 130, 695, 332, .57, 2.4], [685, 178, 720, 327, .5, 2.3], [711, 232, 736, 308, .38], [722, 262, 738, 294, .24]]), {
    nu: 260, nv: 200, cap: [.05, .04], aoDepth: .035,
    disp: (p, s, g, n) => { const d = (c) => Math.hypot(p[0] - c[0], p[1] - c[1]), side = Math.abs(n[2]);
      return -.024 * cut(p, prom, .026) + .01 * cut(p, [[prom[0][0] - .06, prom[0][1]], [prom[3][0] - .06, prom[3][1]]], .05) - .012 * cut(p, metan, .028) - .025 * cut(p, low, .035) * side
        + side * (.03 * bell(d(spir), .085) - .06 * bell(d(spir), .035) + .025 * bell(d(spm), .08) - .05 * bell(d(spm), .035) - .07 * bell(d(gl), .07)); },
    col: (p, s) => mix(blk, dark, clamp(noise(p[0] * 3, p[1] * 3, p[2] * 3))), sc: () => [.8, 0, 0, .06],
  });
  // capo: lunghezza 2,53 mm e larghezza 2,6 mm dalla vista frontale; spessore dal profilo
  const H = joint([-.02, .06], 46, [-.12, -.12]), hh = [[.02, .5, .2, -.24], [-.05, .8, .43, -.42], [-.25, 1.07, .72, -.62], [-.6, 1.24, .92, -.8], [-1, 1.3, .99, -.86], [-1.4, 1.27, .96, -.84], [-1.8, 1.13, .82, -.76], [-2.15, .93, .6, -.6], [-2.4, .7, .4, -.42], [-2.52, .52, .26, -.28]];
  const clyp = [[.0, -1.86], [.3, -1.86], [.42, -1.93], [.52, -2.1], [.66, -2.36]];
  A.loft('capo', hh.map(([x, h, t, b]) => ({ a: [x, t, 0], b: [x, b, 0], h, e: 2.25, m: .02 })), {
    M: H, nu: 230, nv: 200, cap: [.05, .05], aoDepth: .04,
    warp: (p) => [p[0] - .03 * bell(p[2], .5) * smooth(-.4, .1, p[0]), p[1], p[2]],
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      const car = distPoly(x, z, [[-1.6, .31], [-1.42, .38], [-1.23, .43], [-1.05, .4], [-.87, .33]]), so = Math.hypot(x + 1.55, z - .45);
      return f * (.045 * bell(car, .032) * smooth(-.85, -1.15, x) - .09 * bell(so, .085) - .02 * bell(Math.hypot(x + 1.38, z - .54), .12) - .02 * bell(distPoly(z, x, clyp), .036) + .02 * bell(z, .05) * smooth(-1.9, -2.05, x) - .008 * bell(z, .015) * smooth(-1.65, -1.5, x) * smooth(-1.0, -1.2, x)); },
    col: (p, s) => mix(blk, red, .25 * smooth(-2.35, -2.55, p[0])), sc: () => [.7, 0, 0, .0],
  });
  const front = (x, z) => (p, n) => Math.hypot(p[0] - x, p[2] - z) + (n[1] < 0 ? 9 : 0);
  for (const s of [1, -1]) {
    A.eye(A.find('capo', front(-.86, .97 * s)), .265, .155, .09, 33, hex('#4a4146'), -.24 * s);
    mandible(A, s, H, [[-2.14, -.12, .8], [-2.42, -.1, .8], [-2.72, -.13, .62], [-2.92, -.17, .34], [-2.96, -.2, .12]], [[-2.1, -.12, .42], [-2.32, -.1, .3], [-2.46, -.12, .12], [-2.56, -.16, .02], [-2.72, -.2, -.02]], [.16, .15, .11, .075, .05],
      { col: (p) => mix(blk, red, .16 * smooth(-2.6, -2.9, p[0])), tcol: () => dark, sc: () => [0, .5, 0, .1] },
      [[[-2.88, -.2, .13], [-3.05, -.235, .035], .06], [[-2.8, -.2, .07], [-2.93, -.23, .012], .046], [[-2.71, -.2, .045], [-2.82, -.225, .008], .04], [[-2.62, -.19, .035], [-2.7, -.205, .006], .034], [[-2.54, -.17, .03], [-2.6, -.182, .005], .03]]);
    const so = A.find('capo', front(-1.55, .45 * s));
    antenna(A, s, { at: so.p, r: .085, dir: [-.62, .5, .78], scape: 2.35, bow: .1, col: () => mix(blk, red, .12), jcol: () => red, sc: () => [.6, 0, 0, .1],
      d0: [-.9, -.62, .25], d1: [-.6, -.62, -.55], fcol: (p, t) => mix(blk, red, .16), fsc: () => [.8, 0, 0, .3], seg: [[.36, .055], [.3, .056], [.3, .058], [.3, .06], [.29, .062], [.28, .064], [.27, .066], [.26, .067], [.25, .067], [.25, .066], [.36, .062]] });
    // palpi mascellari (6 articoli) e labiali
    let p = ap(H, [-2.3, -.5, .2 * s]); [[-.1, -.9, .5], [-.2, -.9, .2], [.4, -.8, .1], [.7, -.6, 0], [.8, -.5, 0]].forEach((d, j) => { const e = add(p, unit([d[0], d[1], d[2] * s]), .24); A.limb(`palpo${j}${s}`, p, e, [[0, .024], [.5, .032], [1, .024]], { col: () => mix(blk, red, .6), nv: 8, nu: 5, nc: 3, noBall: true }); p = e; });
  }
  // squama del peziolo
  const base = P(790, 318);
  A.loft('pez', [[738, 316, 838, 338, .27], [738, 280, 818, 306, .33], [742, 240, 798, 270, .38], [745, 212, 785, 230, .37], [751, 194, 779, 208, .32], [757, 184, 774, 193, .2]].map(([x, y, X, Y, h]) => ({ a: [...S(x, y), 0], b: [...S(X, Y), 0], h, e: 2.1 })), { M: joint(P(790, 318), -9, P(790, 318)), nu: 60, nv: 80, cap: [.05, .04], col: () => blk, sc: () => [.7, 0, 0, .05], axis: () => [1, 0, 0] });
  A.limb('pezA', [...P(715, 300), 0], [...P(775, 325), 0], [[0, .17, .2], [1, .14, .24]], { col: () => dark });
  A.limb('pezB', [...P(790, 326), 0], [...P(858, 330), 0], [[0, .12, .2], [.6, .07, .11], [1, .12, .15]], { col: () => dark });
  // gastro
  const G = tracer(140, 842, 318, 21), Mg = joint(P(845, 325), -6), edges = [4.85, 6.75, 8.15, 9.1];
  A.loft('gas', trace(G, [[845, 262, 842, 332, .4], [862, 192, 868, 370, .84], [905, 150, 918, 404, 1.12], [960, 135, 984, 432, 1.24, 2.2], [1030, 147, 1050, 458, 1.27, 2.2], [1085, 174, 1102, 478, 1.21, 2.2], [1140, 215, 1150, 492, 1.05, 2.2], [1188, 270, 1188, 494, .8], [1222, 335, 1212, 482, .52], [1238, 392, 1226, 462, .27]]), {
    M: Mg, nu: 230, nv: 170, cap: [.05, .09], aoDepth: .05,
    disp: (p, s, g) => lip(s, edges, .03, .5) - .035 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.4, s),
    col: (p, s) => { let k = 0; for (const e of edges) k = Math.max(k, smooth(e - .2, e - .13, s) * (s < e ? 1 : 0)); return mix(blk, pale, k * .45); }, sc: () => [.7, .12, 0, .1],
  });
  const g = -2.5, at = [P(395, 236), P(610, 322), P(698, 326)].map(([x, y], i) => [x, y + .02, [.42, .36, .33][i]]);
  const cox = [1.2, .66, .66], fem = [1.95, 2.15, 2.75], tib = [1.7, 2.0, 2.7], tar = [2.0, 2.4, 3.1], cr = [1.25, 1.05, 1.05], az = [38, 98, 146], dirs = [[-.35, -.9, .35], [.1, -.85, .5], [.4, -.8, .45]];
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: dirs[i], cox: cox[i], cr: cr[i], fat: 1.28, tro: .25, fem: fem[i], tib: tib[i], tar: tar[i], r: i ? .2 : .23, az: az[i], knee: [92, 88, 96][i], ground: g, col: () => mix(blk, red, .03), tcol: () => mix(blk, red, .32), sc: () => [.5, 0, 0, .05] });

  const top = (p, n) => smooth(.05, .6, n[1]);
  A.fur('hair', ['meso'], { dens: (p, n) => 9 * top(p, n) + 14 * smooth(1.0, 1.3, p[0] - 2.0) * top(p, n), L: [.24, .5], w: .014, incl: 32, col: gold });
  A.fur('hair', ['pez'], { dens: (p, n) => (p[1] > base[1] + .7 ? 42 : 0), L: [.2, .42], w: .013, incl: 25, col: gold });
  A.fur('hair', ['gas'], { dens: () => 17, L: [.28, .5], w: .015, incl: 42, col: gold });
  A.fur('hair', ['gas'], { dens: () => 190, L: [.1, .15], w: .007, incl: 80, jit: 5, col: hex('#a8926a') });
  A.fur('hair', ['meso', 'capo'], { dens: () => 45, L: [.05, .08], w: .006, incl: 78, jit: 6, col: hex('#8d7c60') });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] < .2 || (Math.abs(p[2]) > .62 && p[0] < -.4) ? 0 : 6 + 26 * smooth(-2.1, -2.45, p[0])), L: [.16, .34], w: .013, incl: 35, ds: -1, col: gold });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 60, L: [.07, .12], w: .008, incl: 66, col: hex('#a08a63') });
  A.fur('hair', ['scapoS', 'scapoD'], { dens: () => 45, L: [.05, .09], w: .007, incl: 70, col: hex('#8d7c60') });
  A.fur('hair', Array.from({ length: 11 }, (_, j) => [`fun${j}S`, `fun${j}D`]).flat(), { dens: () => 320, L: [.04, .06], w: .006, incl: 55, col: hex('#7c6850') });
  return { A, ground: g, mat: { rough: .33, freq: [58, 26, 30], amp: [.3, .3, .5], coat: .35, trans: .0 } };
}

/* ================================================================== Crematogaster scutellaris */
function crematogaster(q) {
  const A = new Ant(q, 23), rd = hex('#7f3219'), rdD = hex('#5c1f12'), br = hex('#2e1613'), bk = hex('#1b0f12'), lg = hex('#4d2214'), am = hex('#8a5226'), hairc = hex('#cbb68c');
  const S = tracer(348, 320, 140, 11), P = (x, y) => S(x, y);
  const mg = [[590, 92], [560, 130], [512, 165], [505, 290]].map((p) => P(...p)), pro = [[500, 100], [505, 200], [470, 226]].map((p) => P(...p)), spir = P(662, 180), gl = P(705, 268);
  A.loft('meso', trace(S, [[318, 120, 326, 152, .11], [342, 92, 358, 180, .21], [378, 58, 402, 204, .312, 2.2], [425, 38, 450, 218, .338, 2.2], [480, 42, 495, 246, .3, 2.2], [532, 66, 542, 288, .255, 2.3], [570, 98, 580, 302, .227, 2.4], [588, 119, 600, 307, .216, 2.4], [610, 113, 626, 310, .235, 2.6], [655, 118, 660, 310, .238, 2.6], [688, 140, 694, 309, .22, 2.5], [708, 185, 714, 306, .17], [721, 232, 726, 296, .1]]), {
    nu: 230, nv: 170, cap: [.03, .02], aoDepth: .02,
    disp: (p, s, g, n) => { const d = (c) => Math.hypot(p[0] - c[0], p[1] - c[1]), side = Math.abs(n[2]), sp = P(441, 30);
      return -.022 * cut(p, mg, .016) - .012 * cut(p, pro, .014) * side + .026 * bell(d(sp), .035) * bell(p[2], .06) + side * (.02 * bell(d(spir), .035) - .035 * bell(d(spir), .014) + .022 * bell(d(gl), .05)); },
    col: (p) => mix(br, bk, noise(p[0] * 6, p[1] * 6, p[2] * 6)), sc: (p, s, g, n) => [.15, s < 5.5 ? .75 : 1, 0, .04],
  });
  for (const s of [1, -1]) { // spine propodeali: dirette indietro, divergenti
    const b = P(640, 170), t = P(736, 143);
    A.limb('spina' + s, [b[0], b[1], .13 * s], [t[0] + .01, t[1] + .01, .245 * s], [[0, .06, .05], [.22, .072, .062], [.42, .046, .04], [.7, .02], [1, .003]], { col: () => br, sc: () => [0, .3, 0, 0], nv: 16, nu: 16, noBall: true });
  }
  const H = joint([-.015, .02], 42, [-.02, -.05]);
  const clyp = [[0, -.77], [.12, -.775], [.17, -.83], [.27, -.93]];
  A.loft('capo', [[.01, .22, .11, -.14], [-.03, .345, .235, -.24], [-.1, .445, .33, -.33], [-.25, .51, .41, -.4], [-.45, .522, .43, -.42], [-.65, .497, .385, -.4], [-.83, .425, .29, -.34], [-.94, .38, .2, -.27], [-1.0, .3, .12, -.2]].map(([x, h, t, b]) => ({ a: [x, t, 0], b: [x, b, 0], h, e: 2.35 })), {
    M: H, nu: 220, nv: 190, cap: [.02, .03], aoDepth: .02,
    warp: (p) => [p[0] - .035 * bell(p[2], .16) * smooth(-.25, .03, p[0]), p[1], p[2]],
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      return f * (.016 * bell(distPoly(x, z, [[-.8, .17], [-.68, .18], [-.6, .21]]), .014) - .045 * bell(Math.hypot(x + .775, z - .225), .038) - .015 * bell(Math.hypot(x + .7, z - .25), .06) - .008 * bell(distPoly(z, x, clyp), .016)); },
    col: (p, s, g, n) => mix(mix(rd, rdD, .45 * noise(p[0] * 4, p[1] * 4, p[2] * 4)), rdD, .8 * smooth(-.85, -1.02, p[0])), sc: (p, s, g, n) => [.12, .55 * smooth(-.4, -.7, p[0]) * smooth(.12, .3, Math.abs(p[2])), 0, 0],
  });
  const front = (x, z) => (p, n) => Math.hypot(p[0] - x, p[2] - z) + (n[1] < 0 ? 9 : 0);
  for (const s of [1, -1]) {
    A.eye(A.find('capo', (p) => Math.hypot(p[0] + .4, p[1] - .06) + (p[2] * s < 0 ? 9 : 0)), .125, .092, .055, 13, hex('#1a1416'));
    mandible(A, s, H, [[-.88, -.09, .3], [-1.0, -.09, .29], [-1.1, -.11, .2], [-1.16, -.13, .08], [-1.17, -.14, .03]], [[-.86, -.09, .15], [-.93, -.09, .1], [-.98, -.11, .03], [-1.02, -.13, 0], [-1.08, -.14, -.005]], [.065, .06, .045, .03, .02],
      { col: () => mix(rdD, am, .25), tcol: () => bk, sc: () => [0, .9, 0, .05] },
      [[[-1.14, -.14, .035], [-1.21, -.158, .012], .024], [[-1.1, -.14, .022], [-1.152, -.152, .004], .018], [[-1.06, -.135, .016], [-1.1, -.146, .002], .015], [[-1.025, -.13, .012], [-1.055, -.137, .002], .012]]);
    const so = A.find('capo', front(-.78, .225 * s));
    antenna(A, s, { at: so.p, r: .042, dir: [-.45, .42, .8], scape: .79, bow: .03, col: () => mix(lg, rd, .3), jcol: () => am, sc: () => [.3, 0, 0, .1],
      d0: [-.85, -.45, .35], d1: [-.7, -.6, -.4], fcol: (p, t) => mix(rdD, am, .5 * (1 - smooth(.6, .95, t)) + .08), fsc: () => [.4, 0, 0, .25],
      seg: [[.11, .034], [.058, .033], [.054, .034], [.054, .036], [.055, .039], [.06, .043], [.068, .048], [.11, .052], [.15, .062], [.285, .071]] });
  }
  A.loft('pez', trace(S, [[730, 222, 736, 274, .1, 2.6], [750, 190, 760, 286, .165, 2.9], [780, 156, 788, 272, .16, 3], [812, 128, 816, 250, .13, 3], [840, 116, 842, 212, .105, 2.8], [858, 134, 862, 182, .07]].map((q) => q)), { nu: 70, nv: 90, cap: [.02, .02], col: () => mix(br, lg, .2), sc: () => [.2, .5, 0, .05] });
  A.limb('pezA', [...P(712, 276), 0], [...P(748, 246), 0], [[0, .06, .09], [.5, .062, .075], [1, .07, .08]], { col: () => br, sc: () => [.2, .4, 0, .05] });
  A.limb('pezB', [...P(846, 158), 0], [...P(872, 142), 0], [[0, .06, .065], [1, .07, .07]], { col: () => br });
  A.loft('ppz', trace(S, [[850, 118, 862, 166, .075], [868, 90, 882, 182, .132], [905, 84, 912, 192, .145], [936, 96, 938, 184, .12], [956, 118, 954, 166, .08]]), { nu: 60, nv: 80, cap: [.015, .02], col: () => br, sc: () => [.2, .35, 0, .03], aoDepth: .02,
    disp: (p, s, g, n) => -.028 * bell(p[2], .034) * smooth(.1, .7, n[1]) * smooth(.3, 1.2, s) });
  // il gastro si aggancia al postpeziolo con la faccia dorsale (carattere del genere)
  const G = tracer(348, 948, 142, 0), Mg = joint(P(950, 138), -9), edges = [5.0, 5.95, 6.75, 7.4];
  A.loft('gas', trace(G, [[916, 152, 900, 186, .13], [938, 122, 908, 234, .45], [1000, 109, 962, 292, .56, 2.2], [1078, 110, 1058, 330, .61, 2.2], [1150, 126, 1140, 334, .615, 2.2], [1212, 150, 1210, 308, .53], [1272, 172, 1272, 274, .34], [1330, 188, 1326, 242, .17], [1370, 197, 1366, 218, .06]]), {
    M: Mg, nu: 230, nv: 180, cap: [.015, .04], aoDepth: .025,
    warp: (p, s) => { const k = smooth(.1, 1, s) * (1 - smooth(1, 2.6, s)); return [p[0] + k * (.09 * bell(p[2], .13) - .05 * smooth(.1, .4, Math.abs(p[2]))), p[1] - k * .03 * bell(p[2], .12), p[2]]; },
    disp: (p, s, g) => lip(s, edges, .007, .45) - .014 * bell(Math.abs(Math.sin(g / 2)) - .84, .012) * smooth(.8, 1.6, s),
    col: (p, s) => { let k = 0; for (const e of edges) k = Math.max(k, smooth(e - .12, e - .06, s) * (s < e ? 1 : 0)); return mix(mix(bk, br, .5 * (1 - smooth(0, 2, s))), am, .45 * k); }, sc: () => [.3, .1, 0, -.02],
  });
  const gt = ap(Mg, [...G(1372, 207), 0]); A.limb('acul', gt, add(gt, unit([1, -.1, 0]), .09), [[0, .018], [.5, .01], [1, .002]], { col: () => am, nv: 8, nu: 5, noBall: true });
  const g = -.98, at = [P(440, 216), P(585, 302), P(672, 306)].map(([x, y], i) => [x, y + .015, [.16, .15, .14][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: [[-.3, -.9, .3], [.05, -.85, .5], [.35, -.8, .45]][i], cox: [.32, .22, .22][i], tro: .09, fem: [.74, .78, 1.0][i], tib: [.56, .6, .8][i], tar: [.6, .66, .9][i], r: .074, fat: 1.12, az: [40, 98, 144][i], knee: [95, 92, 100][i], ground: g,
    col: () => mix(lg, br, .4), tcol: () => am, sc: () => [.3, .15, 0, .03], spur: i ? 0 : 1 });

  A.fur('hair', ['capo'], { dens: () => 520, L: [.05, .075], w: .0048, incl: 70, jit: 6, ds: -1, lat: -.7, gap: .032, col: hairc });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] > 0 ? 4 + 45 * smooth(-.9, -.99, p[0]) : 3), L: [.09, .17], w: .007, incl: 25, ds: -1, col: hairc });
  A.fur('hair', ['meso'], { dens: () => 260, L: [.045, .07], w: .0045, gap: .035, incl: 66, col: hairc });
  A.fur('hair', ['pez', 'ppz'], { dens: (p, n) => 34 * smooth(.1, .6, n[1]), L: [.09, .16], w: .007, incl: 22, col: hairc });
  A.fur('hair', ['meso'], { dens: (p, n) => 14 * smooth(.3, .8, n[1]), L: [.09, .16], w: .007, incl: 22, col: hairc });
  A.fur('hair', ['gas'], { dens: () => 560, L: [.06, .085], w: .0048, incl: 75, jit: 5, gap: .034, col: hairc });
  A.fur('hair', ['gas'], { dens: (p, s0, s) => (s > 4.6 ? 45 : 5), L: [.09, .16], w: .007, incl: 35, col: hairc });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 480, L: [.035, .055], w: .0045, incl: 60, col: hairc });
  A.fur('hair', ['S', 'D'].flatMap((n) => ['scapo' + n, ...Array.from({ length: 10 }, (_, j) => `fun${j}${n}`)]), { dens: () => 900, L: [.03, .045], w: .004, incl: 50, col: hairc });
  return { A, ground: g, mat: { rough: .3, freq: [95, 78, 60], amp: [.3, .65, .5], coat: .3, trans: .03 } };
}

/* ================================================================== Strumigenys argiola */
function strumigenys(q) {
  const A = new Ant(q, 5), am = hex('#76502d'), amD = hex('#5c351c'), leg0 = hex('#845729'), gs = hex('#5e4322'), olive = hex('#86692f'), sponge = hex('#bca974'), pale = hex('#b8965c'), shell = hex('#cdb088');
  const S = tracer(715, 215, 228, 5), P = (x, y) => S(x, y);
  const suture = [[405, 160], [392, 225], [380, 300]].map((p) => P(...p)), step = P(476, 168), obl = [[408, 232], [450, 262], [490, 316]].map((p) => P(...p)), met = [[492, 190], [500, 262], [512, 322]].map((p) => P(...p));
  A.loft('meso', trace(S, [[212, 216, 222, 242, .055], [240, 192, 256, 262, .102], [285, 175, 306, 290, .13, 2.3], [340, 167, 360, 304, .126, 2.3], [368, 165, 386, 282, .113, 2.3], [400, 164, 425, 314, .1, 2.4], [450, 163, 470, 328, .077, 2.5], [474, 168, 494, 334, .067, 2.5], [488, 184, 510, 338, .064, 2.5], [535, 190, 550, 340, .066, 2.4], [566, 198, 580, 344, .061, 2.2], [582, 236, 596, 344, .05], [602, 292, 610, 342, .036]]), {
    nu: 200, nv: 150, cap: [.012, .01], aoDepth: .012,
    disp: (p, s, g, n) => -.007 * cut(p, suture, .009) * Math.abs(n[2]) - .007 * cut(p, obl, .01) * Math.abs(n[2]) - .006 * cut(p, met, .008) * Math.abs(n[2]) + .004 * bell(p[0] - step[0], .012) * smooth(.2, .8, n[1]),
    col: (p, s, g, n) => mix(am, amD, .6 * noise(p[0] * 14, p[1] * 14, p[2] * 14) + .2 * Math.abs(n[2])),
    sc: (p, s, g, n) => { const smoothSide = smooth(.4, .8, Math.abs(n[2])) * smooth(3.4, 4, s); const k = (1 - .92 * smoothSide) * (1 - .92 * smooth(6, 6.3, s)); return [1.1 * k, 0, .4 * k, .2 * k]; },
  });
  for (const s of [1, -1]) { const b = P(560, 212), t = P(589, 207), d = P(604, 285);
    A.limb('dentep' + s, [b[0], b[1], .045 * s], [t[0], t[1], .054 * s], [[0, .018, .008], [.5, .009, .005], [1, .002]], { col: () => am, sc: () => [0, 0, .5, 0], noBall: true });
    A.loft('lamella' + s, [{ a: [t[0] - .008, t[1] - .004, .05 * s], b: [b[0] + .008, b[1] - .012, .047 * s], h: .004 }, { a: [t[0] + .012, (t[1] + d[1]) / 2, .047 * s], b: [t[0] - .014, (t[1] + d[1]) / 2, .043 * s], h: .004 }, { a: [d[0] + .024, d[1], .037 * s], b: [d[0] - .02, d[1], .033 * s], h: .004 }], { nu: 16, nv: 16, nc: 3, cap: [.004, .01], foam: true, col: () => sponge, noBall: true }); }
  // area liscia e senza squame attorno all'occhio e sopra lo scapo
  const bare = (p, n) => smooth(.046, .024, distPoly(p[0], p[1], [[-.36, -.005], [-.13, -.03]])) * smooth(.45, .7, Math.abs(n[2]));
  const H = joint([-.004, .002], 34, [-.02, -.02]);
  A.loft('capo', [[.004, .1, .04, -.05], [-.012, .15, .078, -.08], [-.04, .188, .105, -.105], [-.11, .219, .134, -.132], [-.2, .207, .134, -.134], [-.27, .173, .117, -.122], [-.33, .134, .095, -.105], [-.39, .11, .074, -.082], [-.44, .088, .046, -.052]].map(([x, h, t, b]) => ({ a: [x, t, 0], b: [x, b, 0], h, e: 2.2, m: .06 })), {
    M: H, nu: 200, nv: 180, cap: [.012, .012], aoDepth: .012,
    warp: (p) => [p[0] - (p[0] > -.12 ? .04 * bell(p[2], .075) * smooth(-.12, -.03, p[0]) : 0), p[1], p[2]],
    // scrobo antennale: solco laterale sotto il margine del capo
    disp: (p, s, g, n) => { const z = Math.abs(p[2]); return -.013 * bell(distPoly(p[0], p[1], [[-.36, .0], [-.2, .0]]), .024) * smooth(.4, .85, Math.abs(n[2])) - .02 * bell(Math.hypot(p[0] + .345, p[1] - .015), .02) * smooth(.3, .7, Math.abs(n[2])) - .003 * bell(distPoly(z, p[0], [[0, -.36], [.05, -.36], [.085, -.42]]), .008) * smooth(.3, .7, n[1]); },
    col: (p) => mix(am, amD, .55 * noise(p[0] * 14, p[1] * 14, p[2] * 14)), sc: (p, s, g, n) => { const k = 1 - .95 * bare(p, n); return [1.1 * k, 0, .4 * k, .22 * k]; },
  });
  const front = (x, z) => (p, n) => Math.hypot(p[0] - x, p[2] - z) + (n[1] < 0 ? 9 : 0);
  for (const s of [1, -1]) {
    A.eye(A.find('capo', (p) => Math.hypot(p[0] + .21, p[1] + .045) + (p[2] * s < 0 ? 9 : 0)), .009, .008, .005, 3, hex('#2b1a12')); // stima: occhio minuto, ventrolaterale
    const y = -.012, O = [[-.42, y, .088], [-.5, y, .089], [-.56, y, .078], [-.61, y, .052], [-.638, y, .03]], I = [[-.42, y, .032], [-.5, y, .036], [-.56, y, .033], [-.602, y, .02], [-.622, y, .01]];
    const inn = (t) => { const f = t * 4, i = Math.min(3, Math.floor(f)); return mix(I[i], I[i + 1], f - i); };
    const teeth = Array.from({ length: 7 }, (_, j) => { const p = inn(.27 + j * .102), l = j % 2 ? .017 : .025; return [add(p, [0, 0, .003]), [p[0] - .004, p[1] - .004, p[2] - l], .0032]; });
    teeth.push([[-.636, y + .004 * s, .026], [-.645, y + .008 * s, -.072], .008], [[-.622, y - .004 * s, .02], [-.626, y - .006 * s, -.036], .0055]);
    mandible(A, s, H, O, I, [.026, .024, .021, .016, .01], { col: () => am, tcol: () => mix(am, pale, .35), sc: () => [0, 0, .5, .08] }, teeth);
    A.limb('labro' + s, ap(H, [-.42, -.012, .0155 * s]), ap(H, [-.543, -.016, .0085 * s]), [[0, .008, .0185], [.35, .007, .0165], [.65, .005, .009], [.85, .003, .004], [1, .0015]], { col: () => mix(am, olive, .75), nv: 10, noBall: true });
    const so = A.find('capo', (p) => Math.hypot(p[0] + .345, p[1] - .015) + (p[2] * s < 0 ? 9 : 0));
    const sc = [0, 0, .55, .12];
    // 4 articoli in tutto (scapo + 3): carattere di S. argiola
    antenna(A, s, { at: so.p, r: .017, dir: [-.22, .16, .95], up: [-1, .1, .2], scape: .2, bow: .02, col: () => leg0, jcol: () => am, sc: () => sc, shape: [[0, .012], [.14, .019, .015], [.4, .028, .018], [.72, .034, .018], [.92, .028, .017], [1, .018, .015]],
      d0: [-.82, -.5, .1], d1: [-.86, -.5, .16], fcol: (p, t) => mix(leg0, pale, .06 * t), fsc: () => sc, tip: [[0, .5], [.1, .78], [.42, 1], [.78, .74], [1, .24]], seg: [[.05, .017], [.095, .024], [.25, .032]] });
  }
  // peziolo: peduncolo + nodo; postpeziolo discoidale; tessuto spongioso ventrale e posteriore
  const p0 = P(604, 318), nd = [p0[0] + .125, p0[1] + .075], foam = { foam: true, col: (p) => mix(sponge, pale, .35 * noise(p[0] * 40, p[1] * 40, p[2] * 40)), noBall: true, disp: (p) => .009 * (noise(p[0] * 50, p[1] * 50, p[2] * 50) - .5) };
  A.limb('pezA', [p0[0] - .02, p0[1], 0], [nd[0] - .01, nd[1] - .02, 0], [[0, .03, .034], [.5, .022, .028], [1, .038, .04]], { col: () => am, sc: () => [.8, 0, .4, .14] });
  const N = (dx0, t, b, h, dx = dx0 * .72) => ({ a: [nd[0] + dx, nd[1] + t, 0], b: [nd[0] + dx, nd[1] + b, 0], h, e: 2.4 });
  A.loft('pez', [N(-.105, -.033, -.072, .022), N(-.075, -.012, -.068, .03), N(-.045, .03, -.035, .04), N(-.025, .068, -.045, .058), N(.01, .074, -.045, .062), N(.045, .055, -.04, .056), N(.062, .02, -.03, .04)], { nu: 40, nv: 60, cap: [.01, .008], col: () => am, sc: () => [.8, 0, .4, .14] });
  A.loft('spugnaP', [N(-.17, -.05, -.095, .006), N(-.09, -.03, -.112, .008), N(-.01, -.02, -.105, .01), N(.06, -.01, -.095, .015), N(.12, -.005, -.06, .016)], { nu: 30, nv: 28, cap: [.006, .006], ...foam });
  A.loft('spugnaL', [N(.05, .03, -.03, .068), N(.068, .03, -.035, .07)], { nu: 14, nv: 50, cap: [.008, .012], ...foam });
  const pp = [nd[0] + .128, nd[1] + .01], Q = (dx, t, b, h) => ({ a: [pp[0] + dx * 1.18, pp[1] + t, 0], b: [pp[0] + dx * 1.18, pp[1] + b, 0], h: h * 1.1, e: 2.3 });
  A.limb('pezB', [nd[0], nd[1], 0], [pp[0], pp[1], 0], [[0, .03, .034], [.5, .024, .03], [1, .03, .036]], { nu: 16, nv: 40, col: () => amD, sc: () => [0, .3, 0, 0] });
  A.loft('ppz', [Q(-.062, .02, -.02, .05), Q(-.04, .056, -.03, .095), Q(0, .07, -.035, .11), Q(.04, .058, -.03, .1), Q(.062, .03, -.02, .07)], { nu: 50, nv: 70, cap: [.01, .01], col: () => mix(am, gs, .3), sc: () => [0, .3, .1, 0] });
  A.loft('spugnaV', [Q(-.065, -.015, -.05, .05), Q(-.02, -.01, -.105, .085), Q(.035, -.01, -.11, .09), Q(.075, -.005, -.06, .07)], { nu: 40, nv: 50, cap: [.01, .012], ...foam });
  for (const s of [1, -1]) A.loft('spugnaS' + s, [[-.02, .0, -.05, .03], [.02, .025, -.065, .045], [.06, .02, -.06, .04], [.085, -.005, -.045, .025]].map(([x, t, b, h]) => ({ a: [pp[0] + x, pp[1] + t, .098 * s], b: [pp[0] + x, pp[1] + b, .09 * s], h, e: 2 })), { nu: 26, nv: 34, cap: [.01, .012], ...foam });
  A.loft('spugnaC', [Q(.045, .045, -.03, .118), Q(.068, .05, -.04, .13)], { nu: 14, nv: 60, cap: [.01, .015], ...foam });
  const Mg = joint([pp[0] + .082, pp[1] + .0], -12), E = [6.0, 6.7, 7.3];
  A.loft('gas', [[0, .055, -.06, .12], [.05, .105, -.13, .175], [.13, .135, -.175, .205], [.22, .142, -.19, .212], [.31, .125, -.182, .2], [.39, .085, -.155, .165], [.44, .04, -.125, .125], [.475, -.005, -.1, .08], [.5, -.04, -.085, .04]].map(([x, t, b, h]) => ({ a: [x, t, 0], b: [x, b, 0], h, e: 2.15 })), {
    M: Mg, nu: 200, nv: 260, cap: [.01, .015], aoDepth: .01, disp: (p, s, g) => .0015 * Math.cos(g * 42) * (1 - smooth(.8, 1.8, s)) * smooth(-.2, .3, s) + lip(s, E, .004, .4) - .007 * bell(Math.abs(Math.sin(g / 2)) - .88, .015),
    col: (p, s, g) => mix(gs, olive, .75 * smooth(1.6, 2.6, Math.abs(g > Math.PI ? 2 * Math.PI - g : g)) + .3 * (1 - smooth(0, 1.6, s))),
    sc: () => [0, 0, 0, -.04],
  });
  const st = ap(Mg, [.505, -.062, 0]); A.limb('acul', st, add(st, unit([1, -.32, 0]), .15), [[0, .009], [.4, .005], [1, .0008]], { col: () => leg0, nv: 8, nu: 8, bow: .006, noBall: true });
  const g = -.47, at = [P(385, 298), P(505, 334), P(568, 340)].map(([x, y], i) => [x, y + .008, [.06, .045, .042][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: [[-.2, -.9, .35], [.05, -.85, .55], [.3, -.8, .5]][i], cox: [.13, .095, .095][i], tro: .035, fem: [.29, .28, .37][i], tib: [.21, .2, .27][i], tar: [.22, .23, .3][i], r: .032, fat: 1.02, tibFat: .74, az: [44, 98, 142][i], knee: [100, 98, 104][i], ground: g,
    col: () => mix(leg0, am, .35), tcol: () => leg0, sc: () => [0, 0, .5, .1], spur: 0 });

  // peli a squama, orbicolari, su capo e pronoto; peli a spatola sul gastro
  A.fur('scale', ['capo'], { dens: (p, n) => (n[1] > -.1 && bare(p, n) < .3 && p[0] > -.375 ? 3600 : 0), L: [.023, .035], w: 1, ds: -1, lat: -.8, gap: .034, tilt: 9, col: shell });
  A.fur('scale', ['capo'], { dens: (p, n) => (n[1] > 0 && p[0] < -.375 && p[0] > -.425 ? 6000 : 0), L: [.014, .019], w: 1, ds: -1, lat: -.8, gap: .021, tilt: 9, col: shell }); // clipeo: squame più piccole
  A.fur('scale', ['meso'], { dens: (p, n, s) => (s > .8 && s < 5.4 ? 2600 * smooth(-.1, .3, n[1]) : 0), L: [.013, .018], w: 1, gap: .023, tilt: 9, col: shell });
  A.fur('scale', ['pez', 'ppz'], { dens: (p, n) => 900 * smooth(.3, .6, n[1]), L: [.012, .016], w: 1, gap: .035, tilt: 9, col: shell });
  A.fur('spat', ['gas'], { dens: (p, n) => (n[1] > -.1 ? 420 : 0), L: [.05, .066], w: .008, incl: 28, gap: .055, col: pale });
  A.fur('spat', ['pez', 'ppz'], { dens: (p, n, s) => 130 * smooth(.5, .9, n[1]), L: [.032, .045], w: .008, incl: 28, gap: .05, col: pale });
  A.fur('hair', ['gas'], { dens: (p, n) => (n[1] < 0 ? 380 : 0), L: [.03, .045], w: .0025, incl: 55, col: pale });
  A.fur('scale', ['scapoS', 'scapoD'], { dens: (p, n) => (n[0] < -.55 ? 9000 : 0), L: [.022, .028], w: 1, gap: .014, tilt: 48, col: shell }); // frangia sul margine anteriore
  A.fur('scale', ['scapoS', 'scapoD'], { dens: (p, n) => (n[0] < -.4 ? 0 : 1500), L: [.013, .017], w: 1, gap: .024, tilt: 10, col: shell });
  A.fur('hair', [...['S', 'D'].flatMap((n) => [0, 1, 2].map((j) => `fun${j}${n}`)), 'mandS', 'mandD', ...legNames(['coxa', 'fem', 'tib', 'tar0'])], { dens: () => 5200, L: [.013, .02], w: .0022, incl: 62, col: pale });
  return { A, ground: g, mat: { rough: .42, freq: [150, 110, 190], amp: [.3, .6, .62], coat: .12, trans: .14 } };
}

export const SPECIES = {
  'camponotus-vagus': { name: 'Camponotus vagus', author: '(Scopoli, 1763)', sub: 'Formicinae', make: camponotus, code: 'antweb1060047',
    traits: ['Un solo segmento tra mesosoma e gastro: una squama verticale', 'Dorso del mesosoma ad arco continuo', 'Nera, con lunghe setole dorate anche sul gastro', 'Antenne inserite lontano dal clipeo, 12 articoli'] },
  'crematogaster-scutellaris': { name: 'Crematogaster scutellaris', author: '(Olivier, 1792)', sub: 'Myrmicinae', make: crematogaster, code: 'antweb1060020',
    traits: ['Gastro a cuore visto dall’alto, appuntito all’indietro', 'Postpeziolo attaccato alla faccia dorsale del gastro', 'Capo rosso, mesosoma e gastro bruno-neri', 'Due spine sul propodeo; 11 articoli antennali, clava di 3'] },
  'strumigenys-argiola': { name: 'Strumigenys argiola', author: '(Emery, 1869)', sub: 'Myrmicinae', make: strumigenys, code: 'casent0280693',
    traits: ['Capo a pera con peli trasformati in squame rotonde', 'Mandibole sottili e arcuate, con denti apicali incrociati', 'Antenne di soli 4 articoli', 'Tessuto spongioso chiaro attorno a peziolo e postpeziolo'] },
};

/** Costruisce una specie. quality 1 = desktop, 0.35 = telefono. */
export function buildAnt(id, quality = 1) {
  const { A, ground, mat } = SPECIES[id].make(quality);
  A.bake(ground);
  const group = new THREE.Group(), geo = A.build(), body = new THREE.Mesh(geo, cuticle(mat));
  body.castShadow = body.receiveShadow = true; group.add(body);
  if (A.idxF.length) group.add(foamMesh(A, geo, 46));
  let hairs = 0, tris = (A.idx.length + A.idxF.length) / 3;
  const thin = quality < .6 ? 2 : 1;
  for (const [k, l] of Object.entries(A.hairs)) { const li = k.startsWith('hair') && l.length > 1500 && thin > 1 ? l.filter((_, i) => i % thin === 0) : l; const m = furMesh(k, li); group.add(m); hairs += li.length; tris += li.length * m.geometry.index.count / 3; }
  if (A.lenses.length) { const m = lensMesh(A.lenses); group.add(m); tris += A.lenses.length * m.geometry.index.count / 3; }
  group.position.y = -ground;
  const b = geo.boundingBox;
  // lunghezza approssimata a corpo disteso: capo (senza mandibole) + mesosoma + vita + gastro
  const ext = (n, world) => { const P = A.parts[n]; let a = 1e9, z = -1e9; for (let i = 0; i < P.local.length; i++) { const x = world ? A.pos[(P.base + i) * 3] : P.local[i][0]; a = Math.min(a, x); z = Math.max(z, x); } return [a, z]; };
  const L = (n) => { const [a, z] = ext(n); return z - a; }, tl = L('capo') + L('meso') + L('gas') + Math.max(0, ext('gas', true)[0] - ext('meso', true)[1]);
  const frame = (n) => { const P = A.parts[n], c = new THREE.Vector3(); const bb = new THREE.Box3(); P.local.forEach((p) => bb.expandByPoint(c.set(...p))); const ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); const M = P.M; return { c: ctr.applyMatrix4(M).add(group.position), up: new THREE.Vector3(1, 0, 0).transformDirection(M), n: new THREE.Vector3(0, 1, 0).transformDirection(M), size: sz }; };
  const bb = new THREE.Box3(); for (const n of ['capo', 'meso', 'gas', 'pez']) { const P = A.parts[n]; for (let i = P.base; i < P.base + P.R * P.nv; i++) bb.expandByPoint(new THREE.Vector3(A.pos[i * 3], A.pos[i * 3 + 1] - ground, A.pos[i * 3 + 2])); }
  return { group, tris: Math.round(tris), hairs, tl, box: b.clone().translate(group.position), body: bb, frame, ant: A };
}
