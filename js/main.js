import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FLOOR_H, TOP_OFFICE, EYE, levelY, clamp, lerp } from './core.js';
import { buildTower } from './tower.js';
import { buildCity } from './city.js';
import { buildOffice } from './office.js';

const V3 = THREE.Vector3;
const $ = s => document.querySelector(s);
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const sstep = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerpAngle = (a, b, t) => { const d = ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; return a + d * t; };

// A browser may still hold an older copy of index.html from a previous version of the site.
// If the page is missing parts this script needs, fetch a fresh copy once instead of breaking.
if (['#tip', '#fade', '#loadBar', '#rail', '#walkUI'].some(s => !$(s))) {
  const u = new URL(location.href);
  if (!u.searchParams.has('fresh')) { u.searchParams.set('fresh', Date.now()); location.replace(u); }
  throw new Error('outdated page');
}

// ---------------------------------------------------------------- loading screen
const bar = $('#loadBar'), loadText = $('#loadText');
let loadK = 0; // never let the bar move backwards
const setLoad = (k, msg) => { loadK = Math.max(loadK, k); bar.style.transform = `scaleX(${loadK})`; if (msg) loadText.textContent = msg; };
function fail(msg) {
  $('#loader').classList.add('error');
  loadText.textContent = msg;
}
addEventListener('error', e => { if (!started) fail(`The 3D view could not start: ${e.message}. Reload the page to try again.`); });
addEventListener('unhandledrejection', e => { if (!started) fail(`The 3D view could not start: ${e.reason?.message || e.reason}. Reload the page to try again.`); });
let started = false;

// ---------------------------------------------------------------- renderer
const stage = $('#stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
} catch {
  fail('This browser could not start WebGL, which the 3D tower needs. Try an up-to-date Chrome, Edge, Firefox or Safari.');
  throw new Error('no webgl');
}
const PR = Math.min(devicePixelRatio, LOW ? 1.5 : 2);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
stage.appendChild(renderer.domElement);
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'labels';
stage.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 12000);
camera.rotation.order = 'YXZ';
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.07; controls.enablePan = false; controls.autoRotateSpeed = 0.35;

const rt = new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: LOW ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 0.9; gtao.enabled = false;
gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
composer.addPass(gtao);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- assets
const manager = new THREE.LoadingManager();
manager.onProgress = (url, done, total) => setLoad(done / total * 0.85, `Loading ${Math.round(done / total * 85)}%`);
const texLoader = new THREE.TextureLoader(manager), gltfLoader = new GLTFLoader(manager), rgbe = new RGBELoader(manager);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const failed = [];
const loadTex = (url, srgb) => new Promise(res => texLoader.load(url, t => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso); if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t);
}, undefined, () => { failed.push(url); res(null); }));
const loadModel = url => gltfLoader.loadAsync(url).catch(() => { failed.push(url); return null; });

const TEX = ['smooth_concrete_floor', 'natural_walnut_veneer', 'white_oak_veneer', 'white_plaster_02', 'concrete_pavers', 'asphalt_02', 'leafy_grass'];
const MODELS = {
  sofa: 'assets/models/GlamVelvetSofa.glb', chair: 'assets/models/SheenChair.glb',
  armchair: 'assets/models/modern_arm_chair_01/modern_arm_chair_01.gltf', lounge: 'assets/models/mid_century_lounge_chair/mid_century_lounge_chair.gltf',
  plantBig: 'assets/models/potted_plant_02/potted_plant_02.gltf', plantSmall: 'assets/models/potted_plant_04/potted_plant_04.gltf',
  globe: 'assets/models/modern_ceiling_lamp_01/modern_ceiling_lamp_01.gltf', pillows: 'assets/models/throw_pillows_01/throw_pillows_01.gltf',
  cabinet: 'assets/models/modern_wooden_cabinet/modern_wooden_cabinet.gltf',
};

async function loadAll() {
  const tx = {};
  const jobs = [];
  for (const t of TEX) for (const [k, srgb] of [['diff', true], ['nor', false], ['rough', false]]) jobs.push(loadTex(`assets/tex/${t}_${k}.jpg`, srgb).then(v => { tx[`${t}_${k}`] = v; }));
  jobs.push(loadTex('assets/tex/fabric_pattern_07_nor.jpg', false).then(v => { tx.fabric_pattern_07_nor = v; }));
  const models = {};
  for (const [k, url] of Object.entries(MODELS)) jobs.push(loadModel(url).then(v => { models[k] = v; }));
  let sky = null;
  jobs.push(rgbe.loadAsync('assets/hdri/sky_2k.hdr').then(t => { sky = t; }).catch(() => failed.push('sky')));
  await Promise.all(jobs);
  return { tx, models, sky };
}

// Find the sun in the HDRI so the shadow-casting light matches the sky.
function sunFromHDR(tex) {
  const { data, width: w, height: h } = tex.image;
  const half = data instanceof Uint16Array, f = half ? THREE.DataUtils.fromHalfFloat : x => x;
  const ch = data.length / (w * h);
  let best = -1, bx = 0, by = 0, hz = [0, 0, 0], hn = 0;
  for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * ch, l = f(data[i]) + f(data[i + 1]) + f(data[i + 2]);
    if (l > best) { best = l; bx = x; by = y; }
  }
  for (let x = 0; x < w; x += 8) { const i = ((Math.floor(h / 2) - 6) * w + x) * ch; hz[0] += f(data[i]); hz[1] += f(data[i + 1]); hz[2] += f(data[i + 2]); hn++; }
  const u = (bx + 0.5) / w, v = 1 - (by + 0.5) / h, elev = (v - 0.5) * Math.PI, az = (u - 0.5) * 2 * Math.PI;
  const dir = new V3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).normalize();
  const horizon = new THREE.Color(hz[0] / hn, hz[1] / hn, hz[2] / hn);
  return { dir, horizon };
}

// ---------------------------------------------------------------- world
const roomEnv = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
let skyEnv = null;
let tower, office, sun, haze, hemi, sunDir = new V3(-0.5, 0.75, 0.6).normalize();
const SKY_ROT = -1.71; // turns the sky so the sun lights the front of the tower from the left
function setupSky(sky) {
  if (sky) {
    sky.mapping = THREE.EquirectangularReflectionMapping;
    const { dir, horizon } = sunFromHDR(sky);
    scene.background = sky; scene.environment = skyEnv = sky;
    scene.backgroundRotation.y = scene.environmentRotation.y = SKY_ROT;
    sunDir = dir.applyEuler(new THREE.Euler(0, SKY_ROT, 0)); // three.js samples the sky with the inverse rotation
    const fogColor = horizon.multiplyScalar(0.85);
    const m = Math.max(fogColor.r, fogColor.g, fogColor.b); if (m > 1) fogColor.multiplyScalar(1 / m);
    scene.fog = new THREE.FogExp2(fogColor, 0.00042);
    // soft haze band where the ground meets the sky, so there's no hard horizon line
    haze = new THREE.Mesh(new THREE.CylinderGeometry(5500, 5500, 1400, 64, 1, true), new THREE.ShaderMaterial({
      uniforms: { color: { value: fogColor } }, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; varying float vY; void main(){ gl_FragColor = vec4(color, 1.0 - smoothstep(-150.0, 520.0, vY)); }',
    }));
    haze.renderOrder = -1; haze.frustumCulled = false; scene.add(haze);
  } else {
    scene.background = new THREE.Color(0x9fc3e0); scene.environment = roomEnv; scene.fog = new THREE.FogExp2(0xc5d6df, 0.0005);
  }
  hemi = new THREE.HemisphereLight(0xdfeaf2, 0x8a8170, 0.35); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff4e6, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LOW ? 2048 : 4096, LOW ? 2048 : 4096);
  sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
}
function sunFocus(target, r) {
  sun.target.position.copy(target);
  sun.position.copy(target).addScaledVector(sunDir, 400);
  const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 50; c.far = 900; c.updateProjectionMatrix();
}

// ---------------------------------------------------------------- data
const STATUS = { 5: 'Leased', 6: 'Leased', 12: 'Under offer', 18: 'Leased', 19: 'Leased', 27: 'Under offer', 33: 'Leased', 40: 'Under offer' };
const floors = [];
for (let n = 1; n <= TOP_OFFICE; n++) floors.push({
  level: n, y: levelY(n), num: String(n).padStart(2, '0'), title: `Level ${n}`,
  meta: `Full-floor office, about 500 m² fitted, 3.3 m ceilings, ${n > 28 ? 'skyline' : 'city'} views and a private balcony`,
  status: STATUS[n] || 'Available',
});
const P = name => `assets/photos/${name}.jpg`;
const STOPS = [
  { name: 'Lift lobby', c: [-9, 0], at: [-11.2, 0], look: [-5, 0.3], img: P('reception'), text: 'Two lifts open into a stone-floored lobby. Glass doors lead straight into the office.' },
  { name: 'Reception', c: [-2.6, -2.0], via: [[-6, 0]], at: [-3.8, 0.4], look: [-1.4, -2.6], img: P('reception'), text: 'A walnut reception desk faces the entrance, with the meeting room just behind it.' },
  { name: 'Lounge', c: [0.2, 5.2], via: [[-3.2, 0.3], [1.4, 0.4]], at: [2.4, 2.1], look: [-1.2, 5.6], img: P('lounge'), text: 'Sofas and armchairs on a wool rug under a walnut timber pergola, by the south windows.' },
  { name: 'Long work table', c: [15.8, 5.2], at: [8.4, 3.2], look: [21, 5.6], img: P('worktable'), text: 'A 12 m communal table with leather task chairs runs along the glazing.' },
  { name: 'Pantry and café', c: [18.3, 0.8], at: [13.6, 3.0], look: [18.6, 0.2], img: P('pantry'), text: 'Full-height walnut storage, a coffee station and an island with seating for six under glass globe pendants.' },
  { name: 'Balcony', c: [11, 8.1], via: [[8.4, 3.4], [7.9, 6.75], [9.1, 6.75]], at: [9.1, 8.2], look: [12, 30], img: P('view2'), text: 'Every floor has a recessed balcony on the front of the tower, reached through a glass door.' },
  { name: 'Open workspace', c: [15, -5.35], via: [[9.1, 6.75], [7.9, 6.75], [7.9, -0.6]], at: [8.1, -5.35], look: [21, -5.35], img: P('lounge2'), text: 'Thirty-two desks in benching rows with screens, monitors and task chairs, lit by linear LED pendants.' },
  { name: 'Meeting room', c: [-0.6, -6.2], via: [[7.9, -1.0], [3.0, -2.6]], at: [3.0, -4.4], look: [-1.2, -6.3], img: P('meeting'), text: 'A glass-walled room for ten with a walnut table and a wall-mounted screen.' },
  { name: 'Washrooms', c: [-9, -6], via: [[3.0, -2.6], [1.0, -0.9], [-4, -0.5], [-6, -0.5], [-7, -2.2]], at: [-7, -4.1], look: [-6.2, -7.5], img: P('washroom2'), text: 'Separate washrooms in the core, with stone vanities, full-height cubicles and tiled walls.' },
  { name: 'City view', c: [21.5, 4], via: [[-7, -2.2], [-6, -0.5], [-4, -0.5], [7.9, -0.5], [13.6, 3.0]], at: [22.2, 3.3], look: [40, 4], img: P('view2'), text: 'Floor-to-ceiling glass on three sides looks out over the city.' },
];

// ---------------------------------------------------------------- state
let mode = 'tower', busy = false, active = 30, focusLevel = 30, current = null, si = -1, idleT = 0;
const look = { yaw: 0, pitch: 0 }, keys = {};
const TOWER_R = 235, TOWER_P = 1.42, TOWER_X = 2;
// keep the drone high enough that nearby blocks never hide the tower base
const towerFocusY = n => Math.max(levelY(n) + 1.8, 48);
const fovFor = base => camera.aspect < 0.8 ? base * 1.45 : base;
const walkFov = () => camera.aspect < 0.8 ? 84 : 70; // wider than 84° on a tall phone screen looks fish-eyed
const towerPos = (y, az) => new V3(TOWER_X + TOWER_R * Math.sin(TOWER_P) * Math.sin(az), y + TOWER_R * Math.cos(TOWER_P), TOWER_R * Math.sin(TOWER_P) * Math.cos(az));
const dollPose = f => {
  const t = new V3(5, f.y, 0), az = 0.45, k = camera.aspect < 0.8 ? 1.5 : 1;
  return { pos: new V3(t.x + 31 * k * Math.sin(az), f.y + 34 * k, 31 * k * Math.cos(az)), target: t };
};
let viewShift = 0, viewShiftY = 0;

// ---------------------------------------------------------------- tweening
const tweens = new Set();
const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const tween = (ms, fn) => new Promise(res => tweens.add({ t0: performance.now(), ms: REDUCE ? 1 : ms, fn, res }));
function flyTo(pos, target, fov, ms = 1500) {
  const p0 = camera.position.clone(), d = new V3(); camera.getWorldDirection(d);
  const t0 = p0.clone().addScaledVector(d, p0.distanceTo(target)), tt = new V3(), f0 = camera.fov;
  return tween(ms, k => {
    camera.position.lerpVectors(p0, pos, k); tt.lerpVectors(t0, target, k); camera.lookAt(tt);
    camera.fov = lerp(f0, fov, k); camera.updateProjectionMatrix();
  }).then(() => controls.target.copy(target));
}

// ---------------------------------------------------------------- modes
function orbitTower(target) {
  controls.target.copy(target); controls.minPolarAngle = 0.95; controls.maxPolarAngle = 1.52;
  controls.minDistance = 0; controls.maxDistance = Infinity; // the floor view sets tighter limits
  controls.enableZoom = false; controls.enabled = true; controls.update();
}
function orbitFloor(target) {
  controls.target.copy(target); controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.2;
  controls.minDistance = 14; controls.maxDistance = 75; controls.enableZoom = true; controls.autoRotate = false; controls.enabled = true; controls.update();
}
function setMode(m) {
  mode = m; document.body.dataset.mode = m;
  $('#towerUI').hidden = m !== 'tower'; $('#floorUI').hidden = m !== 'floor';
  $('#walkUI').hidden = m !== 'walk'; $('#roamUI').hidden = m !== 'roam'; $('#crosshair').hidden = m !== 'roam';
  labelRenderer.domElement.style.display = m === 'floor' ? '' : 'none';
  for (const k in keys) keys[k] = false;
  tip.hidden = true;
  const inside = m === 'walk' || m === 'roam';
  if (office) { office.ceilingGroup.visible = inside; office.ceilingMesh.castShadow = inside; }
  gtao.enabled = !LOW && inside; // contact shadows only at eye level; from above they add noise
  // the sky image includes the sun and knows nothing about ceilings, so indoors use soft room light instead
  scene.environment = inside || !skyEnv ? roomEnv : skyEnv;
  scene.environmentIntensity = inside ? 0.5 : m === 'floor' ? 0.7 : 1;
  if (hemi) hemi.intensity = inside ? 0.25 : 0.35;
  renderer.toneMappingExposure = inside ? 0.85 : 0.92;
  controls.autoRotate = false; idleT = 0;
  renderer.domElement.style.cursor = inside ? 'grab' : '';
}

// tower UI
const rail = $('#rail');
rail.innerHTML = floors.slice().reverse().map(f => `<li><button data-level="${f.level}" aria-label="${f.title}, ${f.status}" class="s-${f.status.toLowerCase().replace(' ', '-')}">${f.level}</button></li>`).join('');
rail.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || mode !== 'tower') return;
  const lv = +b.dataset.level;
  if (lv === active && lv === focusLevel) openFloor(lv); else setActive(lv);
});
function setActive(level) {
  active = level; focusLevel = level;
  const f = floors[level - 1];
  $('#bignum').textContent = f.num; $('#floorTitle').textContent = `${f.title} office`; $('#floorMeta').textContent = f.meta;
  const st = $('#floorStatus'); st.textContent = f.status; st.dataset.s = f.status.toLowerCase().replace(' ', '-');
  $('#openFloor').textContent = `Open level ${level}`;
  tower.highlight.position.y = f.y + FLOOR_H / 2;
  rail.querySelectorAll('button').forEach(b => {
    const on = +b.dataset.level === level; b.setAttribute('aria-current', on);
    // scroll only the floor list (scrollIntoView can nudge the whole page)
    if (on) rail.scrollTo({ top: b.parentElement.offsetTop - rail.clientHeight / 2 + b.offsetHeight / 2, behavior: started && !REDUCE ? 'smooth' : 'auto' });
  });
}
const tip = $('#tip');
function showHover(lv, e) {
  if (!tower) return;
  tower.highlight.position.y = floors[(lv || active) - 1].y + FLOOR_H / 2;
  cvs.style.cursor = lv ? 'pointer' : (mode === 'tower' ? 'grab' : '');
  if (!lv || !e) { tip.hidden = true; return; }
  tip.innerHTML = `<b>Level ${lv}</b>${floors[lv - 1].status}, click to open`;
  tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 16, innerWidth - 190) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
}
const step = d => setActive(clamp(active + d, 1, TOP_OFFICE));
$('#openFloor').onclick = () => openFloor(active);

const upper = level => [...tower.floors.values()].filter(g => g.userData.level >= level);
async function openFloor(level) {
  if (busy || mode !== 'tower') return;
  busy = true; controls.enabled = false; controls.autoRotate = false;
  const f = floors[level - 1]; current = f; setActive(level); si = -1;
  office.group.position.y = f.y; office.setLevel(level); scene.add(office.group);
  buildLabels(f); fillFloorUI(f); setMode('floor');
  labelRenderer.domElement.style.display = 'none'; tower.highlight.visible = false;
  sunFocus(new V3(5, f.y, 0), 30);
  const ups = upper(level), p = dollPose(f);
  await Promise.all([flyTo(p.pos, p.target, fovFor(45), 1900), tween(1600, k => ups.forEach(g => { g.position.y = k * (260 + (g.userData.level - level) * 2); }))]);
  ups.forEach(g => { g.visible = false; });
  orbitFloor(p.target); labelRenderer.domElement.style.display = ''; busy = false;
  $('#startWalk').focus({ preventScroll: true });
}
async function backToTower() {
  if (busy) return;
  busy = true; controls.enabled = false; setMode('tower'); labelGroup.clear();
  const ups = upper(current.level); ups.forEach(g => { g.visible = true; });
  focusLevel = active;
  const y = towerFocusY(active), az = Math.atan2(camera.position.x - TOWER_X, camera.position.z);
  sunFocus(new V3(0, 90, 0), 140);
  await Promise.all([flyTo(towerPos(y, az), new V3(TOWER_X, y, 0), fovFor(40), 1800), tween(1500, k => ups.forEach(g => { g.position.y = (1 - k) * (260 + (g.userData.level - current.level) * 2); }))]);
  scene.remove(office.group); current = null; tower.highlight.visible = true;
  orbitTower(new V3(TOWER_X, y, 0)); busy = false;
  $('#openFloor').focus({ preventScroll: true });
}

// floor UI
const labelGroup = new THREE.Group(); scene.add(labelGroup);
function buildLabels(f) {
  labelGroup.clear();
  STOPS.forEach((s, i) => {
    const b = document.createElement('button'); b.className = 'room-label'; b.textContent = s.name;
    b.onclick = () => { if (mode === 'floor') goStop(i); };
    const o = new CSS2DObject(b); o.position.set(s.c[0], f.y + 3.6, s.c[1]); labelGroup.add(o);
  });
}
function fillFloorUI(f) {
  $('#fTitle').textContent = `${f.title} office`; $('#fMeta').textContent = f.meta;
  const st = $('#fStatus'); st.textContent = f.status; st.dataset.s = f.status.toLowerCase().replace(' ', '-');
  $('#roomList').innerHTML = STOPS.map((s, i) => `<li><button data-stop="${i}">${s.name}<span>${i + 1}</span></button></li>`).join('');
}
$('#roomList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goStop(+b.dataset.stop); });
$('#backTower').onclick = backToTower;
$('#startWalk').onclick = () => goStop(0);
$('#freeWalk').onclick = async () => { if (busy) return; await goStop(0); setMode('roam'); };

// ---------------------------------------------------------------- walkthrough
const applyLook = () => camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
function showStop(i) {
  const s = STOPS[i], ph = $('#wPhoto');
  $('#wStep').textContent = `Stop ${i + 1} of ${STOPS.length}`;
  $('#wTitle').textContent = s.name; $('#wText').textContent = s.text;
  ph.classList.remove('in'); ph.onload = () => ph.classList.add('in'); ph.onerror = () => ph.classList.remove('in');
  ph.src = s.img; ph.alt = `Reference photo: ${s.name.toLowerCase()}`;
  $('#wPrev').disabled = i === 0;
  $('#wNext').textContent = i === STOPS.length - 1 ? 'Back to the floor plan' : 'Next stop';
}
const fadeEl = $('#fade');
const fade = (to, ms) => { const from = +fadeEl.style.opacity || 0; return tween(ms, k => { fadeEl.style.opacity = lerp(from, to, k); }); };

async function goStop(i) {
  if (busy || !current) return;
  busy = true; controls.enabled = false; controls.autoRotate = false;
  const prevMode = mode;
  const s = STOPS[i], y = current.y + EYE, dest = new V3(s.at[0], y, s.at[1]), p0 = camera.position.clone();
  const lx = s.look[0] - dest.x, lz = s.look[1] - dest.z;
  const ty = Math.atan2(-lx, -lz), tp = Math.atan2(-0.25, Math.hypot(lx, lz));
  const adjacent = prevMode === 'walk' && Math.abs(i - si) === 1;
  if (!adjacent) {
    // Entering or jumping: glide over the room, blink, and appear at eye level.
    // The camera never passes through walls or the ceiling.
    labelRenderer.domElement.style.display = 'none';
    if (prevMode === 'floor') {
      const back = new V3(-lx, 0, -lz).normalize();
      await flyTo(dest.clone().addScaledVector(back, 5).add(new V3(0, 7, 0)), dest.clone().setY(current.y), fovFor(55), 1100);
    }
    await fade(1, 260);
    setMode('walk'); showStop(i);
    camera.position.copy(dest); look.yaw = ty; look.pitch = tp; applyLook();
    camera.fov = walkFov(); camera.updateProjectionMatrix();
    await fade(0, 380);
    si = i; busy = false;
    return;
  }
  setMode('walk');
  const via = i > si ? (s.via || []) : [...(STOPS[si].via || [])].reverse();
  const pts = [p0, ...via.map(([x, z]) => new V3(x, y, z)), dest];
  const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
  const follow = pts.length > 2;
  const y0 = look.yaw, pi0 = look.pitch, f0 = camera.fov;
  showStop(i);
  const ms = clamp(curve.getLength() / 2.2 * 1000, 1200, 7000);
  await tween(ms, k => {
    camera.position.copy(curve.getPointAt(k));
    if (follow) {
      const t = curve.getTangentAt(k), hy = Math.atan2(-t.x, -t.z);
      look.yaw = lerpAngle(lerpAngle(y0, hy, sstep(0, 0.25, k)), ty, sstep(0.65, 1, k));
      look.pitch = lerp(lerp(pi0, 0, sstep(0, 0.3, k)), tp, sstep(0.65, 1, k));
    } else {
      look.yaw = lerpAngle(y0, ty, sstep(0.1, 0.9, k)); look.pitch = lerp(pi0, tp, sstep(0.1, 0.9, k));
    }
    applyLook();
    camera.fov = lerp(f0, walkFov(), Math.min(1, k * 1.5)); camera.updateProjectionMatrix();
  });
  si = i; busy = false;
}
async function exitToFloor() {
  if (busy || !current) return;
  busy = true;
  await fade(1, 260);
  setMode('floor'); labelRenderer.domElement.style.display = 'none';
  const d = new V3(); camera.getWorldDirection(d); d.y = 0; if (d.lengthSq() < 1e-6) d.set(0, 0, -1); d.normalize();
  const here = camera.position.clone();
  camera.position.copy(here).addScaledVector(d, -5).add(new V3(0, 7, 0)); camera.lookAt(here.setY(current.y));
  camera.fov = fovFor(55); camera.updateProjectionMatrix();
  const p = dollPose(current);
  await Promise.all([fade(0, 420), flyTo(p.pos, p.target, fovFor(45), 1500)]);
  orbitFloor(p.target); labelRenderer.domElement.style.display = ''; busy = false;
}
const next = () => si < STOPS.length - 1 ? goStop(si + 1) : exitToFloor();
const prev = () => si > 0 && goStop(si - 1);
$('#wNext').onclick = next; $('#wPrev').onclick = prev; $('#wExit').onclick = exitToFloor;
$('#wFree').onclick = () => { if (!busy) setMode('roam'); };
$('#rExit').onclick = exitToFloor;

// free walking with collision
const R = 0.24;
const hits = (x, z) => office.colliders.some(c => x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R);
const OUT = { minX: -13, maxX: 23, minZ: -9, maxZ: 9 };
function roamStep(dt) {
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const r = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (!f && !r) return;
  const sp = (keys.shift ? 4 : 2.2) * dt, s = Math.sin(look.yaw), c = Math.cos(look.yaw);
  const dx = (-s * f + c * r) * sp, dz = (-c * f - s * r) * sp, p = camera.position;
  const inside = (x, z) => x > OUT.minX && x < OUT.maxX && z > OUT.minZ && z < OUT.maxZ;
  if (!hits(p.x + dx, p.z) && inside(p.x + dx, p.z)) p.x += dx;
  if (!hits(p.x, p.z + dz) && inside(p.x, p.z + dz)) p.z += dz;
}

// ---------------------------------------------------------------- input
const cvs = renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null, drag = null, swipeY = null;
function pick(e) {
  const r = cvs.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(tower.picks, false)[0];
  return h ? h.object.userData.level : null;
}
const wake = () => { idleT = 0; controls.autoRotate = false; };
cvs.addEventListener('pointerdown', e => {
  wake(); down = { x: e.clientX, y: e.clientY };
  if (mode === 'walk' || mode === 'roam') { drag = { x: e.clientX, y: e.clientY }; cvs.style.cursor = 'grabbing'; }
  if (mode === 'tower' && e.pointerType !== 'mouse') swipeY = e.clientY;
});
cvs.addEventListener('pointermove', e => {
  if (drag && !(mode === 'walk' && busy)) {
    look.yaw -= (e.clientX - drag.x) * 0.0045;
    look.pitch = clamp(look.pitch - (e.clientY - drag.y) * 0.0045, -1.2, 1.2);
    drag = { x: e.clientX, y: e.clientY }; applyLook();
  }
  if (mode !== 'tower' || busy) return;
  if (swipeY !== null && Math.abs(e.clientY - swipeY) > 40) { step(e.clientY < swipeY ? -1 : 1); swipeY = e.clientY; }
  if (e.pointerType === 'mouse') { wake(); showHover(e.buttons ? null : pick(e), e); }
});
cvs.addEventListener('pointerleave', () => showHover(null));
addEventListener('pointerup', e => {
  const moved = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
  if (e.target === cvs && down && !moved && mode === 'tower' && !busy) { const lv = pick(e); if (lv) openFloor(lv); }
  if (drag) cvs.style.cursor = 'grab';
  down = drag = swipeY = null;
});
let wheelAcc = 0, wheelT = 0;
addEventListener('wheel', e => {
  if (mode !== 'tower' || busy || !started) return;
  if (e.target.closest && e.target.closest('.rail')) return; // let the floor list scroll
  e.preventDefault(); wake(); wheelAcc += e.deltaY;
  const now = performance.now();
  if (Math.abs(wheelAcc) > 40 && now - wheelT > 120) { step(wheelAcc > 0 ? -1 : 1); wheelAcc = 0; wheelT = now; }
}, { passive: false });
addEventListener('keydown', e => {
  if (!started || e.target.closest?.('dialog')) return;
  const k = e.key; wake();
  if (mode === 'roam') {
    keys[k.toLowerCase()] = true;
    if (k === 'Escape') exitToFloor();
    if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
    return;
  }
  if (mode === 'tower') {
    if (k === 'ArrowUp') { step(1); e.preventDefault(); }
    else if (k === 'ArrowDown') { step(-1); e.preventDefault(); }
    else if (k === 'Enter' && e.target === document.body) openFloor(active);
  } else if (mode === 'floor' && k === 'Escape') backToTower();
  else if (mode === 'walk') {
    if (k === 'ArrowRight') next(); else if (k === 'ArrowLeft') prev(); else if (k === 'Escape') exitToFloor();
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  if (!busy) camera.fov = mode === 'tower' ? fovFor(40) : mode === 'floor' ? fovFor(45) : walkFov(); // e.g. phone rotated
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); gtao.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
});
$('#creditsBtn').onclick = () => $('#credits').showModal();
$('#creditsClose').onclick = () => $('#credits').close();

// ---------------------------------------------------------------- start
(async () => {
  const { tx, models, sky } = await loadAll();
  setLoad(0.88, 'Building the tower, 88%');
  await new Promise(r => setTimeout(r, 30));
  setupSky(sky);
  buildCity(scene, tx, maxAniso);
  tower = buildTower(scene);
  setLoad(0.93, 'Fitting out the office, 93%');
  await new Promise(r => setTimeout(r, 30));
  office = buildOffice(tx, models);
  office.ceilingGroup.visible = false;
  // glass must not cast contact shadows (it caused dark halos along the windows)
  const seeThrough = []; office.group.traverse(o => { if (o.isMesh && [].concat(o.material).some(m => m.transparent)) seeThrough.push(o); });
  const gtaoRender = gtao.render.bind(gtao);
  gtao.render = (...a) => { for (const o of seeThrough) o.visible = false; gtaoRender(...a); for (const o of seeThrough) o.visible = true; };
  sunFocus(new V3(0, 90, 0), 140);

  setActive(active);
  camera.fov = fovFor(40); camera.updateProjectionMatrix();
  camera.position.copy(towerPos(20, 0.22));  orbitTower(new V3(TOWER_X, 20, 0));

  // compile every shader (including the office) before showing anything
  setLoad(0.96, 'Preparing materials, 96%');
  office.group.position.y = -500; office.ceilingGroup.visible = true; scene.add(office.group);
  try { await renderer.compileAsync(scene, camera); } catch { /* falls back to compiling on first draw */ }
  gtao.enabled = true; composer.render(0);
  scene.environment = roomEnv; // indoor lighting uses different shaders: compile those now too
  try { await renderer.compileAsync(scene, camera); } catch { /* compiled on first use */ }
  composer.render(0); gtao.enabled = false;
  scene.environment = skyEnv || roomEnv;
  scene.remove(office.group); office.ceilingGroup.visible = false;
  composer.render(0);
  setLoad(1, failed.length ? `Ready (${failed.length} optional files could not load)` : 'Ready');
  if (failed.length) console.warn('Assets that failed to load:', failed);
  started = true;
  document.body.classList.add('ready');
  setTimeout(() => $('#loader').remove(), 900);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), now = performance.now();
    for (const tw of [...tweens]) {
      const k = Math.min(1, (now - tw.t0) / tw.ms);
      tw.fn(ease(k));
      if (k >= 1) { tweens.delete(tw); tw.res(); }
    }
    if (mode === 'tower' && !busy) {
      const dy = (towerFocusY(focusLevel) - controls.target.y) * Math.min(1, dt * 2.5);
      controls.target.y += dy; camera.position.y += dy;
      idleT += dt;
      if (idleT > 6 && !REDUCE && !controls.autoRotate) { controls.autoRotate = true; showHover(null); } // slow drone drift when idle
    }
    if (mode === 'roam') roamStep(dt);
    if (haze) haze.position.set(camera.position.x, 0, camera.position.z);
    const want = innerWidth <= 760 ? 0 : mode === 'tower' ? 0.13 : mode === 'floor' ? 0.1 : 0;
    const wantY = innerWidth > 760 ? 0 : mode === 'floor' ? 0.2 : mode === 'walk' ? 0.17 : 0; // keep the view above the bottom sheet
    viewShift += (want - viewShift) * Math.min(1, dt * 4); viewShiftY += (wantY - viewShiftY) * Math.min(1, dt * 4);
    if (Math.abs(viewShift) + Math.abs(viewShiftY) > 0.0005) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * viewShift, innerHeight * viewShiftY, innerWidth, innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
    if (controls.enabled) controls.update(dt);
    composer.render(dt);
    labelRenderer.render(scene, camera);
  });
})();
