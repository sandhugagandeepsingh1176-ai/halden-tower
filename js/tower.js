// The tower, modelled on the reference drone video: three white slab blocks with
// blue glass grids, a curved sail crown, a ring helipad and a curved entrance pavilion.
import * as THREE from 'three';
import { Batch, canvasTex, rand, FLOOR_H, LOBBY_H, TOP_OFFICE, levelY } from './core.js';

// Plan (metres). Front faces +z.
export const MASS = {
  A: { x: [-25, -13], z: [-7, 7], top: 32 },   // left wing
  B: { x: [-13, -5], z: [-9, 9], top: 44 },    // service core
  C: { x: [-5, -1], z: [-9, 9], top: 44 },     // glass strip
  E: { x: [-1, 23], z: [-9, 9], top: TOP_OFFICE, recess: [8, 14], recessZ: 7.2 }, // main block
};
export const PLATE = { x: [-13, 23], z: [-9, 9] }; // one office floor = B + C + E

const PX = 160; // canvas pixels per metre

function facadeTextures() {
  const W = 256, H = 576, spand = 0.75 * PX, pier = 20;
  const glassGrad = g => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1c3b5a'); gr.addColorStop(0.6, '#13304b'); gr.addColorStop(1, '#0f263b'); return gr; };
  const streaks = (g, h) => { for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(170,205,230,${0.03 + rand() * 0.05})`; g.fillRect(rand() * W, 0, 12 + rand() * 50, h); } };
  const grid = canvasTex(W, H, g => {
    g.fillStyle = glassGrad(g); g.fillRect(0, 0, W, H); streaks(g, H - spand);
    const frame = () => { g.fillRect(0, 0, pier, H); g.fillRect(W - pier, 0, pier, H); g.fillRect(0, H - 2.45 * PX - 4, W, 8); g.fillRect(0, H - spand, W, spand); g.fillRect(0, 0, W, 8); };
    g.fillStyle = '#eeede8'; frame();
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(pier - 2, 0, 2, H - spand); g.fillRect(W - pier, 0, 2, H - spand);
  });
  const gridOrm = canvasTex(W, H, g => {
    g.fillStyle = 'rgb(255,18,150)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(255,150,0)'; g.fillRect(0, 0, pier, H); g.fillRect(W - pier, 0, pier, H); g.fillRect(0, H - 2.45 * PX - 4, W, 8); g.fillRect(0, H - spand, W, spand); g.fillRect(0, 0, W, 8);
  }, false);
  const win = [W / 2 - 0.3 * PX, H - 2.05 * PX, 0.6 * PX, 0.9 * PX];
  const core = canvasTex(W, H, g => {
    g.fillStyle = '#efede8'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 0, 2, H); g.fillRect(0, H - 3, W, 3);
    g.fillStyle = '#14304a'; g.fillRect(...win);
    g.fillStyle = '#d8dadb'; g.fillRect(win[0] - 4, win[1] - 4, win[2] + 8, 4); g.fillRect(win[0] - 4, win[1] + win[3], win[2] + 8, 6);
  });
  const coreOrm = canvasTex(W, H, g => { g.fillStyle = 'rgb(255,170,0)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgb(255,18,150)'; g.fillRect(...win); }, false);
  const strip = canvasTex(W, H, g => {
    g.fillStyle = glassGrad(g); g.fillRect(0, 0, W, H); streaks(g, H);
    g.fillStyle = '#e4e6e6'; g.fillRect(0, 0, 4, H); g.fillRect(0, H - 22, W, 22);
  });
  const stripOrm = canvasTex(W, H, g => { g.fillStyle = 'rgb(255,18,150)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgb(255,150,0)'; g.fillRect(0, 0, 4, H); g.fillRect(0, H - 22, W, 22); }, false);
  return { grid, gridOrm, core, coreOrm, strip, stripOrm };
}

export function buildTower(scene, env) {
  const T = facadeTextures();
  const fm = (map, orm, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, envMapIntensity: 1.1, ...extra });
    m.userData.tile = [1.6, FLOOR_H]; return m;
  };
  const MAT = {
    grid: fm(T.grid, T.gridOrm), core: fm(T.core, T.coreOrm), strip: fm(T.strip, T.stripOrm),
    white: new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.55 }),
    whiteRough: new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.35, metalness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x14314d, roughness: 0.04, metalness: 0.6, envMapIntensity: 1.2 }),
    rail: new THREE.MeshStandardMaterial({ color: 0x9fc4cf, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false }),
    lobby: new THREE.MeshStandardMaterial({ color: 0x9db7c4, roughness: 0.05, metalness: 0.4, emissive: 0xffdcae, emissiveIntensity: 0.28 }),
    pick: new THREE.MeshBasicMaterial({ visible: false }),
  };

  const floors = new Map(), picks = [];
  const tower = new THREE.Group(); scene.add(tower);

  // ---------- lobby / podium
  {
    const b = new Batch();
    b.box(50, 0.5, 22, MAT.whiteRough, -1, -0.5, 0);
    b.box(47, LOBBY_H - 0.3, 17, MAT.lobby, -1, 0, 0);
    b.box(50, 0.6, 24.5, MAT.white, -1, LOBBY_H - 0.6, 1.2); // canopy slab
    for (let x = -24; x <= 22; x += 4.6) b.box(0.6, LOBBY_H - 0.6, 0.6, MAT.white, x, 0, 9.4);
    // curved glass entrance pavilion (front-left, as in the video)
    b.geo(new THREE.CylinderGeometry(5.5, 5.5, 5.6, 48, 1, true, -Math.PI / 2, Math.PI), MAT.lobby, -19.5, 2.8, 9);
    b.cyl(6.6, 6.6, 0.55, MAT.white, -19.5, 5.6, 9, 48);
    b.cyl(6.2, 6.2, 0.12, MAT.steel, -19.5, 5.45, 9, 48);
    for (let a = 0; a < 7; a++) { const t = -Math.PI / 2 + (a / 6) * Math.PI; b.cyl(0.08, 0.08, 5.6, MAT.white, -19.5 + Math.sin(t) * 5.5, 0, 9 + Math.cos(t) * 5.5, 8); }
    b.build(tower);
  }

  // ---------- typical floors
  const finsE = { front: [-0.85, 2.4, 5.2, 7.85, 14.15, 17.0, 20.0, 22.85], back: [-0.85, 2.4, 5.2, 8.0, 11.0, 14.0, 17.0, 20.0, 22.85], side: [-8.85, -5.4, -1.8, 1.8, 5.4, 8.85] };
  const finsA = { front: [-24.85, -21.8, -18.9, -16.0, -13.15], side: [-6.85, -3.4, 0, 3.4, 6.85] };
  for (let n = 1; n <= 44; n++) {
    const y = levelY(n), g = new THREE.Group(), b = new Batch();
    g.userData.level = n; tower.add(g); floors.set(n, g);
    const slice = (m, mat, x0, x1, z0, z1) => b.box(x1 - x0, FLOOR_H, z1 - z0, mat, (x0 + x1) / 2, y, (z0 + z1) / 2);
    const fin = (x, z, along) => b.box(along === 'x' ? 0.32 : 0.46, FLOOR_H, along === 'x' ? 0.46 : 0.32, MAT.white, x, y, z);
    if (n <= MASS.A.top) {
      slice('A', MAT.grid, -25, -13, -7, 7);
      b.box(12.4, 0.24, 14.4, MAT.white, -19, y - 0.04, 0);
      for (const x of finsA.front) { fin(x, 7.22, 'z'); fin(x, -7.22, 'z'); }
      for (const z of finsA.side) fin(-25.22, z, 'x');
    }
    slice('B', MAT.core, -13, -5, -9, 9);
    slice('C', MAT.strip, -5, -1, -9, 9);
    b.box(0.5, FLOOR_H, 0.5, MAT.white, -13, y, 9); b.box(0.5, FLOOR_H, 0.5, MAT.white, -5, y, 9);
    if (n <= MASS.E.top) {
      slice('E', MAT.grid, -1, 8, -9, 9); slice('E', MAT.grid, 14, 23, -9, 9); slice('E', MAT.grid, 8, 14, -9, 7.2);
      b.box(24.4, 0.24, 18.4, MAT.white, 11, y - 0.04, 0);
      b.box(6, 1.05, 0.03, MAT.rail, 11, y + 0.2, 8.95);
      b.box(6, 0.06, 0.09, MAT.white, 11, y + 1.25, 8.95);
      for (const x of finsE.front) fin(x, 9.22, 'z');
      for (const x of finsE.back) fin(x, -9.22, 'z');
      for (const z of finsE.side) fin(23.22, z, 'x');
      const p = new THREE.Mesh(new THREE.BoxGeometry(36.6, FLOOR_H, 18.8), MAT.pick);
      p.position.set(5, y + FLOOR_H / 2, 0); p.userData.level = n; g.add(p); picks.push(p);
    }
    b.build(g);
  }

  // ---------- crowns
  // left wing: louvred arch + lattice box
  {
    const g = floors.get(MASS.A.top), y0 = levelY(MASS.A.top + 1), b = new Batch();
    b.box(12.6, 0.5, 14.6, MAT.white, -19, y0 - 0.1, 0);
    for (const z of [-6.6, 6.6]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-25, y0, z), new THREE.Vector3(-25.2, y0 + 15, z), new THREE.Vector3(-19.2, y0 + 16, z));
      b.add(new THREE.TubeGeometry(curve, 40, 0.42, 10), MAT.white);
      b.box(0.8, 16, 0.8, MAT.white, -19.2, y0, z);
    }
    for (let k = 1; k < 12; k++) { const t = k / 12, p = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-25, y0, 0), new THREE.Vector3(-25.2, y0 + 15, 0), new THREE.Vector3(-19.2, y0 + 16, 0)).getPoint(t); b.box(0.22, 0.22, 13.2, MAT.white, p.x, p.y - 0.11, 0); }
    for (const [x, z] of [[-19, -6.6], [-13.4, -6.6], [-19, 6.6], [-13.4, 6.6]]) b.box(0.5, 8, 0.5, MAT.white, x, y0, z);
    b.box(6, 0.5, 13.7, MAT.white, -16.2, y0 + 7.5, 0);
    for (let x = -18.6; x < -13.6; x += 0.55) { b.box(0.12, 7.5, 0.12, MAT.white, x, y0, 6.6); b.box(0.12, 7.5, 0.12, MAT.white, x, y0, -6.6); }
    b.build(g);
  }
  // core + glass strip: curved sail
  {
    const g = floors.get(44), y0 = levelY(45), b = new Batch();
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(12, 0); sail.lineTo(12, 23); sail.quadraticCurveTo(2.5, 22, 0, 5); sail.lineTo(0, 0);
    const sg = new THREE.ExtrudeGeometry(sail, { depth: 15, bevelEnabled: false, curveSegments: 32 });
    b.geo(sg, MAT.white, -13, y0, -7.5);
    const inner = new THREE.Shape(); inner.moveTo(1.3, 1.4); inner.lineTo(10.7, 1.4); inner.lineTo(10.7, 20.6); inner.quadraticCurveTo(3.4, 19.8, 1.3, 5.9); inner.lineTo(1.3, 1.4);
    const glass2 = MAT.glass.clone(); glass2.side = THREE.DoubleSide;
    for (const z of [7.52, -7.52]) {
      b.geo(new THREE.ShapeGeometry(inner, 32), glass2, -13, y0, z);
      for (const x of [3.6, 6.2, 8.6]) b.box(0.18, 22, 0.18, MAT.white, -13 + x, y0 + 1.4, z > 0 ? 7.6 : -7.6);
    }
    b.box(8.4, 0.4, 18.4, MAT.white, -9, y0 - 0.2, 0); b.box(4.4, 0.4, 18.4, MAT.white, -3, y0 - 0.2, 0);
    b.cyl(0.12, 0.18, 9, MAT.steel, -1.6, y0 + 23, 0, 8);
    b.build(g);
  }
  // main block: louvred screen + ring helipad on an X frame
  {
    const g = floors.get(MASS.E.top), y0 = levelY(MASS.E.top + 1), b = new Batch();
    b.box(24.4, 0.45, 18.4, MAT.white, 11, y0 - 0.1, 0);
    for (const [x, z] of [[13, -8], [13, 8], [22.6, -8], [22.6, 8]]) b.box(0.6, 6.6, 0.6, MAT.white, x, y0, z);
    for (let h = 0.6; h < 6.4; h += 0.42) {
      b.box(9.6, 0.12, 0.3, MAT.white, 17.8, y0 + h, 8); b.box(9.6, 0.12, 0.3, MAT.white, 17.8, y0 + h, -8);
      b.box(0.3, 0.12, 16, MAT.white, 22.6, y0 + h, 0); b.box(0.3, 0.12, 16, MAT.white, 13, y0 + h, 0);
    }
    b.box(10.2, 0.4, 16.6, MAT.white, 17.8, y0 + 6.6, 0);
    const hy = y0 + 11, hx = 4.5;
    for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) b.rod([hx + sx * 5.5, y0, sz * 5.5], [hx - sx * 1.2, hy, -sz * 1.2], 0.28, MAT.steel);
    b.cyl(1.2, 1.2, 1.2, MAT.steel, hx, hy - 0.6, 0, 16);
    b.cyl(8.6, 8.2, 0.8, MAT.white, hx, hy, 0, 64);
    b.cyl(7.6, 7.6, 0.02, MAT.whiteRough, hx, hy + 0.8, 0, 64);
    b.add(new THREE.TorusGeometry(8.5, 0.06, 6, 64).rotateX(Math.PI / 2).translate(hx, hy + 1.9, 0), MAT.steel);
    for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; b.cyl(0.04, 0.04, 1.1, MAT.steel, hx + Math.cos(t) * 8.5, hy + 0.8, Math.sin(t) * 8.5, 6); }
    b.build(g);
    const hTex = canvasTex(256, 256, (c, w) => { c.fillStyle = '#5a5f62'; c.fillRect(0, 0, w, w); c.strokeStyle = '#f2f2ee'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 100, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#f2f2ee'; c.font = 'bold 140px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', 128, 136); });
    const pad = new THREE.Mesh(new THREE.CircleGeometry(7.4, 48), new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.8 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(hx, hy + 0.83, 0); pad.receiveShadow = true; g.add(pad);
  }

  // ---------- selection highlight
  const hl = new THREE.Group();
  const hlBox = new THREE.Mesh(new THREE.BoxGeometry(36.8, FLOOR_H - 0.1, 19), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.16, depthWrite: false }));
  const hlEdge = new THREE.LineSegments(new THREE.EdgesGeometry(hlBox.geometry), new THREE.LineBasicMaterial({ color: 0xffd9a0 }));
  hl.add(hlBox, hlEdge); hl.position.x = 5; scene.add(hl);

  return { group: tower, floors, picks, highlight: hl };
}
