/** Dalla descrizione di una formica ({ make, mark }) alla scena three.js: corpo, spugna, peli e lenti degli occhi. */
import * as THREE from 'three';
import { cuticle, furMesh, lensMesh, foamMesh } from './gen.js';

/** Costruisce una specie. quality 1 = desktop, 0.35 = telefono. */
export function costruisci(spec, quality = 1) {
  const { A, ground, mat, terms } = spec.make(quality);
  A.bake(ground);
  const group = new THREE.Group(), geo = A.build(), body = new THREE.Mesh(geo, cuticle({ ...mat, mark: !!spec.mark }));
  if (spec.mark) geo.setAttribute('hl', new THREE.Float32BufferAttribute(new Float32Array(A.pid.length), 1));
  body.castShadow = body.receiveShadow = true; group.add(body);
  if (A.idxF.length) group.add(foamMesh(A, geo, 46));
  let hairs = 0, tris = (A.idx.length + A.idxF.length) / 3;
  const thin = quality < .6 ? 2 : 1;
  for (const [k, l] of Object.entries(A.hairs)) { const li = k.startsWith('hair') && l.length > 1500 && thin > 1 ? l.filter((_, i) => i % thin === 0) : l; const m = furMesh(k, li); m.userData.peli = li; group.add(m); hairs += li.length; tris += li.length * m.geometry.index.count / 3; }
  if (A.lenses.length) { const m = lensMesh(A.lenses); m.name = 'lenti'; group.add(m); tris += A.lenses.length * m.geometry.index.count / 3; }
  group.position.y = -ground;
  const b = geo.boundingBox;
  // lunghezza approssimata a corpo disteso: capo (senza mandibole) + mesosoma + vita + gastro
  const ext = (n, world) => { const P = A.parts[n]; let a = 1e9, z = -1e9; for (let i = 0; i < P.local.length; i++) { const x = world ? A.pos[(P.base + i) * 3] : P.local[i][0]; a = Math.min(a, x); z = Math.max(z, x); } return [a, z]; };
  const L = (n) => { const [a, z] = ext(n); return z - a; }, tl = L('capo') + L('meso') + L('gas') + Math.max(0, ext('gas', true)[0] - ext('meso', true)[1]);
  const frame = (n) => { const P = A.parts[n], c = new THREE.Vector3(); const bb = new THREE.Box3(); P.local.forEach((p) => bb.expandByPoint(c.set(...p))); const ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); const M = P.M; return { c: ctr.applyMatrix4(M).add(group.position), up: new THREE.Vector3(1, 0, 0).transformDirection(M), n: new THREE.Vector3(0, 1, 0).transformDirection(M), size: sz }; };
  const bb = new THREE.Box3(); for (const n of ['capo', 'meso', 'gas', 'pez']) { const P = A.parts[n]; for (let i = P.base; i < P.base + P.R * P.nv; i++) bb.expandByPoint(new THREE.Vector3(A.pos[i * 3], A.pos[i * 3 + 1] - ground, A.pos[i * 3 + 2])); }
  return { group, tris: Math.round(tris), hairs, tl, box: b.clone().translate(group.position), body: bb, frame, ant: A, mesh: body, terms };
}
