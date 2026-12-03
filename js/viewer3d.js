// filename: web/js/viewer3d.js
// Three.js viewport: instanced members (fast with hundreds of pickets),
// site context, dimension labels, picking, camera presets, snapshots.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { ftIn } from './util.js';

const W = (p) => new THREE.Vector3(p[0], p[2], p[1]); // plan [x,y,z] -> world (x, up, y)
const UP = new THREE.Vector3(0, 1, 0);
const ACCENT = new THREE.Color('#e0592a');

export class Viewer3D {
  constructor(el, { onPick, onDimEdit } = {}) {
    this.el = el; this.onPick = onPick; this.onDimEdit = onDimEdit;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    el.appendChild(r.domElement);

    this.labels = new CSS2DRenderer();
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    el.appendChild(this.labels.domElement);

    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 2, 60000);
    this.camera.position.set(300, 220, 420);
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8d8a84, 1.1); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; sun.shadow.radius = 3;
    scene.add(sun, sun.target);

    this.ground = new THREE.Mesh(new THREE.CircleGeometry(4000, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 1 }));
    this.ground.receiveShadow = true; scene.add(this.ground);
    this.grid = new THREE.GridHelper(2400, 200, 0xc4c9ce, 0xd3d7db); this.grid.position.y = 0.05; this.grid.material.transparent = true; this.grid.material.opacity = 0.55; scene.add(this.grid);

    this.ctxGroup = new THREE.Group(); this.railGroup = new THREE.Group(); this.lblGroup = new THREE.Group();
    scene.add(this.ctxGroup, this.railGroup, this.lblGroup);

    this.unit = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18), torus: new THREE.TorusGeometry(1, 0.085, 8, 28, Math.PI * 1.6) };
    this.mats = {
      metal: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.55 }),
      cable: new THREE.MeshStandardMaterial({ color: 0xd5d8db, metalness: 0.9, roughness: 0.3 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0xb4b9be, metalness: 0.8, roughness: 0.35 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xd4eef0, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }),
      mesh: new THREE.MeshStandardMaterial({ color: 0x55595e, metalness: 0.6, roughness: 0.5, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
      concrete: new THREE.MeshStandardMaterial({ color: 0xbcb8b0, roughness: 0.95 }),
      deck: new THREE.MeshStandardMaterial({ color: 0x9a7350, roughness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x7b5b3f, roughness: 0.85 }),
      wall: new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 1 }),
      ghost: new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 1, transparent: true, opacity: 0.22, depthWrite: false }),
    };
    this.finish = new THREE.Color('#1d1f22');
    this.show = { context: true, dims: true };
    this.selected = null; this.tags = new Map(); this.fitted = false; this.dirty = true;

    const c = this.controls = new OrbitControls(this.camera, r.domElement);
    c.enableDamping = true; c.dampingFactor = 0.12; c.maxPolarAngle = Math.PI / 2 - 0.03; c.minDistance = 30; c.maxDistance = 6000;
    c.addEventListener('change', () => { this.dirty = true; });
    c.addEventListener('start', () => { this.userMoved = true; });

    let down = null;
    r.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e); down = null; });

    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    const loop = () => { this.raf = requestAnimationFrame(loop); const moved = this.controls.update(); if (moved || this.dirty) this.render(); };
    loop();
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.labels.setSize(w, h);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true;
  }
  render() { this.dirty = false; this.renderer.render(this.scene, this.camera); this.labels.render(this.scene, this.camera); }

  setTheme(dark) {
    this.dark = dark;
    this.scene.background = new THREE.Color(dark ? 0x15181c : 0xeef1f3);
    this.scene.fog = new THREE.Fog(dark ? 0x15181c : 0xeef1f3, 1800, 4200);
    this.ground.material.color.set(dark ? 0x1d2126 : 0xdfe3e6);
    this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid.material.dispose();
    this.grid = new THREE.GridHelper(2400, 200, dark ? 0x323840 : 0xc4c9ce, dark ? 0x262b31 : 0xd3d7db);
    this.grid.position.y = 0.05; this.grid.material.transparent = true; this.grid.material.opacity = 0.55; this.scene.add(this.grid);
    this.hemi.groundColor.set(dark ? 0x30302c : 0x8d8a84);
    this.mats.wall.color.set(dark ? 0x3a3936 : 0xe6e2da); this.mats.ghost.color.set(dark ? 0x55524c : 0xd9d4ca);
    this.dirty = true;
  }
  setFinish(hex, metal, rough) { this.finish.set(hex); this.mats.metal.metalness = metal; this.mats.metal.roughness = rough; this.mats.mesh.color.set(hex).multiplyScalar(1.3); this.recolor(); }
  setShow(k, v) { this.show[k] = v; this.ctxGroup.visible = this.show.context; this.lblGroup.visible = this.show.dims; this.dirty = true; }

  clear(group) {
    for (const o of [...group.children]) {
      group.remove(o);
      if (o.isInstancedMesh) o.dispose();
      else if (o.geometry && !Object.values(this.unit).includes(o.geometry) && !o.userData.sharedGeo) o.geometry.dispose();
      if (o.isCSS2DObject) o.element.remove();
    }
  }

  update(model, project, { refit = false } = {}) {
    this.clear(this.railGroup); this.clear(this.ctxGroup); this.clear(this.lblGroup); this.tags.clear();
    // --- instanced members, grouped by geometry + material
    const groups = new Map();
    for (const m of model.members) { const k = `${m.g}|${m.mat}`; (groups.get(k) || groups.set(k, []).get(k)).push(m); }
    const mtx = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), d = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
    for (const [k, list] of groups) {
      const [g, mat] = k.split('|');
      const im = new THREE.InstancedMesh(this.unit[g], this.mats[mat] || this.mats.metal, list.length);
      im.castShadow = true; im.receiveShadow = true;
      const tags = [];
      list.forEach((m, i) => {
        A.copy(W(m.a)); B.copy(W(m.b)); d.subVectors(B, A); const len = d.length();
        if (len < 1e-6) { mtx.makeScale(0, 0, 0); im.setMatrixAt(i, mtx); tags.push(m.tag); return; }
        d.divideScalar(len);
        if (m.side && Math.abs(d.y) > 0.999) X.set(m.side[0], 0, m.side[1]).normalize();
        else { X.crossVectors(d, UP); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); }
        Z.crossVectors(X, d).normalize();
        mtx.makeBasis(X.clone().multiplyScalar(m.w), d.clone().multiplyScalar(len), Z.clone().multiplyScalar(m.d));
        mtx.setPosition(A.clone().add(B).multiplyScalar(0.5));
        im.setMatrixAt(i, mtx);
        tags.push(m.tag);
      });
      im.userData.tags = tags; im.userData.recolor = mat === 'metal';
      this.railGroup.add(im);
    }
    // scroll tori
    if (model.tori.length) {
      const im = new THREE.InstancedMesh(this.unit.torus, this.mats.metal, model.tori.length);
      const tags = [];
      model.tori.forEach((t, i) => {
        const x = new THREE.Vector3(t.dir[0], 0, t.dir[1]).normalize(), y = UP.clone(), z = new THREE.Vector3().crossVectors(x, y);
        mtx.makeBasis(x.multiplyScalar(t.r), y.multiplyScalar(t.r), z.multiplyScalar(t.r)); mtx.setPosition(W(t.c));
        im.setMatrixAt(i, mtx); tags.push(t.tag);
      });
      im.castShadow = true; im.userData.tags = tags; im.userData.recolor = true; this.railGroup.add(im);
    }
    // panels (glass / mesh) — merged per material
    const byMat = {};
    for (const p of model.panels) (byMat[p.mat] ||= []).push(p);
    for (const [mat, list] of Object.entries(byMat)) {
      const pos = [];
      for (const p of list) {
        const c = p.pts.map(W); const n = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[3], c[0])).normalize().multiplyScalar(p.th / 2);
        const v = [...c.map((q) => q.clone().sub(n)), ...c.map((q) => q.clone().add(n))];
        pushHexa(pos, v);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, this.mats[mat]); mesh.renderOrder = 2; mesh.castShadow = mat === 'mesh';
      this.railGroup.add(mesh);
    }
    // context
    for (const c of model.context) {
      let mesh;
      if (c.type === 'ramp') {
        const v = [[c.x0, c.y0, 0], [c.x1, c.y0, 0], [c.x1, c.y1, 0], [c.x0, c.y1, 0], [c.x0, c.y0, c.za], [c.x1, c.y0, c.za], [c.x1, c.y1, c.zb], [c.x0, c.y1, c.zb]].map(W);
        const pos = []; pushHexa(pos, [v[0], v[3], v[2], v[1], v[4], v[7], v[6], v[5]]); // top = +n winding
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
        mesh = new THREE.Mesh(geo, this.mats.concrete);
      } else {
        const sx = c.x1 - c.x0, sy = c.y1 - c.y0, sz = c.z1 - c.z0; if (sx <= 0 || sy <= 0 || sz <= 0) continue;
        mesh = new THREE.Mesh(this.unit.box, c.ghost ? this.mats.ghost : (this.mats[c.mat] || this.mats.concrete));
        mesh.userData.sharedGeo = true;
        mesh.scale.set(sx, sz, sy); mesh.position.set((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, (c.y0 + c.y1) / 2);
      }
      mesh.castShadow = c.mat !== 'wall'; mesh.receiveShadow = !c.ghost; if (c.ghost) mesh.renderOrder = 3;
      this.ctxGroup.add(mesh);
    }
    // dimension labels
    for (const dm of model.dims) {
      const el = document.createElement('div'); el.className = 'dimlbl edit';
      el.textContent = dm.kind === 'stair' && dm.risers ? `${ftIn(dm.len)} · ${dm.risers}R` : ftIn(dm.len);
      el.title = 'Double-click to edit this dimension';
      el.addEventListener('dblclick', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.onDimEdit?.(dm); });
      const o = new CSS2DObject(el); o.position.copy(W([dm.mid[0], dm.mid[1], dm.mid[2] + (project.system.guardHeight || 36) + 10]));
      this.lblGroup.add(o);
    }
    this.ctxGroup.visible = this.show.context; this.lblGroup.visible = this.show.dims;
    this.recolor();
    this.bounds = this.computeBounds(model);
    this.updateShadow();
    if (refit || !this.fitted) { this.setCam('iso'); this.fitted = true; this.userMoved = false; }
    this.dirty = true;
  }

  recolor() {
    const col = new THREE.Color();
    for (const o of this.railGroup.children) {
      if (!o.isInstancedMesh || !o.userData.recolor) continue;
      o.userData.tags.forEach((t, i) => { const on = this.selected && t && t.path === this.selected.path && t.leg === this.selected.leg; o.setColorAt(i, on ? ACCENT : col.copy(this.finish)); });
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
    }
    this.dirty = true;
  }
  setSelection(sel) { this.selected = sel; this.recolor(); }

  computeBounds(model) {
    const b = new THREE.Box3();
    for (const m of model.members) { b.expandByPoint(W(m.a)); b.expandByPoint(W(m.b)); }
    for (const p of model.panels) for (const q of p.pts) b.expandByPoint(W(q));
    if (b.isEmpty()) for (const c of model.context) if (c.mat !== 'wall') { b.expandByPoint(W([c.x0, c.y0, c.z0 ?? 0])); b.expandByPoint(W([c.x1, c.y1, c.z1 ?? c.za ?? 0])); }
    if (b.isEmpty()) b.set(new THREE.Vector3(-60, 0, -60), new THREE.Vector3(60, 40, 60));
    b.expandByPoint(new THREE.Vector3(b.min.x, 0, b.min.z));
    return b;
  }
  updateShadow() {
    const b = this.bounds, c = b.getCenter(new THREE.Vector3()), r = Math.max(120, b.getSize(new THREE.Vector3()).length() * 0.75);
    this.sun.position.copy(c).add(new THREE.Vector3(0.55, 1.2, 0.85).normalize().multiplyScalar(r * 2.2));
    this.sun.target.position.copy(c);
    const s = this.sun.shadow.camera; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 1; s.far = r * 5; s.updateProjectionMatrix();
  }
  setCam(view) {
    const b = this.bounds || new THREE.Box3(new THREE.Vector3(-60, 0, -60), new THREE.Vector3(60, 40, 60));
    const c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
    const rad = Math.max(60, size.length() / 2);
    const dirs = { iso: [0.85, 0.62, 1.25], front: [0, 0.18, 1], side: [1, 0.18, 0.02], top: [0.0001, 1, 0.0002], back: [-0.6, 0.6, -1] };
    const dv = new THREE.Vector3(...(dirs[view] || dirs.iso)).normalize();
    const vf = this.camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    const dist = rad / Math.sin(Math.min(vf, hf) / 2) * (view === 'top' ? 0.85 : 0.98);
    this.camera.position.copy(c).add(dv.multiplyScalar(dist));
    this.controls.target.copy(c);
    this.controls.update(); this.dirty = true;
  }
  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(v, this.camera);
    const hits = ray.intersectObjects(this.railGroup.children.filter((o) => o.isInstancedMesh), false);
    const h = hits.find((x) => x.instanceId != null);
    this.onPick?.(h ? h.object.userData.tags[h.instanceId] : null);
  }
  /** Render a framed iso image at a fixed size without disturbing the user's camera. */
  snapshot(w = 1400, h = 860, view = 'iso') {
    const r = this.renderer, cam = this.camera, ow = this.el.clientWidth, oh = this.el.clientHeight;
    const pos = cam.position.clone(), tgt = this.controls.target.clone();
    r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (view) this.setCam(view);
    const lv = this.lblGroup.visible; this.lblGroup.visible = false;
    r.render(this.scene, cam);
    const url = r.domElement.toDataURL('image/png');
    this.lblGroup.visible = lv; r.setSize(ow, oh, false); cam.aspect = ow / oh; cam.updateProjectionMatrix();
    cam.position.copy(pos); this.controls.target.copy(tgt); this.controls.update(); this.dirty = true;
    return url;
  }
}

/** 8 corners (bottom 0-3, top 4-7, same order) -> 12 triangles */
function pushHexa(out, v) {
  const f = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  for (const [a, b, c, d] of f) for (const i of [a, c, b, a, d, c]) out.push(v[i].x, v[i].y, v[i].z);
}
