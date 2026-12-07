// Baús 3D (Raro, Lendário e Místico) desenhados com three.js, sem imagem.
// Qualquer <canvas data-chest3d="bau_raro|bau_lendario|bau_mistico"> na página é animado aqui.
import * as THREE from '/vendor/three/build/three.module.js';

const STYLES = {
  bau_raro: { wood: 0x6b3a1f, trim: 0xd4a017, glow: 0xff6a00, light: 0xff8c2a, bg: 'fire' },
  bau_lendario: { wood: 0x9b1b24, trim: 0xf5c542, glow: 0xffd34d, light: 0xffe08a, bg: 'royal' },
  bau_mistico: { wood: 0x1e1b4b, trim: 0x67e8f9, glow: 0xa855f7, light: 0x93c5fd, bg: 'galaxy' },
  saco_arvore: { wood: 0xb91c1c, trim: 0xfacc15, glow: 0x22c55e, light: 0xfde68a, bg: 'xmas' },
};
const SIZE = 160;

let renderer = null;
const scenes = {};

// Saco de Árvore: saco vermelho amarrado com uma mini árvore de Natal saindo do topo.
function buildSack(kind) {
  const st = STYLES[kind];
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const sackMat = new THREE.MeshStandardMaterial({ color: st.wood, roughness: 0.8, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: st.trim, roughness: 0.3, metalness: 0.8 });
  const glowMat = new THREE.MeshStandardMaterial({ color: st.glow, emissive: st.glow, emissiveIntensity: 1, roughness: 0.5 });
  const extras = [];

  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.75, 28, 20), sackMat);
  bag.scale.set(1, 0.95, 0.9);
  bag.position.y = 0.7;
  group.add(bag);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.4, 20), sackMat);
  neck.position.y = 1.35;
  group.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 10, 24), trimMat);
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 1.45;
  group.add(tie);
  // pontas do laço
  [-1, 1].forEach((s) => {
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 8), trimMat);
    l.position.set(s * 0.2, 1.38, 0.2);
    l.rotation.z = s * 0.9;
    group.add(l);
  });
  // mini árvore de Natal
  const green = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
  [[0.38, 0.45, 1.7], [0.3, 0.4, 1.98], [0.2, 0.36, 2.24]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), green);
    c.position.y = y;
    group.add(c);
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glowMat);
  star.position.y = 2.5;
  group.add(star); extras.push(star);
  // enfeites
  [[0.22, 1.72, 0.2], [-0.2, 1.95, 0.15], [0.1, 2.18, -0.12]].forEach(([x, y, z], i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xef4444 : 0x38bdf8, emissive: i % 2 ? 0x7f1d1d : 0x0c4a6e, emissiveIntensity: 0.8 }));
    b.position.set(x, y, z);
    group.add(b);
  });
  // listras brancas do saco
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 8, 40), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 0.55;
  stripe.scale.set(1, 0.9, 1);
  group.add(stripe);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 1.1);
  dir.position.set(2, 3, 3);
  scene.add(dir);
  const pt = new THREE.PointLight(st.light, 2, 8);
  pt.position.set(0, 2, 1.8);
  scene.add(pt);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(2.8, 2.1, 4.2);
  camera.lookAt(0, 1.2, 0);
  return { scene, camera, group, glowMat, extras, pt };
}

function buildChest(kind) {
  if (kind === 'saco_arvore') return buildSack(kind);
  const st = STYLES[kind];
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);

  const bodyMat = new THREE.MeshStandardMaterial({ color: st.wood, roughness: 0.55, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: st.trim, roughness: 0.25, metalness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({ color: st.glow, emissive: st.glow, emissiveIntensity: 1.2, roughness: 0.4 });

  // corpo
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.0), bodyMat);
  body.position.y = 0.45;
  group.add(body);

  // tampa arredondada: meio cilindro com eixo em X
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 32, 1, false, 0, Math.PI), bodyMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.9;
  group.add(lid);

  // faixas e fecho dourados
  [-0.5, 0.5].forEach((x) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 1.06), trimMat);
    strap.position.set(x, 0.95, 0);
    group.add(strap);
  });
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), trimMat);
  lock.position.set(0, 0.7, 0.53);
  group.add(lock);
  const keyhole = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  keyhole.position.set(0, 0.68, 0.58);
  group.add(keyhole);

  const extras = [];
  if (kind === 'bau_raro') {
    // chamas saindo das laterais e do topo
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 10), glowMat);
      f.position.set(-0.7 + i * 0.23, 1.45 + (i % 2) * 0.05, 0.2 * Math.sin(i));
      group.add(f); extras.push(f);
    }
    const emb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff2200, emissiveIntensity: 1 }));
    emb.position.set(0, 0.7, 0.6);
    group.add(emb);
  }
  if (kind === 'bau_lendario') {
    // coroa dourada no topo
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.14, 24), trimMat);
    base.position.y = 1.5;
    group.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 8), trimMat);
      p.position.set(Math.cos(a) * 0.26, 1.7, Math.sin(a) * 0.26);
      group.add(p);
    }
    // joias na frente
    const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, metalness: 0.2, roughness: 0.1 }));
    ruby.position.set(0, 0.45, 0.54);
    group.add(ruby);
    [-0.5, 0.5].forEach((x) => {
      const g2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1e3a8a, metalness: 0.2, roughness: 0.1 }));
      g2.position.set(x, 0.45, 0.54);
      group.add(g2);
    });
  }
  if (kind === 'bau_mistico') {
    // estrelas brilhando nas laterais
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glowMat);
      s.position.set(-0.72 + (i % 5) * 0.36, 0.25 + (i > 4 ? 0.35 : 0), i % 2 ? 0.51 : -0.51);
      group.add(s); extras.push(s);
    }
    // anel tipo dragão em volta do topo
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 10, 48), glowMat);
    ring.rotation.x = Math.PI / 2.6;
    ring.position.y = 1.5;
    group.add(ring); extras.push(ring);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), glowMat);
    orb.position.set(0, 1.9, 0);
    group.add(orb); extras.push(orb);
  }

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dir = new THREE.DirectionalLight(0xffffff, 1.1);
  dir.position.set(2, 3, 3);
  scene.add(dir);
  const pt = new THREE.PointLight(st.light, 2.2, 8);
  pt.position.set(0, 1.6, 1.6);
  scene.add(pt);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(2.6, 2.0, 3.6);
  camera.lookAt(0, 0.85, 0);

  return { scene, camera, group, glowMat, extras, pt };
}

function ensureRenderer() {
  if (renderer) return renderer;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE);
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

function tick(time) {
  requestAnimationFrame(tick);
  const views = document.querySelectorAll('canvas[data-chest3d]');
  if (!views.length) return;
  let r;
  try { r = ensureRenderer(); } catch { return; }
  const t = time / 1000;
  views.forEach((cv) => {
    const kind = cv.dataset.chest3d;
    if (!STYLES[kind]) return;
    const s = (scenes[kind] ||= buildChest(kind));
    s.group.rotation.y = Math.sin(t * 0.8) * 0.55;
    const pulse = 0.9 + Math.sin(t * 2.4) * 0.35;
    s.glowMat.emissiveIntensity = pulse;
    s.pt.intensity = 1.6 + Math.sin(t * 2) * 0.6;
    r.render(s.scene, s.camera);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    if (cv.width !== SIZE) { cv.width = SIZE; cv.height = SIZE; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(r.domElement, 0, 0, cv.width, cv.height);
  });
}
requestAnimationFrame(tick);
