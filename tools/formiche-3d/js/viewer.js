import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SPECIES, buildAnt } from './species.js';

const $ = (s) => document.querySelector(s), stage = $('#stage'), IDS = Object.keys(SPECIES);
const small = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = small ? 0.3 : 0.7;

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch { $('#msg').textContent = 'Questo dispositivo non può mostrare il 3D (WebGL non disponibile).'; throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
stage.prepend(renderer.domElement);
renderer.domElement.tabIndex = 0; renderer.domElement.setAttribute('role', 'img');
renderer.domElement.setAttribute('aria-label', 'Modello 3D: trascina o usa le frecce per ruotare, pizzica, usa la rotella o i tasti + e - per ingrandire');

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.05, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = !still; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.56;

// studio: pannelli luminosi morbidi riflessi sulla cuticola
function studio() {
  const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float t=smoothstep(-.5,.9,p.y);gl_FragColor=vec4(mix(vec3(.20,.20,.19),vec3(.62,.66,.68),t),1.);}' }));
  s.add(box);
  const panel = (x, y, z, w, h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 9, 3, 9, 5, 7); panel(-9, 4, 5, 3, 7, 4.5); panel(8, 5, -6, 3, 8, 6); panel(3, 3, 10, 8, 2.2, 2);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.02).texture; scene.environmentIntensity = 0.8;
}
studio();
const key = new THREE.DirectionalLight(0xfff3e2, 2.6), rim = new THREE.DirectionalLight(0xdfeaff, 1.5);
key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.radius = 7; key.shadow.normalBias = 0.0;
scene.add(key, key.target, rim, rim.target);

const bgCol = () => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || '#b4bcb9');
const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShadowMaterial({ opacity: 0.24 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const paint = () => { // fondo da studio: più chiaro al centro
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), b = bgCol(), g = x.createRadialGradient(128, 118, 10, 128, 128, 190), at = (k) => `#${b.clone().multiplyScalar(k).getHexString()}`;
  g.addColorStop(0, at(1.16)); g.addColorStop(.55, at(1)); g.addColorStop(1, at(.68)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  scene.background?.dispose?.(); scene.background = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }); dirty();
};

let queued = false, anim = null;
function dirty() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function frame(t) {
  queued = false;
  if (anim) { const k = Math.min(1, (t - anim.t) / 900), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; camera.position.lerpVectors(anim.p0, anim.p1, e); controls.target.lerpVectors(anim.q0, anim.q1, e); if (k >= 1) anim = null; }
  if (controls.update() || anim) dirty();
  const d = camera.position.distanceTo(controls.target); camera.near = d * 0.05; camera.far = d * 12; camera.updateProjectionMatrix();
  renderer.render(scene, camera); ruler(d);
}
renderer.domElement.addEventListener('keydown', (e) => {
  const o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), k = 0.14;
  if (e.key === 'ArrowLeft') o.theta -= k; else if (e.key === 'ArrowRight') o.theta += k; else if (e.key === 'ArrowUp') o.phi -= k; else if (e.key === 'ArrowDown') o.phi += k;
  else if (e.key === '+' || e.key === '=') o.radius *= .87; else if (e.key === '-') o.radius *= 1.15; else return;
  e.preventDefault(); anim = null; touched = true; o.phi = THREE.MathUtils.clamp(o.phi, 0.01, controls.maxPolarAngle); o.radius = THREE.MathUtils.clamp(o.radius, controls.minDistance, controls.maxDistance);
  camera.position.setFromSpherical(o).add(controls.target); dirty();
});
// i telefoni sospendono la grafica in secondo piano: al ritorno si rifanno luci, ombre e fondo
renderer.domElement.addEventListener('webglcontextrestored', () => { studio(); renderer.shadowMap.needsUpdate = true; paint(); });
controls.zoomToCursor = true; // si ingrandisce il punto toccato, non il centro
controls.addEventListener('change', dirty); controls.addEventListener('start', () => { anim = null; });

function ruler(d) { // quanti pixel vale un millimetro sul piano del soggetto
  const pxmm = stage.clientHeight / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const L = [5, 2, 1, .5, .2, .1, .05, .02].find((l) => l * pxmm < 150) || .02;
  $('#bar').style.width = L * pxmm + 'px'; $('#barl').textContent = `${String(L).replace('.', ',')} mm`;
}

const cache = {}, holder = new THREE.Group(); scene.add(holder);
const get = (id) => (cache[id] ||= buildAnt(id, Q));
let cur = null, view = 'tre', together = false, touched = false;

function lights(c, r) {
  key.position.set(c.x - r * 1.3, c.y + r * 2.6, c.z + r * 1.7); key.target.position.copy(c); rim.position.set(c.x + r * 2, c.y + r * 1.4, c.z - r * 2.4); rim.target.position.copy(c);
  const s = key.shadow.camera; s.left = s.bottom = -r * 1.25; s.right = s.top = r * 1.25; s.near = r * .5; s.far = r * 6; s.updateProjectionMatrix(); key.shadow.bias = -0.0004; key.shadow.normalBias = r * 0.0035; renderer.shadowMap.needsUpdate = true;
  floor.scale.setScalar(r * 14); floor.position.set(c.x, 0, c.z);
}
function fit(w, h, pad = 1.18) { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), a = camera.aspect; return Math.max(h / 2 / t, w / 2 / t / a) * pad; }
function pose(name) {
  const o = get(cur), b = o.body, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  let tgt = c.clone(), dir = new THREE.Vector3(-.75, .5, 1), d;
  if (together) { const B = new THREE.Box3().setFromObject(holder); tgt = B.getCenter(new THREE.Vector3()); const S = B.getSize(new THREE.Vector3()); dir.set(0, 1.5, 1); d = fit(S.x, S.z * .9 + S.y, 1.04) + S.z * .2; }
  else if (name === 'profilo') { dir.set(0, .02, 1); d = fit(s.x * 1.25, s.y * 1.5); tgt.x -= s.x * .02; }
  else if (name === 'dorso') { dir.set(0, 1, .012); d = fit(s.x * 1.3, s.x * .95); }
  else if (name === 'capo') { const f = o.frame('capo'); tgt = f.c; dir = f.n.clone(); d = fit(f.size.z * 1.9, f.size.x * 1.65); }
  else d = fit(s.x * 1.3, Math.max(s.y, s.x * .72));
  if (!together && name !== 'capo') { // dentro anche zampe e antenne
    const S = o.box.getSize(new THREE.Vector3()), C = o.box.getCenter(new THREE.Vector3()); tgt.x = C.x; if (name !== 'dorso') tgt.y = C.y;
    d = Math.max(d, fit(S.x * (name === 'tre' ? .92 : 1), name === 'dorso' ? S.z : S.y + S.z * .2, 1.05) + (name === 'dorso' ? 0 : S.z * .3));
  }
  return { p: tgt.clone().addScaledVector(dir.normalize(), d), q: tgt, d };
}
function go(name, jump) {
  view = name; touched = false; const { p, q, d } = pose(name);
  controls.minDistance = d * .12; controls.maxDistance = d * 3.5; controls.maxPolarAngle = Math.PI * .56;
  if (jump || still) { anim = null; camera.position.copy(p); controls.target.copy(q); } else anim = { t: performance.now(), p0: camera.position.clone(), p1: p, q0: controls.target.clone(), q1: q };
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', !together && b.dataset.view === name));
  photo(); dirty();
}
const PH = { profilo: 'profile', dorso: 'dorsal', capo: 'head', tre: 'profile' };
function photo() {
  const on = $('#cmp').getAttribute('aria-pressed') === 'true' && !together && SPECIES[cur].foto !== false; document.body.classList.toggle('compare', on);
  if (on) { $('#ph').src = `foto/${cur}-${PH[view]}.webp`; $('#ph').alt = `${SPECIES[cur].name}, foto AntWeb`; $('#phc').textContent = `Foto AntWeb.org, esemplare ${SPECIES[cur].code}. ${cur === 'crematogaster-scutellaris' ? 'Individuo insolitamente scuro: il colore del modello viene da altri esemplari.' : 'Posa diversa dal modello.'}`; }
}
function card() {
  const s = SPECIES[cur], o = get(cur), f = (n) => n.toLocaleString('it-IT');
  $('#name').textContent = s.name; $('#auth').textContent = `${s.author} · ${s.sub} · operaia`;
  $('#len').textContent = `${o.tl.toFixed(1).replace('.', ',')} mm`; $('#traits').replaceChildren(...s.traits.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('#tech').textContent = `${f(o.tris)} triangoli, ${f(o.hairs)} peli e squame, tutto generato da codice.`;
  document.querySelectorAll('[data-id]').forEach((b) => { const on = b.dataset.id === cur; b.setAttribute('aria-pressed', on); if (on) { const p = b.parentElement; p.scrollLeft = b.offsetLeft - p.offsetLeft - (p.clientWidth - b.offsetWidth) / 2; } });
  $('#cmp').disabled = SPECIES[cur].foto === false;
}
function show(id, jump = true) {
  cur = id; holder.clear();
  if (together) {
    // dalla più grande alla più piccola, su più righe: 4 per riga in orizzontale, 2 in verticale
    const n = camera.aspect > 1 ? 4 : 2, L = IDS.map(get).sort((a, b) => b.tl - a.tl); let z = 0;
    for (let i = 0; i < L.length; i += n) {
      const R = L.slice(i, i + n), S = R.map((g) => g.box.getSize(new THREE.Vector3())), D = Math.max(...S.map((s) => s.z)), W = S.reduce((o, s) => o + s.x, 0) + 1.5 * (R.length - 1);
      let x = -W / 2; R.forEach((g, j) => { g.group.position.x = x - g.box.min.x; g.group.position.z = z + D / 2; x += S[j].x + 1.5; holder.add(g.group); }); z += D * .82 + .6;
    }
    const B = new THREE.Box3().setFromObject(holder); lights(B.getCenter(new THREE.Vector3()), B.getSize(new THREE.Vector3()).length() * .5);
  } else { const g = get(id); g.group.position.x = g.group.position.z = 0; holder.add(g.group); lights(g.body.getCenter(new THREE.Vector3()), g.body.getSize(new THREE.Vector3()).x * .95); }
  $('#scale').setAttribute('aria-pressed', together); card(); go(view, jump);
}
const busy = (f) => { $('#msg').hidden = false; requestAnimationFrame(() => setTimeout(() => { f(); $('#msg').hidden = true; }, 20)); };
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (IDS.includes(k) && k !== cur) pick(k); });
const pick = (id) => { together = false; const f = () => { show(id); try { history.replaceState(null, '', '#' + id); } catch { /* vista incorporata */ } }; cache[id] ? f() : busy(f); };
document.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.id)));
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { if (together) { together = false; show(cur); } go(b.dataset.view); }));
$('#cmp').addEventListener('click', () => { const b = $('#cmp'), on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); if (together) { together = false; show(cur); } if (on && view === 'tre') view = 'profilo'; photo(); size(); go(view); });
$('#scale').addEventListener('click', () => busy(() => { together = !together; if (together) $('#cmp').setAttribute('aria-pressed', false); photo(); size(); show(cur); }));

function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty(); }
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--nav', `${Math.round(e.target.offsetHeight)}px`)).observe($('nav'));
const ro = new ResizeObserver(() => { size(); if (cur && !anim) { const { p, q } = pose(view); if (!touched) { camera.position.copy(p); controls.target.copy(q); } } }); controls.addEventListener('start', () => { touched = true; }); ro.observe(stage);
new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);

const h = location.hash.slice(1);
busy(() => { paint(); size(); show(IDS.includes(h) ? h : 'crematogaster-scutellaris'); });
// per i test e gli scatti automatici
window.ant3d = { THREE, scene, camera, controls, renderer, show: (id) => { together = false; show(id); }, go: (v) => go(v, true), get, dirty, render: () => { controls.update(); renderer.render(scene, camera); } };
