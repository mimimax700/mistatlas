// 雾岛解压玩具 · 真 3D 版（Three.js r160）
// 原创素材：立体果冻/黏土质感玩具，弹簧物理形变，射线点按。
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

class Spring {
  constructor(v, k = 110, d = 8) { this.v = v; this.vel = 0; this.t = v; this.k = k; this.d = d; }
  step(dt) { const f = (this.t - this.v) * this.k - this.vel * this.d; this.vel += f * dt; this.v += this.vel * dt; }
  kick(x) { this.vel += x; }
}

export const LEVELS = [
  { name: '花瓣泡泡', short: '花瓣', next: '粉红果冻' },
  { name: '粉红果冻', short: '果冻', next: '彩虹风车' },
  { name: '彩虹风车', short: '风车', next: '戳戳云朵' },
  { name: '戳戳云朵', short: '云朵', next: '摇摇布丁' },
  { name: '摇摇布丁', short: '布丁', next: '星星拉伸' },
  { name: '星星拉伸', short: '星星', next: '全部解锁' },
];

function store(key, val) { try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; } }

// ---------- 材质 ----------
function jelly(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: opts.rough ?? 0.16, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.22,
    sheen: 0.5, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0,
    envMapIntensity: 0.5,
  });
}
function blob(rx, ry, rz, mat, seg = 40) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(20, seg * 0.7 | 0)), mat);
  m.scale.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- 脸 ----------
function makeFace(s = 1) {
  const g = new THREE.Group();
  const eyeMat = jelly(0x3d2418, { rough: 0.08 });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = blob(0.075 * s, 0.115 * s, 0.06 * s, eyeMat, 24);
    eye.position.set(sx * 0.3 * s, 0.05 * s, 0);
    const hi = blob(0.028 * s, 0.04 * s, 0.02 * s, new THREE.MeshBasicMaterial({ color: 0xffffff }), 16);
    hi.position.set(sx * 0.3 * s - 0.025 * s, 0.1 * s, 0.055 * s); hi.castShadow = false;
    const blush = blob(0.17 * s, 0.1 * s, 0.03 * s,
      new THREE.MeshPhysicalMaterial({ color: 0xff8fa8, roughness: 0.6, transparent: true, opacity: 0.55 }), 24);
    blush.position.set(sx * 0.55 * s, -0.14 * s, -0.01 * s); blush.castShadow = false;
    g.add(eye, hi, blush); eyes.push(eye, hi);
  }
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.14 * s, 0.032 * s, 12, 32, Math.PI * 0.85),
    jelly(0x6b3a26, { rough: 0.3 }));
  mouth.rotation.z = Math.PI * 1.075; mouth.position.set(0, -0.06 * s, 0.01 * s);
  g.add(mouth);
  g.userData = { eyes, mouth, baseEyeY: eyes.map(e => e.scale.y) };
  return g;
}
function setFace(face, blink, happy, squeeze) {
  const u = face.userData;
  const ey = squeeze ? 0.12 : (blink ? 0.1 : 1 + happy * 0.1);
  u.eyes.forEach((e, i) => { e.scale.y = u.baseEyeY[i] * ey; });
  u.mouth.scale.setScalar(1 + happy * 0.35 + (squeeze ? 0.2 : 0));
}

// ---------- 六个玩具 ----------
function buildFlower() {
  const g = new THREE.Group(); const petals = [];
  const petalGeo = new THREE.SphereGeometry(1, 44, 32);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0);
    holder.rotation.z = a - Math.PI / 2;
    const mat = jelly(new THREE.Color().setHSL(0.085 + (i % 2) * 0.014, 1.0, 0.5));
    const petal = new THREE.Mesh(petalGeo, mat);
    petal.scale.set(0.66, 0.92, 0.5); petal.castShadow = petal.receiveShadow = true;
    petal.userData.petal = i;
    // 凹陷内芯（按下去才显形）
    const dimple = blob(0.4, 0.58, 0.16, jelly(0xd96f14, { rough: 0.35 }), 32);
    dimple.position.z = 0.3; dimple.visible = false; dimple.castShadow = false;
    holder.add(petal, dimple); g.add(holder);
    petals.push({ holder, petal, dimple, mat, baseColor: mat.color.clone(), anim: new Spring(0, 300, 13) });
  }
  const center = blob(0.84, 0.78, 0.55, jelly(0xfff1d6, { rough: 0.28 }), 48);
  center.position.z = 0.34; g.add(center);
  const face = makeFace(1.15); face.position.set(0, 0.02, 0.86); g.add(face);
  g.userData = { petals, face, center };
  return g;
}

function latheDome(r, h, mat, flat = 0.12) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, ang = t * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.max(0.001, Math.pow(Math.cos(ang), 0.62) * r * (1 - flat * Math.sin(ang))), Math.sin(ang) * h));
  }
  pts.push(new THREE.Vector2(0.001, h));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function buildJelly() {
  const g = new THREE.Group();
  const body = latheDome(1.55, 1.95, jelly(0xff7fab, { transparent: true, opacity: 0.9, rough: 0.08 }));
  body.material.side = THREE.DoubleSide;
  const inner = latheDome(1.28, 1.6, jelly(0xffc2d9, { transparent: true, opacity: 0.55, rough: 0.2 }));
  inner.position.y = 0.06; inner.castShadow = false;
  g.add(body, inner);
  // 内部气泡
  const bubMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.5, clearcoat: 1 });
  [[-0.8, 0.55, 0.5, 0.16], [0.7, 0.9, 0.45, 0.12], [0.3, 0.35, 0.75, 0.1], [-0.4, 1.1, 0.4, 0.09], [0.95, 0.4, 0.3, 0.14], [-1.0, 0.95, 0.25, 0.1]]
    .forEach(b => { const m = blob(b[3], b[3], b[3], bubMat, 20); m.position.set(b[0], b[1], b[2]); m.castShadow = false; g.add(m); });
  // 奶油 + 樱桃
  const cream = new THREE.Group(); cream.position.y = 1.92;
  const creamMat = jelly(0xfff8ee, { rough: 0.35 });
  [[0, 0, 0, 0.52, 0.3], [-0.34, -0.05, 0.12, 0.34, 0.24], [0.36, -0.04, -0.08, 0.36, 0.25], [0.05, 0.24, 0, 0.36, 0.3], [-0.08, 0.48, 0.02, 0.24, 0.26]]
    .forEach(c => { const m = blob(c[3], c[4], c[3], creamMat, 32); m.position.set(c[0], c[1], c[2]); cream.add(m); });
  const cherry = blob(0.24, 0.23, 0.24, jelly(0xe0113c, { rough: 0.05 }), 36);
  cherry.position.set(0.02, 0.72, 0.05); cream.add(cherry);
  const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.02, 0.9, 0.05), new THREE.Vector3(0.14, 1.12, 0.05), new THREE.Vector3(0.34, 1.2, 0.02)]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 16, 0.035, 8), jelly(0x5b8c3e, { rough: 0.4 }));
  stem.castShadow = true; cream.add(stem);
  g.add(cream);
  const face = makeFace(1.25); face.position.set(0, 0.95, 1.38); g.add(face);
  g.position.y = -1.55;
  const wrap = new THREE.Group(); wrap.add(g);
  wrap.userData = { inner: g, face, body };
  return wrap;
}

function buildWindmill() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.6, 20), jelly(0xd9a066, { rough: 0.45 }));
  pole.position.y = -1.55; pole.castShadow = true; g.add(pole);
  const base = blob(0.55, 0.18, 0.55, jelly(0xbfe3a8, { rough: 0.5 }), 32);
  base.position.y = -2.82; g.add(base);
  const rotor = new THREE.Group(); rotor.position.set(0, 0.35, 0.15);
  const cols = [0xffb03a, 0xff7fab, 0x5ec8f2, 0x7ed37e, 0xb79cff, 0xff8a66];
  for (let i = 0; i < 6; i++) {
    const holder = new THREE.Group(); holder.rotation.z = i / 6 * TAU;
    const blade = blob(0.42, 0.95, 0.2, jelly(cols[i]), 36);
    blade.position.set(0.3, 1.05, 0); blade.rotation.z = -0.32;
    holder.add(blade); rotor.add(holder);
  }
  const hub = blob(0.52, 0.5, 0.42, jelly(0xfff1d6, { rough: 0.28 }), 40);
  hub.position.z = 0.22; rotor.add(hub);
  const face = makeFace(0.85); face.position.set(0, 0.02, 0.62); rotor.add(face);
  g.add(rotor);
  g.userData = { rotor, face };
  return g;
}

function buildCloud() {
  const g = new THREE.Group();
  const mat = jelly(0xe8f2fd, { rough: 0.42 });
  [[-1.05, -0.25, 0, 0.72], [-0.5, 0.32, 0.1, 0.92], [0.25, 0.5, 0, 1.0], [0.95, 0.05, 0.05, 0.8], [0.1, -0.42, 0.25, 0.85], [-0.75, -0.5, 0.2, 0.62]]
    .forEach(p => { const m = blob(p[3], p[3] * 0.82, p[3] * 0.78, mat, 40); m.position.set(p[0], p[1], p[2]); g.add(m); });
  const face = makeFace(1.1); face.position.set(0.05, 0.02, 1.0); g.add(face);
  const bubbles = [];
  const bubMat = new THREE.MeshPhysicalMaterial({ color: 0x6fc3f7, roughness: 0.03, transparent: true, opacity: 0.78, clearcoat: 1, envMapIntensity: 1.4 });
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + 0.4;
    const r = 0.3 + (i % 4) * 0.045;
    const b = blob(r, r, r, bubMat, 28);
    b.position.set(Math.cos(a) * (1.15 + (i % 3) * 0.42), Math.sin(a) * 0.95 + 0.25, 0.75);
    b.userData.bubble = i; b.castShadow = false;
    const hi = blob(r * 0.3, r * 0.18, r * 0.1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }), 14);
    hi.position.set(-r * 0.38, r * 0.42, r * 0.85); hi.castShadow = false; b.add(hi);
    g.add(b); bubbles.push({ mesh: b, alive: true, phase: i * 1.7, baseY: b.position.y, r });
  }
  g.userData = { face, bubbles };
  return g;
}

function buildPudding() {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.45, 0.18, 56), jelly(0xffffff, { rough: 0.12 }));
  plate.position.y = -1.62; plate.castShadow = plate.receiveShadow = true; g.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.09, 14, 56), jelly(0xffe9c9, { rough: 0.2 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = -1.55; rim.castShadow = true; g.add(rim);
  const bodyG = new THREE.Group(); bodyG.position.y = -1.53;
  const body = latheDome(1.42, 1.8, jelly(0xffcf6e, { rough: 0.14 }), 0.22);
  bodyG.add(body);
  const caramel = latheDome(1.3, 1.86, jelly(0xa85a18, { rough: 0.1 }), 0.3);
  caramel.scale.set(1, 0.34, 1); caramel.position.y = 1.18; bodyG.add(caramel);
  for (let i = 0; i < 9; i++) { // 焦糖滴落
    const a = i / 9 * TAU + 0.3, len = 0.22 + (i % 3) * 0.16;
    if (Math.sin(a) > 0.45) continue;
    const drip = blob(0.13, len, 0.13, caramel.material, 20);
    drip.position.set(Math.cos(a) * 1.24, 1.24 - len * 0.5, Math.sin(a) * 1.24);
    bodyG.add(drip);
  }
  const cherry = blob(0.22, 0.21, 0.22, jelly(0xe0113c, { rough: 0.05 }), 32);
  cherry.position.set(0, 1.98, 0); bodyG.add(cherry);
  const face = makeFace(1.2); face.position.set(0, 0.72, 1.3); bodyG.add(face);
  g.add(bodyG);
  g.userData = { bodyG, face };
  return g;
}

function buildStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.92 : 1.85, a = i / 10 * TAU + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.34, bevelSize: 0.3, bevelSegments: 6, curveSegments: 8 });
  geo.center();
  const star = new THREE.Mesh(geo, jelly(0xffbe1a, { rough: 0.15 }));
  star.castShadow = star.receiveShadow = true;
  const g = new THREE.Group(); g.add(star);
  const face = makeFace(1.15); face.position.set(0, -0.05, 0.72); g.add(face);
  g.userData = { face, star };
  return g;
}

const BUILDERS = [buildFlower, buildJelly, buildWindmill, buildCloud, buildPudding, buildStar];

// ---------- 主游戏 ----------
export function createGame(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // 奶油影棚背景（渐变贴图）
  {
    const c = document.createElement('canvas'); c.width = 16; c.height = 512;
    const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.55, '#f8ecd7'); gr.addColorStop(0.8, '#f1dfc2'); gr.addColorStop(1, '#e9d3ae');
    x.fillStyle = gr; x.fillRect(0, 0, 16, 512);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    // 环境反射（让果冻表面有真实高光）
    const ec = document.createElement('canvas'); ec.width = 256; ec.height = 128;
    const ex = ec.getContext('2d');
    const eg = ex.createLinearGradient(0, 0, 0, 128);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.45, '#ffeeda'); eg.addColorStop(0.62, '#f5d9ae'); eg.addColorStop(1, '#c9a06a');
    ex.fillStyle = eg; ex.fillRect(0, 0, 256, 128);
    ex.fillStyle = 'rgba(255,255,255,0.95)'; ex.beginPath(); ex.ellipse(70, 34, 34, 16, 0, 0, TAU); ex.fill();
    ex.fillStyle = 'rgba(255,255,255,0.55)'; ex.beginPath(); ex.ellipse(195, 46, 24, 12, 0, 0, TAU); ex.fill();
    const etex = new THREE.CanvasTexture(ec);
    etex.mapping = THREE.EquirectangularReflectionMapping; etex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(etex).texture;
  }

  const camera = new THREE.PerspectiveCamera(40, 0.5, 0.1, 60);
  camera.position.set(0, 0.55, 12);
  camera.lookAt(0, 0.1, 0);

  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xd8b98a, 0.75));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-3, 8.5, 7); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -5; key.shadow.camera.right = 5;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -5;
  key.shadow.radius = 14; key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2b8, 1.1); rim.position.set(5, 3, -4); scene.add(rim);
  const fill = new THREE.PointLight(0xffd9ec, 12, 30); fill.position.set(4, -1, 6); scene.add(fill);

  // 地面影子
  const ground = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.ShadowMaterial({ opacity: 0.13 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2.55; ground.receiveShadow = true;
  scene.add(ground);
  const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff3da, transparent: true, opacity: 0.35, depthWrite: false }));
  floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = -2.54; scene.add(floorGlow);

  // ---------- HUD（CanvasTexture 叠层，网页/抖音共用） ----------
  const DW = 720, DH = 1560;
  const hudCanvas = document.createElement('canvas'); hudCanvas.width = DW; hudCanvas.height = DH;
  const hud = hudCanvas.getContext('2d');
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace; hudTex.generateMipmaps = false; hudTex.minFilter = THREE.LinearFilter;
  const hudScene = new THREE.Scene();
  const hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5); hudCam.position.z = 1;
  hudScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false })));

  // ---------- 状态 ----------
  let mode = opts.mode || 'detail'; // feed | detail
  let unlocked = clamp(+(store('jieya3d-unlocked') || 0), 0, 5);
  let level = clamp(+(store('jieya3d-level') || 0), 0, Math.min(unlocked, 5));
  const q = new URLSearchParams(location.search || '');
  if (q.has('level')) { level = clamp(+q.get('level') || 0, 0, 5); unlocked = Math.max(unlocked, level); }
  let muted = false, celebrate = 0, happy = 0, time = 0, blinkT = 2.2, hudDirty = true, lastHudKey = '';
  const squashX = new Spring(1, 95, 6.5), squashY = new Spring(1, 95, 6.5), tilt = new Spring(0, 55, 5.5);
  let toy = null, state = null;
  const raycaster = new THREE.Raycaster();
  const pointers = new Map();

  // 星星粒子
  const PMAX = 140;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const starTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.translate(32, 32); x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 28, a = i / 8 * TAU - Math.PI / 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath(); x.fill();
    const t = new THREE.CanvasTexture(c); return t;
  })();
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.34, map: starTex, transparent: true, depthWrite: false,
    vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  points.frustumCulled = false; scene.add(points);
  const parts = Array.from({ length: PMAX }, () => ({ life: 9, max: 1, vx: 0, vy: 0, vz: 0 }));
  let pCursor = 0;
  const tmpColor = new THREE.Color();
  function burst(pos, n, gold = true) {
    for (let i = 0; i < n; i++) {
      const idx = pCursor; pCursor = (pCursor + 1) % PMAX;
      const p = parts[idx];
      p.life = 0; p.max = 0.65 + Math.random() * 0.7;
      const a = Math.random() * TAU, sp = 1.2 + Math.random() * 3.2;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp + 1.6; p.vz = (Math.random() - 0.5) * 2;
      pPos[idx * 3] = pos.x; pPos[idx * 3 + 1] = pos.y; pPos[idx * 3 + 2] = pos.z + 0.6;
      tmpColor.set(gold && Math.random() < 0.75 ? 0xffc93c : 0xff9ec4);
      pCol[idx * 3] = tmpColor.r; pCol[idx * 3 + 1] = tmpColor.g; pCol[idx * 3 + 2] = tmpColor.b;
    }
  }

  // ---------- 声音（预制音频） ----------
  const sfxPool = {};
  function playSfx(name, vol = 0.9, rate = 1) {
    if (muted) return;
    try {
      if (!sfxPool[name]) sfxPool[name] = [];
      let a = sfxPool[name].find(x => x.paused || x.ended);
      if (!a) {
        if (sfxPool[name].length >= 3) a = sfxPool[name][0];
        else { a = new Audio('assets/' + name + '.mp3'); sfxPool[name].push(a); }
      }
      a.volume = vol; a.playbackRate = rate; a.currentTime = 0;
      const p = a.play(); if (p && p.catch) p.catch(() => synth(name, rate));
    } catch (e) { /* 无音频环境 */ }
  }
  let AC = null;
  function synth(name, rate) {
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const notes = name === 'win' ? [523, 659, 784, 1046] : [name === 'boing' ? 170 : 580 * rate];
      notes.forEach((f, i) => {
        const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + i * 0.095;
        o.type = name === 'win' ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(f, t0);
        o.frequency.exponentialRampToValueAtTime(name === 'boing' ? 460 : Math.max(120, f * 0.3), t0 + 0.28);
        g.gain.setValueAtTime(0.22, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
        o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + 0.32);
      });
    } catch (e) { /* ignore */ }
  }
  function audio() { /* 首次点按解锁音频 */ }
  const sndPop = () => playSfx('pop', 0.95, 0.92 + Math.random() * 0.2);
  const sndBoing = () => playSfx('boing', 0.9, 0.95 + Math.random() * 0.12);
  const sndWin = () => playSfx('win', 0.9, 1);
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ignore */ } };

  // ---------- 关卡 ----------
  function taskText() {
    if (!state) return '';
    switch (level) {
      case 0: return `按完花瓣 ${8 - state.popped.filter(Boolean).length} 片`;
      case 1: return `按住压扁再松手 ${Math.max(0, 3 - state.count)} 次`;
      case 2: return `拖动转满 3 圈 · ${Math.min(3, state.turns).toFixed(1)}`;
      case 3: return `戳破泡泡 ${Math.max(0, 10 - state.count)} 个`;
      case 4: return `左右摇晃 ${Math.max(0, 12 - state.count)} 次`;
      default: return `拖拉星星 ${Math.max(0, 5 - state.count)} 次`;
    }
  }
  function loadLevel(lv) {
    if (toy) { scene.remove(toy); toy.traverse(o => { o.geometry?.dispose?.(); }); }
    level = lv;
    toy = BUILDERS[lv]();
    toy.position.y = 0.25;
    scene.add(toy);
    state = {
      popped: Array(8).fill(false), count: 0, angle: 0, angVel: 0, turns: 0,
      press: 0, holding: false, drag: null, lastX: 0, dir: 0, stretch: 0, stretching: false, done: false,
    };
    if (lv === 0) {
      state.popped[1] = true;
      const p = toy.userData.petals[1]; p.anim.v = 1; p.anim.t = 1;
    }
    squashX.v = 0.86; squashY.v = 1.16; squashX.vel = squashY.vel = 0;
    hudDirty = true;
  }
  function complete() {
    if (state.done) return; state.done = true;
    celebrate = 1.8; happy = 1; sndWin(); buzz([30, 40, 70]);
    burst(new THREE.Vector3(0, 0.4, 0.5), 46, true);
    hudDirty = true;
    if (mode === 'feed') return;
    if (level < 5) { unlocked = Math.max(unlocked, level + 1); store('jieya3d-unlocked', unlocked); }
    setTimeout(() => {
      if (level < 5) { loadLevel(level + 1); store('jieya3d-level', level); }
      else loadLevel(5);
      burst(new THREE.Vector3(0, 0.4, 0.5), 26, true);
    }, 1600);
  }
  function poke() {
    squashX.kick(-1.5); squashY.kick(1.9); tilt.kick((Math.random() - 0.5) * 1.7);
    happy = Math.max(happy, 0.75); blinkT = Math.min(blinkT, 0.09);
  }

  // ---------- HUD 绘制 ----------
  function rr(x, y, w, h, r) {
    hud.beginPath(); hud.moveTo(x + r, y);
    hud.arcTo(x + w, y, x + w, y + h, r); hud.arcTo(x + w, y + h, x, y + h, r);
    hud.arcTo(x, y + h, x, y, r); hud.arcTo(x, y, x + w, y, r); hud.closePath();
  }
  const tray = { x: 36, y: DH - 150, w: DW - 72, h: 104 };
  const entryBtn = { x: DW / 2 - 220, y: DH - 240, w: 440, h: 104 };
  function drawHud() {
    const key2 = [mode, level, unlocked, taskText(), muted, celebrate > 0.2].join('|');
    if (!hudDirty && key2 === lastHudKey) return;
    lastHudKey = key2; hudDirty = false;
    hud.clearRect(0, 0, DW, DH);
    hud.textBaseline = 'middle';
    // 标题
    hud.textAlign = 'left'; hud.fillStyle = '#7a4a26';
    hud.font = '800 44px "PingFang SC","Microsoft YaHei",sans-serif';
    hud.fillText('雾岛解压', 40, 78);
    hud.font = '600 24px sans-serif'; hud.fillStyle = '#b08a5e';
    hud.fillText('M I S T   T O Y S', 42, 122);
    // 右上按钮：声音 / 重置
    const btns = [muted ? '静音' : '声音', '重置'];
    btns.forEach((b, i) => {
      const x = DW - 196 + i * 92;
      hud.fillStyle = 'rgba(255,255,255,0.8)';
      hud.beginPath(); hud.arc(x + 38, 84, 38, 0, TAU); hud.fill();
      hud.strokeStyle = 'rgba(180,140,90,0.4)'; hud.lineWidth = 2; hud.stroke();
      hud.fillStyle = '#7a4a26'; hud.font = '700 26px "PingFang SC",sans-serif'; hud.textAlign = 'center';
      hud.fillText(b, x + 38, 86);
    });
    // 任务卡
    const cw = 430, ch = 124, cx = 36, cy = (mode === 'feed' ? entryBtn.y : tray.y) - ch - 28;
    hud.save(); hud.shadowColor = 'rgba(140,90,40,0.28)'; hud.shadowBlur = 26; hud.shadowOffsetY = 8;
    hud.fillStyle = 'rgba(255,255,255,0.9)'; rr(cx, cy, cw, ch, 34); hud.fill(); hud.restore();
    hud.strokeStyle = 'rgba(200,160,110,0.4)'; hud.lineWidth = 2; rr(cx, cy, cw, ch, 34); hud.stroke();
    hud.textAlign = 'left'; hud.fillStyle = '#a07a4e';
    hud.font = '700 27px "PingFang SC",sans-serif';
    hud.fillText(`等级 ${level} · 下一个 ${LEVELS[level].next}`, cx + 30, cy + 38);
    hud.fillStyle = '#5c3a1e'; hud.font = '800 36px "PingFang SC",sans-serif';
    hud.fillText(taskText(), cx + 30, cy + 86);
    if (mode === 'feed') {
      const pulse = 1 + Math.sin(time * 3.2) * 0.02;
      hud.save(); hud.translate(DW / 2, entryBtn.y + entryBtn.h / 2); hud.scale(pulse, pulse);
      hud.shadowColor = 'rgba(224,123,30,0.45)'; hud.shadowBlur = 30; hud.shadowOffsetY = 10;
      const gr = hud.createLinearGradient(0, -52, 0, 52);
      gr.addColorStop(0, '#ffb03a'); gr.addColorStop(1, '#f07f24');
      hud.fillStyle = gr; rr(-entryBtn.w / 2, -entryBtn.h / 2, entryBtn.w, entryBtn.h, 52); hud.fill();
      hud.shadowBlur = 0; hud.fillStyle = '#fff';
      hud.font = '900 42px "PingFang SC",sans-serif'; hud.textAlign = 'center';
      hud.fillText('开始解压 · 6 个玩具', 0, 2);
      hud.restore();
      hudDirty = true; // 脉冲动画
    } else {
      // 底部托盘
      hud.save(); hud.shadowColor = 'rgba(140,90,40,0.3)'; hud.shadowBlur = 28; hud.shadowOffsetY = 10;
      hud.fillStyle = 'rgba(255,255,255,0.85)'; rr(tray.x, tray.y, tray.w, tray.h, tray.h / 2); hud.fill(); hud.restore();
      hud.strokeStyle = 'rgba(200,160,110,0.45)'; hud.lineWidth = 2; rr(tray.x, tray.y, tray.w, tray.h, tray.h / 2); hud.stroke();
      const slot = tray.w / 6;
      const dotCols = ['#ffa53c', '#ff7fab', '#5ec8f2', '#a8d8f8', '#ffcf6e', '#ffd23c'];
      for (let i = 0; i < 6; i++) {
        const sx = tray.x + slot * (i + 0.5), sy = tray.y + tray.h / 2;
        if (i === level) {
          hud.fillStyle = '#ffe3b3'; hud.beginPath(); hud.arc(sx, sy, 46, 0, TAU); hud.fill();
          hud.strokeStyle = '#f0a83c'; hud.lineWidth = 4; hud.stroke();
        }
        hud.globalAlpha = i <= unlocked ? 1 : 0.32;
        hud.fillStyle = dotCols[i];
        hud.beginPath(); hud.arc(sx, sy - 14, 20, 0, TAU); hud.fill();
        hud.fillStyle = 'rgba(255,255,255,0.75)';
        hud.beginPath(); hud.arc(sx - 7, sy - 21, 6, 0, TAU); hud.fill();
        hud.fillStyle = '#7a4a26'; hud.font = '700 25px "PingFang SC",sans-serif'; hud.textAlign = 'center';
        hud.fillText(LEVELS[i].short, sx, sy + 28);
        hud.globalAlpha = 1;
        if (i > unlocked) {
          hud.fillStyle = '#8a6a45'; hud.font = '700 22px sans-serif';
          hud.fillText('锁', sx + 30, sy - 30);
        }
      }
    }
    if (celebrate > 0.2) {
      hud.globalAlpha = clamp(celebrate, 0, 1);
      hud.fillStyle = '#e07b1e'; hud.font = '900 66px "PingFang SC",sans-serif'; hud.textAlign = 'center';
      hud.fillText(mode === 'feed' ? '太解压啦！' : (level >= 5 ? '全部解锁啦！' : '升级啦！'), DW / 2, 250);
      hud.globalAlpha = 1; hudDirty = true;
    }
    hudTex.needsUpdate = true;
  }

  // ---------- 输入 ----------
  function designPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth, h = rect.height || window.innerHeight;
    return { x: (e.clientX - rect.left) / w * DW, y: (e.clientY - rect.top) / h * DH, nx: ((e.clientX - rect.left) / w) * 2 - 1, ny: -(((e.clientY - rect.top) / h) * 2 - 1) };
  }
  function rayHit(e, objects) {
    const p = designPoint(e);
    raycaster.setFromCamera(new THREE.Vector2(p.nx, p.ny), camera);
    const hits = raycaster.intersectObjects(objects, true);
    return hits[0] || null;
  }
  function onDown(e) {
    audio();
    const p = designPoint(e);
    pointers.set(e.pointerId, p);
    // 右上按钮
    if (p.y < 140 && p.x > DW - 220) {
      if (p.x > DW - 120) loadLevel(level); else muted = !muted;
      hudDirty = true; return;
    }
    if (mode === 'feed') {
      if (p.x > entryBtn.x && p.x < entryBtn.x + entryBtn.w && p.y > entryBtn.y && p.y < entryBtn.y + entryBtn.h) {
        opts.onEnterDetail && opts.onEnterDetail(); return;
      }
    } else if (p.y > tray.y - 10 && p.y < tray.y + tray.h + 10 && p.x > tray.x && p.x < tray.x + tray.w) {
      const i = Math.floor((p.x - tray.x) / (tray.w / 6));
      if (i <= unlocked && i !== level) { loadLevel(i); store('jieya3d-level', i); sndPop(); }
      return;
    }
    if (!toy || state.done && mode !== 'feed') { /* 庆祝中仍可戳 */ }
    if (level === 0 || mode === 'feed') {
      const petals = toy.userData.petals.map(x => x.petal);
      const hit = rayHit(e, petals);
      if (hit) {
        const i = hit.object.userData.petal;
        if (!state.popped[i]) {
          state.popped[i] = true;
          toy.userData.petals[i].anim.t = 1; toy.userData.petals[i].anim.kick(6.5);
          sndPop(); buzz(18); poke(); hudDirty = true;
          burst(hit.point, 12, true);
          if (state.popped.every(Boolean)) complete();
          return;
        }
      }
      if (rayHit(e, [toy])) { poke(); sndPop(); }
    } else if (level === 1) {
      if (rayHit(e, [toy])) { state.holding = true; state.press = 0; }
    } else if (level === 2) {
      state.drag = { a: Math.atan2(p.ny, p.nx) };
    } else if (level === 3) {
      const alive = toy.userData.bubbles.filter(b => b.alive).map(b => b.mesh);
      const hit = rayHit(e, alive);
      if (hit) {
        const b = toy.userData.bubbles[hit.object.userData.bubble];
        b.alive = false; b.mesh.visible = false; state.count++;
        sndPop(); buzz(14); burst(hit.point, 12, false); hudDirty = true;
        if (state.count >= 10) complete();
      }
      poke(); if (!hit) sndPop();
    } else if (level === 4) {
      state.lastX = p.x; state.dir = 0;
    } else if (level === 5) {
      if (rayHit(e, [toy])) { state.stretching = true; }
    }
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    const p = designPoint(e);
    pointers.set(e.pointerId, p);
    if (mode === 'feed') return;
    if (level === 2 && state.drag) {
      const a = Math.atan2(p.ny, p.nx);
      let d = a - state.drag.a;
      if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
      state.angle += d; state.angVel = d * 9; state.turns += Math.abs(d) / TAU;
      state.drag.a = a; hudDirty = true;
      if (Math.abs(d) > 0.35) playSfx('pop', 0.25, 1.5);
      if (state.turns >= 3) complete();
    } else if (level === 4) {
      const dx = p.x - state.lastX;
      if (Math.abs(dx) > 26) {
        const dir = Math.sign(dx);
        if (state.dir && dir !== state.dir) {
          state.count++; playSfx('pop', 0.5, 0.8 + state.count * 0.05); buzz(8); hudDirty = true;
          if (state.count >= 12) complete();
        }
        state.dir = dir; state.lastX = p.x;
        tilt.kick(dir * 2.2); squashX.kick(-0.7); squashY.kick(0.9);
      }
    } else if (level === 5 && state.stretching) {
      state.stretch = clamp(Math.abs(p.nx) * 1.5 - 0.25, 0, 1);
    }
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (mode === 'feed') return;
    if (level === 1 && state.holding) {
      state.holding = false;
      if (state.press > 0.5) {
        state.count++; sndBoing(); buzz(28); hudDirty = true;
        burst(new THREE.Vector3(0, 1.6, 0.6), 16, true);
        if (state.count >= 3) complete();
      } else playSfx('pop', 0.5, 0.75);
    }
    if (level === 2) state.drag = null;
    if (level === 5 && state.stretching) {
      state.stretching = false;
      if (state.stretch > 0.42) {
        state.count++; sndBoing(); buzz(22); hudDirty = true;
        burst(new THREE.Vector3(0, 0.4, 0.6), 16, true);
        if (state.count >= 5) complete();
      }
      state.stretch = 0;
    }
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  // ---------- 尺寸 ----------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 保证玩具横向完整入镜
    const fitW = 4.7, fitH = 8.4;
    const distW = (fitW / 2) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const distH = (fitH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.z = clamp(Math.max(distW, distH), 9, 17);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  loadLevel(mode === 'feed' ? 0 : level);

  // ---------- 每帧 ----------
  let last = performance.now(), running = true, raf = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000); last = now; time += dt;
    blinkT -= dt; if (blinkT < -0.12) blinkT = 2 + Math.random() * 2.6;
    happy = Math.max(0, happy - dt * 1.3);
    if (celebrate > 0) { celebrate = Math.max(0, celebrate - dt * 0.5); hudDirty = true; }

    if (level === 1 && state.holding) {
      state.press = clamp(state.press + dt * 1.6, 0, 1);
      squashX.t = 1 + state.press * 0.36; squashY.t = 1 - state.press * 0.44;
      if (state.press >= 1 && Math.random() < dt * 8) burst(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.6, 0.8), 2, false);
    } else { squashX.t = 1; squashY.t = 1; }
    squashX.step(dt); squashY.step(dt); tilt.t = 0; tilt.step(dt);

    if (toy) {
      const bob = Math.sin(time * 1.7) * 0.07;
      toy.position.y = 0.25 + bob + celebrate * 0.12 * Math.abs(Math.sin(time * 7));
      toy.rotation.z = tilt.v * 0.14;
      toy.rotation.y = Math.sin(time * 0.6) * 0.05;
      let sx = squashX.v, sy = squashY.v;
      if (level === 5) { sx *= 1 + state.stretch * 0.55; sy *= 1 - state.stretch * 0.16; }
      toy.scale.set(sx, sy, 2 - (sx + sy) / 2 > 0 ? clamp(2 - (sx + sy) / 2, 0.6, 1.5) : 1);

      const face = toy.userData.face;
      if (face) setFace(face, blinkT < 0.12, happy, level === 1 && state.holding && state.press > 0.6);

      if (level === 0) {
        toy.userData.petals.forEach((p, i) => {
          p.anim.step(dt);
          const a = clamp(p.anim.v, -0.25, 1.3);
          const breathe = 1 + Math.sin(time * 2.1 + i * 0.9) * 0.015;
          p.petal.scale.set(0.66 * breathe * (1 + a * 0.1), 0.92 * breathe * (1 + a * 0.05), 0.5 * (1 - a * 0.72));
          p.holder.position.z = -a * 0.3;
          p.dimple.visible = a > 0.25;
          if (p.dimple.visible) {
            const ds = clamp((a - 0.25) / 0.75, 0, 1);
            p.dimple.scale.set(0.4 * ds, 0.58 * ds, 0.16);
            p.dimple.position.z = 0.3 - a * 0.16;
          }
          p.mat.color.copy(p.baseColor).multiplyScalar(1 - clamp(a, 0, 1) * 0.22);
          if (celebrate > 0) p.mat.emissive.setHex(0xcc7700), p.mat.emissiveIntensity = celebrate * 0.22;
          else p.mat.emissiveIntensity = 0;
        });
      } else if (level === 2) {
        if (!state.drag && Math.abs(state.angVel) > 0.02) {
          state.angle += state.angVel * dt;
          state.angVel *= Math.pow(0.3, dt);
          state.turns += Math.abs(state.angVel * dt) / TAU; hudDirty = true;
          if (state.turns >= 3) complete();
        }
        toy.userData.rotor.rotation.z = state.angle;
      } else if (level === 3) {
        toy.userData.bubbles.forEach(b => {
          if (b.alive) b.mesh.position.y = b.baseY + Math.sin(time * 2.4 + b.phase) * 0.09;
        });
      } else if (level === 4) {
        toy.userData.bodyG.rotation.z = tilt.v * 0.22;
      }
      if (Math.random() < dt * 1.8) {
        burst(new THREE.Vector3((Math.random() - 0.5) * 4.4, (Math.random() - 0.5) * 3.6 + 0.4, 0.4), 1, true);
      }
    }

    // 粒子
    for (let i = 0; i < PMAX; i++) {
      const p = parts[i];
      if (p.life > p.max) { pPos[i * 3 + 1] = -99; continue; }
      p.life += dt;
      p.vy -= 4.6 * dt; p.vx *= (1 - dt * 1.4); p.vy *= (1 - dt * 0.7);
      pPos[i * 3] += p.vx * dt; pPos[i * 3 + 1] += p.vy * dt; pPos[i * 3 + 2] += p.vz * dt;
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;

    drawHud();
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(hudScene, hudCam);
  }
  raf = requestAnimationFrame(frame);

  return {
    setMode(m) {
      if (m === mode) return;
      mode = m; hudDirty = true;
      loadLevel(m === 'feed' ? 0 : level);
    },
    getMode: () => mode,
    renderOnce() { drawHud(); renderer.autoClear = false; renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(hudScene, hudCam); },
    dispose() { running = false; cancelAnimationFrame(raf); },
    debugState: () => ({ level, unlocked, mode, task: taskText() }),
  };
}
