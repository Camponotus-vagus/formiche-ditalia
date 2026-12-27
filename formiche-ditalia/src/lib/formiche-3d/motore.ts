/**
 * Motore del visualizzatore di anatomia: monta i due modelli calcolati da prepara.ts, accende
 * in rosso la parte scelta e porta la camera a inquadrarla. Disegna solo quando serve.
 *
 * I file .js di questa cartella sono copie di tools/formiche-3d/js/ (vedi il README
 * di quella cartella): si modificano lì e si copiano con copia-nel-sito.sh.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Ant, cuticle, foamMesh, furMesh, lensMesh } from './gen.js';
import { studio } from './studio.js';
import type { Hair, ModelKey, Prepared } from './prepara';

export type { ModelKey };
export type Notice = { kind: 'switched'; from: ModelKey; to: ModelKey } | { kind: 'missing' };
interface Model {
  data: Prepared;
  group: THREE.Group;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  box: THREE.Box3;
  /** gruppi di peli, con la chiave usata in `PreparedTerm.hairs` */
  hairs: { key: string; list: Hair[]; mesh: THREE.InstancedMesh; red: boolean }[];
  lenses: THREE.InstancedMesh | null;
}
interface Fly { t: number; q0: THREE.Vector3; q1: THREE.Vector3; s0: THREE.Spherical; s1: THREE.Spherical }

export interface EngineOpts {
  onTermChange: (id: string | null) => void;
  onModelChange: (key: ModelKey) => void;
  onNotice: (notice: Notice | null) => void;
  onHover: (hover: { id: string; x: number; y: number } | null) => void;
  /** true mentre si aspetta un modello */
  onBusy: (busy: boolean) => void;
}

export const MODEL_KEYS: ModelKey[] = ['formicinae', 'myrmicinae'];
const STAGE = '#b4bcb9';
const FLY_MS = 1000;

const dirv = (az: number, el: number) => {
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  return new THREE.Vector3(-Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
};

export class AnatomyEngine {
  term: string | null = null;
  current: ModelKey | null = null;

  private readonly cache: Partial<Record<ModelKey, Model>> = {};
  private readonly loading: Partial<Record<ModelKey, Promise<Model | null>>> = {};
  private readonly workers = new Set<Worker>();
  private readonly small = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.05, 200);
  private readonly controls: OrbitControls;
  private readonly key = new THREE.DirectionalLight(0xfff3e2, 2.5);
  private readonly rim = new THREE.DirectionalLight(0xdfeaff, 1.5);
  private readonly torch = new THREE.DirectionalLight(0xffffff, 0.55); // solidale alla camera: rende leggibile il ventre
  private readonly floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShadowMaterial({ opacity: 0.22 }));
  private readonly raycaster = new THREE.Raycaster();
  private readonly ro: ResizeObserver;
  private anim: Fly | null = null;
  private queued = false;
  private touched = false;
  private disposed = false;
  private token = 0;
  private down: { x: number; y: number; t: number } | null = null;
  private hoverTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly container: HTMLElement, private readonly opts: EngineOpts, label: string) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.small ? 1.7 : 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    const el = r.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    el.tabIndex = 0;
    el.setAttribute('role', 'img');
    this.setLabel(label);
    container.appendChild(el);

    const { key, rim, torch, floor, scene, camera } = this;
    this.controls = new OrbitControls(camera, el);
    this.controls.enableDamping = !this.still;
    this.controls.dampingFactor = 0.08;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('change', this.invalidate);
    this.controls.addEventListener('start', this.onStart);

    key.castShadow = true;
    key.shadow.mapSize.setScalar(this.small ? 1024 : 2048);
    key.shadow.radius = 7;
    scene.add(key, key.target, rim, rim.target, camera);
    camera.add(torch, torch.target);
    torch.position.set(0.3, 0.4, 1);
    torch.target.position.set(0, 0, -1);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.setUpStage();

    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(container);
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', this.onLeave);
    el.addEventListener('keydown', this.onKey);
    el.addEventListener('webglcontextrestored', this.onRestored);
    this.resize();
  }

  setLabel(label: string): void { this.renderer.domElement.setAttribute('aria-label', label); }

  /** Luci riflesse e sfondo grigio da studio. */
  private setUpStage(): void {
    this.scene.environment?.dispose();
    studio(this.renderer, this.scene);
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!, base = new THREE.Color(STAGE);
    const g = x.createRadialGradient(128, 118, 10, 128, 128, 190);
    const at = (k: number) => `#${base.clone().multiplyScalar(k).getHexString()}`;
    g.addColorStop(0, at(1.16));
    g.addColorStop(0.55, at(1));
    g.addColorStop(1, at(0.7));
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    (this.scene.background as THREE.Texture | null)?.dispose();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t;
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }

  /* --- modelli --- */
  private quality(): number { return this.small ? 0.32 : 0.75; }

  /** Calcola il modello nel web worker; se il browser non riesce ad avviarlo, lo fa nella pagina. */
  private async prepare(key: ModelKey): Promise<Prepared> {
    const quality = this.quality();
    try {
      return await new Promise<Prepared>((resolve, reject) => {
        const w = new Worker(new URL('./operaio.ts', import.meta.url), { type: 'module' });
        this.workers.add(w);
        const end = () => { w.terminate(); this.workers.delete(w); };
        w.onmessage = (e: MessageEvent<{ data: Prepared }>) => { end(); resolve(e.data.data); };
        w.onerror = (e) => { end(); reject(new Error(e.message || 'worker non disponibile')); };
        w.postMessage({ key, quality });
      });
    } catch (e) {
      console.warn('Modello 3D calcolato nella pagina:', e);
      return (await import('./prepara')).prepara(key, quality);
    }
  }

  /** Dai dati agli oggetti three.js. */
  private assemble(data: Prepared): Model {
    const { ground, mat, idx, idxF, lenses } = data, u32 = (a: Uint32Array) => new THREE.BufferAttribute(a, 1);
    const geo: THREE.BufferGeometry = Ant.prototype.build.call({ ...data, idx: u32(idx) });
    geo.setAttribute('hl', new THREE.BufferAttribute(new Float32Array(data.owner.length), 1));
    const group = new THREE.Group(), mesh = new THREE.Mesh(geo, cuticle({ ...mat, mark: true }) as THREE.Material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (idxF.length) group.add(foamMesh({ idxF: u32(idxF) }, geo, 46));
    const hairs = Object.entries(data.hairs).map(([key, list]) => ({ key, list, mesh: furMesh(key, list) as THREE.InstancedMesh, red: false }));
    for (const h of hairs) group.add(h.mesh);
    const eyes = lenses.length ? (lensMesh(lenses) as THREE.InstancedMesh) : null;
    if (eyes) group.add(eyes);
    group.position.y = -ground;
    return { data, group, mesh, box: geo.boundingBox!.clone().translate(group.position), hairs, lenses: eyes };
  }

  private async ensure(k: ModelKey, quiet = false): Promise<Model | null> {
    if (this.cache[k]) return this.cache[k]!;
    if (!quiet) this.opts.onBusy(true);
    this.loading[k] ??= this.prepare(k).then((d) => (this.disposed ? null : (this.cache[k] = this.assemble(d))));
    try { return await this.loading[k]!; } finally { if (!quiet && !this.disposed) this.opts.onBusy(false); }
  }

  async init(term: string | null): Promise<void> {
    await this.ensure(MODEL_KEYS[0]);
    if (this.disposed) return;
    this.show(MODEL_KEYS[0]);
    this.fly(true);
    if (term) await this.selectTerm(term);
    // il secondo modello si prepara intanto, così il cambio è immediato
    setTimeout(() => { if (!this.disposed) this.ensure(MODEL_KEYS[1], true).catch((e) => console.warn('Secondo modello 3D non disponibile', e)); }, 1500);
  }

  private show(k: ModelKey): void {
    if (this.current === k) return;
    if (this.current) { this.highlight(null); this.scene.remove(this.cache[this.current]!.group); }
    this.current = k;
    const o = this.cache[k]!, { key, rim, floor } = this;
    this.scene.add(o.group);
    const { min, max } = o.data.body, c = new THREE.Vector3(...min).add(new THREE.Vector3(...max)).multiplyScalar(0.5), r = (max[0] - min[0]) * 0.95;
    key.position.set(c.x - r * 1.3, c.y + r * 2.6, c.z + r * 1.7);
    key.target.position.copy(c);
    rim.position.set(c.x + r * 2, c.y + r * 1.4, c.z - r * 2.4);
    rim.target.position.copy(c);
    const s = key.shadow.camera;
    s.left = s.bottom = -r * 1.25;
    s.right = s.top = r * 1.25;
    s.near = r * 0.5;
    s.far = r * 6;
    s.updateProjectionMatrix();
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = r * 0.0035;
    this.renderer.shadowMap.needsUpdate = true;
    floor.scale.setScalar(r * 14);
    floor.position.set(c.x, 0, c.z);
    this.opts.onModelChange(k);
  }

  /* --- selezione --- */
  /** Cambia modello; il termine attivo resta solo se esiste anche nel nuovo. */
  async setModel(k: ModelKey): Promise<void> {
    if (k === this.current) return;
    const tok = ++this.token, o = await this.ensure(k);
    if (!o || tok !== this.token) return;
    const had = this.term;
    this.show(k);
    this.term = had && this.find(o, had) ? had : null;
    this.highlight(this.term);
    this.opts.onNotice(null);
    this.fly();
    if (had !== this.term) this.opts.onTermChange(this.term);
  }

  /** Sceglie un termine (o nessuno); se manca nel modello corrente passa all'altro. */
  async selectTerm(id: string | null): Promise<void> {
    const tok = ++this.token, from = this.current;
    if (!from) return;
    let notice: Notice | null = null, k: ModelKey = from;
    if (id && !this.find(this.cache[from]!, id)) {
      k = MODEL_KEYS.find((x) => x !== from)!;
      const other = await this.ensure(k);
      if (!other || tok !== this.token) return;
      if (this.find(other, id)) notice = { kind: 'switched', from, to: k };
      else { notice = { kind: 'missing' }; id = null; k = from; }
    }
    this.show(k);
    this.term = id;
    this.highlight(id);
    this.opts.onNotice(notice);
    this.opts.onTermChange(id);
    this.fly();
  }

  private find(o: Model, id: string) { return o.data.terms.find((t) => t.id === id); }

  private highlight(id: string | null): void {
    const o = this.cache[this.current!]!, t = id ? this.find(o, id) : undefined;
    const a = o.mesh.geometry.getAttribute('hl') as THREE.BufferAttribute, c = new THREE.Color();
    a.array.fill(0);
    t?.vertices.forEach((v, i) => { a.array[v] = t.weights[i]; });
    a.needsUpdate = true;
    const { lenses } = o;
    if (lenses) {
      o.data.lenses.forEach((l, i) => lenses.setColorAt(i, t?.eyes.includes(l.part) ? c.set('#d0142c') : c.setRGB(...l.c)));
      lenses.instanceColor!.needsUpdate = true;
    }
    // setole o pubescenza: si colorano i singoli peli
    for (const h of o.hairs) {
      const on = t?.hairs?.[h.key];
      if (!on && !h.red) continue;
      h.list.forEach((x, i) => h.mesh.setColorAt(i, on?.[i] ? c.setRGB(1.6, 0.02, 0.05) : c.setRGB(...x.c)));
      h.mesh.instanceColor!.needsUpdate = true;
      h.red = !!on;
    }
    o.mesh.material.userData.mark.value = t ? 1 : 0;
    this.invalidate();
  }

  /* --- camera --- */
  private pose(): { q: THREE.Vector3; dir: THREE.Vector3; d: number } {
    const o = this.cache[this.current!]!, { camera } = this;
    const dist = (r: number) => r / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect);
    if (!this.term) {
      const s = o.box.getSize(new THREE.Vector3());
      return { q: o.box.getCenter(new THREE.Vector3()), dir: dirv(48, 25), d: dist(s.x * (camera.aspect < 1 ? 0.47 : 0.42)) };
    }
    const t = this.find(o, this.term)!, b = new THREE.Box3(new THREE.Vector3(...t.min), new THREE.Vector3(...t.max));
    const r = b.getSize(new THREE.Vector3()).length() / 2;
    return { q: b.getCenter(new THREE.Vector3()), dir: dirv(...t.cam), d: Math.max(0.35, dist(r * 1.12 * t.k)) };
  }

  private fly(jump = false): void {
    if (!this.current) return;
    const { q, dir, d } = this.pose(), { controls, camera } = this;
    this.touched = false;
    controls.minDistance = Math.min(0.3, d * 0.2);
    controls.maxDistance = this.cache[this.current]!.box.getSize(new THREE.Vector3()).x * 12;
    const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), s1 = new THREE.Spherical().setFromVector3(dir.multiplyScalar(d));
    s0.radius ||= d;
    // giro più corto
    const k = s1.theta - s0.theta, turn = 2 * Math.PI;
    s1.theta = s0.theta + ((((k + Math.PI) % turn) + turn) % turn) - Math.PI;
    this.anim = { t: performance.now(), q0: controls.target.clone(), q1: q, s0, s1 };
    if (jump || this.still) { this.step(1); this.anim = null; }
    this.invalidate();
  }

  private step(e: number): void {
    const { q0, q1, s0, s1 } = this.anim!, { controls, camera } = this;
    controls.target.lerpVectors(q0, q1, e);
    camera.position.setFromSphericalCoords(s0.radius * (s1.radius / s0.radius) ** e, s0.phi + (s1.phi - s0.phi) * e, s0.theta + (s1.theta - s0.theta) * e).add(controls.target);
    camera.lookAt(controls.target);
  }

  resetView(): void { this.fly(); }

  /* --- disegno su richiesta --- */
  private invalidate = (): void => {
    if (this.queued || this.disposed) return;
    this.queued = true;
    requestAnimationFrame(this.frame);
  };

  private frame = (): void => {
    this.queued = false;
    if (this.disposed || !this.current) return;
    const { controls, camera, torch } = this;
    if (this.anim) {
      const k = Math.min(1, (performance.now() - this.anim.t) / FLY_MS);
      this.step(k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
      if (k >= 1) this.anim = null;
      this.invalidate();
    } else if (controls.update()) this.invalidate();
    const d = camera.position.distanceTo(controls.target);
    torch.intensity = 0.55 + 2.6 * Math.max(0, (controls.target.y - camera.position.y) / d);
    camera.near = d * 0.04;
    camera.far = d * 6 + 40;
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene, camera);
  };

  private resize = (): void => {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.current && !this.anim && !this.touched) this.fly(true);
    this.invalidate();
  };

  private onRestored = (): void => { this.setUpStage(); };
  private onStart = (): void => { this.anim = null; this.touched = true; };

  /* --- puntatore e tastiera --- */
  private pick(cx: number, cy: number): string | null {
    if (!this.current || this.anim) return null;
    const r = this.renderer.domElement.getBoundingClientRect(), o = this.cache[this.current]!;
    this.raycaster.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.camera);
    const hit = this.raycaster.intersectObject(o.mesh, false)[0];
    return hit?.face ? o.data.terms[o.data.owner[hit.face.a]]?.id ?? null : null;
  }

  private onDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    clearTimeout(this.hoverTimer);
    this.opts.onHover(null);
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
    const id = this.pick(e.clientX, e.clientY);
    if (id) void this.selectTerm(id === this.term ? null : id);
  };

  private onMove = (e: PointerEvent): void => {
    if (e.buttons || e.pointerType === 'touch') return;
    clearTimeout(this.hoverTimer);
    const { clientX: x, clientY: y } = e;
    this.hoverTimer = setTimeout(() => {
      if (this.disposed) return;
      const id = this.pick(x, y), r = this.container.getBoundingClientRect();
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      this.opts.onHover(id ? { id, x: x - r.left, y: y - r.top } : null);
    }, 90);
  };

  private onLeave = (): void => { clearTimeout(this.hoverTimer); this.opts.onHover(null); };

  private onKey = (e: KeyboardEvent): void => {
    const { controls, camera } = this, o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), k = 0.14;
    if (e.key === 'ArrowLeft') o.theta -= k;
    else if (e.key === 'ArrowRight') o.theta += k;
    else if (e.key === 'ArrowUp') o.phi -= k;
    else if (e.key === 'ArrowDown') o.phi += k;
    else if (e.key === '+' || e.key === '=') o.radius *= 0.87;
    else if (e.key === '-') o.radius *= 1.15;
    else return;
    e.preventDefault();
    this.onStart();
    o.makeSafe();
    camera.position.setFromSpherical(o).add(controls.target);
    this.invalidate();
  };

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.hoverTimer);
    for (const w of this.workers) w.terminate();
    this.ro.disconnect();
    this.controls.dispose();
    for (const o of [this.scene, ...Object.values(this.cache).map((m) => m!.group)]) o.traverse((x) => {
      const m = x as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) for (const y of [m.material].flat()) y.dispose();
    });
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove(); // con lui se ne vanno i suoi ascoltatori
  }
}
