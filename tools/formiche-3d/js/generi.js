/**
 * Cinque generi aggiunti al pilota. Le righe di numeri sono pixel letti sulle foto AntWeb, convertiti in mm
 * con la barra di scala; le parti marcate "stima" non si leggono in nessuna vista.
 */
import { Ant, tracer, trace, smooth, bell, mix, hex, noise, distPoly, vec } from './gen.js';
import { joint, ap, leg, legNames, antenna, mandible, cut, lip } from './pezzi.js';
const { add, unit } = vec;

/** Sezioni del capo: [x, semilarghezza, alto, basso], x = 0 all'occipite e negativo verso la bocca. */
export const headRows = (rows, e) => rows.map(([x, h, t, b]) => ({ a: [x, t, 0], b: [x, b, 0], h, e }));
/** Squame del peziolo: dalla base alla cima, `a` sul davanti e `b` dietro. */
export const front = (x, z) => (p, n) => Math.hypot(p[0] - x, p[2] - z) + (n[1] < 0 ? 9 : 0);
export const side = (x, y, s) => (p) => Math.hypot(p[0] - x, p[1] - y) + (p[2] * s < 0 ? 9 : 0);
export const funNames = (n) => ['S', 'D'].flatMap((k) => Array.from({ length: n }, (_, j) => `fun${j}${k}`));
export const near = (p, c) => Math.hypot(p[0] - c[0], p[1] - c[1]);
export const spiracle = (p, c, r) => .32 * r * bell(near(p, c), r) - .5 * r * bell(near(p, c), r * .4);
export const ocelli = (A, x0, x1, z, r) => { for (const [x, y] of [[x0, 0], [x1, z], [x1, -z]]) A.eye(A.find('capo', front(x, y)), r, r, r * .6, 1, hex('#3a2c26'), 0, .45); };
export const palps = (A, H, at, s, L, r, col, dirs) => { let p = ap(H, [at[0], at[1], at[2] * s]); dirs.forEach((d, j) => { const e = add(p, unit([d[0], d[1], d[2] * s]), L); A.limb(`palpo${j}${s}`, p, e, [[0, r * .75], [.5, r], [1, r * .75]], { col, nv: 8, nu: 5, nc: 3, noBall: true }); p = e; }); };
/** Palpi labiali: più corti e più vicini alla linea mediana dei mascellari. */
/** Riferimento della bocca: coordinate della Formica riportate al capo k volte più piccolo con margine del clipeo in x0. */
export const telaio = (x0, y0, k) => ({ k, v: ([x, y, z]) => [x0 + (x + 1.73) * k, y0 + (y + .05) * k, z * k], u: (p) => [(p[0] - x0) / k - 1.73, (p[1] - y0) / k - .05, p[2] / k] });
/** Cavità boccale: 0 fuori, 1 dentro. Angolo e larghezza non cambiano scavando verso il perno, quindi vale prima e dopo lo scavo. */
const PERNO = [-1.24, -.02];
export const bocca = (T, p, m = .1) => { const [x, y, z] = T.u(p), dx = PERNO[0] - x, dy = PERNO[1] - y; if (dx < -.12 || Math.hypot(dx, dy) < .02) return 0; const a = Math.atan2(dy, dx) * 57.3, w = .315 - .1 * smooth(35, 85, a); return smooth(1 + m, 1 - m, (Math.abs((a - 38) / 47) ** 3 + Math.abs(z / w) ** 3) ** (1 / 3)); };
export const scava = (T, p) => { const b = bocca(T, p); if (!b) return p; const [x, y, z] = T.u(p), k = 1 - .5 * b; return T.v([PERNO[0] + (x - PERNO[0]) * k, PERNO[1] + (y - PERNO[1]) * k, z]); };
/** Apparato boccale socchiuso: labbro superiore, mascelle (stipite e galea), labbro inferiore (premento e glossa). Forme schematiche. */
export const apparato = (A, H, T, o) => {
  const v = T.v, k = T.k, r = (l) => l.map(([t, a, b]) => [t, a * k, (b ?? a) * k]), pal = o.pale, m = (n, p, q, l, opt) => A.limb(n, v(p), v(q), r(l), { M: H, noBall: true, sc: () => [0, 0, 0, .05], ...opt });
  // labbro superiore: lamina bilobata appesa sotto il clipeo
  A.loft('labrum', [[-1.69, .085, .2], [-1.735, .07, .24], [-1.775, .03, .245], [-1.795, -.015, .22], [-1.8, -.045, .175], [-1.795, -.06, .11]].map(([x, y, h], i) => ({ a: v([x - .016, y + .006, 0]), b: v([x + .016, y - .006, 0]), d: [0, 0, 1], h: h * k, e: 2.6 })), { M: H, nu: 50, nv: 70, cap: [.01 * k, .008 * k], warp: (p) => { const [x, y, z] = T.u(p); return v([x + .05 * (z / .25) ** 2, y + .055 * bell(z, .035) * smooth(.0, -.05, y), z]); }, col: (p, s) => mix(o.col, pal, .1 + .4 * smooth(2, 5, s)), sc: () => [.5, 0, 0, .12] });
  // labbro inferiore: mento, premento a barchetta, glossa chiara a creste sporgente
  m('mento', [-1.2, -.455, 0], [-1.37, -.4, 0], [[0, .03, .055], [.4, .05, .085], [1, .04, .07]], { col: () => o.scu, nv: 24, nu: 16 });
  m('premento', [-1.34, -.4, 0], [-1.68, -.275, 0], [[0, .035, .05], [.25, .055, .098], [.7, .058, .112], [1, .038, .085]], { col: (p, s) => mix(o.col, pal, .15 * s), nv: 34, nu: 30 });
  m('glossa', [-1.66, -.265, 0], [-1.86, -.29, 0], [[0, .03, .05], [.3, .042, .078], [.7, .04, .09], [.92, .026, .07], [1, .012, .04]], { col: () => pal, nv: 40, nu: 50, bow: .02 * k, up: [0, 1, 0], disp: (p, s) => .0035 * k * Math.sin(s * 40), sc: () => [0, 0, 0, .1] });
  for (const s of [1, -1]) {
    m('paraglo' + s, [-1.65, -.25, .05 * s], [-1.76, -.25, .1 * s], [[0, .02, .022], [.6, .018, .024], [1, .006]], { col: () => pal, nv: 14, nu: 10 });
    m('stipite' + s, [-1.2, -.415, .185 * s], [-1.6, -.275, .205 * s], [[0, .025, .045], [.2, .042, .08], [.7, .045, .086], [1, .028, .06]], { col: (p, q) => mix(o.col, o.scu, .35), nv: 28, nu: 26, up: [-.35, -.9, .35 * s] });
    m('galea' + s, [-1.57, -.255, .19 * s], [-1.8, -.2, .115 * s], [[0, .022, .045], [.3, .022, .07], [.65, .018, .068], [.9, .012, .04], [1, .006, .015]], { col: (p, q) => mix(o.col, pal, .3 + .15 * q), nv: 26, nu: 28, bow: .02 * k, up: [-.3, .5, .8 * s] });
    m('lacinia' + s, [-1.56, -.21, .17 * s], [-1.74, -.15, .08 * s], [[0, .014, .035], [.5, .012, .045], [1, .004, .008]], { col: () => pal, nv: 16, nu: 14, up: [-.3, .6, .7 * s] });
  }
  A.fur('hair', ['galea1', 'galea-1'], { dens: (p, n, s) => 900 / k / k * smooth(1.2, 2.4, s), L: [.035 * k, .06 * k], w: .0035 * k, incl: 35, jit: 10, col: o.pelo });
  A.fur('hair', ['labrum'], { dens: (p, n, s) => (s > 1.5 && n[0] < -.2 ? 260 / k / k : 0), L: [.05 * k, .1 * k], w: .005 * k, incl: 40, col: o.pelo });
};
/** Fascia lungo il margine anteriore del clipeo, appena sopra la bocca; zm = semilarghezza. */
export const bordoClip = (T, p, zm) => { const [x, y, z] = T.u(p), a = Math.atan2(PERNO[1] - y, PERNO[0] - x) * 57.3; return PERNO[0] - x < .15 ? 0 : smooth(-21, -18, a) * smooth(20, 10, a) * smooth(zm, zm - .02, Math.abs(z)) * (1 - bocca(T, p, .03)); };
export const LABIUM = ['mento', 'premento', 'glossa', 'paraglo1', 'paraglo-1'], MASCELLE = ['stipite1', 'stipite-1', 'galea1', 'galea-1', 'lacinia1', 'lacinia-1'];
/** Primo tergite e primo sternite del gastro, divisi dal solco laterale; e = fine del primo segmento. */
export const primoSegmento = (e) => { const f = (v) => (p, n, s, g) => smooth(e, e - .05, s) * smooth(-.02, .02, v * (.87 - Math.abs(Math.sin(g / 2)))); return { 'first-tergite': { on: { gas: f(1) }, cam: [100, 34], k: 1.1 }, 'first-sternite': { on: { gas: f(-1) }, cam: [104, -26], k: 1.2 } }; };
export const bordoOcc = (n, da = .42) => smooth(da, da + .05, n[0]) * smooth(.93, .9, n[0]) * smooth(.1, .2, n[1]); // spigolo tra faccia dorsale e posteriore del capo
const CORPO = ['capo', 'meso', 'pez', 'ppz', 'gas'];
/** Termini comuni ai due modelli: bocca, mandibole e zampe. */
export const terminiComuni = (A, T, pezzi, qSet) => {
  const all = (l) => Object.fromEntries(l.map((n) => [n, 1])), re = (r) => all(pezzi.filter((n) => r.test(n))), bordo = (s) => (p) => smooth(.042 * T.k, .03 * T.k, distPoly(p[0], p[2], A.mast[s]));
  return {
    'buccal-cavity': { on: { capo: (p) => bocca(T, p, .04) }, cam: [0, -47], k: 1.15 }, labrum: { on: { labrum: 1 }, cam: [0, 12], k: 1.9 }, labium: { on: all(LABIUM), cam: [0, -58], k: 1.8 }, maxilla: { on: all(MASCELLE), cam: [24, -62], k: 1.7 },
    'masticatory-margin': { on: { ...re(/^dente/), mandS: bordo(1), mandD: bordo(-1) }, cam: [0, 26], k: 1.7 },
    coxa: { on: re(/^coxa/), cam: [84, 4], k: 1.25 }, trochanter: { on: re(/^troc/), lato: 1, solo: /^trocS2$/, cam: [66, 4], k: 4.5 }, femur: { on: re(/^fem/), cam: [78, 22], k: .85 }, tibia: { on: re(/^tib/), cam: [78, 22], k: .8 }, tarsus: { on: re(/^tar/), lato: 1, solo: /^tar\dS1$/, cam: [70, 34], k: 1.35 },
    claws: { on: re(/^claw/), lato: 1, solo: /^claw[AB]S1/, cam: [20, 48], k: 3 },
    setae: { peli: (h) => CORPO.includes(h.pz) && h.incl < 40, quadro: qSet, cam: [84, 10], k: .95 }, pubescence: { peli: (h) => h.incl > 60, quadro: { gas: (p, n, s) => (s > .6 && s < 2.4 && n[1] > .55 ? 1 : 0) }, cam: [84, 34], k: .6 },
  };
};
export const palpiLab = (A, H, at, s, L, r, col, n = 4) => { let p = ap(H, [at[0], at[1], at[2] * s]); [[-.35, -.9, .1], [-.2, -.95, .12], [.15, -.95, .1], [.4, -.85, .05]].slice(0, n).forEach((d, j) => { const e = add(p, unit([d[0], d[1], d[2] * s]), L); A.limb(`labio${j}${s}`, p, e, [[0, r * .75], [.5, r], [1, r * .75]], { col, nv: 10, nu: 6, nc: 3, noBall: true }); p = e; }); };
/** 1 dentro il poligono, 0 fuori, 0,5 sul bordo; w = larghezza della sfumatura. */
export const dentro = (x, y, Q, w) => { let on = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, b] = Q[i], [c, d] = Q[j]; if ((b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } const e = distPoly(x, y, [...Q, Q[0]]) / w; return .5 + (on ? .5 : -.5) * Math.min(1, e); };
export const CLUB = [[0, .5], [.08, .84], [.4, 1], [.68, .95], [.86, .72], [.96, .42], [1, .2]];
export const COX = [[-.3, -.9, .32], [.08, -.85, .5], [.36, -.8, .45]];

/* ================================================================== Messor capitatus */
export function messor(q) {
  const A = new Ant(q, 31), bk = hex('#120e12'), dk = hex('#1c1213'), rd = hex('#571c10'), or = hex('#80501f'), br = hex('#331a13'), gold = hex('#d6ba74');
  const S = tracer(216, 475, 235, 6), P = (x, y) => S(x, y);
  const prom = [[718, 118], [738, 180], [746, 248], [700, 302]].map((p) => P(...p)), metan = [[826, 232], [832, 320], [872, 402]].map((p) => P(...p)), low = [[500, 262], [600, 290], [700, 300]].map((p) => P(...p)), spir = P(908, 293);
  A.loft('meso', trace(S, [[472, 190, 478, 284, .27], [505, 156, 515, 290, .42], [555, 112, 565, 308, .56], [610, 88, 620, 318, .6], [660, 88, 670, 314, .58], [705, 110, 715, 330, .5], [750, 162, 752, 372, .42], [790, 216, 795, 404, .385], [825, 241, 830, 412, .365, 2.3], [860, 238, 865, 412, .37, 2.4], [910, 252, 910, 408, .37, 2.4], [955, 273, 950, 406, .34, 2.5], [975, 294, 972, 405, .29, 2.5], [989, 332, 984, 404, .23], [1005, 366, 1000, 402, .16]]), {
    nu: 240, nv: 190, cap: [.05, .04], aoDepth: .03,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]);
      return -(.008 + .016 * d) * cut(p, prom, .022) - .022 * cut(p, metan, .034) - .02 * cut(p, low, .03) * d + d * spiracle(p, spir, .1) + .03 * bell(near(p, P(965, 300)), .07) * bell(Math.abs(p[2]) - .2, .1); },
    col: (p) => mix(bk, dk, noise(p[0] * 3, p[1] * 3, p[2] * 3)),
    sc: (p, s, g, n) => [.1, mix([.32], [1], smooth(5.5, 7, s))[0] * mix([.55], [1], Math.abs(n[2]))[0], 0, .05 + .1 * smooth(5.5, 7, s)],
  });
  // capo: 2,25 mm × 2,17 mm nella vista frontale
  const H = joint([-.02, .04], 47, [-.1, -.1]);
  A.loft('capo', headRows([[.02, .5, .2, -.28], [-.06, .8, .43, -.48], [-.22, .97, .62, -.67], [-.5, 1.045, .76, -.79], [-.9, 1.08, .79, -.82], [-1.35, 1.08, .73, -.78], [-1.7, 1.06, .6, -.7], [-1.95, .98, .46, -.58], [-2.06, .85, .37, -.48], [-2.13, .65, .27, -.38], [-2.17, .46, .18, -.3]], 2.45), {
    M: H, nu: 230, nv: 200, cap: [.05, .05], aoDepth: .04,
    warp: (p) => [p[0] - .05 * bell(p[2], .45) * smooth(-.35, .08, p[0]), p[1], p[2]],
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      return f * (.04 * bell(distPoly(x, z, [[-1.88, .24], [-1.7, .27], [-1.5, .33]]), .04) - .09 * bell(Math.hypot(x + 1.8, z - .37), .09) - .03 * bell(Math.hypot(x + 1.5, z - .5), .15)
        - .02 * bell(distPoly(z, x, [[0, -1.8], [.2, -1.83], [.34, -1.93], [.62, -2.0]]), .03) + .015 * bell(z, .2) * smooth(-1.8, -1.95, x) - .03 * bell(z, .12) * smooth(-2.1, -2.3, x)); },
    col: (p) => mix(bk, rd, .35 * smooth(-2.06, -2.2, p[0])),
    sc: (p, s, g, n) => [0, .75 * smooth(-1.05, -1.7, p[0]) * smooth(.15, .4, Math.abs(p[2])) + .12, 0, .02],
  });
  for (const s of [1, -1]) {
    A.eye(A.find('capo', side(-.98, .12, s)), .15, .115, .06, 15, hex('#241e20'));
    mandible(A, s, H, [[-2.0, -.1, .86], [-2.22, -.1, .79], [-2.46, -.13, .59], [-2.6, -.17, .33], [-2.645, -.2, .1]], [[-1.98, -.1, .3], [-2.1, -.1, .14], [-2.22, -.12, .045], [-2.34, -.15, .02], [-2.46, -.18, .012]], [.24, .22, .17, .11, .07],
      { col: (p) => mix(rd, bk, .15 + .55 * smooth(.16, .03, Math.abs(p[2]))), tcol: () => bk, sc: () => [0, .75, 0, .04] },
      [[[-2.6, -.2, .11], [-2.68, -.215, .02], .055], [[-2.52, -.2, .06], [-2.585, -.21, .008], .04], [[-2.44, -.18, .04], [-2.5, -.19, .006], .034], [[-2.37, -.165, .035], [-2.42, -.17, .005], .03], [[-2.3, -.15, .04], [-2.34, -.155, .006], .028]]);
    antenna(A, s, { at: A.find('capo', front(-1.81, .37 * s)).p, r: .078, dir: [-.42, .5, .82], scape: 1.72, bow: .07, col: (p) => mix(bk, br, .8), jcol: () => or, sc: () => [0, .4, 0, .1],
      d0: [-.9, -.52, .3], d1: [-.62, -.66, -.45], fcol: (p, t) => mix(mix(br, or, .45), or, smooth(.2, 1, t)), fsc: () => [.4, 0, 0, .28],
      seg: [[.27, .046], [.2, .046], [.19, .047], [.18, .048], [.18, .05], [.18, .053], [.18, .057], [.19, .061], [.2, .064], [.2, .066], [.3, .064]] });
    palps(A, H, [-2.1, -.42, .18], s, .13, .025, () => or, [[.1, -.9, .3], [.4, -.8, .1], [.6, -.7, 0]]);
  }
  A.loft('pez', trace(S, [[1004, 368, 1010, 404, .12], [1036, 346, 1042, 404, .11], [1066, 306, 1074, 400, .125], [1086, 274, 1096, 394, .15, 2.3], [1102, 266, 1114, 388, .155, 2.3], [1128, 290, 1138, 378, .14], [1156, 318, 1160, 373, .115], [1182, 330, 1182, 372, .1]]), { nu: 90, nv: 90, cap: [.03, .02], aoDepth: .02, col: () => bk, sc: () => [.1, .55, 0, .06] });
  A.limb('pezA', [...P(990, 385), 0], [...P(1030, 380), 0], [[0, .1, .15], [1, .1, .11]], { col: () => bk });
  A.loft('ppz', trace(S, [[1176, 330, 1178, 372, .1], [1190, 316, 1192, 384, .15], [1203, 305, 1205, 392, .175], [1220, 301, 1218, 398, .19], [1240, 305, 1238, 404, .192], [1257, 325, 1254, 404, .175], [1274, 356, 1264, 400, .15]]), { nu: 60, nv: 80, cap: [.02, .03], aoDepth: .02, col: () => bk, sc: () => [.1, .45, 0, .05] });
  const G = tracer(216, 1262, 382, 60), Mg = joint(P(1268, 380), -8), E = [5.75, 6.65, 7.35];
  A.loft('gas', trace(G, [[1275, 370, 1248, 398, .17], [1312, 370, 1226, 432, .52], [1380, 395, 1202, 500, .79], [1450, 450, 1197, 585, .92, 2.2], [1500, 520, 1212, 665, .925, 2.2], [1526, 610, 1252, 730, .85], [1524, 700, 1295, 782, .69], [1496, 788, 1330, 822, .46], [1460, 836, 1368, 848, .22]]), {
    M: Mg, nu: 230, nv: 180, cap: [.04, .07], aoDepth: .04,
    disp: (p, s, g) => lip(s, E, .012, .25) - .03 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.6, s),
    col: (p, s) => { let k = 0; for (const e of E) k = Math.max(k, smooth(e - .12, e - .06, s) * (s < e ? 1 : 0)); return mix(bk, or, .12 * k); }, sc: () => [.08, 0, 0, -.03],
  });
  const g = -2.15, at = [P(655, 325), P(840, 405), P(950, 410)].map(([x, y], i) => [x, y + .02, [.3, .24, .22][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.92, .5, .55][i], cr: [1.3, 1.05, 1.05][i], tro: .2, fem: [1.7, 1.75, 2.25][i], tib: [1.2, 1.35, 1.75][i], tar: [1.45, 1.6, 2.05][i], r: i ? .145 : .155, fat: 1.12, az: [40, 98, 145][i], knee: [96, 92, 98][i], ground: g, col: () => mix(bk, br, .55), tcol: () => mix(br, or, .75), sc: () => [0, .3, 0, .06] });
  A.fur('hair', ['meso'], { dens: (p, n) => 8 * smooth(.15, .7, n[1]), L: [.22, .42], w: .00806, incl: 24, col: gold });
  A.fur('hair', ['pez', 'ppz'], { dens: (p, n) => 26 * smooth(.1, .6, n[1]), L: [.18, .32], w: .00744, incl: 24, col: gold });
  A.fur('hair', ['gas'], { dens: () => 26, L: [.18, .3], w: .00806, incl: 38, gap: .1, col: gold });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] > 0 ? 7 + 16 * smooth(-1.9, -2.2, p[0]) : 7), L: [.16, .34], w: .00744, incl: 34, ds: -1, col: gold });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] < -.45 && p[0] < -.5 ? 10 : 0), L: [.34, .56], w: .008, incl: 30, ds: -1, col: gold }); // barba sotto il capo (stima)
  A.fur('hair', ['mandS', 'mandD'], { dens: () => 24, L: [.1, .2], w: .0062, incl: 50, col: gold });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'tar1', 'coxa']), { dens: () => 70, L: [.1, .17], w: .00558, incl: 52, col: gold });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11)], { dens: () => 190, L: [.05, .09], w: .00372, incl: 48, col: gold });
  return { A, ground: g, mat: { rough: .27, freq: [60, 52, 30], amp: [.3, .95, .5], coat: .4, trans: 0, wave: .55 } };
}

/* ================================================================== Formica sanguinea */
/** an = versione per l'anatomia: placche del mesosoma, fossette, orifizi, zampe dettagliate e zone dei termini. */
export function formica(q, an = false) {
  const A = new Ant(q, 37), red = hex(an ? '#7c4a2a' : '#734327'), redD = hex(an ? '#45291e' : '#4c2b1e'), hd = hex('#2c1b17'), gs = hex('#2b2520'), gsL = hex('#6a5a45'), lgc = hex('#4d2c1c'), silk = hex('#857861'), gold = hex('#cfae6a');
  const S = tracer(175, 215, 165, 10), P = (x, y) => S(x, y);
  const prom = [[338, 74], [386, 148], [397, 190], [332, 232]].map((p) => P(...p)), metan = [[464, 140], [452, 165], [470, 215], [525, 280]].map((p) => P(...p)), mesp = [[402, 200], [446, 262]].map((p) => P(...p)), ov = [[P(340, 80)[0], .03], [P(352, 80)[0], .2], [P(385, 90)[0], .27], [P(425, 114)[0], .22], [P(455, 146)[0], .12]], spir = P(557, 198), low = [[230, 176], [325, 215]].map((p) => P(...p));
  // solchi dei fianchi ricalcati sulla foto di profilo (solo versione anatomica)
  const L = (a) => a.map((p) => P(...p)), sPro = L([[341, 82], [351, 104], [370, 128], [388, 150], [397, 180], [399, 206]]), sLow = L([[225, 168], [300, 203], [350, 218], [394, 213]]), sMes = L([[399, 206], [420, 236], [446, 268]]), sAnt = L([[391, 156], [420, 163], [440, 161], [452, 154]]), sMt = L([[450, 130], [453, 146]]), sMp = L([[464, 142], [482, 176], [492, 212]]), gl = P(590, 244);
  const pleure = (p, n) => { const d = smooth(.12, .5, Math.abs(n[2])); return d * (-.011 * cut(p, sLow, .014) - .016 * cut(p, sMes, .018) - .009 * cut(p, sAnt, .015) + .02 * bell(near(p, P(345, 172)), .3) + .024 * bell(near(p, P(450, 215)), .2) - .05 * bell((p[0] - gl[0]) / 1.7 - (p[1] - gl[1]) * .3, .02) * bell(p[1] - gl[1], .035) + .02 * bell(Math.hypot((p[0] - gl[0]) / 1.5, p[1] - gl[1] - .055), .035)) - .013 * cut(p, sPro, .014) - .017 * cut(p, sMp, .017) * smooth(P(0, 215)[1], P(0, 170)[1], p[1]) - .01 * cut(p, sMt, .012) + .028 * bell(near(p, P(457, 152)), .032) * bell(Math.abs(p[2]) - .2, .05); };
  A.loft('meso', trace(S, [[212, 150, 222, 182, .2], [240, 114, 258, 200, .38], [280, 86, 300, 222, .5], [325, 79, 340, 236, .54], [350, 78, 372, 236, .5], [385, 86, 405, 246, .43], [425, 114, 440, 268, .35], [455, 146, 468, 284, .305], [480, 139, 495, 284, .325], [520, 137, 530, 278, .345, 2.3], [553, 146, 563, 274, .34, 2.6], [574, 164, 580, 273, .31, 2.6], [590, 204, 594, 272, .245, 2.4], [604, 246, 606, 270, .16]]), {
    nu: an ? 300 : 240, nv: an ? 240 : 190, cap: [.04, .03], aoDepth: .03,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]); return an ? pleure(p, n) + d * spiracle(p, spir, .06) : -.024 * cut(p, prom, .02) * smooth(.36, .24, Math.abs(p[2])) - .008 * cut(p, prom, .02) - .018 * bell(distPoly(p[0], Math.abs(p[2]), ov), .018) * smooth(.1, .5, n[1]) - .03 * cut(p, metan, .022) - .018 * cut(p, mesp, .02) * d - .015 * cut(p, low, .025) * d + d * spiracle(p, spir, .06) + .02 * bell(near(p, P(458, 152)), .035) * bell(Math.abs(p[2]) - .12, .06); },
    col: (p, s, g, n) => mix(red, redD, (an ? .25 : 0) + .55 * noise(p[0] * 2.5, p[1] * 2.5, p[2] * 2.5) + .15 * Math.abs(n[2]) + (an ? .5 * bell(near(p, gl), .07) : 0)), sc: () => [.8, 0, 0, .1],
  });
  // capo: 1,73 mm × 1,64 mm; margine anteriore del clipeo con incisione mediana
  const H = joint([-.01, .03], 52, [-.08, -.08]), sk = [-1.26, .235], TB = telaio(-1.73, -.05, 1), bk = (p) => (an ? bocca(TB, p) : 0);
  A.loft('capo', headRows([[.02, .34, .17, -.19], [-.05, .56, .33, -.34], [-.15, .7, .44, -.44], [-.35, .785, .53, -.53], [-.65, .815, .56, -.56], [-1.0, .8, .53, -.55], [-1.3, .745, .45, -.5], [-1.52, .64, .35, -.42], [-1.65, .5, .25, -.34], [-1.73, .36, .15, -.25]], 2.3), {
    M: H, nu: an ? 320 : 230, nv: an ? 300 : 200, nc: an ? 60 : 9, cap: [.04, .035], aoDepth: .03,
    warp: (q) => { const p = [q[0] - .03 * bell(q[2], .35) * smooth(-.25, .05, q[0]) + (an ? .04 * bell(q[2], .08) : .055 * bell(q[2], .15)) * smooth(-1.6, -1.74, q[0]), q[1], q[2]]; return an ? scava(TB, p) : p; },
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]) * (1 - bk(p)), z = Math.abs(p[2]), x = p[0];
      return f * (.03 * bell(distPoly(x, z, [[-1.27, .15], [-1.14, .2], [-.98, .235], [-.86, .24]]), .016) * smooth(-.8, -.98, x) - .065 * bell(Math.hypot(x - sk[0], z - sk[1] - .02), .055) - .02 * bell(Math.hypot(x + 1.18, z - .33), .1)
        - .012 * bell(distPoly(z, x, [[0, -1.27], [.14, -1.3], [.24, -1.37], [.4, -1.52]]), .02) + .025 * bell(z, .06) * smooth(-1.25, -1.4, x) - .006 * bell(z, .01) * smooth(-1.2, -1.1, x) * smooth(-.6, -.8, x)
        + (an ? -.05 * bell(Math.hypot(x + 1.375, z - .255), .026) - .009 * bell(distPoly(x, z, [[-1.265, .125], [-1.135, 0]]), .02) + .012 * bell(Math.hypot(x + 1.225, z), .06) : 0)); },
    col: (p, s, g, n) => mix(mix(mix(red, redD, .45), hd, Math.max(smooth(-.95, -.45, p[0]) * smooth(-.75, .1, n[1]), .95 * smooth(.3, .19, Math.abs(p[2])) * (an ? smooth(-1.27, -1.19, p[0] - .135 * Math.max(0, 1 - Math.abs(p[2]) / .135)) : smooth(-1.27, -1.2, p[0] - .1 * smooth(.09, 0, Math.abs(p[2])))) * smooth(.1, .5, n[1]), .7 * bell(p[0] + 1.5, .07) * smooth(.3, .45, Math.abs(p[2])), an ? .9 * bell(Math.hypot(p[0] + 1.375, Math.abs(p[2]) - .255), .03) : 0)), hex('#100605'), .93 * bk(p)), sc: () => [.8, 0, 0, .1],
  });
  ocelli(A, -.37, -.19, .165, .024);
  for (const s of [1, -1]) {
    A.eye(A.find('capo', front(-.61, .71 * s)), .25, .15, .075, 34, hex('#3d3732'), -.14 * s);
    mandible(A, s, H, [[-1.5, -.09, .62], [-1.68, -.09, .54], [-1.88, -.12, .36], [-2.03, -.15, .15], [-2.05, -.17, .03]], [[-1.48, -.08, .2], [-1.58, -.08, .1], [-1.69, -.1, .035], [-1.78, -.13, .015], [-1.88, -.15, -.01]], [.13, .12, .09, .06, .04],
      { col: (p) => mix(redD, hd, .5 * smooth(.2, .04, Math.abs(p[2]))), tcol: () => (an ? mix(hd, redD, .35) : hd), sc: () => [0, .7, 0, .12], apri: an ? 15 : 0, denti: 2.1 },
      [[[-2.02, -.17, .07], [-2.11, -.19 - .025 * s, -.07], .048], [[-1.95, -.165, .04], [-2.02, -.18, -.012], .03], [[-1.89, -.155, .03], [-1.945, -.165, -.004], .024], [[-1.83, -.145, .03], [-1.88, -.152, 0], .022], [[-1.775, -.135, .035], [-1.815, -.14, .004], .02], ...(an ? [[[-1.74, -.13, .038], [-1.772, -.134, .01], .017], [[-1.708, -.125, .042], [-1.735, -.128, .016], .016], [[-1.678, -.12, .047], [-1.7, -.122, .022], .015]] : [])]);
    antenna(A, s, { at: A.find('capo', front(sk[0], (sk[1] + .01) * s)).p, r: .06, dir: [-.5, .48, .8], scape: 1.5, bow: .06, col: () => lgc, jcol: () => red, sc: () => [.5, 0, 0, .15],
      d0: [-.9, -.55, .25], d1: [-.6, -.65, -.5], fcol: (p, t) => mix(lgc, hd, .55 * t), fsc: () => [.6, 0, 0, .3],
      seg: [[.24, .036], [.185, .037], [.19, .038], [.185, .04], [.18, .043], [.175, .046], [.175, .048], [.175, .049], [.175, .05], [.17, .049], [.26, .046]] });
    palps(A, H, an ? [-1.53, -.33, .22] : [-1.55, -.32, .14], s, .17, .017, () => lgc, [[-.1, -.9, .35], [-.1, -.9, .15], [.4, -.8, .1], [.7, -.6, 0], [.8, -.5, 0], ...(an ? [[.85, -.45, 0]] : [])]);
    if (an) palpiLab(A, H, [-1.665, -.3, .075], s, .12, .016, () => mix(lgc, red, .4));
  }
  A.loft('pez', trace(S, [[604, 286, 672, 304, .16], [611, 255, 669, 272, .245], [622, 222, 667, 236, .3], [636, 191, 666, 200, .3], [648, 168, 663, 175, .235], [655, 157, 660, 160, .13]]), { M: joint(P(640, 290), -6, P(640, 290)), nu: 60, nv: 90, cap: [.03, .02], col: (p) => mix(red, redD, .3), sc: () => [.8, 0, 0, .1], axis: () => [1, 0, 0],
    warp: (p, s) => [p[0], p[1] - .018 * bell(p[2], .06) * smooth(4, 5, s), p[2]] });
  A.limb('pezA', [...P(590, 262), 0], [...P(632, 286), 0], [[0, .11, .13], [1, .1, .15]], { col: () => redD });
  A.limb('pezB', [...P(645, 300), 0], [...P(694, 306), 0], [[0, .09, .15], [.6, .07, .1], [1, .1, .12]], { col: () => redD });
  const G = tracer(175, 684, 296, 27), Mg = joint(P(an ? 697 : 686, 303), -7), E = [3.95, 6.05, 7.25];
  A.loft('gas', trace(G, [[683, 262, 685, 308, .24], [688, 192, 712, 338, .59], [735, 139, 760, 372, .78], [800, 134, 815, 397, .83, 2.2], [860, 153, 870, 418, .82, 2.2], [920, 186, 915, 434, .73], [968, 234, 945, 441, .56], [1002, 295, 965, 443, .37], [1012, 362, 982, 438, .18]]), {
    M: Mg, nu: 230, nv: 180, cap: [.04, .06], aoDepth: .04, disp: (p, s, g) => lip(s, E, .012, .24) - .028 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.6, s),
    col: (p, s) => { let k = 0; for (const e of E) k = Math.max(k, smooth(e - .14, e - .08, s) * (s < e ? 1 : 0)); return mix(gs, gsL, .3 * k); }, sc: () => [.55, .1, 0, .16],
  });
  if (an) apparato(A, H, TB, { col: mix(red, redD, .35), scu: redD, pale: hex('#b98d5c'), pelo: gold });
  if (an) { // orifizio cloacale (acidoporo): ugello corto con una frangia di setole
    const e = ap(Mg, G(992, 420).concat(0)), d = unit([.9, -.42, 0]);
    A.limb('acido', add(e, d, -.05), add(e, d, .13), [[0, .12], [.45, .1], [.8, .082], [.95, .078], [1, .066]], { col: (p, s) => mix(gs, red, .75 * smooth(1, 3, s)), nv: 30, nu: 24, sc: () => [.3, 0, 0, .1] });
    A.limb('acidoF', add(e, d, .12), add(e, d, .148), [[0, .055], [.6, .054], [1, .04]], { col: () => hex('#070403'), nv: 20, nu: 6, noBall: true });
    A.fur('hair', ['acido'], { dens: (p, n, s) => (s > 3.2 ? 520 : 0), L: [.09, .13], w: .0055, incl: 62, jit: 6, rnd: .1, gap: .012, col: gold });
  }
  const g = -2.0, at = [P(385, 240), P(505, 280), P(580, 275)].map(([x, y], i) => [x, y + .02, [.28, .24, .22][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.72, .42, .42][i], cr: [1.25, 1.05, 1.05][i], tro: .16, fem: [1.35, 1.45, 1.85][i], tib: [1.15, 1.3, 1.75][i], tar: [1.35, 1.5, 2.05][i], r: .13, fat: 1.14, fine: an && { joint: hd, spur: () => red }, az: [40, 98, 146][i], knee: [94, 90, 98][i], ground: g, col: () => mix(lgc, redD, .3), tcol: () => mix(lgc, red, .3), sc: () => [.5, 0, 0, .08] });
  A.fur('hair', ['gas'], { dens: () => 1050, L: [.045, .07], w: an ? .0016 : .00198, incl: 78, jit: 5, col: an ? mix(silk, gs, .45) : silk });
  A.fur('hair', ['gas'], { dens: (p, n, s) => 5 + 14 * smooth(5, 6.5, s), L: [.1, .18], w: .00558, incl: 34, col: gold });
  A.fur('hair', ['meso', 'pez'], { dens: () => 330, L: [.035, .05], w: .00174, incl: 78, jit: 6, col: silk });
  A.fur('hair', ['meso'], { dens: (p, n) => 3 * smooth(.4, .8, n[1]), L: [.08, .13], w: .00496, incl: 24, col: gold });
  A.fur('hair', ['capo'], { dens: (p) => (bk(p) > .05 ? 0 : 330), L: [.035, .05], w: .00174, incl: 78, jit: 6, ds: -1, col: silk });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] > .2 && bk(p) < .05 ? 3 + 24 * smooth(-1.45, -1.68, p[0]) : 0), L: [.1, .2], w: .00558, incl: 32, ds: -1, col: gold });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 170, L: [.05, .08], w: .0031, incl: 68, col: silk });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11)], { dens: () => 380, L: [.03, .05], w: .00248, incl: 62, col: silk });
  if (!an) return { A, ground: g, mat: { rough: .42, freq: [135, 30, 30], amp: [.26, .5, .5], coat: .14, trans: .02 } };
  A.fur('hair', ['meso'], { dens: (p, n) => 900 * bell(near(p, [gl[0], gl[1] + .05]), .05) * smooth(.3, .6, Math.abs(n[2])), L: [.05, .09], w: .004, incl: 45, col: gold }); // frangia sopra l'orifizio metapleurale
  A.fur('hair', legNames(['tar0', 'tar1', 'tar2', 'tar3']), { dens: () => 700, L: [.035, .06], w: .004, incl: 42, col: gold });
  const px = (a, w = .03) => { const q = a.map((p) => P(...p)); return (p) => dentro(p[0], p[1], q, w); };
  const mesn = px([[340, 40], [341, 82], [351, 104], [370, 128], [388, 150], [391, 156], [420, 163], [440, 161], [452, 154], [451, 130], [451, 40]]), pron = px([[185, 186], [225, 168], [300, 203], [350, 218], [394, 213], [399, 206], [397, 180], [391, 156], [388, 150], [370, 128], [351, 104], [341, 82], [340, 40], [185, 40]]), metn = px([[451, 100], [464, 100], [465, 142], [476, 164], [466, 166], [452, 156], [451, 130]], .014), prop = px([[466, 100], [464, 142], [482, 176], [494, 222], [545, 236], [588, 240], [700, 240], [700, 100]]);
  const clip = [[-.45, -1.545], [-.24, -1.37], [-.14, -1.3], [0, -1.27], [.14, -1.3], [.24, -1.37], [.45, -1.545], [.6, -2], [-.6, -2]], su = (n) => smooth(-.05, .1, n[1]);
  const ant = (pre) => ['S', 'D'].flatMap((k) => pre === 'scapo' ? ['radic' + k, 'scapo' + k] : Array.from({ length: 11 }, (_, j) => `fun${j}${k}`)), all = (l) => Object.fromEntries(l.map((n) => [n, 1])), pl = Object.keys(A.parts);
  return { A, ground: g, mat: { rough: .46, freq: [170, 40, 30], amp: [.2, .5, .5], coat: .05, trans: .05, vary: .16 }, terms: {
    antenna: { on: all([...ant('scapo'), ...ant('fun')]), cam: [6, 44], k: .95 }, scape: { on: all(ant('scapo')), cam: [0, 45] }, funiculus: { on: all(ant('fun')), cam: [6, 44], k: .95 },
    'antennal-socket': { on: { capo: (p, n) => smooth(.1, .085, Math.hypot(p[0] - sk[0], Math.abs(p[2]) - sk[1] - .01)) * su(n) }, cam: [0, 55], k: 1.5 },
    ...terminiComuni(A, TB, pl, { gas: (p, n, s) => (s > 5.2 ? 1 : 0) }),
    'clypeal-margin': { on: { capo: (p) => bordoClip(TB, p, .43) }, cam: [0, 24], k: 1.5 }, gena: { on: { capo: (p, n) => smooth(-.86, -.89, p[0]) * smooth(-1.7, -1.66, p[0]) * Math.max(smooth(.41, .45, Math.abs(p[2])), smooth(-.02, -.06, n[1]) * smooth(.3, .34, Math.abs(p[2]))) * (1 - bk(p)) }, lato: 1, cam: [58, 14], k: 1.4 }, 'occipital-margin': { on: { capo: (p, n) => bordoOcc(n, .56) * smooth(-.6, -.5, p[0]) * smooth(-.07, -.085, p[0]) }, cam: [0, 66], k: 1.25 },
    mesopleuron: { on: { meso: px([[391, 156], [420, 163], [440, 161], [452, 156], [466, 166], [476, 164], [482, 176], [510, 238], [535, 278], [537, 300], [470, 300], [446, 268], [420, 236], [399, 206], [397, 180]]) }, lato: 1, cam: [92, 14], k: 1.5 }, metapleuron: { on: { meso: px([[499, 214], [545, 230], [580, 226], [700, 226], [700, 300], [537, 300], [535, 278], [510, 238]]) }, lato: 1, cam: [98, 8], k: 1.7 }, 'propodeal-spiracle': { on: { meso: (p, n) => smooth(.056, .05, near(p, spir)) * smooth(.016, .022, near(p, spir)) * smooth(.1, .3, Math.abs(n[2])) }, lato: 1, cam: [98, 14], k: 4 },
    'petiolar-node': { on: { pez: (p) => smooth(P(0, 262)[1], P(0, 252)[1], p[1]) }, cam: [84, 24], k: 1.7 }, ...primoSegmento(E[0]),
    clypeus: { on: { capo: (p, n) => dentro(p[2], p[0], clip, .015) * su(n) * (1 - bk(p)) }, cam: [0, 36], k: 1.3 },
    'clypeal-socket': { on: { capo: (p, n) => smooth(.05, .04, Math.hypot(p[0] + 1.375, Math.abs(p[2]) - .255)) * su(n) }, cam: [0, 38], k: 1.7 },
    'compound-eye': { on: {}, eyes: 'grandi', cam: [35, 28], k: 1.1 }, ocelli: { on: {}, eyes: 'ocelli', cam: [0, 78], k: 2.6 },
    'frontal-carina': { on: { capo: (p, n) => smooth(.032, .012, distPoly(p[0], Math.abs(p[2]), [[-1.27, .15], [-1.14, .2], [-.98, .235], [-.9, .24]])) * su(n) }, cam: [0, 60], k: 1.6 },
    'frontal-triangle': { on: { capo: (p, n) => dentro(p[2], p[0], [[-.125, -1.275], [0, -1.262], [.125, -1.275], [0, -1.13]], .022) * su(n) }, cam: [0, 55], k: 2.6 },
    mandible: { on: all(pl.filter((n) => /^(mand|dente)/.test(n))), cam: [0, 24], k: 1.35 },
    'maxillary-palp': { on: all(pl.filter((n) => n.startsWith('palpo'))), cam: [56, -22], k: 1.25 }, 'labial-palp': { on: all(pl.filter((n) => n.startsWith('labio'))), cam: [0, -48], k: 1.6 },
    mesosoma: { on: { meso: 1 }, cam: [82, 22] }, pronotum: { on: { meso: (p) => pron(p) * (1 - mesn(p)) }, cam: [70, 34], k: 1.25 }, mesonotum: { on: { meso: mesn }, cam: [82, 52], k: 1.8 },
    metanotum: { on: { meso: metn }, cam: [96, 46], k: 2 }, propodeum: { on: { meso: prop }, cam: [100, 28], k: 1.5 },
    'metapleural-gland': { on: { meso: (p, n) => smooth(.075, .055, Math.hypot((p[0] - gl[0]) / 1.35, p[1] - gl[1])) * smooth(.1, .3, Math.abs(n[2])) }, lato: 1, cam: [106, 10], k: 2.6 },
    'apical-spur': { on: all(pl.filter((n) => /^(spur|pett)/.test(n))), lato: 1, solo: /S1$/, cam: [118, 4], k: 2 },
    petiole: { on: { pez: 1, pezA: 1, pezB: 1 }, cam: [96, 14], k: 1.5 }, gaster: { on: { gas: 1, acido: 1 }, cam: [112, 22] }, 'cloacal-orifice': { on: { acido: 1, acidoF: 1 }, cam: [146, -14], k: 2.1 },
  } };
}

/* ================================================================== Cataglyphis italica */
export function cataglyphis(q) {
  const A = new Ant(q, 41), br = hex('#42241a'), brD = hex('#2a1813'), gk = hex('#150e10'), leg0 = hex('#4e2b1c'), or = hex('#7c4f2b'), gold = hex('#c99c58'), silk = hex('#8f8070');
  const S = tracer(247, 268, 145, 12), P = (x, y) => S(x, y);
  const prom = [[432, 92], [462, 140], [470, 190], [440, 245]].map((p) => P(...p)), metan = [[578, 168], [588, 230], [618, 300]].map((p) => P(...p)), mesp = [[470, 215], [530, 300]].map((p) => P(...p)), spir = P(676, 224), low = [[285, 150], [385, 232]].map((p) => P(...p));
  A.loft('meso', trace(S, [[264, 135, 272, 156, .1], [292, 122, 312, 192, .24], [335, 101, 360, 234, .34], [380, 92, 405, 254, .38], [425, 96, 445, 254, .345], [470, 115, 490, 272, .265], [520, 146, 530, 312, .215], [565, 173, 572, 336, .215], [600, 176, 620, 334, .235], [650, 182, 665, 320, .25], [695, 203, 705, 310, .235], [725, 235, 730, 306, .185], [748, 272, 748, 301, .11]]), {
    nu: 240, nv: 180, cap: [.025, .025], aoDepth: .02,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]); return -.014 * cut(p, prom, .014) - .011 * cut(p, metan, .022) - .014 * cut(p, mesp, .016) * d - .01 * cut(p, low, .018) * d + d * spiracle(p, spir, .042); },
    col: (p) => mix(br, brD, .7 * noise(p[0] * 3, p[1] * 3, p[2] * 3)), sc: () => [.9, 0, 0, .1],
  });
  const H = joint([-.005, .015], 50, [-.05, -.05]), sk = [-.885, .172];
  A.loft('capo', headRows([[.008, .14, .08, -.09], [-.02, .25, .17, -.17], [-.08, .355, .25, -.25], [-.2, .45, .33, -.32], [-.4, .49, .37, -.35], [-.65, .494, .36, -.35], [-.85, .487, .32, -.32], [-.98, .47, .265, -.285], [-1.05, .45, .23, -.25], [-1.095, .405, .195, -.222], [-1.125, .33, .17, -.2], [-1.17, .245, .135, -.17], [-1.21, .175, .095, -.135]], 2.25), {
    M: H, nu: 230, nv: 200, cap: [.02, .025], aoDepth: .02,
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      return f * (.018 * bell(distPoly(x, z, [[-.9, .12], [-.82, .145], [-.76, .15]]), .014) - .045 * bell(Math.hypot(x - sk[0], z - sk[1]), .04) - .01 * bell(distPoly(z, x, [[0, -.94], [.12, -.945], [.2, -.97], [.3, -1.08]]), .013) + .014 * bell(z, .05) * smooth(-.93, -1.02, x) - .005 * bell(z, .008) * smooth(-.88, -.8, x) * smooth(-.5, -.6, x)); },
    col: (p) => mix(mix(br, brD, .35 * noise(p[0] * 4, p[1] * 4, p[2] * 4)), or, .3 * smooth(-1.02, -1.14, p[0]) * smooth(.2, .35, Math.abs(p[2]))), sc: () => [1, 0, 0, .1],
  });
  ocelli(A, -.33, -.245, .082, .02);
  for (const s of [1, -1]) {
    A.eye(A.find('capo', front(-.43, .455 * s)), .168, .12, .085, 32, hex('#2b2523'), -.1 * s, .22);
    mandible(A, s, H, [[-1.03, -.07, .38], [-1.16, -.07, .32], [-1.28, -.085, .2], [-1.36, -.1, .08], [-1.375, -.11, .02]], [[-1.02, -.06, .17], [-1.11, -.06, .11], [-1.18, -.075, .045], [-1.225, -.09, .015], [-1.27, -.1, 0]], [.075, .07, .055, .035, .022],
      { col: () => mix(br, or, .55), tcol: () => brD, sc: () => [0, .7, 0, .1] },
      [[[-1.35, -.11, .04], [-1.405, -.122 - .008 * s, .002], .022], [[-1.31, -.108, .025], [-1.355, -.115, -.004], .018], [[-1.275, -.104, .02], [-1.315, -.11, 0], .015], [[-1.24, -.098, .02], [-1.27, -.102, .002], .013]]);
    antenna(A, s, { at: A.find('capo', front(sk[0], sk[1] * s)).p, r: .046, dir: [-.6, .5, .72], scape: 1.3, bow: .05, col: () => mix(leg0, or, .7), jcol: () => or, sc: () => [.4, 0, 0, .15],
      d0: [-.92, -.45, .25], d1: [-.7, -.6, -.45], fcol: (p, t) => mix(or, br, .35 + .55 * t), fsc: () => [.5, 0, 0, .3],
      seg: [[.23, .027], [.17, .027], [.165, .028], [.16, .029], [.155, .031], [.15, .032], [.145, .033], [.14, .034], [.14, .034], [.135, .034], [.2, .032]] });
    palps(A, H, [-1.0, -.2, .1], s, .19, .013, () => mix(br, or, .3), [[-.1, -.9, .35], [.1, -.95, .15], [.5, -.8, .1], [.8, -.5, 0], [.9, -.3, 0]]);
  }
  // nodo arrotondato sopra e sotto (di profilo la foto lo mostra solo in parte: forma stimata)
  A.loft('pez', [-.225, -.21, -.17, -.08, .08, .3, .5, .72, .87, .95, .985].map((t) => { const k = t < .1 ? (1 - ((.1 - t) / .33) ** 2.6) ** (1 / 2.6) : (1 - t ** 3) ** (1 / 3), y = 326 - 85 * t, x = 785 + 8 * t, d = 37 - 7 * t; return { a: [...S(x - d * k, y - 9 * (1 - t) * k), 0], b: [...S(x + d * k, y + 5 * (1 - t) * k), 0], h: .15 * k, e: 2.1 }; }), { nu: 100, nv: 90, cap: [.004, .004], col: () => br, sc: () => [.8, 0, 0, .1], axis: () => [1, 0, 0] });
  A.limb('pezA', [...P(738, 288), 0], [...P(775, 312), 0], [[0, .06, .085], [1, .06, .1]], { col: () => br });
  A.limb('pezB', [...P(796, 322), 0], [...P(842, 332), 0], [[0, .055, .095], [.6, .04, .06], [1, .06, .07]], { col: () => br });
  const G = tracer(247, 832, 332, 16), Mg = joint(P(836, 331), 4), E = [3.9, 5.7, 6.9];
  A.loft('gas', trace(G, [[836, 312, 829, 350, .09], [846, 268, 838, 385, .2], [880, 222, 880, 425, .335], [950, 198, 945, 456, .44], [1020, 208, 1020, 474, .465], [1085, 242, 1080, 480, .43], [1140, 300, 1125, 479, .33], [1180, 350, 1160, 470, .21], [1198, 392, 1180, 452, .1]]), {
    M: Mg, nu: 230, nv: 170, cap: [.025, .04], aoDepth: .025, disp: (p, s, g) => lip(s, E, .006, .22) - .016 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.6, s),
    col: (p, s) => { let k = 0; for (const e of E) k = Math.max(k, smooth(e - .12, e - .07, s) * (s < e ? 1 : 0)); return mix(gk, or, .04 * k); }, sc: () => [.6, .1, 0, 0],
  });
  const g = -2.05, at = [P(425, 248), P(585, 325), P(690, 312)].map(([x, y], i) => [x, y + .015, [.2, .17, .16][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.62, .36, .38][i], cr: [1.3, 1.1, 1.1][i], tro: .12, fem: [1.2, 1.4, 1.8][i], tib: [1.1, 1.3, 1.7][i], tar: [1.45, 1.75, 2.3][i], r: i ? .082 : .092, fat: 1.15, az: [40, 98, 148][i], knee: [98, 96, 104][i], ground: g, col: () => mix(leg0, br, .3), tcol: () => or, sc: () => [.5, 0, 0, .08] });
  A.fur('hair', ['meso', 'capo', 'gas', 'pez'], { dens: () => 520, L: [.025, .04], w: .00136, incl: 78, jit: 6, col: silk });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] > .2 ? 3 + 9 * smooth(-.15, -.03, p[0]) : 0), L: [.08, .16], w: .00372, incl: 28, ds: -1, col: gold });
  // setole del clipeo: poche, lunghe, distanziate e ricurve in avanti (foto del capo)
  for (const [z, l] of [[-.2, .2], [-.125, .27], [-.045, .3], [.04, .29], [.12, .28], [.195, .2]]) {
A.limb(`setola${z}`, [-1.17, .1, z], [-1.17 - l, .02, z * .97], [0, .15, .3, .45, .6, .75, .9, 1].map((t) => [t, .0062 - .0044 * t]), { M: H, up: [0, 1, 0], bow: .05, col: () => gold, nv: 6, nu: 14, nc: 2, noBall: true });
  }
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] < -.4 && p[0] < -.6 ? 26 : 0), L: [.16, .28], w: .00434, incl: 40, ds: -1, col: gold }); // barba sotto il capo (stima)
  A.fur('hair', ['gas'], { dens: (p, n, s) => 14 * smooth(5, 6.5, s), L: [.08, .14], w: .00372, incl: 36, col: gold });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 190, L: [.045, .075], w: .00248, incl: 60, col: gold });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11)], { dens: () => 520, L: [.025, .04], w: .00186, incl: 60, col: silk });
  return { A, ground: g, mat: { rough: .37, freq: [175, 40, 40], amp: [.26, .5, .5], coat: .2, trans: .02 } };
}

/* ================================================================== Temnothorax unifasciatus */
export function temnothorax(q) {
  const A = new Ant(q, 43), am = hex('#83541f'), amD = hex('#5c3517'), hdc = hex('#673c1f'), ye = hex('#a37333'), band = hex('#2a170f'), clubc = hex('#352720'), pale = hex('#ecdcb4');
  const clipX = (z) => (z < .05 ? -.5 - .1 * z : z < .085 ? -.505 - 1.286 * (z - .05) : -.55 - .646 * (z - .085));
  const S = tracer(545, 208, 186, 4), P = (x, y) => S(x, y);
  const prom = [[392, 135], [386, 180], [340, 232]].map((p) => P(...p)), mesp = [[400, 200], [450, 240]].map((p) => P(...p)), met = [[500, 232], [520, 190], [560, 180]].map((p) => P(...p)), spir = P(535, 165), sb = P(546, 112);
  A.loft('meso', trace(S, [[208, 175, 216, 198, .06], [238, 153, 248, 211, .095], [265, 115, 290, 224, .145], [305, 92, 335, 235, .17], [350, 85, 375, 230, .165], [400, 86, 405, 224, .142], [440, 88, 450, 239, .122], [490, 93, 500, 243, .11, 2.4], [530, 100, 540, 241, .105, 2.5], [553, 113, 560, 238, .1, 2.5], [566, 145, 575, 234, .09, 2.4], [585, 172, 592, 229, .068], [600, 184, 602, 219, .045]]), {
    nu: 230, nv: 170, cap: [.015, .012], aoDepth: .012,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]); return -.007 * cut(p, prom, .009) * d - .006 * cut(p, mesp, .009) * d - .005 * cut(p, met, .009) * d + d * spiracle(p, spir, .018) ; },
    // spine propodeali: la superficie stessa si solleva in due punte, senza giunzione
    warp: (p) => { const k = Math.max(0, 1 - Math.hypot(p[0] - sb[0], (Math.abs(p[2]) - .07) * .9) / .034) ** 1.25 * smooth(.02, .05, p[1] - P(553, 185)[1]); return [p[0] + .062 * k, p[1] + .03 * k, p[2] + .02 * k * Math.sign(p[2])]; },
    col: (p, s, g, n) => mix(am, amD, .5 * noise(p[0] * 9, p[1] * 9, p[2] * 9) + .2 * Math.abs(n[2])), sc: (p, s, g, n) => [.5, .55, .4, .14],
  });
  const H = joint([-.005, .008], 46, [-.02, -.025]), sk = [-.52, .124], clip = [[0, -.5], [.05, -.505], [.085, -.55], [.15, -.592]], cly = (p) => smooth(-.004, .014, clipX(Math.abs(p[2])) - p[0]) * smooth(.17, .14, Math.abs(p[2]));
  A.loft('capo', headRows([[.004, .1, .06, -.07], [-.02, .172, .115, -.12], [-.07, .226, .158, -.16], [-.17, .256, .185, -.185], [-.32, .262, .186, -.186], [-.44, .25, .166, -.176], [-.54, .22, .13, -.155], [-.61, .175, .09, -.12], [-.645, .125, .052, -.085]], 2.35), {
    M: H, nu: 220, nv: 190, cap: [.014, .014], aoDepth: .012,
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      return f * (.01 * bell(distPoly(x, z, [[-.55, .088], [-.49, .1], [-.43, .102]]), .008) - .025 * bell(Math.hypot(x - sk[0], z - sk[1]), .021) - (.0065 * bell(distPoly(z, x, clip), .009)) + .004 * bell(z, .01) * smooth(-.53, -.56, x)); },
    col: (p, s, g, n) => mix(mix(mix(am, hdc, .75), ye, .55 * cly(p) * smooth(-.2, .1, n[1])), hex('#3a2418'), .4 * smooth(.14, .24, Math.abs(p[2])) * smooth(-.15, -.35, p[0]) + .4 * smooth(-.2, -.5, p[0]) * smooth(.3, .7, n[1]) * smooth(.14, .04, Math.abs(p[2])) + .3 * noise(p[0] * 9, p[1] * 9, p[2] * 9)), sc: (p, s, g, n) => { const c = cly(p) * smooth(0, .2, n[1]); return [.35 * (1 - c), .7 - .35 * c, .2 * (1 - c), .14 - .06 * c]; },
  });
  for (const s of [1, -1]) {
    // lobi frontali: coprono in parte l'inserzione delle antenne
    A.limb('lobo' + s, [-.455, .145, .1 * s], [-.545, .124, .1 * s], [[0, .008, .016], [.3, .016, .026], [.65, .019, .03], [.88, .013, .025], [1, .006, .014]], { M: H, up: [0, 1, 0], nv: 26, nu: 22, col: () => mix(am, hdc, .4), sc: () => [.4, .5, 0, .14] });
    A.eye(A.find('capo', side(-.335, .03, s)), .078, .058, .042, 12, hex('#1d1716'), 0, .12);
    mandible(A, s, H, [[-.575, -.04, .19], [-.65, -.04, .155], [-.71, -.05, .1], [-.752, -.06, .035], [-.757, -.065, .01]], [[-.57, -.04, .09], [-.61, -.04, .055], [-.645, -.05, .02], [-.665, -.055, .006], [-.69, -.06, 0]], [.042, .038, .028, .018, .012],
      { col: () => ye, tcol: () => band, sc: () => [0, .7, 0, .08] },
      [[[-.742, -.063, .015], [-.775, -.07, .002], .013], [[-.722, -.062, .012], [-.75, -.067, .001], .01], [[-.702, -.06, .01], [-.725, -.064, .001], .008], [[-.684, -.058, .009], [-.7, -.061, .001], .007], [[-.667, -.055, .009], [-.68, -.058, .001], .006]]);
    antenna(A, s, { at: A.find('capo', front(sk[0], sk[1] * s)).p, r: .024, dir: [-.42, .46, .8], scape: .46, bow: .02, col: () => ye, jcol: () => am, sc: () => [.3, .1, 0, .1],
      d0: [-.86, -.5, .3], d1: [-.72, -.6, -.4], fcol: (p, t) => mix(ye, clubc, .75 * smooth(.62, .85, t)), fsc: () => [.4, 0, 0, .22], tip: CLUB,
      seg: [[.068, .017], [.034, .016], [.03, .0165], [.029, .017], [.029, .018], [.03, .0195], [.031, .021], [.034, .024], [.062, .031], [.076, .036], [.155, .038]] });
  }
  A.loft('pez', trace(S, [[600, 186, 604, 212, .038], [612, 164, 626, 214, .046], [617, 118, 644, 196, .056, 2.3], [619, 90, 660, 173, .067, 2.5], [626, 72, 676, 159, .073, 2.7], [644, 68, 686, 153, .074, 2.7], [664, 73, 696, 149, .072, 2.6], [680, 88, 706, 147, .06, 2.4], [696, 94, 713, 147, .053], [714, 98, 718, 145, .046]]), { nu: 90, nv: 90, cap: [.01, .008], aoDepth: .008, col: () => mix(am, amD, .2), sc: () => [.5, .35, .4, .12] });
  { const a = P(624, 196), b = P(629, 229); A.limb('dentev', [...a, 0], [...b, 0], [[0, .034, .02], [.4, .024, .014], [.75, .01, .008], [1, .0015]], { col: () => am, up: [1, 0, 0], noBall: true }); }
  A.limb('pezA', [...P(592, 204), 0], [...P(612, 198), 0], [[0, .03, .04], [1, .028, .04]], { col: () => am });
  A.loft('ppz', trace(S, [[708, 96, 716, 146, .055], [717, 73, 730, 158, .086, 2.4], [738, 59, 753, 162, .099, 2.5], [772, 62, 778, 154, .099, 2.5], [798, 82, 795, 143, .093, 2.4], [815, 98, 805, 135, .083]]), { nu: 60, nv: 80, cap: [.01, .01], aoDepth: .008, col: () => mix(am, amD, .15), sc: () => [.5, .3, .4, .12] });
  const G = tracer(545, 802, 120, 52), Mg = joint(P(806, 118), -8), E = [5.0, 6.15, 7.05];
  A.loft('gas', trace(G, [[816, 106, 786, 136, .085], [840, 112, 766, 164, .195], [890, 142, 754, 228, .265], [940, 196, 765, 295, .287], [976, 255, 790, 352, .285], [995, 320, 820, 395, .255], [998, 385, 855, 428, .195], [985, 440, 885, 455, .125], [950, 470, 905, 478, .05]]), {
    M: Mg, nu: 220, nv: 180, cap: [.012, .02], aoDepth: .012, disp: (p, s, g) => lip(s, E, .0035, .25) - .009 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.6, s),
    // la fascia scura che dà il nome: metà posteriore del primo tergite, sfumata verso i fianchi
    col: (p, s, g, n) => { const w = .25 * (noise(p[2] * 12, p[1] * 9, 3) - .5), b = smooth(2.35 + w, 3.2 + w, s) * smooth(4.98, 4.86, s) * smooth(-.65, .05, n[1]); return mix(mix(ye, am, .25 * smooth(5, 7, s)), band, (.74 + .2 * noise(p[0] * 14, p[1] * 14, p[2] * 14)) * b); }, sc: () => [.06, 0, 0, -.05],
  });
  const g = -.5, at = [P(385, 232), P(505, 238), P(575, 230)].map(([x, y], i) => [x, y + .008, [.085, .078, .07][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.2, .12, .12][i], cr: [1.1, .95, .95][i], tro: .045, fem: [.34, .33, .42][i], tib: [.24, .24, .32][i], tar: [.28, .29, .37][i], r: .046, fat: 1.32, tibFat: .82, az: [42, 98, 143][i], knee: [97, 95, 101][i], ground: g, col: () => ye, tcol: () => mix(ye, pale, .1), sc: () => [.3, .1, 0, .06], spur: i ? 0 : 1 });
  const blunt = { w: .0042, incl: 20, jit: 14, col: pale };
  A.fur('blunt', ['capo'], { dens: (p, n) => (n[1] > .1 ? 95 : 12), L: [.04, .056], gap: .06, ds: -1, ...blunt });
  A.fur('blunt', ['meso'], { dens: (p, n) => 230 * smooth(.35, .75, n[1]), L: [.045, .06], gap: .05, ...blunt });
  A.fur('blunt', ['pez', 'ppz'], { dens: (p, n) => 520 * smooth(.3, .7, n[1]), L: [.045, .06], gap: .04, ...blunt });
  A.fur('blunt', ['gas'], { dens: (p, n) => 110 * smooth(-.6, 0, n[1]), L: [.05, .066], gap: .06, ...blunt });
  A.fur('hair', ['gas', 'capo'], { dens: () => 260, L: [.022, .034], w: .00112, incl: 74, jit: 6, ds: 1, col: pale });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 1500, L: [.018, .03], w: .00118, incl: 56, col: pale });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11), 'mandS', 'mandD'], { dens: () => 2300, L: [.018, .03], w: .00112, incl: 46, col: pale });
  return { A, ground: g, mat: { rough: .36, freq: [120, 135, 85], amp: [.6, .8, 1], coat: .1, trans: .1 } };
}

/* ================================================================== Ponera coarctata */
export function ponera(q) {
  const A = new Ant(q, 47), dk = hex('#211612'), rb = hex('#4f2d1d'), or = hex('#8c5429'), ye = hex('#9a6934'), silk = hex('#c3b299');
  const S = tracer(382, 264, 218, 3), P = (x, y) => S(x, y);
  const prom = [[420, 118], [429, 175], [437, 240]].map((p) => P(...p)), obl = [[432, 178], [470, 205], [532, 274]].map((p) => P(...p)), metan = [[482, 130], [490, 180], [520, 225]].map((p) => P(...p)), low = [[275, 222], [350, 240], [380, 262]].map((p) => P(...p)), spir = P(558, 212);
  A.loft('meso', trace(S, [[262, 201, 268, 238, .1], [285, 164, 300, 262, .165], [320, 139, 345, 273, .205, 2.2], [370, 129, 385, 272, .208, 2.2], [420, 126, 425, 266, .195, 2.2], [465, 135, 468, 268, .172, 2.3], [510, 146, 512, 278, .158, 2.4], [550, 155, 552, 283, .155, 2.5], [576, 166, 578, 283, .15, 2.5], [597, 200, 596, 282, .132, 2.4], [612, 232, 610, 279, .095], [622, 248, 618, 275, .06]]), {
    nu: 230, nv: 170, cap: [.02, .015], aoDepth: .015,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]); return -.0075 * cut(p, prom, .009) - .014 * cut(p, obl, .012) * d - .0035 * cut(p, metan, .012) + .012 * bell(near(p, P(462, 238)), .09) * d - .007 * cut(p, low, .012) * d + d * spiracle(p, spir, .022); },
    col: (p, s, g, n) => mix(dk, rb, .25 + .75 * smooth(.35, .9, Math.abs(n[2])) * smooth(.05, .5, noise(p[0] * 6, p[1] * 6, 1))), sc: (p, s, g, n) => [.7 * smooth(.95, .4, Math.abs(n[2])), .1, .1, .08 * smooth(.95, .4, Math.abs(n[2]))],
  });
  const H = joint([-.01, .012], 36, [-.03, -.03]), sk = [-.585, .05];
  A.loft('capo', headRows([[.004, .15, .09, -.1], [-.02, .203, .135, -.14], [-.08, .242, .17, -.175], [-.2, .272, .195, -.2], [-.33, .28, .196, -.2], [-.46, .267, .175, -.19], [-.57, .238, .145, -.165], [-.65, .2, .105, -.13], [-.695, .15, .06, -.09]], 2.5), {
    M: H, nu: 220, nv: 190, cap: [.012, .014], aoDepth: .014,
    warp: (p) => [p[0] - .022 * bell(p[2], .11) * smooth(-.12, .01, p[0]), p[1], p[2]],
    disp: (p, s, g, n) => { const f = smooth(.05, .5, n[1]), z = Math.abs(p[2]), x = p[0];
      return f * (-.022 * bell(Math.hypot(x + .585, z - .085), .022) - .008 * bell(z, .009) * smooth(-.6, -.56, x) * smooth(-.3, -.42, x) - .005 * bell(distPoly(z, x, [[.05, -.63], [.12, -.6], [.2, -.62]]), .009)); },
    col: (p) => mix(mix(dk, rb, .3 * smooth(-.3, -.5, p[0])), or, .4 * smooth(-.63, -.69, p[0])), sc: () => [.85, 0, 0, .12],
  });
  for (const s of [1, -1]) {
    // lobi frontali: due lobi arrotondati affiancati che coprono l'inserzione delle antenne
    A.limb('lobo' + s, [-.5, .15, .025 * s], [-.62, .128, .036 * s], [[0, .008, .014], [.25, .02, .024], [.6, .025, .03], [.85, .018, .027], [1, .008, .016]], { M: H, up: [0, 1, 0], nv: 30, nu: 26, col: (p, k) => mix(rb, or, .55 * smooth(.8, 2.4, k)), sc: () => [1, 0, 0, .16] });
    A.eye(A.find('capo', side(-.5, .02, s)), .014, .012, .005, 2, hex('#150d0c')); // stima: occhio di pochi ommatidi
    mandible(A, s, H, [[-.64, -.045, .195], [-.72, -.045, .165], [-.81, -.055, .105], [-.88, -.065, .04], [-.898, -.07, .012]], [[-.64, -.04, .03], [-.69, -.04, .012], [-.75, -.05, .004], [-.8, -.06, .002], [-.84, -.065, .001]], [.05, .046, .034, .022, .014],
      { col: () => or, tcol: () => rb, sc: () => [0, .12, .1, 0] },
      [[[-.88, -.07, .02], [-.918, -.078, -.006 * s], .014], [[-.858, -.068, .014], [-.885, -.073, .001], .01], [[-.834, -.066, .012], [-.856, -.07, .001], .008], ...[-.8, -.775, -.75, -.725].map((x) => [[x, -.058, .006], [x - .008, -.06, .001], .004])]);
    antenna(A, s, { at: A.find('capo', front(-.598, .07 * s)).p, r: .031, dir: [-.3, .42, .85], scape: .525, bow: .022, col: () => ye, jcol: () => rb, sc: () => [.3, 0, 0, .1],
      d0: [-.86, -.5, .3], d1: [-.74, -.62, -.35], fcol: (p, t, k) => mix(mix(ye, or, .5 * smooth(.6, 1, t)), dk, .85 * k * smooth(.1, .5, t)), fsc: () => [.4, 0, 0, .2], tip: CLUB,
      seg: [[.062, .022], [.031, .0215], [.027, .023], [.027, .025], [.028, .0275], [.03, .031], [.045, .037], [.057, .043], [.066, .048], [.082, .053], [.165, .056]] });
  }
  A.loft('pez', trace(S, [[626, 306, 704, 318, .095], [623, 272, 713, 292, .125, 2.3], [638, 238, 717, 246, .142, 2.4], [651, 207, 721, 212, .147, 2.3], [659, 189, 721, 193, .14, 2.3], [670, 178, 715, 181, .11, 2.2]]), { nu: 60, nv: 90, cap: [.02, .015], aoDepth: .012, axis: () => [1, 0, 0], warp: (p) => [p[0] + .034 * Math.min(1, (p[2] / .14) ** 2), p[1], p[2]], col: (p, s) => mix(mix(dk, rb, .6), or, .3 * smooth(1.6, .3, s)), sc: () => [.35, 0, .1, .02] });
  { const a = P(655, 304), b = P(650, 334); A.limb('processo', [...a, 0], [...b, 0], [[0, .12, .06], [.5, .1, .036], [.8, .07, .022], [1, .035, .012]], { col: (p, s) => mix(rb, or, .7 * bell(s - 1.7, .5)), up: [1, 0, 0], nv: 18, nu: 14 }); }
  A.limb('pezA', [...P(606, 262), 0], [...P(640, 288), 0], [[0, .05, .07], [1, .05, .085]], { col: () => rb });
  A.limb('pezB', [...P(700, 298), 0], [...P(732, 304), 0], [[0, .045, .07], [1, .05, .08]], { col: () => rb });
  const G = tracer(382, 716, 292, 28), Mg = joint(P(717, 294), -13), E = [9.75, 10.8, 11.75];
  A.loft('gas', trace(G, [[722, 264, 712, 318, .11], [733, 223, 722, 350, .2], [760, 211, 752, 380, .243, 2.3], [820, 226, 800, 416, .258, 2.2], [875, 251, 850, 436, .262, 2.2], [910, 280, 878, 442, .256, 2.2], [922, 295, 889, 442, .24, 2.1], [945, 298, 905, 464, .262, 2.2], [1000, 318, 950, 493, .277, 2.2], [1050, 352, 985, 508, .266], [1088, 405, 1015, 522, .225], [1115, 455, 1040, 545, .16], [1124, 510, 1062, 575, .09], [1108, 575, 1080, 598, .03]]), {
    M: Mg, nu: 250, nv: 180, cap: [.015, .015], aoDepth: .012, disp: (p, s, g) => lip(s, E, .0035, .25) - .016 * bell(s - 5.75, .16) - .006 * bell(Math.abs(Math.sin(g / 2)) - .8, .012) * smooth(.8, 1.6, s),
    col: (p, s, g, n) => mix(mix(dk, rb, .3 + (.35 + .4 * smooth(5.6, 4.6, s)) * smooth(.3, .9, Math.abs(n[2])) * smooth(.1, .6, noise(p[0] * 5, p[1] * 5, 2))), or, Math.max(.8 * smooth(9.6, 11.4, s), .55 * bell(s - 5.35, .28))), sc: () => [.45, 0, .1, .03],
  });
  const st = ap(Mg, [...G(1094, 588), 0]); A.limb('acul', st, add(st, unit([1, -.55, 0]), .11), [[0, .012], [.5, .007], [1, .001]], { col: () => or, nv: 8, nu: 6, bow: .006, noBall: true });
  const g = -.76, at = [P(405, 262), P(520, 278), P(583, 280)].map(([x, y], i) => [x, y + .01, [.11, .1, .09][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.28, .15, .15][i], cr: [1.25, 1, 1][i], tro: .055, fem: [.4, .37, .46][i], tib: [.31, .28, .38][i], tar: [.36, .36, .5][i], r: .054, fat: 1.14, tibFat: .72, az: [42, 98, 143][i], knee: [96, 95, 102][i], ground: g, col: () => ye, tcol: () => ye, sc: () => [.2, 0, 0, .04] });
  A.fur('hair', ['capo'], { dens: () => 2000, L: [.026, .04], w: .00149, incl: 60, jit: 12, ds: -1, col: silk });
  A.fur('hair', ['meso', 'pez'], { dens: (p, n) => 1900 * smooth(1, .5, Math.abs(n[2])) + 200, L: [.026, .04], w: .00149, incl: 52, jit: 14, col: silk });
  A.fur('hair', ['gas'], { dens: () => 1500, L: [.028, .044], w: .00155, incl: 56, jit: 14, col: silk });
  A.fur('hair', ['gas'], { dens: (p, n, s) => 30 * smooth(8.5, 10.5, s), L: [.06, .1], w: .00217, incl: 34, col: silk });
  A.fur('hair', ['capo'], { dens: (p, n) => (n[1] > 0 && p[0] < -.63 ? 130 : 0), L: [.06, .1], w: .00217, incl: 45, ds: -1, col: silk });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 1000, L: [.02, .034], w: .00124, incl: 60, col: silk });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11)], { dens: () => 1700, L: [.02, .032], w: .00118, incl: 48, col: silk });
  return { A, ground: g, mat: { rough: .32, freq: [150, 60, 120], amp: [.34, .5, .4], coat: .22, trans: .05 } };
}
