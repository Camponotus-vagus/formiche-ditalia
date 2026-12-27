/**
 * Calcolo di un modello: superficie, ombre, peli e zone dei termini. È la parte lenta
 * (1–2 secondi), quindi gira in operaio.ts, fuori dal thread della pagina. Restituisce
 * solo dati semplici, che si possono spedire tra i due.
 */
import { ANATOMIA } from './anatomia.js';

export type ModelKey = 'formicinae' | 'myrmicinae';
export interface Hair { c: [number, number, number]; pz: string; incl: number }
export interface Lens { part: string; c: [number, number, number] }

export interface PreparedTerm {
  id: string;
  /** vertici accesi e loro intensità (vuoti per i termini fatti di peli) */
  vertices: Uint32Array; weights: Float32Array;
  /** pezzi con ommatidi o ocelli da accendere */
  eyes: string[];
  /** per ogni gruppo di peli: 1 = acceso */
  hairs: Record<string, Uint8Array> | null;
  /** direzione della camera (azimut, elevazione), ampiezza, e scatola da inquadrare */
  cam: [number, number]; k: number; min: number[]; max: number[];
}
export interface Prepared {
  ground: number; mat: object;
  pos: Float32Array; nor: Float32Array; col: Float32Array; scu: Float32Array; dir: Float32Array; ao: Float32Array; rug: Float32Array;
  idx: Uint32Array; idxF: Uint32Array;
  hairs: Record<string, Hair[]>; lenses: Lens[];
  terms: PreparedTerm[];
  /** vertice -> termine più piccolo che lo contiene, -1 se nessuno (per il clic) */
  owner: Int16Array;
  /** ingombro di capo, mesosoma, vita e gastro */
  body: { min: number[]; max: number[] };
}

type Mask = 1 | ((p: number[], n: number[], s: number, g: number) => number);
interface Term {
  on?: Record<string, Mask>; eyes?: 'grandi' | 'ocelli'; peli?: (h: Hair) => boolean; quadro?: Record<string, Mask>;
  cam: [number, number]; k?: number; lato?: 1; solo?: RegExp;
}
interface Part { id: number; name: string; base: number; R: number; nv: number; local: number[][]; ln: number[][]; S: number[] }
interface Ant {
  pos: number[]; nor: number[]; col: number[]; scu: number[]; dir: number[]; ao: number[]; rug: number[]; pid: number[]; idx: number[]; idxF: number[];
  hairs: Record<string, Hair[]>; lenses: Lens[]; parts: Record<string, Part>;
  bake(ground: number): void;
}

const box = () => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });

export function prepara(key: ModelKey, quality: number): Prepared {
  const { A, ground, mat, terms } = ANATOMIA[key].make(quality) as unknown as { A: Ant; ground: number; mat: object; terms: Record<string, Term> };
  A.bake(ground);

  const grow = (b: ReturnType<typeof box>, v: number) => {
    for (let c = 0; c < 3; c++) {
      const x = A.pos[v * 3 + c] - (c === 1 ? ground : 0);
      if (x < b.min[c]) b.min[c] = x;
      if (x > b.max[c]) b.max[c] = x;
    }
  };

  // sul telefono i gruppi di peli più fitti si dimezzano
  const hairs = Object.fromEntries(Object.entries(A.hairs).map(([k, l]) =>
    [k, k.startsWith('hair') && l.length > 1500 && quality < 0.6 ? l.filter((_, i) => i % 2 === 0) : l]));

  const lensCount: Record<string, number> = {};
  for (const l of A.lenses) lensCount[l.part] = (lensCount[l.part] || 0) + 1;

  const ready = Object.entries(terms).map(([id, t]): PreparedTerm => {
    const on: Record<string, Mask> = { ...(t.on || t.quadro) }, vertices: number[] = [], weights: number[] = [], b = box();
    if (t.eyes) for (const e in A.parts) if (e.startsWith('eye') && lensCount[e] > 20 === (t.eyes === 'grandi')) on[e] = 1;
    for (const [name, f] of Object.entries(on)) {
      const P = A.parts[name];
      if (!P) throw new Error('pezzo mancante: ' + name);
      for (let i = 0; i < P.R * P.nv; i++) {
        const w = f === 1 ? 1 : f(P.local[i], P.ln[i], P.S[(i / P.nv) | 0], ((i % P.nv) / P.nv) * Math.PI * 2), v = P.base + i;
        if (w <= 0.02) continue;
        if (t.on) { vertices.push(v); weights.push(w); }
        // l'inquadratura può limitarsi al lato sinistro o a un solo pezzo
        if (w >= 0.5 && !(t.lato && A.pos[v * 3 + 2] < 0) && !(t.solo && !t.solo.test(P.name))) grow(b, v);
      }
    }
    return {
      id, vertices: Uint32Array.from(vertices), weights: Float32Array.from(weights), eyes: t.on ? Object.keys(on).filter((n) => n in lensCount) : [],
      hairs: t.peli ? Object.fromEntries(Object.entries(hairs).map(([k, l]) => [k, Uint8Array.from(l, (h) => (t.peli!(h) ? 1 : 0))])) : null,
      cam: t.cam, k: t.k || 1.2, ...b,
    };
  });

  const owner = new Int16Array(A.pid.length).fill(-1);
  [...ready.keys()].sort((a, b) => ready[b].vertices.length - ready[a].vertices.length).forEach((j) => {
    const { vertices, weights } = ready[j];
    vertices.forEach((v, i) => { if (weights[i] > 0.5) owner[v] = j; });
  });

  const body = box();
  for (const n of ['capo', 'meso', 'gas', 'pez']) { const P = A.parts[n]; for (let v = P.base; v < P.base + P.R * P.nv; v++) grow(body, v); }

  const f = (a: number[]) => Float32Array.from(a);
  return {
    ground, mat, pos: f(A.pos), nor: f(A.nor), col: f(A.col), scu: f(A.scu), dir: f(A.dir), ao: f(A.ao), rug: f(A.rug),
    idx: Uint32Array.from(A.idx), idxF: Uint32Array.from(A.idxF), hairs, lenses: A.lenses, terms: ready, owner, body,
  };
}
