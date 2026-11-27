// One fitted office floor, modelled on the reference fly-through: black-framed
// grid windows, polished concrete, exposed white ducts, linear LED pendants, a
// walnut timber pergola over the lounge, long communal tables, benching desks,
// a walnut pantry with island, glass meeting room and washrooms in the core.
import * as THREE from 'three';
import { Batch, canvasTex, rand, setSeed, scaleUV, placeModel, boxCollider, CEIL } from './core.js';

function materials(tx) {
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const pbr = (name, color, tile, roughness = 1, extra = {}) => {
    const m = std(color, roughness, extra);
    if (tx[name + '_diff']) m.map = tx[name + '_diff'];
    if (tx[name + '_nor']) { m.normalMap = tx[name + '_nor']; m.normalScale.set(0.6, 0.6); }
    if (tx[name + '_rough']) m.roughnessMap = tx[name + '_rough'];
    m.userData.tile = [tile, tile];
    return m;
  };
  const tiles = (base, grout, n, w = 256, h = 256, brick = false) => canvasTex(w, h, (g) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    const tw = w / n, th = brick ? h / (n * 2) : h / n;
    for (let j = 0; j * th < h; j++) for (let i = -1; i <= n; i++) {
      const off = brick && j % 2 ? tw / 2 : 0;
      const c = new THREE.Color(base); c.offsetHSL(0, 0, (rand() - 0.5) * 0.03);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * tw + off + 1.5, j * th + 1.5, tw - 3, th - 3);
    }
  });
  const leaf = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#c9c15a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f5a2a'; g.fillRect(7, 0, w - 14, h);
    for (let y = 0; y < h; y += 9 + rand() * 8) { g.fillStyle = `rgba(150,190,120,${0.25 + rand() * 0.2})`; g.fillRect(7, y, w - 14, 3 + rand() * 3); }
  });
  const rug = canvasTex(512, 512, (g, w, h) => { // calm woven melange with a darker border
    g.fillStyle = '#7d8893'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '20,30,40'},${0.04 + rand() * 0.05})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${rand() * 0.04})`; g.fillRect(x, 0, 1, h); }
    g.strokeStyle = '#4f5a64'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    g.strokeStyle = '#a3acb4'; g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
  });
  const M = {
    floor: (() => { const m = pbr('smooth_concrete_floor', 0x9a9d9f, 4, 0.62); m.map = null; m.roughnessMap = null; m.envMapIntensity = 0.45; m.normalScale.set(0.3, 0.3); return m; })(), // light grey polished concrete
    stone: (() => { const m = pbr('smooth_concrete_floor', 0xd9d2c4, 1.6, 0.3); m.map = null; return m; })(),
    slab: std(0xb9b7b0, 0.9),
    plaster: (() => { const m = pbr('white_plaster_02', 0xe9e8e4, 2.5, 0.95); m.map = null; m.normalScale.set(0.25, 0.25); return m; })(),
    ceiling: std(0xf1f0ec, 0.95, { emissive: 0xf1efe9, emissiveIntensity: 0.22 }),
    walnut: pbr('natural_walnut_veneer', 0xd9a274, 1.4, 0.9),
    oak: pbr('white_oak_veneer', 0xffffff, 1.2, 0.85),
    whiteTop: std(0xf3f2ee, 0.32),
    stoneTop: std(0xf0eee9, 0.22),
    frame: std(0x1b1d1f, 0.55, { metalness: 0.3 }),
    black: std(0x1d1f21, 0.5),
    steel: std(0xbcc0c3, 0.26, { metalness: 0.9 }),
    chrome: std(0xe2e5e7, 0.1, { metalness: 1 }),
    glass: std(0xe9f3f5, 0.02, { transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.5 }),
    frosted: std(0xeef2f2, 0.5, { transparent: true, opacity: 0.75 }),
    led: std(0xffffff, 0.5, { emissive: 0xfffbf2, emissiveIntensity: 3.2 }),
    warm: std(0xfff2de, 0.5, { emissive: 0xffd9a6, emissiveIntensity: 2.4 }),
    duct: std(0xf2f2ef, 0.45, { metalness: 0.15 }),
    meshFab: std(0x222427, 0.95),
    cognac: std(0x8c5027, 0.48),
    screenFab: std(0xe8e6e1, 1),
    screen: std(0x0c0e10, 0.18, { metalness: 0.3 }),
    tileWall: std(0xffffff, 0.25, { map: tiles('#f2f1ee', '#d7d5cf', 4, 256, 256, true) }),
    tileFloor: std(0xffffff, 0.45, { map: tiles('#55595c', '#3d4043', 2) }),
    hpl: std(0x3c4145, 0.5),
    porcelain: std(0xf7f7f5, 0.12),
    mirror: std(0xe6eef0, 0.02, { metalness: 1 }),
    planter: std(0x1e2022, 0.6),
    soil: std(0x2b2219, 1),
    leaf: std(0xffffff, 0.75, { map: leaf }),
    rug: std(0xffffff, 1, { map: rug, normalMap: tx.fabric_pattern_07_nor || null }),
    deck: pbr('smooth_concrete_floor', 0xcfccc4, 2, 0.9),
    rail: std(0xa8c6cf, 0.05, { transparent: true, opacity: 0.3, depthWrite: false }),
  };
  M.tileWall.userData.tile = [1.2, 1.2]; M.tileFloor.userData.tile = [1.2, 1.2];
  for (const k of ['glass', 'frosted', 'rail', 'ceiling']) M[k].userData.noShadow = true;
  return M;
}

export function buildOffice(tx, models) {
  setSeed(5);
  const M = materials(tx);
  const root = new THREE.Group(), ceilingGroup = new THREE.Group(); root.add(ceilingGroup);
  const b = new Batch(), c = new Batch(), extraCols = [];
  const plane = (x0, z0, x1, z1, mat, tile, y = 0.002) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); scaleUV(g, (x1 - x0) / tile, (z1 - z0) / tile); g.rotateX(-Math.PI / 2);
    b.geo(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2);
  };

  // ------------------------------------------------ shell
  b.box(36, 0.3, 18, M.slab, 5, -0.3, 0);
  plane(-5, -9, 23, 9, M.floor, 4);
  plane(-13, -3, -5, 3, M.stone, 1.6, 0.004);
  plane(-13, -9, -5, -3, M.tileFloor, 1.2, 0.004);
  plane(-13, 3, -5, 9, M.floor, 4, 0.004);
  const cg = new THREE.PlaneGeometry(36, 18); cg.rotateX(Math.PI / 2);
  const ceilingMesh = new THREE.Mesh(cg, M.ceiling); ceilingMesh.position.set(5, CEIL, 0); root.add(ceilingMesh); // faces down only

  // Solid wall with openings; openings are {at, w, type} measured from the low end.
  function wall(x0, z0, x1, z1, ops = [], { mat = M.plaster, t = 0.2 } = {}) {
    const horiz = z0 === z1, a = horiz ? Math.min(x0, x1) : Math.min(z0, z1), L = Math.abs(horiz ? x1 - x0 : z1 - z0), fixed = horiz ? z0 : x0;
    const P = (s, e, y0, y1, m = mat, col = true, th = t) => {
      if (e - s < 0.005) return;
      const cx = horiz ? a + (s + e) / 2 : fixed, cz = horiz ? fixed : a + (s + e) / 2;
      b.box(horiz ? e - s : th, y1 - y0, horiz ? th : e - s, m, cx, y0, cz, { collide: col && y0 < 1 });
    };
    let cur = -t / 2;
    for (const o of [...ops].sort((p, q) => p.at - q.at)) {
      const s = o.at - o.w / 2, e = o.at + o.w / 2;
      P(cur, s, 0, CEIL);
      if (o.type === 'door') P(s, e, 2.3, CEIL, mat, false);
      else if (o.type === 'leaf') { P(s, e, 2.3, CEIL, mat, false); P(s + 0.02, e - 0.02, 0, 2.3, M.walnut, true, 0.06); }
      else if (o.type === 'glass') P(s, e, 0, CEIL, M.glass, true, 0.02);
      else if (o.type === 'small') { P(s, e, 0, 1.3); P(s, e, 2.1, CEIL, mat, false); P(s, e, 1.3, 2.1, M.frosted, true, 0.04); }
      cur = e;
    }
    P(cur, L + t / 2, 0, CEIL);
  }
  // Black steel-framed glazing, like the reference office.
  function windowWall(x0, z0, x1, z1, door) {
    const horiz = z0 === z1, a = horiz ? Math.min(x0, x1) : Math.min(z0, z1), L = Math.abs(horiz ? x1 - x0 : z1 - z0), fixed = horiz ? z0 : x0;
    const P = (s, len, y, h, th, mat, col) => {
      if (len <= 0) return;
      const cx = horiz ? a + s + len / 2 : fixed, cz = horiz ? fixed : a + s + len / 2;
      b.box(horiz ? len : th, h, horiz ? th : len, mat, cx, y, cz, { collide: col });
    };
    const spans = door ? [[0, door[0] - a], [door[1] - a, L - (door[1] - a)]] : [[0, L]];
    for (const [s, len] of spans) { P(s, len, 0.45, CEIL - 0.45, 0.02, M.glass, true); P(s, len, 0, 0.45, 0.08, M.frame, true); P(s, len, 0.42, 0.06, 0.1, M.frame); P(s, len, 2.36, 0.06, 0.1, M.frame); }
    P(0, L, CEIL - 0.1, 0.1, 0.14, M.frame);
    if (door) { P(door[0] - a, door[1] - door[0], 2.36, CEIL - 2.36, 0.02, M.glass, false); P(door[0] - a, door[1] - door[0], 2.36, 0.06, 0.1, M.frame); }
    const n = Math.max(1, Math.round(L / 1.25));
    for (let i = 0; i <= n; i++) P(i * L / n - 0.03, 0.06, 0, CEIL, 0.12, M.frame);
    for (let i = 0; i < n; i++) for (const f of [1 / 3, 2 / 3]) P((i + f) * L / n - 0.012, 0.024, 2.36, CEIL - 2.36, 0.06, M.frame);
  }

  // core (lifts, washrooms, stairs)
  wall(-13, -9, -13, 9, [], { t: 0.3 });
  wall(-13, -9, -5, -9, [{ at: 2, w: 0.6, type: 'small' }, { at: 6, w: 0.6, type: 'small' }], { t: 0.3 });
  wall(-13, 9, -5, 9, [], { t: 0.3 });
  wall(-5, -9, -5, 9, [{ at: 7.4, w: 0.8, type: 'glass' }, { at: 9, w: 2.4, type: 'door' }, { at: 10.6, w: 0.8, type: 'glass' }]);
  wall(-13, -3, -5, -3, [{ at: 2, w: 0.9, type: 'door' }, { at: 6, w: 0.9, type: 'door' }]);
  wall(-9, -9, -9, -3);
  wall(-13, 3, -5, 3, [{ at: 6, w: 1.0, type: 'leaf' }]);
  // office glazing
  windowWall(-5, 9, 8, 9); windowWall(14, 9, 23, 9);
  windowWall(8, 7.2, 14, 7.2, [8.4, 9.8]); windowWall(8, 7.2, 8, 9); windowWall(14, 7.2, 14, 9);
  windowWall(-5, -9, 23, -9); windowWall(23, -9, 23, 9);
  // balcony
  b.box(6, 0.3, 1.8, M.slab, 11, -0.3, 8.1); plane(8, 7.2, 14, 9, M.deck, 2, 0.004);
  b.box(6, 1.05, 0.03, M.rail, 11, 0.1, 8.97, { collide: true }); b.box(6, 0.06, 0.08, M.steel, 11, 1.15, 8.97);

  // columns: round, white with a dark base (as in the video)
  for (const [x, z] of [[6.9, -5.35], [6.9, 1.0]]) { b.cyl(0.3, 0.3, CEIL, M.plaster, x, 0, z, 32, { collide: true }); b.cyl(0.315, 0.315, 0.9, M.black, x, 0, z, 32); }

  // ------------------------------------------------ ceiling services (hidden in the plan view)
  const duct = (x0, x1, z) => {
    c.geo(new THREE.CylinderGeometry(0.27, 0.27, x1 - x0, 28).rotateZ(Math.PI / 2), M.duct, (x0 + x1) / 2, 2.95, z);
    for (let x = x0 + 1.5; x < x1; x += 3) { c.geo(new THREE.TorusGeometry(0.275, 0.025, 6, 28).rotateY(Math.PI / 2), M.duct, x, 2.95, z); c.box(0.02, 0.1, 0.02, M.steel, x, 3.2, z); }
  };
  duct(-4.6, 22.6, -5.9); duct(7.4, 22.6, 3.4);
  c.geo(new THREE.CylinderGeometry(0.06, 0.06, 27.2, 10).rotateZ(Math.PI / 2), M.duct, 9, 3.15, -1.6);
  const ledBar = (x, z, len, ry = 0, drop = 0.55) => {
    c.push(x, CEIL - drop, z, ry);
    c.box(len, 0.05, 0.07, M.black); c.box(len - 0.04, 0.01, 0.05, M.led, 0, -0.005);
    for (const s of [-1, 1]) c.box(0.006, drop, 0.006, M.black, s * len * 0.42, 0.05);
    c.pop();
  };
  for (const z of [-7.15, -3.55]) for (const x of [10.6, 15.2, 19.8]) ledBar(x, z, 3.4);
  for (const x of [12.3, 15.8, 19.3]) ledBar(x, 5.2, 3.0);
  ledBar(-0.6, -6.25, 2.6);
  for (const x of [-12, -9, -6]) for (const z of [-1.5, 1.5]) c.box(0.6, 0.02, 0.6, M.led, x, CEIL - 0.03, z);
  for (const [x, z] of [[-11, -6], [-7, -6], [-11, 6], [-7, 6]]) c.cyl(0.08, 0.08, 0.02, M.led, x, CEIL - 0.03, z, 16);

  // ------------------------------------------------ lift lobby
  for (const z of [-1.4, 1.4]) {
    b.box(0.06, 2.55, 1.45, M.black, -12.82, 0, z);
    b.box(0.07, 2.35, 1.15, M.steel, -12.8, 0, z);
    b.box(0.075, 2.35, 0.008, M.black, -12.8, 0, z);
  }
  b.box(0.03, 0.26, 0.1, M.steel, -12.83, 1.0, 0); b.cyl(0.018, 0.018, 0.02, M.warm, -12.81, 1.12, 0, 12, { rz: Math.PI / 2 });
  b.solid(() => { b.box(1.6, 0.42, 0.45, M.walnut, -9, 0, 2.55); b.box(1.6, 0.04, 0.45, M.black, -9, 0.42, 2.55); });
  const signCanvas = document.createElement('canvas'); signCanvas.width = 512; signCanvas.height = 256;
  const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }));
  sign.rotation.y = Math.PI; sign.position.set(-9, 1.7, 2.88); root.add(sign);
  // white cap over the left wing where the floors above have been lifted away
  const aCap = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.3, 14.6), new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.85 }));
  aCap.position.set(-19, -0.15, 0); aCap.receiveShadow = true; root.add(aCap);
  const setLevel = n => {
    aCap.visible = n <= 32;
    const g = signCanvas.getContext('2d');
    g.fillStyle = '#2a2d30'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#e9e3d6'; g.font = '600 92px Archivo, Arial, sans-serif'; g.fillText(`Level ${n}`, 36, 120);
    g.font = '400 36px Archivo, Arial, sans-serif'; g.fillStyle = '#c9b48f'; g.fillText('Office  →     Washrooms  ←', 38, 200);
    signTex.needsUpdate = true;
  };
  setLevel(1);

  // ------------------------------------------------ washrooms
  for (const [x0, x1] of [[-13, -9], [-9, -5]]) {
    b.box(x1 - x0 - 0.4, 2.4, 0.01, M.tileWall, (x0 + x1) / 2, 0, -8.84);
    b.box(0.01, 2.4, 5.6, M.tileWall, x0 + 0.16, 0, -6); b.box(0.01, 2.4, 5.6, M.tileWall, x1 - 0.11, 0, -6);
  }
  const cubicle = (x0, x1) => {
    b.box(0.03, 2.0, 1.6, M.hpl, x1, 0.12, -8.2, { collide: true });
    b.box(x1 - x0, 2.0, 0.03, M.hpl, (x0 + x1) / 2 + 0.1, 0.12, -7.4, { collide: true });
    b.box(0.6, 1.95, 0.035, M.hpl, x0 + 0.55, 0.14, -7.38);
    b.box(0.02, 0.1, 0.03, M.steel, x0 + 0.8, 1.0, -7.35);
    toilet(b, M, (x0 + x1) / 2, -8.65, 0);
  };
  cubicle(-12.85, -11.5); cubicle(-11.5, -10.1); cubicle(-8.85, -7.5); cubicle(-7.5, -6.1);
  for (const z of [-6.6, -5.8, -5.0]) { b.rbox(0.28, 0.5, 0.3, 0.1, M.porcelain, -5.25, 0.6, z); b.box(0.42, 0.75, 0.02, M.hpl, -5.31, 0.55, z + 0.4); }
  const vanity = (x, ry) => {
    b.push(x, 0, -5.6, ry);
    b.solid(() => b.box(2.4, 0.06, 0.55, M.stoneTop, 0, 0.84, 0));
    b.box(2.4, 0.18, 0.5, M.black, 0, 0.66, -0.02);
    for (const s of [-0.6, 0.6]) { b.rbox(0.42, 0.12, 0.34, 0.05, M.porcelain, s, 0.9, 0.04); b.cyl(0.015, 0.015, 0.22, M.chrome, s, 0.9, -0.18, 10); b.box(0.02, 0.02, 0.12, M.chrome, s, 1.1, -0.13); }
    b.box(2.3, 1.0, 0.02, M.mirror, 0, 1.2, -0.26);
    b.box(2.0, 0.03, 0.05, M.warm, 0, 2.25, -0.24);
    b.pop();
  };
  vanity(-9.38, -Math.PI / 2); vanity(-8.62, Math.PI / 2);

  // ------------------------------------------------ reception
  b.push(-2.6, 0, -2.55, 0);
  b.solid(() => { b.box(2.8, 1.0, 0.6, M.walnut, 0, 0, 0); b.box(2.9, 0.04, 0.72, M.stoneTop, 0, 1.0, 0.04); });
  b.box(2.6, 0.03, 0.5, M.whiteTop, 0, 0.74, -0.35);
  b.box(0.55, 0.33, 0.02, M.screen, 0.4, 1.06, -0.3); b.box(0.05, 0.2, 0.05, M.black, 0.4, 1.04, -0.32);
  b.pop();
  taskChair(b, M, -2.2, -3.15, 0);
  // walnut slat wall on the core
  b.box(0.03, CEIL, 6.2, M.black, -4.88, 0, 5.6);
  for (let z = 2.6; z <= 8.6; z += 0.12) b.box(0.05, CEIL - 0.1, 0.06, M.walnut, -4.84, 0.05, z);

  // ------------------------------------------------ meeting room (glass)
  wall(-5, -3.5, 4, -3.5, [{ at: 7.95, w: 0.9, type: 'door' }], { mat: M.glass, t: 0.02 });
  wall(4, -9, 4, -3.5, [], { mat: M.glass, t: 0.02 });
  for (const [x0, z0, x1, z1] of [[-5, -3.5, 4, -3.5], [4, -9, 4, -3.5]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = z0 === z1;
    b.box(h ? len : 0.05, 0.05, h ? 0.05 : len, M.frame, cx, 0, cz); b.box(h ? len : 0.05, 0.05, h ? 0.05 : len, M.frame, cx, CEIL - 0.05, cz);
    b.box(h ? len : 0.008, 0.18, h ? 0.008 : len, M.frosted, cx, 1.05, cz);
  }
  b.solid(() => { b.box(3.6, 0.05, 1.3, M.walnut, -0.6, 0.71, -6.25); });
  for (const x of [-1.8, 0.6]) b.box(0.5, 0.71, 0.5, M.black, x, 0, -6.25);
  for (const x of [-1.9, -0.6, 0.7]) { taskChair(b, M, x, -7.25, 0); taskChair(b, M, x, -5.25, Math.PI); }
  taskChair(b, M, -2.85, -6.25, Math.PI / 2); taskChair(b, M, 1.65, -6.25, -Math.PI / 2);
  b.box(0.06, 1.12, 1.98, M.black, -4.86, 0.95, -6.25); b.box(0.065, 1.08, 1.94, M.screen, -4.85, 0.97, -6.25);

  // ------------------------------------------------ lounge under the walnut pergola
  for (const x of [-4.3, 0.8, 5.8]) for (const z of [1.3, 8.3]) b.box(0.22, 2.95, 0.22, M.walnut, x, 0, z, { collide: true });
  for (const z of [1.3, 8.3]) b.box(10.32, 0.3, 0.2, M.walnut, 0.75, 2.95, z);
  for (const x of [-4.3, 0.8, 5.8]) b.box(0.2, 0.3, 7.2, M.walnut, x, 2.95, 4.8);
  const bracket = new THREE.Shape(); bracket.moveTo(0, 0); bracket.lineTo(0, 0.6); bracket.lineTo(0.6, 0.6); bracket.absarc(0.6, 0, 0.6, Math.PI / 2, Math.PI, false);
  const bg = new THREE.ExtrudeGeometry(bracket, { depth: 0.16, bevelEnabled: false, curveSegments: 12 }); bg.translate(0, 0, -0.08);
  for (const x of [-4.3, 0.8, 5.8]) for (const z of [1.3, 8.3]) for (const s of [-1, 1]) {
    if ((x === -4.3 && s < 0) || (x === 5.8 && s > 0)) continue;
    b.geo(bg.clone(), M.walnut, x + s * 0.11, 2.35, z, { ry: s > 0 ? 0 : Math.PI });
  }
  for (let z = 2.2; z < 8; z += 0.9) c.box(10.1, 0.16, 0.07, M.walnut, 0.75, 2.95, z);
  for (let x = -3.3; x < 5.5; x += 1.0) c.box(0.07, 0.16, 6.9, M.walnut, x, 2.95, 4.8);
  b.box(5.2, 0.012, 3.8, M.rug, -0.4, 0.004, 4.9);
  roundTable(b, M, -0.7, 5.0, 0.55, 0.38, M.walnut); roundTable(b, M, 0.35, 5.35, 0.38, 0.45, M.oak);
  roundTable(b, M, 4.2, 5.8, 0.3, 0.52, M.walnut);

  // planters with snake plants
  const planter = (x, z, len, ry) => {
    b.push(x, 0, z, ry);
    b.solid(() => b.box(len, 0.6, 0.5, M.planter, 0, 0, 0)); b.box(len - 0.06, 0.02, 0.44, M.soil, 0, 0.56, 0);
    for (let i = 0; i < len * 12; i++) {
      const h = 0.45 + rand() * 0.55;
      b.box(0.07, h, 0.008, M.leaf, (rand() - 0.5) * (len - 0.15), 0.56, (rand() - 0.5) * 0.36, { ry: rand() * Math.PI, rx: (rand() - 0.5) * 0.35, rz: (rand() - 0.5) * 0.35 });
    }
    b.pop();
  };
  planter(6.8, 5.0, 3.6, Math.PI / 2); planter(-0.3, -2.8, 1.6, 0);

  // ------------------------------------------------ long communal table
  const race = new THREE.Shape(), L = 11.6, Wt = 1.2, r = 0.6;
  race.moveTo(-L / 2 + r, -Wt / 2); race.lineTo(L / 2 - r, -Wt / 2); race.absarc(L / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  race.lineTo(-L / 2 + r, Wt / 2); race.absarc(-L / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const rg = new THREE.ExtrudeGeometry(race, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 24 }); rg.rotateX(-Math.PI / 2);
  b.solid(() => b.geo(rg, M.whiteTop, 15.8, 0.72, 5.2));
  b.box(10, 0.05, 0.16, M.black, 15.8, 0.755, 5.2);
  for (let x = 11; x <= 20.6; x += 2.4) b.box(0.06, 0.72, 0.95, M.black, x, 0, 5.2);
  for (let x = 10.8; x <= 20.9; x += 1.26) taskChair(b, M, x, 4.25, 0, M.cognac, M.cognac, M.chrome);
  for (let x = 11.4; x <= 20.3; x += 1.26) taskChair(b, M, x, 6.15, Math.PI, M.cognac, M.cognac, M.chrome);
  for (const x of [12.1, 16.5, 19.0]) { b.box(0.34, 0.015, 0.24, M.steel, x, 0.76, 4.85); b.box(0.34, 0.22, 0.01, M.screen, x, 0.77, 4.74, { rx: -0.3 }); }

  // ------------------------------------------------ pantry + island
  b.push(18.6, 0, -1.0, 0);
  b.solid(() => {
    for (const [x0, x1] of [[-4, -1.6], [1.6, 4]]) {
      b.box(x1 - x0, 2.6, 0.6, M.walnut, (x0 + x1) / 2, 0, 0);
      const n = Math.round((x1 - x0) / 0.6);
      for (let i = 1; i < n; i++) b.box(0.006, 2.5, 0.01, M.black, x0 + i * (x1 - x0) / n, 0.05, 0.303);
      for (let i = 0; i < n; i++) b.box(0.025, 0.7, 0.03, M.black, x0 + (i + (i % 2 ? 0.1 : 0.9)) * (x1 - x0) / n, 0.9, 0.32);
    }
    b.box(3.2, 0.82, 0.6, M.walnut, 0, 0.08, 0); b.box(3.2, 0.08, 0.55, M.black, 0, 0, -0.02);
    b.box(3.24, 0.04, 0.62, M.stoneTop, 0, 0.9, 0.01);
    b.box(3.2, 1.7, 0.02, M.tileWall, 0, 0.94, -0.28);
    b.box(3.2, 2.6, 0.04, M.walnut, 0, 0, -0.32);
  });
  for (let x = -1.4; x < 1.6; x += 0.7) b.box(0.006, 0.78, 0.01, M.black, x, 0.1, 0.303);
  b.box(3.0, 0.04, 0.26, M.black, 0, 1.62, -0.15);
  for (let i = 0; i < 9; i++) b.cyl(0.04 + rand() * 0.03, 0.04, 0.08 + rand() * 0.12, i % 3 ? M.porcelain : M.walnut, -1.3 + i * 0.32, 1.66, -0.15, 12);
  b.box(0.6, 0.01, 0.4, M.steel, -0.6, 0.935, 0.03); b.cyl(0.015, 0.015, 0.34, M.chrome, -0.6, 0.94, -0.2, 10); b.box(0.02, 0.02, 0.18, M.chrome, -0.6, 1.26, -0.12);
  b.rbox(0.36, 0.46, 0.4, 0.03, M.black, 0.9, 0.94, -0.02);
  b.pop();
  b.solid(() => { b.box(5.4, 0.82, 0.8, M.walnut, 18.3, 0.08, 1.5); b.box(5.3, 0.08, 0.7, M.black, 18.3, 0, 1.5); b.box(5.6, 0.04, 1.2, M.stoneTop, 18.3, 0.9, 1.68); });
  for (let x = 16.1; x <= 20.6; x += 1.1) barStool(b, M, x, 2.6);

  // ------------------------------------------------ benching workstations
  for (const zc of [-7.15, -3.55]) {
    for (let i = 0; i < 8; i++) {
      const x = 9.425 + i * 1.65;
      b.solid(() => { b.rbox(1.6, 0.03, 0.75, 0.01, M.whiteTop, x, 0.72, zc + 0.385); b.rbox(1.6, 0.03, 0.75, 0.01, M.whiteTop, x, 0.72, zc - 0.385); });
      b.box(1.58, 0.42, 0.03, M.screenFab, x, 0.75, zc);
      for (const s of [-1, 1]) {
        b.box(0.56, 0.33, 0.02, M.screen, x, 0.98, zc + s * 0.2); b.box(0.05, 0.22, 0.04, M.black, x, 0.75, zc + s * 0.22); b.box(0.22, 0.01, 0.16, M.black, x, 0.75, zc + s * 0.24);
        b.box(0.42, 0.015, 0.13, M.black, x, 0.75, zc + s * 0.52);
        taskChair(b, M, x + (rand() - 0.5) * 0.15, zc + s * 1.15, (s > 0 ? Math.PI : 0) + (rand() - 0.5) * 0.4);
      }
    }
    for (let x = 8.6; x <= 21.8; x += 1.65) b.box(0.06, 0.72, 1.4, M.black, x, 0, zc);
  }

  // ------------------------------------------------ glTF furniture
  const tintFabric = (hex, sheen) => o => {
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) if (!/leg|wood|metal|foot|feet/i.test(m.name || '')) { m.color?.set(hex); if (m.map && !/leg|wood/i.test(m.name)) m.map = null; if (sheen && m.sheenColor) m.sheenColor.set(sheen); }
  };
  const put = (name, opts, collide = true) => {
    const g = placeModel(root, models[name], opts);
    if (g && collide) extraCols.push(boxCollider(g, 0.05));
    return g;
  };
  if (models.sofa) { models.sofa.scene.traverse(o => { if (o.isMesh) o.material = o.material.clone(); }); }
  put('sofa', { x: -0.4, z: 7.25, ry: Math.PI, width: 2.5, tint: tintFabric(0xb9bcbe) });
  put('chair', { x: -1.7, z: 2.95, ry: 0.15, width: 0.82, tint: tintFabric(0x1e2d57, 0x3a4e8c) });
  put('chair', { x: 0.9, z: 2.95, ry: -0.15, width: 0.82, tint: tintFabric(0x1e2d57, 0x3a4e8c) });
  put('pillows', { x: -0.9, z: 7.1, y: 0.48, ry: Math.PI, width: 0.9 }, false);
  put('armchair', { x: 3.25, z: 5.8, ry: Math.PI / 2, width: 0.72 });
  put('armchair', { x: 5.15, z: 5.8, ry: -Math.PI / 2, width: 0.72 });
  put('lounge', { x: 2.9, z: 7.5, ry: Math.PI * 1.1, width: 0.85 });
  put('plantBig', { x: -3.9, z: 8.2, height: 1.25 }); put('plantBig', { x: 5.3, z: 8.25, height: 1.1 });
  put('plantBig', { x: 22.4, z: 8.4, height: 1.2 }); put('plantBig', { x: 3.5, z: -8.5, height: 1.1 });
  put('plantBig', { x: 13.0, z: 8.4, height: 0.9 }); put('plantBig', { x: -12.4, z: 2.4, height: 1.2 });
  put('plantSmall', { x: -0.7, y: 0.42, z: 5.0, height: 0.32 }, false);
  put('plantSmall', { x: 17.2, y: 0.94, z: 1.6, height: 0.3 }, false);
  put('plantSmall', { x: -3.4, y: 1.04, z: -2.5, height: 0.28 }, false);
  put('plantBig', { x: 16.0, y: 2.6, z: -1.05, height: 0.55 }, false); put('plantBig', { x: 21.4, y: 2.6, z: -1.05, height: 0.55 }, false);
  put('cabinet', { x: 12.3, z: -0.95, ry: Math.PI, width: 2.0 });
  for (const x of [16.9, 18.3, 19.7]) { const g = placeModel(ceilingGroup, models.globe, { x, z: 1.55, height: 1.15 }); if (g) g.position.y = CEIL - 1.15; }
  put('armchair', { x: 11.4, z: 8.2, ry: Math.PI * 0.85, width: 0.72 }); put('armchair', { x: 13.3, z: 8.2, ry: -Math.PI * 0.85, width: 0.72 });
  roundTable(b, M, 12.35, 8.15, 0.3, 0.5, M.oak);

  // ------------------------------------------------ light
  for (const [x, z, i] of [[0.5, 4.8, 5], [18.3, 1.4, 5], [-0.6, -6.2, 4], [11, -5.4, 4], [18, -5.4, 4], [15.8, 5.2, 5], [-9, 0, 4], [-9, -6, 3]]) {
    const l = new THREE.PointLight(0xfff1e0, i * 0.6, 11, 2); l.position.set(x, 2.7, z); root.add(l);
  }

  b.build(root);
  c.build(ceilingGroup, { shadows: false });
  return { group: root, ceilingGroup, ceilingMesh, colliders: b.colliders.concat(extraCols), setLevel };
}

// ------------------------------------------------ reusable pieces (local front = +z)
function taskChair(b, M, x, z, ry, seat = M.meshFab, back = M.meshFab, base = M.black) {
  b.push(x, 0, z, ry);
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5;
    b.box(0.04, 0.03, 0.32, base, Math.sin(a) * 0.16, 0.06, Math.cos(a) * 0.16, { ry: a });
    b.cyl(0.024, 0.024, 0.05, M.black, Math.sin(a) * 0.31, 0, Math.cos(a) * 0.31, 8);
  }
  b.cyl(0.024, 0.03, 0.34, M.chrome, 0, 0.07, 0, 10);
  b.box(0.28, 0.03, 0.28, M.black, 0, 0.39, 0);
  b.rbox(0.5, 0.08, 0.48, 0.035, seat, 0, 0.42, 0.02);
  b.rbox(0.46, 0.55, 0.05, 0.025, back, 0, 0.6, -0.26, { rx: -0.12 });
  b.box(0.05, 0.3, 0.03, M.black, 0, 0.42, -0.27);
  for (const s of [-1, 1]) { b.box(0.03, 0.2, 0.03, M.black, s * 0.23, 0.48, 0); b.rbox(0.06, 0.03, 0.24, 0.012, M.black, s * 0.23, 0.68, 0.02); }
  b.pop();
}
function barStool(b, M, x, z) {
  b.cyl(0.21, 0.21, 0.015, M.chrome, x, 0, z, 24); b.cyl(0.025, 0.025, 0.66, M.chrome, x, 0.015, z, 10);
  b.geo(new THREE.TorusGeometry(0.17, 0.012, 6, 24).rotateX(Math.PI / 2), M.chrome, x, 0.3, z);
  b.cyl(0.19, 0.17, 0.05, M.walnut, x, 0.67, z, 24);
}
function roundTable(b, M, x, z, r, h, mat) {
  b.solid(() => b.cyl(r, r, 0.035, mat, x, h - 0.035, z, 40));
  b.cyl(r * 0.85, r * 0.85, 0.02, mat, x, h - 0.05, z, 40);
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; b.box(0.035, h - 0.05, 0.035, M.black, x + Math.sin(a) * r * 0.62, 0, z + Math.cos(a) * r * 0.62); }
}
function toilet(b, M, x, z, ry) {
  b.push(x, 0, z, ry);
  b.solid(() => b.rbox(0.36, 0.4, 0.5, 0.12, M.porcelain, 0, 0, 0.08));
  b.rbox(0.38, 0.04, 0.5, 0.02, M.porcelain, 0, 0.4, 0.08);
  b.rbox(0.4, 0.36, 0.16, 0.03, M.porcelain, 0, 0.42, -0.22);
  b.pop();
}
