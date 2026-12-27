import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { costruisci } from './costruisci.js';
import { ANATOMIA } from './anatomia.js';
import { studio } from './studio.js';

// stessi termini e stesso ordine della pagina di anatomia del sito
const REGIONI = [
  ['Capo', { antenna: 'Antenna', 'antennal-club': 'Clava antennale', 'antennal-socket': 'Torulo antennale', clypeus: 'Clipeo', 'clypeal-margin': 'Margine anteriore del clipeo', 'clypeal-ridge': 'Cresta laterale del clipeo', 'clypeal-socket': 'Fossetta clipeale', 'compound-eye': 'Occhio composto', 'frontal-carina': 'Carena frontale', 'frontal-lobe': 'Lobo frontale', 'frontal-triangle': 'Triangolo frontale', funiculus: 'Funicolo', mandible: 'Mandibola', 'masticatory-margin': 'Margine masticatorio', 'buccal-cavity': 'Cavità boccale', labrum: 'Labbro superiore (labrum)', maxilla: 'Mascella (maxilla)', labium: 'Labbro inferiore (labium)', 'labial-palp': 'Palpo labiale', 'maxillary-palp': 'Palpo mascellare', ocelli: 'Ocelli', scape: 'Scapo', scrobe: 'Scrobo antennale', gena: 'Guancia (gena)', 'occipital-margin': 'Margine posteriore del capo' }],
  ['Mesosoma', { mesosoma: 'Mesosoma', pronotum: 'Pronoto', mesonotum: 'Mesonoto', metanotum: 'Metanoto', 'metanotal-impression': 'Impressione metanotale', mesopleuron: 'Mesopleura', metapleuron: 'Metapleura', propodeum: 'Propodeo', 'propodeal-spiracle': 'Stigma (spiracolo) propodeale', 'propodeal-spine': 'Spina propodeale', 'propodeal-lobe': 'Lobo propodeale', 'metapleural-gland': 'Orifizio ghiandola metapleurale' }],
  ['Zampe', { coxa: 'Coxa', trochanter: 'Trocantere', femur: 'Femore', tibia: 'Tibia', 'apical-spur': 'Sperone apicale della tibia', tarsus: 'Tarso', claws: 'Unghie' }],
  ['Vita', { petiole: 'Peziolo', peduncle: 'Peduncolo del peziolo', 'petiolar-node': 'Nodo o squama del peziolo', postpetiole: 'Postpeziolo' }],
  ['Gastro', { gaster: 'Gastro', 'first-tergite': 'Primo tergite del gastro', 'first-sternite': 'Primo sternite del gastro', 'cloacal-orifice': 'Orifizio cloacale (acidoporo)', sting: 'Pungiglione' }],
  ['Tegumento', { setae: 'Setole erette', pubescence: 'Pubescenza' }],
];
const NOMI = Object.assign({}, ...REGIONI.map((r) => r[1]));

const $ = (s) => document.querySelector(s), stage = $('#stage'), KEYS = Object.keys(ANATOMIA);
const small = matchMedia('(pointer: coarse)').matches || innerWidth < 760, still = matchMedia('(prefers-reduced-motion: reduce)').matches, Q = small ? 0.32 : 0.75;

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { $('#msg').textContent = 'Questo dispositivo non può mostrare il 3D (WebGL non disponibile).'; throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.7 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
stage.prepend(renderer.domElement);
Object.assign(renderer.domElement, { tabIndex: 0 }); renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute('aria-label', 'Modello 3D: trascina o usa le frecce per ruotare, tocca una parte per sapere come si chiama');

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.05, 200), controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !still; controls.dampingFactor = 0.08; controls.zoomToCursor = true;
studio(renderer, scene);
const key = new THREE.DirectionalLight(0xfff3e2, 2.5), rim = new THREE.DirectionalLight(0xdfeaff, 1.5);
key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 7; scene.add(key, key.target, rim, rim.target);
const torcia = new THREE.DirectionalLight(0xffffff, .55); scene.add(camera); camera.add(torcia, torcia.target); torcia.position.set(.3, .4, 1); torcia.target.position.set(0, 0, -1); // luce debole solidale alla camera: rende leggibile il ventre
const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShadowMaterial({ opacity: 0.22 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
function paint() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), b = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || '#b4bcb9'), g = x.createRadialGradient(128, 118, 10, 128, 128, 190), at = (k) => `#${b.clone().multiplyScalar(k).getHexString()}`;
  g.addColorStop(0, at(1.16)); g.addColorStop(.55, at(1)); g.addColorStop(1, at(.7)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  scene.background?.dispose?.(); scene.background = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }); dirty();
}

/* ------------------------------------------------------------ modelli e zone */
const cache = {};
function get(k) {
  if (cache[k]) return cache[k];
  const o = costruisci(ANATOMIA[k], Q), { ant: A, terms } = o, n = A.pid.length, conta = {};
  for (const l of A.lenses) conta[l.part] = (conta[l.part] || 0) + 1;
  const occhi = Object.keys(A.parts).filter((p) => p.startsWith('eye'));
  o.di = new Int16Array(n).fill(-1); o.ids = Object.keys(terms); const area = [];
  // vertici di ogni termine: servono per il clic, per l'inquadratura e per evidenziare
  o.sel = o.ids.map((id) => {
    const t = terms[id], on = { ...(t.on || t.quadro) }, out = [];
    if (t.eyes) for (const e of occhi) if ((conta[e] > 20) === (t.eyes === 'grandi')) on[e] = 1;
    t.parti = t.on ? on : {};
    for (const [nome, f] of Object.entries(on)) { const P = A.parts[nome]; if (!P) throw new Error('pezzo mancante: ' + nome); for (let i = 0; i < P.R * P.nv; i++) { const v = f === 1 ? 1 : f(P.local[i], P.ln[i], P.S[(i / P.nv) | 0], ((i % P.nv) / P.nv) * Math.PI * 2); if (v > .02) out.push(P.base + i, v); } }
    area.push(out.length); return out;
  });
  [...o.ids.keys()].filter((j) => terms[o.ids[j]].on).sort((a, b) => area[b] - area[a]).forEach((j) => { const s = o.sel[j]; for (let i = 0; i < s.length; i += 2) if (s[i + 1] > .5) o.di[s[i]] = j; });
  o.lenti = o.group.getObjectByName('lenti');
  return (cache[k] = o);
}
function evidenzia(o, id) {
  const a = o.mesh.geometry.getAttribute('hl'), j = o.ids.indexOf(id); a.array.fill(0);
  if (j >= 0 && o.terms[id].on) { const s = o.sel[j]; for (let i = 0; i < s.length; i += 2) a.array[s[i]] = s[i + 1]; }
  a.needsUpdate = true;
  const on = j >= 0 ? o.ant && ANATOMIA[cur] && o.terms[id].parti : {}, c = new THREE.Color();
  if (o.lenti) { o.ant.lenses.forEach((l, i) => o.lenti.setColorAt(i, on[l.part] ? c.set('#d0142c') : c.setRGB(...l.c))); o.lenti.instanceColor.needsUpdate = true; }
  const pl = j >= 0 && o.terms[id].peli; // setole o pubescenza: si colorano i singoli peli
  for (const m of o.group.children) { const l = m.userData.peli; if (!l || !(pl || m.userData.rossi)) continue; l.forEach((h, i) => m.setColorAt(i, pl && pl(h) ? c.setRGB(1.6, .02, .05) : c.setRGB(...h.c))); m.instanceColor.needsUpdate = true; m.userData.rossi = !!pl; }
  const u = o.mesh.material.userData.mark; if (u) u.value = j >= 0 ? 1 : 0; o.acceso = j >= 0 ? 1 : 0;
}

/* ------------------------------------------------------------ inquadrature */
let cur = null, term = null, anim = null, queued = false, touched = false;
const dirv = (az, el) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return new THREE.Vector3(-Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); };
const dist = (r) => r / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect);
function posa() {
  const o = cache[cur];
  if (!term) { const b = o.box, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); return { q: c, dir: dirv(48, 25), d: dist(s.x * (camera.aspect < 1 ? .47 : .42)) }; }
  const t = o.terms[term], s = o.sel[o.ids.indexOf(term)], P = o.ant.pos, b = new THREE.Box3(), v = new THREE.Vector3(), pz = t.solo && Object.values(o.ant.parts).filter((p) => t.solo.test(p.name)).map((p) => p.id);
  for (let i = 0; i < s.length; i += 2) { const k = s[i]; if (s[i + 1] < .5 || (t.lato && P[k * 3 + 2] < 0) || (pz && !pz.includes(o.ant.pid[k]))) continue; b.expandByPoint(v.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]).add(o.group.position)); }
  const r = b.getSize(v).length() / 2; return { q: b.getCenter(new THREE.Vector3()), dir: dirv(...t.cam), d: Math.max(.35, dist(r * 1.12 * (t.k || 1.2))) };
}
function vai(jump) {
  const { q, dir, d } = posa(), o = cache[cur]; touched = false;
  controls.minDistance = Math.min(.3, d * .2); controls.maxDistance = o.box.getSize(new THREE.Vector3()).x * 12;
  const off = camera.position.clone().sub(controls.target), d0 = off.length() || 1;
  anim = { t: performance.now(), q0: controls.target.clone(), q1: q, s0: new THREE.Spherical().setFromVector3(off), s1: new THREE.Spherical().setFromVector3(dir.clone().multiplyScalar(d)), d0 };
  let k = anim.s1.theta - anim.s0.theta; k = ((k + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; anim.s1.theta = anim.s0.theta + k;
  if (jump || still) { passo(1); anim = null; } dirty();
}
function passo(e) { const a = anim, s = new THREE.Spherical(a.s0.radius * (a.s1.radius / a.s0.radius) ** e, a.s0.phi + (a.s1.phi - a.s0.phi) * e, a.s0.theta + (a.s1.theta - a.s0.theta) * e); controls.target.lerpVectors(a.q0, a.q1, e); camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target); }
function dirty() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function frame(t) {
  queued = false;
  if (anim) { const k = Math.min(1, (t - anim.t) / 1000); passo(k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2); if (k >= 1) anim = null; dirty(); } else if (controls.update()) dirty();
  disegna();
}
function disegna() { const d = camera.position.distanceTo(controls.target); torcia.intensity = .55 + 2.6 * Math.max(0, (controls.target.y - camera.position.y) / d); camera.near = d * .04; camera.far = d * 6 + 40; camera.updateProjectionMatrix(); renderer.render(scene, camera); }
controls.addEventListener('change', dirty); controls.addEventListener('start', () => { anim = null; touched = true; });

/* ------------------------------------------------------------ selezione */
function modello(k, jump) {
  const prima = cur; cur = k; const o = get(k);
  if (prima !== k) { scene.children.filter((x) => x.userData.formica).forEach((x) => scene.remove(x)); o.group.userData.formica = true; scene.add(o.group); }
  const c = o.body.getCenter(new THREE.Vector3()), r = o.body.getSize(new THREE.Vector3()).x * .95;
  key.position.set(c.x - r * 1.3, c.y + r * 2.6, c.z + r * 1.7); key.target.position.copy(c); rim.position.set(c.x + r * 2, c.y + r * 1.4, c.z - r * 2.4); rim.target.position.copy(c);
  const s = key.shadow.camera; s.left = s.bottom = -r * 1.25; s.right = s.top = r * 1.25; s.near = r * .5; s.far = r * 6; s.updateProjectionMatrix(); key.shadow.bias = -.0004; key.shadow.normalBias = r * .0035; renderer.shadowMap.needsUpdate = true;
  floor.scale.setScalar(r * 14); floor.position.set(c.x, 0, c.z);
  if (jump) { const p = posa(); controls.target.copy(p.q); camera.position.copy(p.q).addScaledVector(p.dir, p.d); }
}
const occupato = (f) => { $('#msg').hidden = false; requestAnimationFrame(() => setTimeout(() => { f(); $('#msg').hidden = true; }, 20)); };
function scegli(id, k = cur, avvisa = true) {
  let nota = '';
  if (id && !(cache[k] ? cache[k].terms[id] : true)) { const altro = KEYS.find((x) => x !== k); nota = `Assente o non segnato in ${ANATOMIA[k].sub}: mostrato su ${ANATOMIA[altro].sub}.`; k = altro; }
  const f = () => { const cambia = k !== cur; modello(k, cambia && cur === null); if (id && !cache[k].terms[id]) id = null; term = id; evidenzia(cache[k], id); stato(nota); vai(false); };
  cache[k] ? f() : occupato(f);
}
function stato(nota) {
  $('#nome').textContent = term ? NOMI[term] : ANATOMIA[cur].name; $('#sotto').textContent = term ? ANATOMIA[cur].name : 'Tocca una parte o scegli un termine'; $('#nota').textContent = nota; $('#nota').hidden = !nota;
  $('#nome').classList.toggle('specie', !term);
  document.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === term)); document.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === cur));
  try { history.replaceState(null, '', '#' + cur + (term ? '-' + term : '')); } catch { /* vista incorporata */ }
}
const ray = new THREE.Raycaster(); let giu = null;
function sotto(e) { const r = renderer.domElement.getBoundingClientRect(), o = cache[cur]; ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); const h = ray.intersectObject(o.mesh, false)[0]; return h ? o.ids[o.di[h.face.a]] ?? null : null; }
renderer.domElement.addEventListener('pointerdown', (e) => { giu = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', (e) => { if (!giu || Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 6 || performance.now() - giu.t > 600) return; const id = sotto(e); if (id) scegli(id === term ? null : id); });
renderer.domElement.addEventListener('keydown', (e) => {
  const o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), k = .14;
  if (e.key === 'ArrowLeft') o.theta -= k; else if (e.key === 'ArrowRight') o.theta += k; else if (e.key === 'ArrowUp') o.phi -= k; else if (e.key === 'ArrowDown') o.phi += k; else if (e.key === '+' || e.key === '=') o.radius *= .87; else if (e.key === '-') o.radius *= 1.15; else return;
  e.preventDefault(); anim = null; touched = true; o.phi = THREE.MathUtils.clamp(o.phi, .01, Math.PI - .01); camera.position.setFromSpherical(o).add(controls.target); dirty();
});
renderer.domElement.addEventListener('webglcontextrestored', () => { studio(renderer, scene); renderer.shadowMap.needsUpdate = true; paint(); });

for (const [r, t] of REGIONI) {
  const s = document.createElement('section'), h = document.createElement('h2'); h.textContent = r; s.append(h);
  const d = document.createElement('div'); for (const [id, n] of Object.entries(t)) { const b = document.createElement('button'); b.dataset.t = id; b.textContent = n; b.addEventListener('click', () => scegli(id === term ? null : id)); d.append(b); } s.append(d); $('#termini').append(s);
}
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.m; if (k === cur) return; const f = () => { get(k); scegli(term && cache[k].terms[term] ? term : null, k); }; cache[k] ? f() : occupato(f); }));
$('#reset').addEventListener('click', () => vai());
$('#tutta').addEventListener('click', () => scegli(null));
function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty(); }
new ResizeObserver(() => { size(); if (cur && !anim && !touched) vai(true); }).observe(stage);
new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);

const [hm, ht] = (location.hash.slice(1).match(/^(\w+)-?(.*)$/) || []).slice(1);
occupato(() => { paint(); size(); const k = KEYS.includes(hm) ? hm : KEYS[0]; get(k); modello(k, true); term = ht && cache[k].terms[ht] ? ht : null; evidenzia(cache[k], term); stato(''); vai(true); setTimeout(() => KEYS.forEach(get), 1200); });
window.anat = { THREE, scene, camera, controls, renderer, get, scegli, KEYS, foto: (k, id) => { get(k); modello(k, true); term = id; evidenzia(cache[k], id); stato(''); vai(false); if (anim) { passo(1); anim = null; } disegna(); return renderer.domElement.toDataURL('image/jpeg', .93); } };
