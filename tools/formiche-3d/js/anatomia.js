/**
 * Modelli per la pagina di anatomia: Formicinae (Formica sanguinea, da generi.js) e Myrmicinae (Tetramorium moravicum).
 * `terms` associa a ogni termine della pagina le parti o le zone da evidenziare e l'inquadratura:
 * on {pezzo: 1 | funzione 0..1}, cam [azimut, elevazione] (0 = di fronte, 90 = fianco sinistro), k = respiro dell'inquadratura.
 */
import { Ant, tracer, trace, smooth, bell, mix, hex, noise, distPoly, vec } from './gen.js';
import { joint, ap, leg, legNames, antenna, mandible, cut, lip } from './pezzi.js';
import { formica, headRows, front, side, funNames, near, spiracle, palps, palpiLab, telaio, bocca, scava, apparato, terminiComuni, primoSegmento, bordoOcc, bordoClip, dentro, CLUB, COX } from './generi.js';
const { add, unit } = vec;

/** Tetramorium moravicum: profilo 700 px/mm, dorso 526 px/mm, capo 1046 px/mm. */
export function tetramorium(q) {
  const A = new Ant(q, 53), br = hex('#3d2415'), brD = hex('#20130c'), hdc = hex('#573314'), hdL = hex('#85571f'), ye = hex('#8a6128'), yeL = hex('#a67a36'), gs = hex('#2f1d10'), gsL = hex('#6b4720'), pale = hex('#dcc89c'), dk = hex('#170d09');
  const S = tracer(700, 405, 398), P = (x, y) => S(x, y), L = (a) => a.map((p) => P(...p));
  const sPro = L([[646, 292], [654, 345], [652, 400], [660, 470]]), sMe = L([[760, 262], [772, 330], [800, 372], [812, 480]]), sMet = L([[905, 470], [935, 418], [1000, 398]]), imp = P(752, 232), spir = P(930, 362), gl = P(1012, 440), sb = P(962, 272);
  const am = (s, a, b, n) => smooth(a, a + .8, s) * smooth(b, b - .8, s);
  A.loft('meso', trace(S, [[398, 374, 408, 420, .1], [415, 332, 440, 442, .182], [440, 287, 492, 464, .226], [490, 247, 548, 480, .245, 2.6], [560, 223, 602, 492, .25, 2.6], [640, 214, 657, 494, .235, 2.7], [715, 222, 722, 496, .208, 2.7], [750, 234, 757, 496, .197, 2.7], [800, 223, 807, 494, .194, 2.7], [860, 236, 867, 490, .19, 2.8], [920, 255, 927, 484, .184, 2.8], [962, 273, 972, 478, .174, 2.7], [988, 306, 1000, 472, .158, 2.5], [1004, 350, 1020, 466, .135], [1026, 380, 1038, 458, .1], [1046, 404, 1050, 444, .07]]), {
    nu: 300, nv: 240, cap: [.018, .015], aoDepth: .016,
    disp: (p, s, g, n) => { const d = Math.abs(n[2]), e = smooth(.15, .5, d); return -.013 * cut(p, sPro, .009) * e - .008 * cut(p, sMe, .01) * e - .009 * cut(p, sMet, .011) * e - .012 * bell(p[0] - imp[0], .022) * smooth(.2, .7, n[1]) + d * (spiracle(p, spir, .022) + .009 * bell(Math.abs(near(p, spir) - .016), .005) - .016 * bell(near(p, spir), .008)) + .022 * bell(near(p, P(990, 440)), .05) * e - .026 * bell(Math.hypot((p[0] - gl[0]) * 1.3, p[1] - gl[1]), .012) * e; },
    // spine propodeali: la superficie si solleva in due punte, senza giunzione
    warp: (p) => { const k = Math.max(0, 1 - Math.hypot(p[0] - sb[0], (Math.abs(p[2]) - .108) * .95) / .046) ** 1.3 * smooth(.02, .06, p[1] - P(960, 345)[1]); return [p[0] + .05 * k, p[1] + .038 * k, p[2] + .016 * k * Math.sign(p[2])]; },
    col: (p, s, g, n) => mix(mix(br, brD, .55 * noise(p[0] * 8, p[1] * 8, p[2] * 8) + .2 * smooth(.2, .9, n[1])), hdL, .35 * smooth(1.6, .3, s) + .25 * smooth(.35, .9, Math.abs(n[2])) * noise(p[0] * 5 + 4, p[1] * 5, p[2] * 5)),
    sc: (p, s, g, n) => [-(.6 + .35 * smooth(.4, .9, Math.abs(n[2]))), 0, 0, .06], // strie longitudinali sul dorso, rete irregolare sui fianchi
    rug: (p, s, g, n) => [Math.min(g, 2 * Math.PI - g) / Math.PI * 34 + (1.6 * smooth(.3, .8, Math.abs(n[2])) + .5) * noise(p[0] * 16, p[1] * 16, p[2] * 16), (.16 + .4 * smooth(.2, .8, n[1])) * smooth(.6, 1.8, s) * smooth(14.6, 13, s)],
  });
  /* capo: 0,73 mm senza mandibole × 0,64 mm senza occhi */
  const H = joint([-.012, .004], 48, [-.03, -.03]), sk = [-.618, .142], car = [[-.6, .098], [-.555, .13], [-.48, .166], [-.38, .184], [-.28, .19], [-.18, .194], [-.1, .194]];
  const clip = [[0, -.57], [.025, -.573], [.045, -.584], [.06, -.604], [.071, -.638], [.092, -.676], [.18, -.678], [.25, -.655]], clX = (z) => { z = Math.abs(z); for (let i = 1; i < clip.length; i++) if (z < clip[i][0]) { const [a, b] = clip[i - 1], [c, d] = clip[i]; return b + (d - b) * (z - a) / (c - a); } return -.655; };
  const cly = (p, w = .008) => smooth(-w, w, clX(p[2]) - p[0]) * smooth(.262, .245, Math.abs(p[2])), scr = [[-.565, .152], [-.48, .188], [-.38, .205], [-.28, .213], [-.16, .218], [-.065, .224], [-.1, .255], [-.19, .278], [-.3, .284], [-.46, .272], [-.57, .225]], scA = scr.slice(0, 5), fos = [-.664, .112];
  const TB = telaio(-.732, -.02, .46), bk = (p) => bocca(TB, p);
  const inS = (p) => dentro(p[0], Math.abs(p[2]), scr, .02);
  A.loft('capo', headRows([[.004, .15, .1, -.1], [-.018, .222, .155, -.165], [-.06, .28, .205, -.21], [-.14, .309, .242, -.24], [-.3, .32, .254, -.252], [-.44, .322, .238, -.242], [-.54, .312, .208, -.222], [-.61, .288, .172, -.2], [-.665, .25, .138, -.172], [-.705, .195, .105, -.145], [-.732, .13, .08, -.12]], 2.55), {
    M: H, nu: 320, nv: 300, nc: 60, cap: [.014, .012], aoDepth: .016,
    warp: (p) => scava(TB, [p[0] - .026 * bell(p[2], .15) * smooth(-.14, .02, p[0]), p[1], p[2]]),
    disp: (p, s, g, n) => { const f = smooth(.02, .4, n[1]), b = 1 - bk(p), z = Math.abs(p[2]), x = p[0], c = cly(p);
      return b * (f * (.015 * bell(distPoly(x, z, car), .0075) * smooth(-.07, -.16, x) - .027 * inS(p) * smooth(-.05, -.2, x) - .04 * bell(Math.hypot(x - sk[0], (z - sk[1] - .012) * .9), .03) - .0085 * bell(distPoly(z, x, clip.slice(0, 6)), .008) + .016 * bell(distPoly(z, x, [[.112, -.678], [.18, -.69], [.24, -.668]]), .0095)
        + c * (.008 * bell(z, .006) + .008 * bell(z - .045, .006)) - .03 * bell(Math.hypot(x - fos[0], z - fos[1]), .0105))); },
    col: (p, s, g, n) => { const z = Math.abs(p[2]); return mix(mix(mix(mix(hdc, brD, .5 * smooth(-.3, 0, p[0]) + .35 * noise(p[0] * 7, p[1] * 7, p[2] * 7)), hdL, .25 + .6 * smooth(-.3, -.66, p[0]) * smooth(-.4, .3, n[1])), dk, Math.max(.6 * bell(distPoly(p[0], z, car), .006), .85 * bell(Math.hypot(p[0] - fos[0], z - fos[1]), .012), .3 * inS(p)) * smooth(0, .3, n[1])), hex('#0d0604'), .93 * bk(p)); },
    sc: (p) => [.22 + .3 * inS(p), 0, 0, .04 + .1 * inS(p)], rug: (p, s, g, n) => { const c = cly(p) * smooth(0, .2, n[1]); return [Math.min(g, 2 * Math.PI - g) / Math.PI * 47 + .5 * noise(p[0] * 14, p[1] * 14, p[2] * 14), .8 * smooth(0, .5, s) * smooth(9.8, 8.4, s) * (1 - bk(p)) * (1 - .92 * c) * (1 - .8 * inS(p)) * (.55 + .45 * smooth(-.6, 0, n[1]))]; },
  });
  let occ;
  apparato(A, H, TB, { col: mix(hdL, hdc, .4), scu: hdc, pale: hex('#c79a5c'), pelo: pale });
  for (const s of [1, -1]) {
    // lobi frontali: espansione delle carene che copre in parte l'inserzione dell'antenna
    A.limb('lobo' + s, [-.5, .196, .117 * s], [-.638, .152, .087 * s], [[0, .003, .006], [.25, .009, .02], [.55, .0105, .035], [.8, .009, .036], [.95, .006, .024], [1, .003, .012]], { M: H, up: [-.35, 1, .28 * s], nv: 30, nu: 30, col: () => mix(hdc, hdL, .55), sc: () => [.4, 0, 0, .05], axis: () => [1, 0, 0] });
    occ = A.eye(A.find('capo', side(-.372, .035, s)), .074, .053, .034, 11, hex('#1b1614'), .1 * s, .2);
    mandible(A, s, H, [[-.655, -.045, .262], [-.725, -.045, .238], [-.795, -.052, .176], [-.842, -.062, .09], [-.853, -.07, .018]], [[-.65, -.04, .12], [-.69, -.04, .075], [-.728, -.05, .03], [-.756, -.058, .008], [-.79, -.066, -.002]], [.05, .046, .036, .024, .015],
      { col: (p) => mix(yeL, hdc, .45 * smooth(.06, 0, Math.abs(p[2]))), tcol: () => mix(dk, hdc, .4), apri: 15, sc: () => [0, 0, 0, .04], nu: 44, nv: 40, rug: (p, k, g) => [Math.min(g, 2 * Math.PI - g) / Math.PI * 11, .75 * smooth(0, .4, k)] },
      [[[-.838, -.068, .018], [-.872, -.076 - .008 * s, -.012], .017], [[-.814, -.066, .012], [-.838, -.071, -.006], .012], [[-.792, -.063, .01], [-.811, -.067, -.003], .009], [[-.772, -.06, .011], [-.788, -.063, -.001], .008], [[-.754, -.057, .013], [-.768, -.06, 0], .0075], [[-.737, -.053, .018], [-.75, -.056, .003], .007], [[-.72, -.05, .026], [-.732, -.052, .009], .007]]);
    antenna(A, s, { at: A.find('capo', front(sk[0], (sk[1] + .012) * s)).p, r: .031, dir: [-.4, .5, .78], scape: .5, bow: .03, col: () => ye, jcol: () => hdc, sc: () => [.25, .3, 0, .12],
      shape: [[0, .016], [.06, .02], [.12, .0165], [.3, .021], [.65, .025], [.9, .029], [1, .022]],
      d0: [-.86, -.5, .3], d1: [-.7, -.62, -.38], fcol: (p, t, k) => mix(mix(ye, yeL, .5 * t), hdc, .55 * k), fsc: () => [.35, 0, 0, .22], tip: CLUB,
      seg: [[.074, .0195], [.038, .0175], [.034, .018], [.033, .0185], [.033, .0195], [.034, .0205], [.036, .022], [.04, .0245], [.062, .033], [.078, .038], [.165, .04]] });
    palps(A, H, [-.64, -.152, .1], s, .046, .0085, () => yeL, [[-.35, -.9, .3], [-.1, -.95, .25], [.4, -.85, .15], [.6, -.7, .1]]);
    palpiLab(A, H, [-.702, -.137, .035], s, .034, .0085, () => mix(yeL, pale, .2), 3);
  }
  /* vita: nella foto pende verso il basso; qui è riportata in linea */
  A.loft('pez', trace(S, [[1040, 403, 1048, 453, .036], [1085, 393, 1090, 459, .04], [1122, 376, 1130, 465, .049], [1152, 346, 1163, 471, .078, 2.6], [1176, 314, 1192, 477, .112, 3], [1204, 301, 1215, 481, .124, 3.3], [1240, 302, 1248, 482, .125, 3.3], [1263, 324, 1267, 480, .116, 2.8], [1275, 382, 1281, 475, .09], [1293, 420, 1297, 468, .06]]), { nu: 120, nv: 110, cap: [.01, .008], aoDepth: .012, disp: (p, s, g, n) => .004 * bell(Math.abs(p[2]) - .02, .01) * smooth(.2, -.4, n[0]) * smooth(0, .5, n[1]), col: (p, s, g, n) => mix(hdL, br, .25 + .5 * smooth(-.1, -.8, n[1]) + .25 * noise(p[0] * 9, p[1] * 9, 2)), sc: () => [-.12, 0, 0, .04] });
  for (const s of [1, -1]) A.limb('lobP' + s, [...P(1002, 404), .076 * s], [...P(1056, 402), .078 * s], [[0, .05, .01], [.35, .052, .0085], [.7, .044, .0065], [.92, .026, .005], [1, .012, .003]], { col: (p, k) => mix(mix(br, brD, .4), hdL, .5 * smooth(1.6, 4, k)), sc: () => [.5, 0, 0, .05], nv: 24, nu: 18, axis: () => [1, 0, 0] });
  const T2 = tracer(700, 1270, 463, 38), M2 = joint(P(1292, 445), 0);
  A.loft('ppz', trace(T2, [[1290, 438, 1254, 486, .06], [1318, 430, 1252, 516, .118, 2.6], [1354, 437, 1262, 552, .156, 2.8], [1386, 464, 1284, 578, .164, 2.8], [1400, 500, 1312, 592, .146, 2.5], [1400, 534, 1338, 594, .104]]), { M: M2, nu: 80, nv: 110, cap: [.012, .01], aoDepth: .01, col: (p) => mix(br, brD, .5 * noise(p[0] * 9, p[1] * 9, 5)), sc: () => [-.1, 0, 0, 0] });
  const G = tracer(700, 1378, 578, 70), Mg = joint(ap(M2, [...T2(1372, 572), 0]), -8), E = [4.55, 5.7, 6.75, 7.5];
  A.loft('gas', trace(G, [[1404, 552, 1350, 600, .085], [1462, 578, 1282, 648, .2], [1530, 662, 1238, 728, .288, 2.2], [1577, 768, 1228, 818, .322, 2.2], [1594, 868, 1240, 905, .322, 2.2], [1572, 978, 1262, 995, .282], [1518, 1060, 1294, 1066, .205], [1446, 1122, 1328, 1110, .118], [1408, 1138, 1358, 1128, .055]]), {
    M: Mg, nu: 260, nv: 190, cap: [.014, .02], aoDepth: .014, disp: (p, s, g) => lip(s, E, .0055, .22) - .011 * bell(Math.abs(Math.sin(g / 2)) - .87, .012) * smooth(.6, 1.6, s),
    col: (p, s, g, n) => { let k = 0; for (const e of E) k = Math.max(k, smooth(e - .2, e - .05, s) * (s < e ? 1 : 0)); return mix(mix(gs, gsL, .2 + .3 * smooth(1.8, .2, s) + .45 * smooth(.35, -.6, n[1])), yeL, .35 * k); }, sc: () => [.1, 0, 0, -.12],
  });
  const st = ap(Mg, [...G(1384, 1132), 0]), sd = unit([.97, -.24, 0]);
  A.limb('acul', add(st, sd, -.03), add(st, sd, .13), [[0, .0165, .013], [.25, .0135, .011], [.6, .008, .007], [.85, .004, .0035], [1, .0007]], { col: () => mix(hdc, ye, .55), nv: 14, nu: 20, bow: -.012, noBall: true });
  const g = -.66, at = [P(560, 478), P(752, 486), P(910, 474)].map(([x, y], i) => [x, y + .012, [.12, .11, .1][i]]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) leg(A, i, s, { at: at[i], coxDir: COX[i], cox: [.26, .17, .18][i], cr: [1.12, .98, 1.02][i], tro: .055, fem: [.47, .45, .58][i], tib: [.35, .34, .46][i], tar: [.36, .37, .49][i], r: .058, fat: 1.36, tibFat: .84, az: [42, 98, 143][i], knee: [97, 95, 101][i], ground: g, col: (p) => mix(ye, hdc, .35), tcol: () => yeL, sc: () => [.08, .3, 0, .08], fine: { joint: hdc, spur: () => yeL } });
  /* pelosità: setole erette lunghe e affusolate, più pochi peli aderenti */
  const er = { w: .0034, jit: 11, col: pale };
  A.fur('hair', ['capo'], { dens: (p, n) => (bk(p) > .05 ? 0 : n[1] > -.1 ? 130 : 45), L: [.04, .068], incl: 34, gap: .05, ds: -1, ...er, w: .0028 });
  A.fur('hair', ['meso'], { dens: (p, n) => 150 * smooth(.25, .7, n[1]), L: [.065, .11], incl: 20, gap: .05, ...er });
  A.fur('hair', ['pez', 'ppz'], { dens: (p, n) => 330 * smooth(.1, .6, n[1]), L: [.06, .1], incl: 26, gap: .045, ...er });
  A.fur('hair', ['gas'], { dens: (p, n) => 120 * smooth(-1, -.4, n[1]), L: [.06, .1], incl: 34, gap: .055, ...er });
  A.fur('hair', ['gas', 'capo'], { dens: () => 170, L: [.03, .045], w: .0022, incl: 74, jit: 6, col: pale });
  A.fur('hair', legNames(['fem', 'tib', 'tar0', 'coxa']), { dens: () => 950, L: [.03, .048], w: .0026, incl: 48, col: pale });
  A.fur('hair', legNames(['tar1', 'tar2', 'tar3']), { dens: () => 1500, L: [.02, .034], w: .0024, incl: 44, col: pale });
  A.fur('hair', ['scapoS', 'scapoD', ...funNames(11), 'mandS', 'mandD'], { dens: () => 1500, L: [.026, .042], w: .0022, incl: 46, col: pale });

  const px = (a, w = .016) => { const Q = L(a); return (p) => dentro(p[0], p[1], Q, w); }, all = (l) => Object.fromEntries(l.map((n) => [n, 1])), pl = Object.keys(A.parts), su = (n) => smooth(-.05, .1, n[1]);
  // coordinate di un punto rispetto all'asse della spina: lungo l'asse e distanza da esso
  const asse = (p) => { const d = unit([.064, .05, .022]), v = [p[0] - sb[0], p[1] - sb[1], Math.abs(p[2]) - .108], a = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return [a, Math.hypot(v[0] - a * d[0], v[1] - a * d[1], v[2] - a * d[2])]; };
  const club = funNames(11).filter((n) => /fun(8|9|10)/.test(n)), scapi = ['radicS', 'radicD', 'scapoS', 'scapoD'], spine = (p) => smooth(.046, .038, distPoly(...asse(p), [[.012, 0], [.08, 0]]));
  return { A, ground: g, mat: { rough: .4, freq: [100, 46, 40], amp: [.62, .5, .5], coat: .12, trans: .08, vary: .14, rugH: .0027 }, terms: {
    antenna: { on: all([...scapi, ...funNames(11)]), cam: [6, 44], k: .95 }, scape: { on: all(scapi), cam: [0, 45] }, funiculus: { on: all(funNames(11)), cam: [6, 44], k: .95 }, 'antennal-club': { on: all(club), cam: [6, 44], k: 1 },
    'antennal-socket': { on: { capo: (p, n) => smooth(.05, .04, Math.hypot(p[0] - sk[0], Math.abs(p[2]) - sk[1] - .012)) * su(n) }, cam: [0, 30], k: 1.7 },
    ...terminiComuni(A, TB, pl, { meso: (p, n) => (n[1] > .8 ? 1 : 0) }),
    'clypeal-margin': { on: { capo: (p) => bordoClip(TB, p, .53) }, cam: [0, 24], k: 1.5 }, 'clypeal-ridge': { on: { capo: (p, n) => smooth(.02, .012, distPoly(Math.abs(p[2]), p[0], [[.112, -.678], [.18, -.69], [.24, -.668]])) * su(n) * (1 - bk(p)) }, cam: [22, 30], k: 1.5 },
    gena: { on: { capo: (p, n) => smooth(-.425, -.435, p[0]) * smooth(-.69, -.675, p[0]) * smooth(.215, .23, Math.abs(p[2])) * (1 - inS(p)) * (1 - cly(p) * su(n)) * (1 - bk(p)) }, lato: 1, cam: [58, 14], k: 1.4 }, 'occipital-margin': { on: { capo: (p, n) => bordoOcc(n) * smooth(-.125, -.115, p[0]) * smooth(-.028, -.034, p[0]) }, cam: [0, 66], k: 1.25 },
    mesopleuron: { on: { meso: px([[659, 294], [680, 296], [715, 288], [745, 266], [768, 262], [772, 330], [800, 372], [812, 402], [812, 520], [659, 520], [652, 400], [654, 345]]) }, lato: 1, cam: [90, 12], k: 1.6 }, metapleuron: { on: { meso: px([[812, 402], [935, 414], [1000, 398], [1060, 394], [1080, 520], [812, 520]]) }, lato: 1, cam: [98, 8], k: 1.8 }, 'propodeal-spiracle': { on: { meso: (p, n) => smooth(.026, .022, near(p, spir)) * smooth(.006, .01, near(p, spir)) * smooth(.1, .3, Math.abs(n[2])) }, lato: 1, cam: [98, 12], k: 4 },
    'petiolar-node': { on: { pez: (p) => smooth(P(1150, 0)[0], P(1162, 0)[0], p[0]) * smooth(P(1278, 0)[0], P(1270, 0)[0], p[0]) * smooth(P(0, 440)[1], P(0, 425)[1], p[1]) }, cam: [88, 22], k: 1.8 }, peduncle: { on: { pez: (p) => smooth(P(1140, 0)[0], P(1130, 0)[0], p[0]) }, cam: [90, 14], k: 2.6 }, ...primoSegmento(E[0]),
    clypeus: { on: { capo: (p, n) => cly(p) * su(n) * (1 - bk(p)) }, cam: [0, 34], k: 1.4 }, 'clypeal-socket': { on: { capo: (p, n) => smooth(.021, .016, Math.hypot(p[0] - fos[0], Math.abs(p[2]) - fos[1])) * su(n) }, cam: [0, 40], k: 1.9 },
    'compound-eye': { on: {}, eyes: 'grandi', cam: [38, 26], k: 1.15 }, 'frontal-carina': { on: { capo: (p, n) => smooth(.017, .011, distPoly(p[0], Math.abs(p[2]), car)) * su(n) }, cam: [0, 66], k: 1.4 },
    'frontal-lobe': { on: all(['lobo1', 'lobo-1']), cam: [0, 48], k: 2.1 }, scrobe: { on: { capo: (p, n) => inS(p) * su(n) }, cam: [28, 58], k: 1.35 },
    mandible: { on: all(pl.filter((n) => /^(mand|dente)/.test(n))), cam: [0, 26], k: 1.35 }, 'maxillary-palp': { on: all(pl.filter((n) => n.startsWith('palpo'))), cam: [52, -26], k: 1.8 }, 'labial-palp': { on: all(pl.filter((n) => n.startsWith('labio'))), cam: [0, -48], k: 2.1 },
    mesosoma: { on: { meso: 1, lobP1: 1, 'lobP-1': 1 }, cam: [82, 22] }, pronotum: { on: { meso: (p, n) => px([[380, 380], [440, 442], [500, 470], [560, 485], [659, 486], [652, 400], [654, 345], [646, 292], [646, 100], [380, 100]])(p) }, cam: [70, 34], k: 1.25 },
    mesonotum: { on: { meso: px([[662, 100], [736, 100], [742, 262], [715, 284], [680, 292], [652, 290], [645, 240], [652, 215]]) }, cam: [85, 48], k: 1.7 }, 'metanotal-impression': { on: { meso: (p, n) => smooth(.03, .022, Math.abs(p[0] - imp[0])) * smooth(P(0, 268)[1], P(0, 258)[1], p[1]) }, cam: [86, 40], k: 2.2 },
    propodeum: { on: { meso: px([[768, 100], [1090, 100], [1060, 392], [1000, 396], [935, 412], [812, 400], [800, 372], [772, 330], [768, 262]]) }, cam: [104, 28], k: 1.4 },
    'propodeal-spine': { on: { meso: spine }, cam: [98, 16], k: 1.9 }, 'propodeal-lobe': { on: all(['lobP1', 'lobP-1']), lato: 1, cam: [112, 14], k: 2.8 },
    'metapleural-gland': { on: { meso: (p, n) => smooth(.03, .022, Math.hypot(p[0] - gl[0], p[1] - gl[1])) * smooth(.05, .25, Math.abs(n[2])) }, lato: 1, cam: [108, 4], k: 4 },
    'apical-spur': { on: all(pl.filter((n) => /^(spur|pett)/.test(n))), lato: 1, solo: /S1$/, cam: [118, 4], k: 2 },
    petiole: { on: { pez: 1 }, cam: [92, 18], k: 1.4 }, postpetiole: { on: { ppz: 1 }, cam: [92, 22], k: 1.7 }, gaster: { on: { gas: 1 }, cam: [112, 22] }, sting: { on: { acul: 1 }, cam: [100, 6], k: 2.4 },
  } };
}

export const ANATOMIA = {
  formicinae: { sub: 'Formicinae', name: 'Formica sanguinea', make: (q) => formica(q, true), mark: true },
  myrmicinae: { sub: 'Myrmicinae', name: 'Tetramorium moravicum', make: tetramorium, mark: true },
};
