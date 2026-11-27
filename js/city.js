// Surroundings modelled on the drone video: a dense, low-rise city with pale
// facades, rooftop water tanks, blue tarps, lots of tree canopy and a hazy horizon.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, canvasTex, rand, setSeed, scaleUV } from './core.js';

const PALETTE = ['#ece9e1', '#e6dcc6', '#efe4c8', '#e3cfc3', '#d5dde0', '#c9cbc6', '#e8e0cf', '#d9d2bd', '#f2efe8', '#cbd5c0', '#e9d7a8', '#dcc9c0',
  '#e2b8a3', '#b8cbd8', '#d8c38c', '#c9d6b0', '#a9a49b', '#b5ada0', '#e7c7cf', '#9fb4c4', '#f4f4f0', '#f4f4f0'];
const GREENS = ['#3f5a2c', '#4a6631', '#365224', '#55713a', '#2f4a22', '#5d7a3f', '#43602e'];

// Draws windows on building walls from world position, so every block gets
// correctly sized windows whatever its instance scale.
function windowShader(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp_ = vec4(transformed, 1.0);
      vec3 n_ = objectNormal;
      #ifdef USE_INSTANCING
        wp_ = instanceMatrix * wp_; n_ = mat3(instanceMatrix) * n_;
      #endif
      wp_ = modelMatrix * wp_; vWP = wp_.xyz; vWN = normalize(mat3(modelMatrix) * n_);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (abs(vWN.y) < 0.5) {
        float hc = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
        vec2 cell = vec2(hc / 3.4, vWP.y / 3.1);
        vec2 f = fract(cell);
        float h = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453);
        float win = step(0.24, f.x) * step(f.x, 0.76) * step(0.3, f.y) * step(f.y, 0.8) * step(2.9, vWP.y) * step(0.1, h);
        vec3 glass = mix(vec3(0.045, 0.055, 0.065), vec3(0.2, 0.23, 0.25), h);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
        diffuseColor.rgb *= 1.0 - 0.07 * step(0.93, f.y);
      } else {
        diffuseColor.rgb *= 0.84;
      }`);
}

export function buildCity(scene, tx, maxAniso) {
  setSeed(42);
  const root = new THREE.Group(); scene.add(root);
  const color = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const UPV = new THREE.Vector3(0, 1, 0);

  // ground
  const gtex = tx.leafy_grass_diff;
  if (gtex) { gtex.repeat.set(1600, 1600); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.MeshStandardMaterial({ color: 0x7d8a66, map: gtex || null, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08; ground.receiveShadow = true; root.add(ground);

  const asphalt = new THREE.MeshStandardMaterial({ color: 0x8a8a86, map: tx.asphalt_02_diff || null, roughness: 0.95 });
  const pavers = new THREE.MeshStandardMaterial({ color: 0xc4c3be, normalMap: tx.concrete_pavers_nor || null, roughnessMap: tx.concrete_pavers_rough || null, roughness: 1 });
  const lawn = new THREE.MeshStandardMaterial({ color: 0x7f9a56, map: tx.leafy_grass_diff ? tx.leafy_grass_diff.clone() : null, roughness: 1 });
  if (lawn.map) { lawn.map.repeat.set(1, 1); lawn.map.needsUpdate = true; }
  const flat = (x0, z0, x1, z1, mat, tile, y) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); scaleUV(g, (x1 - x0) / tile, (z1 - z0) / tile); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); return m;
  };

  // ---------- roads
  const ROAD = 192, R = 1800;
  for (let k = -R; k <= R; k += ROAD) {
    flat(-R, k + 60 - 7, R, k + 60 + 7, asphalt, 8, -0.04);
    flat(k + 96 - 7, -R, k + 96 + 7, R, asphalt, 8, -0.05);
  }
  const isRoad = (x, z) => {
    const rz = ((z - 60) % ROAD + ROAD) % ROAD, rx = ((x - 96) % ROAD + ROAD) % ROAD;
    return rz < 16 || rz > ROAD - 16 || rx < 16 || rx > ROAD - 16;
  };

  // ---------- the site
  const site = new Batch();
  flat(-62, -40, 62, 50, pavers, 3, 0.01);
  flat(-62, -60, -30, -40, lawn, 6, 0.012); flat(30, -60, 62, -40, lawn, 6, 0.012);
  flat(-30, 22, -12, 53, asphalt, 8, 0.02);
  flat(8, 26, 30, 46, lawn, 6, 0.02); flat(-62, 26, -34, 46, lawn, 6, 0.02);
  const court = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2f7a5a'; g.fillRect(0, 0, w, h); g.fillStyle = '#b4513b'; g.fillRect(64, 40, w - 128, h - 80);
    g.strokeStyle = '#f4f2ea'; g.lineWidth = 3; g.strokeRect(64, 40, w - 128, h - 80); g.strokeRect(64, 60, w - 128, h - 120);
    g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 40); g.moveTo(140, h / 2); g.lineTo(w - 140, h / 2); g.moveTo(140, 60); g.lineTo(140, h - 60); g.moveTo(w - 140, 60); g.lineTo(w - 140, h - 60); g.stroke();
  });
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), new THREE.MeshStandardMaterial({ map: court, roughness: 0.9 }));
  cm.rotation.x = -Math.PI / 2; cm.position.set(42, 0.03, 34); cm.receiveShadow = true; root.add(cm);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.85 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x2f3a33, roughness: 0.7, transparent: true, opacity: 0.55 });
  site.box(36, 3, 0.05, fenceMat, 42, 0, 25); site.box(36, 3, 0.05, fenceMat, 42, 0, 43); site.box(0.05, 3, 18, fenceMat, 24, 0, 34); site.box(0.05, 3, 18, fenceMat, 60, 0, 34);
  for (const [x0, z0, x1, z1] of [[-64, -62, 64, -62], [-64, 55, -32, 55], [-10, 55, 64, 55], [-64, -62, -64, 55], [64, -62, 64, 55]]) {
    const len = Math.hypot(x1 - x0, z1 - z0); site.box(x0 === x1 ? 0.3 : len, 1.8, x0 === x1 ? len : 0.3, wallMat, (x0 + x1) / 2, 0, (z0 + z1) / 2);
  }
  site.build(root);

  // ---------- city blocks (one instanced draw call)
  const blocks = [], roofs = [], tanks = [], trees = [];
  const CELL = 16;
  for (let gx = -R; gx < R; gx += CELL) for (let gz = -R; gz < R; gz += CELL) {
    const x = gx + CELL / 2, z = gz + CELL / 2, d = Math.hypot(x, z);
    if (d > R) continue;
    if (Math.abs(x) < 78 && z > -80 && z < 70) continue; // the site
    if (isRoad(x, z)) { if (rand() < 0.3) trees.push([x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 8, 3 + rand() * 3]); continue; }
    if (rand() < 0.06) { for (let k = 0; k < 3; k++) trees.push([x + (rand() - 0.5) * 14, z + (rand() - 0.5) * 14, 3 + rand() * 4]); continue; }
    const r = rand();
    let floors = 1 + Math.floor(rand() * 4), w = 9.5 + rand() * 5.5, dd = 9.5 + rand() * 5.5;
    if (r < 0.1) floors = 5 + Math.floor(rand() * 3);
    else if (r < 0.14) { floors = 8 + Math.floor(rand() * 7); w = 14 + rand() * 1.5; dd = 13 + rand() * 2.5; }
    else if (r < 0.15 && d > 350) { floors = 16 + Math.floor(rand() * 16); w = 15.5; dd = 15.5; }
    const h = floors * 3.1 + 0.9, bx = x + (rand() - 0.5) * (CELL - w - 2), bz = z + (rand() - 0.5) * (CELL - dd - 2), ry = (rand() - 0.5) * 0.08;
    blocks.push([bx, bz, w, h, dd, ry, PALETTE[(rand() * PALETTE.length) | 0]]);
    if (rand() < 0.3) roofs.push([bx + (rand() - 0.5) * w * 0.4, h, bz + (rand() - 0.5) * dd * 0.4, 2.6 + rand() * 1.5, 2.8, 3, '#e8e5dc']);
    if (d < 1300 && rand() < 0.55) { const n = 1 + (rand() * 3 | 0); for (let k = 0; k < n; k++) tanks.push([bx + (rand() - 0.5) * w * 0.7, h, bz + (rand() - 0.5) * dd * 0.7, rand() < 0.8 ? '#232527' : '#2d6aa8']); }
    if (rand() < 0.06) roofs.push([bx, h, bz, w * 0.6, 0.15, dd * 0.6, '#2a86d6']);
    if (rand() < 0.3) trees.push([bx + (w / 2 + 1.5) * (rand() < 0.5 ? -1 : 1), bz + (rand() - 0.5) * dd, 2.5 + rand() * 2.5]);
  }
  const bMat = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  bMat.onBeforeCompile = windowShader;
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bMesh = new THREE.InstancedMesh(bGeo, bMat, blocks.length);
  blocks.forEach(([x, z, w, h, d, ry, c], i) => {
    m4.compose(v.set(x, 0, z), q.setFromAxisAngle(UPV, ry), sc.set(w, h, d)); bMesh.setMatrixAt(i, m4);
    bMesh.setColorAt(i, color.set(c));
  });
  bMesh.receiveShadow = true; root.add(bMesh);

  const plain = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const rMesh = new THREE.InstancedMesh(bGeo, plain, roofs.length);
  roofs.forEach(([x, y, z, w, h, d, c], i) => { m4.compose(v.set(x, y, z), q.identity(), sc.set(w, h, d)); rMesh.setMatrixAt(i, m4); rMesh.setColorAt(i, color.set(c)); });
  rMesh.receiveShadow = true; root.add(rMesh);
  const tGeo = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0);
  const tMesh = new THREE.InstancedMesh(tGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), tanks.length);
  tanks.forEach(([x, y, z, c], i) => { m4.compose(v.set(x, y, z), q.identity(), sc.set(0.75, 1.4, 0.75)); tMesh.setMatrixAt(i, m4); tMesh.setColorAt(i, color.set(c)); });
  root.add(tMesh);

  // ---------- trees: lumpy canopies, denser and bigger around the site
  for (let k = 0; k < 170; k++) {
    const a = rand() * Math.PI * 2, r = 70 + rand() * 40;
    trees.push([Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.85 + 5, 4 + rand() * 3.5]);
  }
  for (let k = 0; k < 40; k++) { const x = (rand() - 0.5) * 120, z = 46 + rand() * 8; trees.push([x, z, 3.5 + rand() * 2.5]); }
  let canopy = new THREE.IcosahedronGeometry(1, 3);
  canopy.deleteAttribute('normal'); canopy.deleteAttribute('uv'); canopy = mergeVertices(canopy); // shared vertices -> smooth shading
  { const p = canopy.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.22 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1); v.multiplyScalar(n); v.y *= 0.82; p.setXYZ(i, v.x, v.y, v.z); } canopy.computeVertexNormals(); }
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const near = trees.filter(t => Math.hypot(t[0], t[1]) < 260), far = trees.filter(t => Math.hypot(t[0], t[1]) >= 260);
  const mkTrees = (list, shadows) => {
    const n = list.length * 2, mesh = new THREE.InstancedMesh(canopy, leafMat, n);
    let i = 0;
    for (const [x, z, s] of list) for (let k = 0; k < 2; k++) {
      const ox = (rand() - 0.5) * s * 0.9, oz = (rand() - 0.5) * s * 0.9, ss = s * (0.75 + rand() * 0.35);
      m4.compose(v.set(x + ox, s * 1.25 + rand() * s * 0.4, z + oz), q.setFromAxisAngle(UPV, rand() * 6), sc.set(ss, ss, ss)); mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i++, color.set(GREENS[(rand() * GREENS.length) | 0]).multiplyScalar(0.9 + rand() * 0.25));
    }
    mesh.castShadow = shadows; mesh.receiveShadow = true; root.add(mesh);
    if (shadows) {
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.3, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x4b3c2e, roughness: 1 }), list.length);
      list.forEach(([x, z, s], j) => { m4.compose(v.set(x, 0, z), q.identity(), sc.set(s * 0.25, s * 1.4, s * 0.25)); trunk.setMatrixAt(j, m4); });
      trunk.castShadow = true; root.add(trunk);
    }
  };
  mkTrees(near, true); mkTrees(far, false);
  return root;
}
