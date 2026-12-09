// Corrida de moto 3D — minijogo do Universo Chat.
// 6 pilotos (você + 5 bots), 3 voltas num circuito fechado, cones e pads de boost.
// Tudo procedural (geometrias + CanvasTexture), sem assets externos.
// Segue o mesmo padrão de soccer3d.js: mount, setupLoop, dispose.
import * as THREE from '/vendor/three/build/three.module.js';
import {
  isSoftwareGl,
  disposeObjectTree,
  createRendererAndEnv,
  disposeRenderer,
  setupLoop,
} from '/avatar3d.js';

const LAPS = 3;
const TRACK_HALF_W = 5;      // meia largura da pista
const MAX_SPEED = 26;        // unidades/s (~94 km/h)
const BOOST_MULT = 1.5;
const BOOST_SECS = 2;
const LAT_LIMIT = 4.2;
const BOT_NAMES = ['Turbo', 'Relâmpago', 'Foguete', 'Cometa', 'Nitro'];
const BOT_COLORS = [0xef4444, 0xfacc15, 0x22c55e, 0xa855f7, 0xf97316];
const PLAYER_COLOR = 0x22d3ee;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, ...o });
const fmtTime = (ms) => {
  if (!ms || !isFinite(ms)) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const mm = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
};
// RNG determinístico para o cenário não mudar a cada corrida
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeAsphaltTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#33373d'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // bordas brancas
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 6, 256, 8);
  ctx.fillRect(0, 242, 256, 8);
  // linha central tracejada (metade do tile = traço, metade = vazio)
  ctx.fillRect(12, 124, 116, 8);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function makeGrassTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#37b24d'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 24);
  return t;
}
function makeCrowdTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#1e1b3a'; ctx.fillRect(0, 0, 512, 128);
  const cols = ['#f87171', '#fbbf24', '#60a5fa', '#34d399', '#f472b6', '#e2e8f0', '#a78bfa'];
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 128, 2.5 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeCheckerTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  const n = 16;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? '#111827' : '#f8fafc';
    ctx.fillRect(i * (256 / n), 0, 256 / n, 64);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeSignTexture(text, bg, fg) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeBoostTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);
  ctx.fillStyle = '#22ff88';
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 70;
    ctx.beginPath();
    ctx.moveTo(64, y); ctx.lineTo(110, y + 46); ctx.lineTo(84, y + 46);
    ctx.lineTo(84, y + 62); ctx.lineTo(44, y + 62); ctx.lineTo(44, y + 46);
    ctx.lineTo(18, y + 46); ctx.closePath(); ctx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeNameSprite(text, color) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.beginPath(); ctx.roundRect(6, 8, 244, 48, 14); ctx.fill();
  ctx.fillStyle = color;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.6, 0.65, 1);
  sp.position.y = 2.15;
  return sp;
}

function buildBike(color) {
  const g = new THREE.Group();
  const lean = new THREE.Group();
  g.add(lean);
  const paint = mat(color, { roughness: 0.35, metalness: 0.35 });
  const dark = mat(0x1f2937, { roughness: 0.6, metalness: 0.2 });
  const tire = mat(0x111827, { roughness: 0.95 });
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.1, 10, 20);
  const wheels = [];
  for (const z of [0.58, -0.58]) {
    const w = new THREE.Mesh(wheelGeo, tire);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.32, z);
    w.castShadow = !isSoftwareGl;
    lean.add(w);
    wheels.push(w);
  }
  // tanque + banco + carenagem
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.62), paint);
  tank.position.set(0, 0.62, 0.12);
  tank.castShadow = !isSoftwareGl;
  lean.add(tank);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.34), paint);
  nose.position.set(0, 0.58, 0.55);
  lean.add(nose);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.5), dark);
  seat.position.set(0, 0.62, -0.32);
  lean.add(seat);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), dark);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.86, 0.48);
  lean.add(bar);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 8), dark);
  fork.position.set(0, 0.55, 0.52);
  fork.rotation.x = 0.35;
  lean.add(fork);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 8), mat(0x9ca3af, { roughness: 0.3, metalness: 0.7 }));
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.2, 0.34, -0.45);
  lean.add(exhaust);
  // piloto simples: tronco inclinado, capacete, braços e pernas
  const suit = mat(color, { roughness: 0.6 });
  const skin = mat(0xe8b896);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.28), suit);
  torso.position.set(0, 1.0, -0.05);
  torso.rotation.x = 0.5;
  torso.castShadow = !isSoftwareGl;
  lean.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), mat(0xf8fafc, { roughness: 0.25 }));
  helmet.position.set(0, 1.32, 0.12);
  lean.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.05), mat(0x0ea5e9, { roughness: 0.15, metalness: 0.4 }));
  visor.position.set(0, 1.32, 0.3);
  lean.add(visor);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), suit);
    arm.position.set(sx * 0.26, 1.08, 0.28);
    arm.rotation.x = 0.5;
    lean.add(arm);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), dark);
    leg.position.set(sx * 0.2, 0.62, -0.12);
    leg.rotation.x = -0.5;
    lean.add(leg);
  }
  return { group: g, lean, wheels };
}

function buildTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 8), mat(0x78350f));
  trunk.position.y = 0.7;
  g.add(trunk);
  const leaf = mat(0x16a34a, { roughness: 1 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.4, 8), leaf);
  c1.position.y = 2.4;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 8), leaf);
  c2.position.y = 3.6;
  g.add(c1, c2);
  return g;
}

export function mountMoto3D(container, opts = {}) {
  const width = container.clientWidth || 480;
  const height = container.clientHeight || 320;
  const { renderer, envTex } = createRendererAndEnv(width, height);
  container.innerHTML = '';
  container.style.position = 'relative';
  container.style.overflow = 'hidden';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;z-index:5';
  hud.innerHTML = `
    <div id="moto-pos" style="position:absolute;top:10px;left:12px;font:900 30px system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.8)">6º/6</div>
    <div id="moto-lap" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);font:800 17px system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.8);background:rgba(2,6,23,.55);padding:4px 12px;border-radius:999px">Volta 1/3</div>
    <div id="moto-time" style="position:absolute;top:10px;right:12px;text-align:right;font:700 14px system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.8)">00:00.000<br><span style="font-weight:600;opacity:.85">Melhor volta --:--.---</span></div>
    <div id="moto-speed" style="position:absolute;bottom:12px;left:50%;transform:translateX(-50%);font:900 22px system-ui,sans-serif;color:#fde047;text-shadow:0 2px 8px rgba(0,0,0,.8)">0 km/h</div>`;
  container.appendChild(hud);
  const posEl = hud.querySelector('#moto-pos');
  const lapEl = hud.querySelector('#moto-lap');
  const timeEl = hud.querySelector('#moto-time');
  const speedEl = hud.querySelector('#moto-speed');

  const countEl = document.createElement('div');
  countEl.style.cssText = 'position:absolute;left:0;right:0;top:32%;text-align:center;font:900 72px system-ui,sans-serif;color:#fde047;text-shadow:0 4px 18px rgba(0,0,0,.8);pointer-events:none;z-index:6';
  container.appendChild(countEl);

  const resultEl = document.createElement('div');
  resultEl.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;background:rgba(2,6,23,.88);border:2px solid #facc15;border-radius:16px;padding:18px 26px;color:#fff;font-family:system-ui,sans-serif;display:none;z-index:7;min-width:240px';
  container.appendChild(resultEl);

  // ---------- botões de toque ----------
  const touch = document.createElement('div');
  touch.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6';
  const btnCss = 'pointer-events:auto;position:absolute;bottom:16px;border:none;border-radius:16px;font:900 22px system-ui,sans-serif;color:#fff;background:rgba(2,6,23,.55);border:2px solid rgba(255,255,255,.35);width:64px;height:64px;touch-action:none;user-select:none;-webkit-user-select:none';
  touch.innerHTML = `
    <button id="moto-left" style="${btnCss};left:14px">◀</button>
    <button id="moto-right" style="${btnCss};left:90px">▶</button>
    <button id="moto-brake" style="${btnCss};right:96px;width:76px;height:64px;background:rgba(220,38,38,.65);font-size:16px">FREAR</button>
    <button id="moto-gas" style="${btnCss};right:14px;width:76px;height:64px;background:rgba(22,163,74,.65);font-size:15px">ACELERAR</button>`;
  container.appendChild(touch);

  const input = { left: false, right: false, gas: false, brake: false };
  const bindHold = (el, key) => {
    const on = (e) => { e.preventDefault(); input[key] = true; };
    const off = (e) => { e.preventDefault(); input[key] = false; };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  bindHold(touch.querySelector('#moto-left'), 'left');
  bindHold(touch.querySelector('#moto-right'), 'right');
  bindHold(touch.querySelector('#moto-gas'), 'gas');
  bindHold(touch.querySelector('#moto-brake'), 'brake');

  const keys = {};
  const onKeyDown = (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
  };
  const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // ---------- cena ----------
  const scene = new THREE.Scene();
  const SKY = 0x87ceeb;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 90, 240);
  if (envTex) { scene.environment = envTex; scene.environmentIntensity = 0.45; }
  scene.add(new THREE.HemisphereLight(0xbfdbfe, 0x2f6b3a, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(30, 45, 20);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 140 });
  scene.add(sun);
  scene.add(sun.target);

  const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 500);

  // ---------- pista (circuito fechado) ----------
  const ctrl = [
    [0, -70], [60, -55], [85, -10], [70, 40], [30, 65],
    [-20, 55], [-60, 70], [-85, 30], [-80, -25], [-40, -60],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'catmullrom', 0.5);
  const TRACK_LEN = curve.getLength(); // ~480-500
  const SEG = 260;
  const asphaltTex = makeAsphaltTexture();
  const trackGeo = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      const nx = -tan.z, nz = tan.x;
      pos.push(p.x - nx * TRACK_HALF_W, 0.02, p.z - nz * TRACK_HALF_W);
      pos.push(p.x + nx * TRACK_HALF_W, 0.02, p.z + nz * TRACK_HALF_W);
      uv.push((u * TRACK_LEN) / 12, 0, (u * TRACK_LEN) / 12, 1);
      if (i < SEG) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    trackGeo.setIndex(idx);
    trackGeo.computeVertexNormals();
  }
  const track = new THREE.Mesh(trackGeo, new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95, side: THREE.DoubleSide }));
  track.receiveShadow = true;
  scene.add(track);

  // chão de grama
  const grassTex = makeGrassTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- cenário: árvores, arquibancada, placas, pórtico ----------
  const rng = mulberry32(20261209);
  const samples = [];
  for (let i = 0; i < 140; i++) samples.push(curve.getPointAt(i / 140));
  const farFromTrack = (x, z, d) => samples.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > d * d);
  const scenery = new THREE.Group();
  scene.add(scenery);
  let planted = 0, tries = 0;
  while (planted < 42 && tries < 600) {
    tries++;
    const x = (rng() - 0.5) * 260;
    const z = (rng() - 0.5) * 220;
    if (!farFromTrack(x, z, 13)) continue;
    const tree = buildTree();
    tree.position.set(x, 0, z);
    const s = 0.8 + rng() * 0.9;
    tree.scale.setScalar(s);
    tree.rotation.y = rng() * Math.PI * 2;
    scenery.add(tree);
    planted++;
  }
  // arquibancada com torcida (numa reta, fora da pista)
  const crowdTex = makeCrowdTexture();
  {
    const stand = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 6), mat(0x475569));
    base.position.y = 0.6;
    stand.add(base);
    for (let r = 0; r < 3; r++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(26, 1, 1.6), mat(0x64748b));
      step.position.set(0, 1.6 + r, -1.6 - r * 1.6);
      stand.add(step);
    }
    const crowd = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), new THREE.MeshBasicMaterial({ map: crowdTex }));
    crowd.position.set(0, 4.6, -3.4);
    crowd.rotation.x = -0.35;
    stand.add(crowd);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(27, 0.3, 8), mat(0x1d4ed8));
    roof.position.set(0, 7.6, -2);
    stand.add(roof);
    for (const sx of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7.6, 8), mat(0x475569));
      pole.position.set(sx * 13, 3.8, -4.5);
      stand.add(pole);
    }
    const p0 = curve.getPointAt(0.18);
    const t0 = curve.getTangentAt(0.18);
    const nx = -t0.z, nz = t0.x;
    stand.position.set(p0.x + nx * 17, 0, p0.z + nz * 17);
    stand.lookAt(p0.x, 0, p0.z);
    scenery.add(stand);
  }
  // placas / outdoors
  const signTexs = [
    makeSignTexture('UNIVERSO CHAT', '#1d4ed8', '#ffffff'),
    makeSignTexture('🏁 MOTO GP', '#dc2626', '#ffffff'),
    makeSignTexture('TURBO ⚡', '#f59e0b', '#111827'),
  ];
  const signSpots = [0.05, 0.38, 0.62, 0.88];
  signSpots.forEach((u, i) => {
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const nx = -tan.z, nz = tan.x;
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map: signTexs[i % signTexs.length], side: THREE.DoubleSide }));
    panel.position.y = 2.6;
    g.add(panel);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), mat(0x475569));
      leg.position.set(sx * 3.6, 1.3, 0);
      g.add(leg);
    }
    g.position.set(p.x + nx * 11 * side, 0, p.z + nz * 11 * side);
    g.lookAt(p.x, 0, p.z);
    scenery.add(g);
  });
  // pórtico de largada/chegada (s = 0)
  const checkerTex = makeCheckerTexture();
  {
    const gantry = new THREE.Group();
    const poleMat = mat(0x334155, { roughness: 0.5, metalness: 0.4 });
    for (const sx of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.4, 10), poleMat);
      pole.position.set(sx * (TRACK_HALF_W + 0.8), 2.7, 0);
      pole.castShadow = !isSoftwareGl;
      gantry.add(pole);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry((TRACK_HALF_W + 0.8) * 2 + 0.5, 1.1, 0.5), new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6 }));
    beam.position.y = 5.2;
    gantry.add(beam);
    const signTex = makeSignTexture('LARGADA', '#111827', '#facc15');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 4.1, 0.28);
    gantry.add(sign);
    const p0 = curve.getPointAt(0);
    const t0 = curve.getTangentAt(0);
    gantry.position.copy(p0);
    gantry.rotation.y = Math.atan2(t0.x, t0.z);
    scene.add(gantry);
  }
  // linha de largada no asfalto
  {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_HALF_W * 2, 1.2), new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.8 }));
    line.rotation.x = -Math.PI / 2;
    const p0 = curve.getPointAt(0);
    const t0 = curve.getTangentAt(0);
    line.position.set(p0.x, 0.04, p0.z);
    line.rotation.z = Math.atan2(t0.x, t0.z);
    scene.add(line);
  }

  // ---------- cones e pads de boost ----------
  const cones = [];
  const coneSpots = [
    [0.12, -2], [0.2, 1.5], [0.31, -1], [0.42, 2.5], [0.5, 0],
    [0.58, -2.5], [0.66, 1], [0.74, -1.5], [0.83, 2], [0.93, 0],
  ];
  for (const [u, lat] of coneSpots) {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 12), mat(0xf97316, { roughness: 0.5 }));
    cone.position.y = 0.55;
    cone.castShadow = !isSoftwareGl;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 12), mat(0xf8fafc));
    stripe.position.y = 0.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), mat(0xea580c));
    base.position.y = 0.04;
    g.add(cone, stripe, base);
    scene.add(g);
    cones.push({ group: g, s: u * TRACK_LEN, lat, standing: true });
  }
  const boostTex = makeBoostTexture();
  const pads = [];
  for (const [u, lat] of [[0.25, 0], [0.55, -2], [0.85, 2]]) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 4.5),
      new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    pads.push({ mesh: m, s: u * TRACK_LEN, lat, mat: m.material });
  }

  // ---------- pilotos ----------
  const meName = (opts.me && opts.me.name) || 'Você';
  const riders = [];
  const mkRider = (name, color, isPlayer, idx) => {
    const bike = buildBike(color);
    const sprite = makeNameSprite(name, isPlayer ? '#22d3ee' : '#ffffff');
    bike.group.add(sprite);
    scene.add(bike.group);
    return {
      name, color, isPlayer, idx,
      bike, sprite,
      s: 0, lat: 0, latTarget: 0, speed: 0,
      targetSpeed: 20 + idx * 0.9,
      lap: 1, lapStart: 0,
      boostUntil: -1, boostUsed: new Set(),
      latTimer: 1 + idx * 0.7,
      totalDist: 0, finished: false, finishMs: 0,
      steerSmooth: 0,
    };
  };
  riders.push(mkRider(meName, PLAYER_COLOR, true, 0));
  for (let i = 0; i < 5; i++) riders.push(mkRider(BOT_NAMES[i], BOT_COLORS[i], false, i + 1));
  const player = riders[0];

  // ---------- estado da corrida ----------
  let phase = 'countdown'; // 'countdown' | 'race' | 'finished'
  let countdownT = 3.9;
  let raceTime = 0;        // segundos desde o VAI
  let bestLapMs = 0;
  let finishedCalled = false;
  let lastCountText = '';

  function placeRider(r) {
    const u = ((r.s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / TRACK_LEN;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const nx = -tan.z, nz = tan.x;
    r.bike.group.position.set(p.x + nx * r.lat, 0, p.z + nz * r.lat);
    r.bike.group.rotation.y = Math.atan2(tan.x, tan.z);
  }
  function resetRace() {
    riders.forEach((r, i) => {
      r.s = -5 - i * 3.2;
      r.lat = i % 2 === 0 ? -2.4 : 2.4;
      r.latTarget = r.lat;
      r.speed = 0;
      r.lap = 1;
      r.lapStart = 0;
      r.boostUntil = -1;
      r.boostUsed = new Set();
      r.latTimer = 1 + i * 0.7;
      r.totalDist = 0;
      r.finished = false;
      r.finishMs = 0;
      r.steerSmooth = 0;
      placeRider(r);
    });
    for (const c of cones) {
      c.standing = true;
      c.group.rotation.set(0, 0, 0);
      c.group.position.y = 0;
    }
    raceTime = 0;
    bestLapMs = 0;
    countdownT = 3.9;
    lastCountText = '';
    phase = 'countdown';
    finishedCalled = false;
    resultEl.style.display = 'none';
    countEl.style.opacity = '1';
    updateHud();
  }
  function rank() {
    return [...riders].sort((a, b) => b.totalDist - a.totalDist);
  }
  function updateHud() {
    const pos = rank().findIndex((r) => r.isPlayer) + 1;
    const posText = `${pos}º/6`;
    if (posEl.textContent !== posText) posEl.textContent = posText;
    const lapText = `Volta ${Math.min(player.lap, LAPS)}/${LAPS}`;
    if (lapEl.textContent !== lapText) lapEl.textContent = lapText;
    const timeHtml = `${fmtTime(raceTime * 1000)}<br><span style="font-weight:600;opacity:.85">Melhor volta ${fmtTime(bestLapMs)}</span>`;
    if (timeEl.innerHTML !== timeHtml) timeEl.innerHTML = timeHtml;
    const spText = `${Math.round(player.speed * 3.6)} km/h`;
    if (speedEl.textContent !== spText) speedEl.textContent = spText;
  }
  function finishRace() {
    phase = 'finished';
    const pos = rank().findIndex((r) => r.isPlayer) + 1;
    const result = { position: pos, timeMs: Math.round(raceTime * 1000), bestLapMs: Math.round(bestLapMs), laps: LAPS };
    countEl.style.opacity = '0';
    resultEl.innerHTML = `
      <div style="font:900 26px system-ui,sans-serif;color:#fde047">${pos}º lugar! 🏁</div>
      <div style="margin-top:10px;font:700 16px system-ui,sans-serif">Tempo total: ${fmtTime(result.timeMs)}</div>
      <div style="font:600 15px system-ui,sans-serif;opacity:.9">Melhor volta: ${fmtTime(result.bestLapMs)}</div>
      <div style="margin-top:6px;font:600 14px system-ui,sans-serif;opacity:.8">3 voltas completas</div>`;
    resultEl.style.display = 'block';
    if (!finishedCalled) {
      finishedCalled = true;
      try { opts.onFinish?.(result); } catch (e) { console.error('moto onFinish error:', e); }
    }
  }

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
  ro.observe(container);

  // posição inicial da câmera (atrás do jogador)
  placeRider(player);
  {
    const p = player.bike.group.position;
    camera.position.set(p.x, 3.4, p.z + 8);
    camera.lookAt(p.x, 1, p.z - 6);
  }
  resetRace();

  const _fwd = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const stopLoop = setupLoop(renderer, (dt, t) => {
    // ---------- countdown ----------
    if (phase === 'countdown') {
      countdownT -= dt;
      let txt = '';
      if (countdownT > 2.9) txt = '3';
      else if (countdownT > 1.9) txt = '2';
      else if (countdownT > 0.9) txt = '1';
      else if (countdownT > 0) txt = 'VAI!';
      if (txt !== lastCountText) {
        lastCountText = txt;
        countEl.textContent = txt;
        countEl.style.color = txt === 'VAI!' ? '#4ade80' : '#fde047';
      }
      if (countdownT <= 0) {
        phase = 'race';
        countEl.style.opacity = '0';
        raceTime = 0;
        player.lapStart = 0;
        for (const r of riders) r.lapStart = 0;
      }
    } else if (phase === 'race') {
      raceTime += dt;
    }

    const racing = phase === 'race';

    // ---------- jogador ----------
    if (racing) {
      const steer = (keys.arrowleft || keys.a || input.left ? -1 : 0) + (keys.arrowright || keys.d || input.right ? 1 : 0);
      const gas = keys.arrowup || keys.w || input.gas;
      const brake = keys.arrowdown || keys.s || input.brake;
      player.steerSmooth = THREE.MathUtils.damp(player.steerSmooth, steer, 9, dt);
      const boosting = raceTime < player.boostUntil;
      const top = boosting ? MAX_SPEED * BOOST_MULT : MAX_SPEED;
      if (gas) player.speed += 14 * dt;
      if (brake) player.speed -= 30 * dt;
      // arrasto
      player.speed -= player.speed * (gas ? 0.12 : 0.5) * dt;
      player.speed = clamp(player.speed, 0, top);
      player.lat = clamp(player.lat + player.steerSmooth * (5 + player.speed * 0.28) * dt, -LAT_LIMIT, LAT_LIMIT);
      player.s += player.speed * dt;
      if (player.s >= TRACK_LEN) {
        player.s -= TRACK_LEN;
        const lapMs = (raceTime - player.lapStart) * 1000;
        if (lapMs > 0 && (!bestLapMs || lapMs < bestLapMs)) bestLapMs = lapMs;
        player.lap++;
        player.lapStart = raceTime;
        if (player.lap > LAPS) { player.finished = true; finishRace(); }
      }
      // cones: jogador perde 40% da velocidade e derruba o cone
      for (const c of cones) {
        if (!c.standing) continue;
        const ds = Math.abs(((player.s - c.s + TRACK_LEN * 1.5) % TRACK_LEN) - TRACK_LEN * 0.5);
        if (ds < 1.3 && Math.abs(player.lat - c.lat) < 1.0) {
          c.standing = false;
          c.group.rotation.z = Math.PI / 2 * (player.lat >= c.lat ? 1 : -1);
          c.group.position.y = 0.05;
          player.speed *= 0.6;
        }
      }
    } else if (phase === 'finished') {
      // jogador desacelera até parar
      player.speed = Math.max(0, player.speed - 20 * dt);
      player.s += player.speed * dt;
      if (player.s >= TRACK_LEN) player.s -= TRACK_LEN;
    }

    // ---------- pads de boost (todos os pilotos) ----------
    for (const r of riders) {
      if (phase === 'countdown') continue;
      for (let pi = 0; pi < pads.length; pi++) {
        const pad = pads[pi];
        const key = `${pi}:${r.lap}`;
        const ds = Math.abs(((r.s - pad.s + TRACK_LEN * 1.5) % TRACK_LEN) - TRACK_LEN * 0.5);
        if (ds < 2.2 && Math.abs(r.lat - pad.lat) < 1.8 && !r.boostUsed.has(key)) {
          r.boostUsed.add(key);
          r.boostUntil = raceTime + BOOST_SECS;
        }
      }
    }
    // brilho dos pads pulsando
    for (const pad of pads) pad.mat.opacity = 0.65 + 0.3 * Math.sin(t * 4);

    // ---------- bots ----------
    for (const r of riders) {
      if (r.isPlayer) continue;
      if (phase === 'countdown') continue;
      if (r.finished) {
        // bot que já terminou desacelera até parar (não conta mais voltas)
        r.speed = Math.max(0, r.speed - 20 * dt);
        r.s += r.speed * dt;
        if (r.s >= TRACK_LEN) r.s -= TRACK_LEN;
        continue;
      }
      const boosting = raceTime < r.boostUntil;
      const target = r.targetSpeed * (boosting ? BOOST_MULT : 1);
      r.speed = THREE.MathUtils.damp(r.speed, target, 1.2, dt);
      // troca de faixa devagar + desvio simples de cone
      r.latTimer -= dt;
      if (r.latTimer <= 0) {
        r.latTimer = 2 + Math.random() * 2;
        r.latTarget = (Math.random() - 0.5) * 7;
      }
      for (const c of cones) {
        if (!c.standing) continue;
        const ahead = (c.s - r.s + TRACK_LEN) % TRACK_LEN;
        if (ahead > 0 && ahead < 16 && Math.abs(r.lat - c.lat) < 1.6) {
          r.latTarget = clamp(c.lat + (c.lat >= 0 ? -3 : 3), -LAT_LIMIT, LAT_LIMIT);
        }
      }
      r.lat = THREE.MathUtils.damp(r.lat, clamp(r.latTarget, -LAT_LIMIT, LAT_LIMIT), 1.5, dt);
      r.s += r.speed * dt;
      if (r.s >= TRACK_LEN) {
        r.s -= TRACK_LEN;
        r.lap++;
        if (r.lap > LAPS && !r.finished) { r.finished = true; r.finishMs = raceTime * 1000; }
      }
    }

    // ---------- posiciona motos, gira rodas, inclina ----------
    for (const r of riders) {
      r.totalDist = (Math.min(r.lap, LAPS + 1) - 1) * TRACK_LEN + r.s;
      placeRider(r);
      const lean = r.isPlayer ? -r.steerSmooth * 0.28 : clamp((r.latTarget - r.lat) * 0.06, -0.2, 0.2);
      r.bike.lean.rotation.z = THREE.MathUtils.damp(r.bike.lean.rotation.z, lean, 8, dt);
      r.bike.lean.rotation.x = THREE.MathUtils.damp(r.bike.lean.rotation.x, r.isPlayer && (keys.arrowup || keys.w || input.gas) ? -0.05 : 0, 6, dt);
      const spin = (r.speed * dt) / 0.32;
      for (const w of r.bike.wheels) w.rotation.x += spin;
      // balanço do motor parado no countdown
      if (phase === 'countdown') r.bike.group.position.y = Math.sin(t * 22 + r.idx * 2) * 0.015;
      else r.bike.group.position.y = 0;
    }

    // ---------- câmera de perseguição ----------
    {
      const p = player.bike.group.position;
      const tan = curve.getTangentAt(((player.s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / TRACK_LEN);
      _fwd.set(tan.x, 0, tan.z).normalize();
      _camTarget.set(p.x - _fwd.x * 7.5, 3.4, p.z - _fwd.z * 7.5);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 4.5, dt);
      camera.lookAt(p.x + _fwd.x * 8, 1.1, p.z + _fwd.z * 8);
      // sombra segue o jogador
      sun.position.set(p.x + 25, 42, p.z + 18);
      sun.target.position.set(p.x, 0, p.z);
    }

    updateHud();
    renderer.render(scene, camera);
  });

  return {
    restart() { resetRace(); },
    dispose() {
      stopLoop();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      disposeObjectTree(scene);
      asphaltTex.dispose();
      grassTex.dispose();
      crowdTex.dispose();
      checkerTex.dispose();
      boostTex.dispose();
      for (const tx of signTexs) tx.dispose();
      disposeRenderer(renderer, envTex);
      container.innerHTML = '';
    },
  };
}
