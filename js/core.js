// Shared constants and geometry helpers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FLOOR_H = 3.6, LOBBY_H = 7.2, TOP_OFFICE = 42, CEIL = 3.3, EYE = 1.6;
export const levelY = n => LOBBY_H + (n - 1) * FLOOR_H;

let s = 7;
export const setSeed = v => { s = v; };
export const rand = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

// Scale box UVs so a texture keeps its real-world size (tu x tv metres per repeat).
export function scaleBoxUV(geo, w, h, d, tu, tv = tu) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tu, uv.getY(k) * dims[f][1] / tv);
  }
}
export function scaleUV(geo, su, sv = su) {
  const uv = geo.attributes.uv; if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}

const toCol = b => ({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });

// Collects static geometry per material and merges it into one mesh per material.
// Keeps draw calls low even with thousands of pieces. Coordinates are local to the
// current transform (push/pop), y given as the bottom of each piece.
export class Batch {
  constructor() { this.parts = new Map(); this.stack = [new THREE.Matrix4()]; this.colliders = []; this.solids = []; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0) {
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), ONE);
    this.stack.push(this.m.clone().multiply(t)); return this;
  }
  pop() { this.stack.pop(); return this; }
  add(geo, mat, local) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(local ? this.m.clone().multiply(local) : this.m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.clearGroups();
    let arr = this.parts.get(mat); if (!arr) this.parts.set(mat, arr = []); arr.push(g);
    if (this.solids.length) { g.computeBoundingBox(); for (const b of this.solids) b.union(g.boundingBox); }
    return g;
  }
  _xf(x, y, z, o) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    if (o.rx || o.ry || o.rz) m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')));
    return m;
  }
  _done(g, o) { if (o.collide) { g.computeBoundingBox(); this.colliders.push(toCol(g.boundingBox)); } return g; }
  box(w, h, d, mat, x = 0, y = 0, z = 0, o = {}) {
    const geo = new THREE.BoxGeometry(w, h, d), t = mat.userData.tile;
    if (t) scaleBoxUV(geo, w, h, d, t[0], t[1] ?? t[0]);
    return this._done(this.add(geo, mat, this._xf(x, y + h / 2, z, o)), o);
  }
  rbox(w, h, d, r, mat, x = 0, y = 0, z = 0, o = {}) {
    const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
    return this._done(this.add(geo, mat, this._xf(x, y + h / 2, z, o)), o);
  }
  cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 24, o = {}) {
    return this._done(this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), mat, this._xf(x, y + h / 2, z, o)), o);
  }
  geo(geo, mat, x = 0, y = 0, z = 0, o = {}) { return this._done(this.add(geo, mat, this._xf(x, y, z, o)), o); }
  // A rod between two points (local coords).
  rod(a, b, r, mat, seg = 10) {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), len = A.distanceTo(Bv);
    const geo = new THREE.CylinderGeometry(r, r, len, seg);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, Bv.clone().sub(A).normalize());
    return this.add(geo, mat, new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), q, ONE));
  }
  solid(fn) { const b = new THREE.Box3(); this.solids.push(b); fn(); this.solids.pop(); if (!b.isEmpty()) this.colliders.push(toCol(b)); }
  build(parent, { shadows = true } = {}) {
    const out = [];
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = shadows && !mat.transparent && !mat.userData.noShadow;
      mesh.receiveShadow = !mat.userData.noReceive;
      parent.add(mesh); out.push(mesh);
    }
    this.parts.clear();
    return out;
  }
}

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Place a loaded glTF scene: scaled to a target size, sitting on y=0, centred on x/z.
export function placeModel(parent, gltf, { x = 0, y = 0, z = 0, ry = 0, width, height, depth, tint } = {}) {
  if (!gltf) return null;
  const inner = gltf.scene.clone(true);
  // some sample models ship their own lights/cameras; they would light the room through walls
  const extras = []; inner.traverse(o => { if (o.isLight || o.isCamera) extras.push(o); });
  for (const o of extras) o.removeFromParent();
  const box = new THREE.Box3().setFromObject(inner), size = box.getSize(new THREE.Vector3());
  const k = width ? width / size.x : height ? height / size.y : depth ? depth / size.z : 1;
  inner.scale.setScalar(k);
  inner.position.set(-(box.min.x + size.x / 2) * k, -box.min.y * k, -(box.min.z + size.z / 2) * k);
  inner.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (tint) tint(o); } });
  const g = new THREE.Group(); g.add(inner); g.position.set(x, y, z); g.rotation.y = ry;
  parent.add(g);
  return g;
}
export function boxCollider(obj, shrink = 0) {
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(obj);
  return { minX: b.min.x + shrink, maxX: b.max.x - shrink, minZ: b.min.z + shrink, maxZ: b.max.z - shrink };
}
