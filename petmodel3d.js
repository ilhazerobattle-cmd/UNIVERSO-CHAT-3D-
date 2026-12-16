// Pets 3D de carne e osso: animais sólidos, opacos, em pé no chão, ao lado do personagem.
// Cada pet é um THREE.Group com os pés em y = 0. userData.update(elapsed) faz a animação de respiração e cauda.
import * as THREE from '/vendor/three/build/three.module.js';

const skin = (color, rough = 0.62) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
const dark = () => new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 0.4 });
const eyeWhite = () => new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
const glow = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 });
const bone = () => new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.85 });

function part(geo, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => part(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z, sx, sy, sz);

// Perna com articulação no topo: o pivô fica na anca e a pata desce até o chão.
function leg(length, radius, mat, x, y, z) {
  const g = new THREE.Group();
  const seg = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 12), mat);
  seg.position.y = -(length / 2 + radius); seg.castShadow = true;
  const paw = ball(radius * 1.25, dark(), 0, -(length + radius * 2) + radius * 0.4, radius * 0.3, 1.2, 0.6, 1.5);
  g.add(seg, paw);
  g.position.set(x, y, z);
  return g;
}

// Olhos chibi: grandes, pretos e brilhantes, com pontinho de luz (design fofinho aprovado).
// Correção 15/12: olho bem pra FORA da cabeça, com fundo branco atrás — antes vários pets
// ficavam sem olho visível (olho enterrado na cabeça, na juba/máscara ou sumindo no pelo escuro).
function eyes(group, x, y, zSpread, r = 0.035) {
  const R = r * 1.7, fx = x + R * 0.85; // centro do olho pra frente da superfície da cabeça
  for (const s of [-1, 1]) {
    group.add(ball(R * 1.18, eyeWhite(), fx - R * 0.35, y, s * zSpread, 0.7, 1.18, 1.05)); // fundo branco (contraste)
    group.add(ball(R, dark(), fx, y, s * zSpread, 0.8, 1.18, 1));
    group.add(ball(R * 0.36, eyeWhite(), fx + R * 0.55, y + R * 0.45, s * zSpread + R * 0.3));
    group.add(ball(R * 0.17, eyeWhite(), fx + R * 0.6, y - R * 0.38, s * zSpread - R * 0.25));
  }
}
// Bochecha rosada fofa, dos dois lados da carinha.
function blush(group, x, y, zSpread, r = 0.035) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.9, transparent: true, opacity: 0.75 });
  for (const s of [-1, 1]) group.add(ball(r, mat, x, y, s * zSpread, 0.45, 0.7, 1.15));
}

// ---------- Quadrúpedes: lobo, cão, gato, coelho, raposa, panda, unicórnio, dragão ----------
function quadruped(o) {
  const root = new THREE.Group();
  const legLen = (o.legLen ?? 0.2) * 0.72, legR = (o.legR ?? 0.055) * 1.15; // perninha curta e grossa (chibi)
  const hipY = legLen + legR * 2 + 0.01;
  const bodyY = hipY + 0.12, bodyScale = o.bodyScale ?? 1;
  const bodyMat = skin(o.body), bellyMat = skin(o.belly ?? o.body);

  const torso = ball(0.25 * bodyScale, bodyMat, 0, bodyY, 0, 1.12, 0.92, 0.98); // corpo redondinho
  const belly = ball(0.2 * bodyScale, bellyMat, 0.02, bodyY - 0.06, 0, 1.15, 0.6, 0.8);
  root.add(torso, belly);
  if (o.stripes) for (let i = 0; i < 5; i++) root.add(ball(0.05, dark(), 0.18 - i * 0.1, bodyY + 0.02, 0.22, 0.5, 1.6, 0.25));
  if (o.cracks) for (let i = 0; i < 7; i++) root.add(part(new THREE.CapsuleGeometry(0.012, 0.12, 4, 6), glow(o.cracks), 0.2 - i * 0.07, bodyY + (i % 2 ? 0.06 : -0.04), (i % 2 ? 0.2 : -0.2), 1, 1, 1).rotateZ(i * 0.6));

  const legColor = o.legs ?? o.body;
  const legsArr = [];
  // trote diagonal: frente direita e traseira esquerda andam juntas
  for (const [x, z, ph] of [[0.18, 0.13, 0], [0.18, -0.13, Math.PI], [-0.18, 0.13, Math.PI], [-0.18, -0.13, 0]]) {
    const L = taperLeg(legLen + legR * 1.4, legR, legR * 0.6, skin(legColor), x, hipY, z); L.userData.phase = ph; root.add(L); legsArr.push(L);
  }

  // Cabeça e focinho
  const headY = bodyY + 0.22 * bodyScale, headX = 0.32 * bodyScale;
  const head = new THREE.Group(); head.position.set(headX, headY, 0);
  if (o.maneBall) head.add(ball(0.24, skin(o.maneBall, 0.9), -0.05, 0.0, 0, 1, 1, 0.95));
  head.add(ball(0.215 * (o.headScale ?? 1), bodyMat, 0, 0, 0, 1, 0.94, 1.02)); // cabeção chibi
  const snoutLen = (o.snout ?? 0.1) * 0.62; // focinho curtinho
  const sLen = 0.06 + snoutLen * 1.4;   // focinho cônico: mais largo na base, mais fino na ponta
  const snoutMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.036, sLen, 14), bellyMat);
  snoutMesh.rotation.z = Math.PI / 2; snoutMesh.position.set(0.08 + sLen / 2, -0.025, 0); snoutMesh.castShadow = true;
  head.add(snoutMesh);
  head.add(ball(0.03, dark(), 0.08 + sLen, -0.01, 0, 1.1, 0.9, 1)); // nariz
  if (o.mask) head.add(ball(0.15, dark(), 0.02, 0.02, 0, 1, 0.8, 1.05));
  eyes(head, 0.155, 0.045, 0.095, o.eyeR ?? 0.034);
  blush(head, 0.14, -0.045, 0.145, 0.04);

  // Orelhas
  const earMat = skin(o.ear ?? o.body);
  const earLen = (o.earLen ?? 0.09) * 1.25, earGeo = new THREE.ConeGeometry(0.062, earLen, 10);
  if (o.longEars) {
    for (const s of [-1, 1]) {
      const e = part(new THREE.CapsuleGeometry(0.035, 0.22, 6, 10), earMat, -0.02, 0.22, s * 0.06);
      e.rotation.z = -0.12; head.add(e);
    }
  } else {
    for (const s of [-1, 1]) { head.add(part(earGeo, earMat, -0.04, 0.2, s * 0.11)); head.add(part(new THREE.ConeGeometry(0.032, earLen * 0.62, 8), skin(0xf9a8d4), -0.015, 0.19, s * 0.11)); }
  }

  // Crina (cavalos): cones de chama ou de cristal ao longo do pescoço
  if (o.mane) for (let i = 0; i < 4; i++) head.add(part(new THREE.ConeGeometry(0.03, 0.1, 8), skin(o.mane, 0.4), -0.04 - i * 0.04, 0.14 - i * 0.03, 0).rotateZ(0.3 + i * 0.1));
  // Chifre (unicórnio) ou crista/chifres (dragão)
  if (o.horn) head.add(part(new THREE.ConeGeometry(0.035, 0.26, 12), skin(o.horn, 0.3), 0.12, 0.25, 0));
  if (o.horns) for (const s of [-1, 1]) head.add(part(new THREE.ConeGeometry(0.035, 0.16, 10), bone(), -0.02, 0.2, s * 0.09));

  root.add(head);

  // Cauda: pivô na base para a animação
  const tail = new THREE.Group(); tail.position.set(-0.3 * bodyScale, bodyY + 0.05, 0);
  const tailLen = o.tailLen ?? 0.22, tailR = o.tailR ?? 0.04;
  const tailMesh = part(new THREE.CapsuleGeometry(tailR, tailLen, 6, 10), skin(o.tail ?? o.body), -tailLen / 2, 0.04, 0);
  tailMesh.rotation.z = o.tailUp ? 0.9 : 0.35;
  tail.add(tailMesh);
  if (o.tipColor) tail.add(ball(tailR * 1.25, skin(o.tipColor), -tailLen * 0.85, 0.12, 0));
  root.add(tail);

  // Asas de dragão
  if (o.wings) {
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 3), skin(o.wings, 0.5));
      wing.geometry.translate(0, -0.21, 0);
      wing.position.set(-0.05, bodyY + 0.14, s * 0.18);
      wing.rotation.set(s * 0.35, 0, s * 1.5);
      wing.castShadow = true; root.add(wing);
    }
  }

  root.userData.update = (t, dt = 0, walk = 0) => {
    root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk;
    const ph = root.userData.stride;
    for (const L of legsArr) L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk;
    root.position.y = Math.abs(Math.sin(ph)) * 0.02 * walk; // quique de cada passada
    tail.rotation.y = Math.sin(t * 3.2 + ph * 0.5) * (0.35 + 0.25 * walk);
    torso.scale.y = 0.92 + Math.sin(t * 2.2) * 0.02;
  };
  return root;
}

// ---------- Aves: pavão, pinguim, coruja ----------
function bird(o) {
  const root = new THREE.Group();
  if (o.kind === 'penguin') {
    const body = ball(0.23, skin(0x1f2937), 0, 0.29, 0, 0.98, 1.22, 0.92);
    const belly = ball(0.17, skin(0xffffff), 0.06, 0.27, 0, 0.72, 1.15, 0.74);
    const head = ball(0.175, skin(0x1f2937), 0, 0.57, 0);
    root.add(ball(0.13, skin(0xffffff), 0.09, 0.55, 0, 0.82, 0.95, 0.92)); // carinha branca
    const beak = part(new THREE.ConeGeometry(0.038, 0.1, 10), skin(0xf59e0b, 0.4), 0.19, 0.53, 0);
    beak.rotation.z = -Math.PI / 2;
    root.add(body, belly, head, beak);
    eyes(root, 0.175, 0.59, 0.065, 0.027);
    blush(root, 0.13, 0.5, 0.115, 0.032);
    if (o.scarf) { const sc = part(new THREE.TorusGeometry(0.15, 0.045, 10, 22), skin(0x38bdf8, 0.9), 0, 0.44, 0); sc.rotation.x = Math.PI / 2; root.add(sc); root.add(ball(0.05, skin(0x0284c7, 0.9), 0.13, 0.33, 0.08, 0.7, 1.7, 0.9)); }
    for (const s of [-1, 1]) {
      const flip = ball(0.05, skin(0x111827), 0, 0.3, s * 0.2, 0.5, 1.8, 0.8);
      flip.rotation.z = s * 0.3; root.add(flip);
      const foot = ball(0.06, skin(0xf59e0b, 0.4), 0.05, 0.02, s * 0.1, 1.8, 0.4, 1.2);
      root.add(foot);
    }
    root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; root.position.y = Math.abs(Math.sin(root.userData.stride)) * 0.025 * walk; };
    return root;
  }
  if (o.kind === 'owl') {
    const body = ball(0.23, skin(o.body ?? 0x92400e), 0, 0.29, 0, 1.02, 1.18, 0.95);
    const chest = ball(0.16, skin(o.chest ?? 0xd6a46a), 0.08, 0.26, 0, 0.8, 1.1, 0.74);
    const head = ball(0.215, skin(o.body ?? 0x92400e), 0, 0.58, 0, 1, 0.92, 1.05);
    if (o.stars) for (let i = 0; i < 7; i++) root.add(part(new THREE.OctahedronGeometry(0.016, 0), glow(0xfde68a), 0.16 + (i % 3) * 0.03, 0.16 + i * 0.045, (i - 3) * 0.045));
    for (const s of [-1, 1]) {
      root.add(part(new THREE.ConeGeometry(0.05, 0.16, 10), skin(o.body ?? 0x78350f), -0.02, 0.78, s * 0.11));
      root.add(ball(0.078, eyeWhite(), 0.14, 0.6, s * 0.085));
      root.add(ball(0.055, o.eyeGlow ? glow(o.eyeGlow) : dark(), 0.185, 0.6, s * 0.085, 0.65, 1.1, 1));
      root.add(ball(0.017, eyeWhite(), 0.215, 0.64, s * 0.085 + 0.015));
      root.add(part(new THREE.ConeGeometry(0.03, 0.06, 8), skin(0xf59e0b), 0.17, 0.54, 0, 1, 1, 1).rotateZ(-Math.PI / 2));
      const foot = ball(0.05, skin(0xf59e0b), 0.03, 0.03, s * 0.09, 1.4, 0.5, 1.2);
      root.add(foot);
    }
    root.add(body, chest, head);
    blush(root, 0.15, 0.5, 0.14, 0.035);
    root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; root.position.y = Math.abs(Math.sin(root.userData.stride)) * 0.02 * walk; head.rotation.y = Math.sin(t * 0.9) * 0.25; };
    return root;
  }
  // pavão
  const body = ball(0.16, skin(0x0e7490), 0, 0.42, 0, 1.2, 1, 0.9);
  const neck = part(new THREE.CapsuleGeometry(0.035, 0.12, 6, 10), skin(0x0891b2), 0.1, 0.62, 0); neck.rotation.z = -0.4;
  const head = ball(0.105, skin(0x0891b2), 0.18, 0.74, 0);
  root.add(body, neck, head);
  root.add(part(new THREE.ConeGeometry(0.03, 0.08, 8), skin(0xf59e0b), 0.25, 0.73, 0).rotateZ(-Math.PI / 2));
  eyes(root, 0.235, 0.76, 0.045, 0.018);
  blush(root, 0.22, 0.7, 0.075, 0.024);
  for (const s of [-1, 1]) root.add(leg(0.2, 0.02, skin(0xf59e0b), 0, 0.3, s * 0.06).translateX(0));
  // cauda em leque, com "olhos" de pena
  const fan = new THREE.Group(); fan.position.set(-0.14, 0.5, 0);
  const colors = [0x16a34a, 0x0d9488, 0x2563eb, 0x7c3aed, 0x0891b2];
  for (let i = 0; i < 9; i++) {
    const a = -1.1 + i * 0.275;
    const feather = ball(0.04, skin(colors[i % colors.length]), -Math.cos(a) * 0.25, 0.24 + Math.sin(a) * 0.25, 0, 0.6, 2.4, 0.5);
    feather.rotation.z = a * -0.5;
    const eye = ball(0.02, skin(0xfbbf24), -Math.cos(a) * 0.25, 0.24 + Math.sin(a) * 0.25 + 0.03, 0.005, 1, 1, 0.5);
    fan.add(feather, eye);
  }
  root.add(fan);
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; root.position.y = Math.abs(Math.sin(root.userData.stride)) * 0.025 * walk; fan.rotation.z = Math.sin(t * 1.4) * 0.05; };
  return root;
}


function phoenix() {
  const root = new THREE.Group();
  const body = ball(0.19, skin(0xc4b5fd, 0.5), 0, 0.42, 0, 1, 1.1, 0.9);
  const chest = ball(0.14, skin(0xf0abfc, 0.5), 0.06, 0.38, 0, 0.9, 1.1, 0.8);
  const head = ball(0.155, skin(0xc4b5fd, 0.5), 0.1, 0.6, 0);
  root.add(body, chest, head);
  eyes(root, 0.215, 0.63, 0.065, 0.026);
  blush(root, 0.2, 0.56, 0.1, 0.03);
  root.add(part(new THREE.ConeGeometry(0.02, 0.06, 6), skin(0xfbbf24, 0.3), 0.22, 0.58, 0).rotateZ(-Math.PI / 2));
  // coroa de estrelas
  for (let i = 0; i < 3; i++) root.add(part(new THREE.OctahedronGeometry(0.03, 0), glow(0xfde68a), 0.06 + i * 0.04, 0.78 + (i === 1 ? 0.03 : 0), 0));
  const wings = [];
  for (const s2 of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(-0.02, 0.5, s2 * 0.14); w.rotation.z = -0.2 * s2 ; root.add(w); wings.push(w);
    for (let k = 0; k < 6; k++) {
      const f = ball(0.06 - k * 0.004, skin(k % 2 ? 0x7c3aed : 0xf9a8d4, 0.4), -k * 0.07, 0.04 + k * 0.03, 0, 2.4, 0.5, 0.5);
      f.rotation.z = 0.1 * k; w.add(f);
      w.add(ball(0.012, glow(0xfff7ed), -k * 0.07, 0.04 + k * 0.03, s2 * 0.01));
    }
  }
  // cauda longa em penas
  const tail = new THREE.Group(); tail.position.set(-0.14, 0.36, 0); root.add(tail);
  for (let i = 0; i < 4; i++) tail.add(ball(0.035, skin(i % 2 ? 0xf472b6 : 0xa78bfa, 0.4), -0.04 - i * 0.03, -0.12 - i * 0.04, (i - 1.5) * 0.05, 0.6, 2.6, 0.5));
  for (const s2 of [-1, 1]) root.add(leg(0.14, 0.015, skin(0xfbbf24, 0.3), 0, 0.3, s2 * 0.05));
  root.userData.update = (t, dt = 0, walk = 0) => {
    root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk;
    root.position.y = Math.abs(Math.sin(root.userData.stride)) * 0.02 * walk + Math.sin(t * 2) * 0.005;
    wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (-0.2 + Math.sin(t * 2.5) * 0.12); });
    tail.rotation.y = Math.sin(t * 2.0) * 0.12;
  };
  return root;
}

// ---------- Kraken: manto roxo com oito tentáculos reais no chão ----------
function kraken() {
  const root = new THREE.Group();
  const mantle = ball(0.22, skin(0x7c3aed), 0, 0.31, 0, 1.02, 1.12, 0.98);
  root.add(mantle, ball(0.16, skin(0x7c3aed), 0, 0.2, 0, 1, 0.6, 1));
  eyes(root, 0.15, 0.35, 0.09, 0.042);
  blush(root, 0.15, 0.25, 0.14, 0.04);
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const arm = new THREE.Group(); arm.position.set(Math.cos(a) * 0.14, 0.12, Math.sin(a) * 0.14); arm.rotation.y = -a;
    for (let k = 0; k < 4; k++) {
      const r = 0.05 - k * 0.009;
      const seg = ball(r, skin(0x8b5cf6, 0.5), 0.08 + k * 0.07, -0.02 - k * 0.018 + Math.sin(k) * 0.01, 0, 1.2, 1, 1);
      arm.add(seg);
    }
    root.add(arm); arms.push(arm);
  }
  root.userData.update = (t) => arms.forEach((arm, i) => { arm.rotation.z = Math.sin(t * 1.5 + i) * 0.08; });
  return root;
}

// ---------- Alien cristalino: humanoide, cabeça grande e olhos pretos ----------
function alien() {
  const root = new THREE.Group();
  const skinMat = skin(0x22d3ee, 0.4);
  const torso = ball(0.13, skinMat, 0, 0.3, 0, 1, 1.3, 0.8);
  const head = ball(0.2, skinMat, 0, 0.6, 0, 1, 1.05, 1);
  root.add(torso, head);
  const legsA = [];
  for (const s of [-1, 1]) {
    head.add(ball(0.095, dark(), 0.15, -0.02, s * 0.075, 0.6, 1.4, 0.9));
    head.add(ball(0.02, eyeWhite(), 0.2, 0.05, s * 0.075 + 0.02));
    const L = leg(0.2, 0.03, skinMat, 0, 0.25, s * 0.07); L.userData.phase = s > 0 ? Math.PI : 0; root.add(L); legsA.push(L);
    const arm = leg(0.18, 0.025, skinMat, 0, 0.46, s * 0.15); arm.rotation.x = s * 0.2; root.add(arm);
  }
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsA.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; }); head.rotation.z = Math.sin(t * 1.3) * 0.05; };
  return root;
}

// ---------- Rex nebuloso: dinossauro bípede, cauda longa e dentes ----------
function rex() {
  const root = new THREE.Group();
  const mat = skin(0x4d7c0f, 0.7);
  const torso = new THREE.Group(); torso.position.set(0, 0.36, 0); torso.rotation.z = -0.35;
  torso.add(ball(0.2, mat, 0, 0, 0, 1.4, 0.9, 0.9));
  const head = new THREE.Group(); head.position.set(0.22, 0.2, 0); torso.add(head);
  head.add(ball(0.19, mat, 0, 0, 0, 1.22, 0.92, 0.95)); // cabeção chibi
  head.add(ball(0.09, skin(0x65a30d), 0.18, -0.03, 0, 1.8, 0.7, 0.8));
  for (const s of [-1, 1]) {
    head.add(ball(0.058, eyeWhite(), 0.155, 0.065, s * 0.1, 0.7, 1.18, 1.05));
    head.add(ball(0.05, dark(), 0.185, 0.065, s * 0.1, 0.8, 1.18, 1)); head.add(ball(0.017, eyeWhite(), 0.218, 0.095, s * 0.1 + 0.014));
    head.add(part(new THREE.ConeGeometry(0.015, 0.035, 6), bone(), 0.24, -0.06, s * 0.04).rotateZ(Math.PI));
  }
  blush(head, 0.14, -0.03, 0.14, 0.038);
  root.add(torso);
  const legsR = [];
  for (const s of [-1, 1]) {
    const L = leg(0.22, 0.045, mat, 0, 0.34, s * 0.11); L.userData.phase = s > 0 ? Math.PI : 0; root.add(L); legsR.push(L);
    const arm = leg(0.09, 0.02, mat, 0.2, 0.42, s * 0.1); arm.rotation.z = -0.5; root.add(arm);
  }
  const tail = new THREE.Group(); tail.position.set(-0.12, 0.36, 0); root.add(tail);
  tail.add(part(new THREE.CapsuleGeometry(0.05, 0.3, 6, 10), mat, -0.16, -0.02, 0).rotateZ(1.3));
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsR.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; }); tail.rotation.y = Math.sin(t * 2.4) * 0.12; head.rotation.z = Math.sin(t * 1.1) * 0.03; };
  return root;
}


// ---------- Duendinho Pelúcia (original, inspirado em bonecos de pelúcia com dentinhos) ----------
function plush() {
  const root = new THREE.Group();
  const fur = skin(0xf5d0fe, 0.95), inner = skin(0xfce7f3, 0.9);
  const body = ball(0.19, fur, 0, 0.3, 0, 1, 1.05, 0.95);
  const head = new THREE.Group(); head.position.set(0, 0.58, 0); root.add(head);
  head.add(ball(0.22, fur, 0, 0, 0, 1.05, 0.95, 1));
  for (const s of [-1, 1]) {
    head.add(part(new THREE.ConeGeometry(0.1, 0.3, 4), fur, -0.02, 0.28, s * 0.16).rotateZ(s * 0.2));
    head.add(part(new THREE.ConeGeometry(0.1, 0.16, 4), inner, -0.02, 0.2, s * 0.12).rotateZ(s * 0.2));
    head.add(ball(0.09, eyeWhite(), 0.17, 0.04, s * 0.09, 0.8, 1.2, 0.8));
    head.add(ball(0.06, dark(), 0.2, 0.03, s * 0.09, 0.8, 1.2, 0.8));
    head.add(ball(0.018, eyeWhite(), 0.24, 0.07, s * 0.09 + 0.015));
    head.add(part(new THREE.ConeGeometry(0.02, 0.07, 6), bone(), 0.2, -0.1, s * 0.05).rotateZ(Math.PI));
    head.add(part(new THREE.ConeGeometry(0.018, 0.06, 6), bone(), 0.19, -0.1, -s * 0.03).rotateZ(Math.PI));
  }
  head.add(ball(0.055, dark(), 0.23, -0.02, 0, 1, 0.8, 1.6));
  head.add(ball(0.12, inner, 0.14, -0.08, 0, 1.2, 0.55, 1.2)); // queixo/boca
  const legsP = [];
  for (const s of [-1, 1]) {
    const L = leg(0.14, 0.05, fur, 0, 0.12, s * 0.1); L.userData.phase = s > 0 ? Math.PI : 0; root.add(L); legsP.push(L);
    root.add(ball(0.06, fur, 0.02, 0.12, s * 0.14 + 0, 1, 1, 0.9));
  }
  root.add(body);
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsP.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; }); head.rotation.z = Math.sin(t * 1.6) * 0.06; body.scale.y = 1.05 + Math.sin(t * 2.4) * 0.02; };
  return root;
}


// ---------- Bichos de fogo e gelo (lobos, cavalo e dragões): proporções de animal, pelagem natural ----------
// O corpo é sólido e opaco. O brilho fica só nas brasas, no gelo e nos olhos.
const accentMat = (color, k = 0.25) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });

// Perna que afina do quadril até a pata. O pivô fica no topo (quadril) e a pata toca o chão em y = 0.
function taperLeg(len, rTop, rBot, mat, x, y, z) {
  const g = new THREE.Group();
  const seg = new THREE.Mesh(new THREE.CylinderGeometry(rBot, rTop, len, 12), mat);
  seg.position.y = -len / 2; seg.castShadow = true;
  const knee = ball(rTop * 1.02, mat, 0, -len * 0.02, 0);
  const paw = part(new THREE.SphereGeometry(rBot * 1.35, 14, 10), dark(), 0.025, -(len + rTop * 0.15), rBot * 0.25, 1.2, 0.55, 1.5);
  g.add(seg, knee, paw);
  g.position.set(x, y, z);
  return g;
}

function beast(o) {
  const root = new THREE.Group();
  const S = o.size ?? 1, hs = (o.headSize ?? 1) * 1.32, bl = o.bodyLen ?? 1; // cabeção chibi
  const legLen = o.legLen * S * 0.74, legR = o.legR * S * 1.18; // perninha curta e grossa
  const pivotY = legLen + legR * 0.6;           // quadril e ombro, com a pata encostando no chão
  const bodyY = pivotY + 0.1 * S;
  const coat = skin(o.coat, o.rough ?? 0.78);
  const under = skin(o.under ?? o.coat, 0.85);
  const legMat = skin(o.legs ?? o.coat, 0.8);
  const acc = accentMat(o.accent, o.accentGlow ?? 0.25);
  const eyeMat = new THREE.MeshStandardMaterial({ color: o.eye, emissive: o.eye, emissiveIntensity: 0.35, roughness: 0.2 });
  const spikeMat = o.spikeMat === 'coat' ? coat : acc;

  // Tronco: garupa e peito em elipsoides; barriga mais clara por baixo
  root.add(ball(0.22 * S, coat, -0.06 * S, bodyY, 0, 1.35 * bl, 0.86, 0.95));
  root.add(ball(0.2 * S, coat, 0.12 * S, bodyY + 0.02 * S, 0, 1.1 * bl, 0.95, 1));
  root.add(ball(0.15 * S, under, 0.02 * S, bodyY - 0.08 * S, 0, 1.45 * bl, 0.7, 0.9));

  // Pescoço inclinado e cabeça na ponta dele
  const nl = 0.14 * S * (o.neckLen ?? 1), tilt = o.neck ?? 0.5, nh = nl / 2 + 0.085 * S;
  const neck = part(new THREE.CapsuleGeometry(0.085 * S, nl, 6, 12), coat, 0.22 * S, bodyY + 0.14 * S, 0);
  neck.rotation.z = -tilt; root.add(neck);
  const head = new THREE.Group();
  head.position.set(0.22 * S + Math.sin(tilt) * (nh + 0.04 * S), bodyY + 0.14 * S + Math.cos(tilt) * (nh + 0.04 * S), 0);
  root.add(head);

  head.add(ball(0.13 * S * hs, coat, 0, 0, 0, 1.15, 0.98, 0.92)); // crânio
  const sl = (o.snout ?? 0.16) * S * hs * 0.6;                    // focinho curtinho chibi
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * S * hs, 0.034 * S * hs, sl, 14), coat);
  snout.rotation.z = Math.PI / 2; snout.position.set(0.1 * S * hs + sl / 2, -0.012 * S * hs, 0); snout.castShadow = true;
  head.add(snout);
  head.add(ball(0.026 * S * hs, dark(), 0.1 * S * hs + sl, -0.008 * S * hs, 0, 1.2, 0.9, 1)); // focinho/nariz
  for (const s of [-1, 1]) {
    // Olhão chibi bem pra fora do crânio, com fundo branco (antes ficava enterrado: lobo/dragão/cavalo sem olho)
    head.add(ball(0.046 * S * hs, eyeWhite(), 0.1 * S * hs, 0.04 * S * hs, s * 0.072 * S * hs, 0.7, 1.18, 1.05));
    head.add(ball(0.04 * S * hs, dark(), 0.122 * S * hs, 0.04 * S * hs, s * 0.072 * S * hs, 0.8, 1.18, 1));
    head.add(ball(0.022 * S * hs, eyeMat, 0.14 * S * hs, 0.04 * S * hs, s * 0.072 * S * hs));
    head.add(ball(0.013 * S * hs, eyeWhite(), 0.15 * S * hs, 0.062 * S * hs, s * 0.072 * S * hs + 0.012 * S));
    const ear = part(new THREE.ConeGeometry(0.045 * S * hs, (o.earLen ?? 0.1) * S, 10), coat, -0.03 * S * hs, 0.13 * S * hs, s * 0.07 * S * hs);
    ear.rotation.z = -0.25; ear.rotation.x = s * 0.2; head.add(ear);
  }
  blush(head, 0.08 * S * hs, -0.035 * S * hs, 0.105 * S * hs, 0.032 * S * hs);
  if (o.horns) for (const s of [-1, 1]) {
    const h = part(new THREE.ConeGeometry(0.024 * S * hs, 0.16 * S * hs, 10), o.hornMat === 'accent' ? acc : bone(), -0.02 * S * hs, 0.15 * S * hs, s * 0.05 * S * hs);
    h.rotation.z = -0.55; head.add(h);
  }

  // Crina, cristas ou espinhos ao longo do pescoço e das costas
  if (o.spikes) for (let i = 0; i < o.spikes; i++) {
    const t = i / Math.max(1, o.spikes - 1);
    const sp = part(new THREE.ConeGeometry(0.03 * S, 0.1 * S * (1 - t * 0.35), 6), spikeMat, 0.16 * S - t * 0.4 * S, bodyY + 0.2 * S - t * 0.05 * S, 0);
    sp.rotation.z = -0.35; root.add(sp);
  }

  // Pernas: quatro patas que afinam e andam em trote diagonal
  const legs = [];
  for (const [x, z, ph] of [[0.2 * S, 0.1 * S, 0], [0.2 * S, -0.1 * S, Math.PI], [-0.18 * S, 0.1 * S, Math.PI], [-0.18 * S, -0.1 * S, 0]]) {
    const L = taperLeg(legLen, legR, legR * 0.6, legMat, x, pivotY, z);
    L.userData.phase = ph; root.add(L); legs.push(L);
  }

  // Cauda: afina até a ponta, que pode ter brasa ou gelo
  const tail = new THREE.Group(); tail.position.set(-0.27 * S, bodyY + 0.04 * S, 0); root.add(tail);
  const tl = (o.tailLen ?? 0.25) * S, lift = o.tailLift ?? 0.6;
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * S, 0.05 * S, tl, 12), coat);
  tm.rotation.z = Math.PI / 2 - lift; tm.position.set(-Math.cos(lift) * tl / 2, Math.sin(lift) * tl / 2, 0); tm.castShadow = true;
  tail.add(tm);
  if (o.tipMat) tail.add(ball(0.03 * S, o.tipMat === 'accent' ? acc : coat, -Math.cos(lift) * tl, Math.sin(lift) * tl, 0));

  // Asas de dragão: membrana opaca com bordas irregulares
  const wings = [];
  if (o.wings) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.1, 0.62);
    shape.quadraticCurveTo(0.3, 0.42, 0.55, 0.5);
    shape.quadraticCurveTo(0.42, 0.22, 0.62, 0.08);
    shape.quadraticCurveTo(0.42, -0.02, 0.46, -0.16);
    shape.quadraticCurveTo(0.24, -0.06, 0, 0);
    const wingMat = new THREE.MeshStandardMaterial({ color: o.wings, roughness: 0.6, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(-0.02 * S, bodyY + 0.16 * S, s * 0.14 * S);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), wingMat);
      mesh.rotation.x = s * Math.PI / 2;     // a asa abre para o lado, deitada
      mesh.scale.set(-S * 0.85, S * 0.85, S * 0.85); // espelha: a ponta da asa vai para trás
      mesh.castShadow = true;
      w.add(mesh); root.add(w); wings.push(w);
    }
  }

  root.userData.update = (t, dt = 0, walk = 0) => {
    root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk;
    const ph = root.userData.stride;
    for (const L of legs) L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk;
    root.position.y = Math.abs(Math.sin(ph)) * 0.02 * walk;
    tail.rotation.y = Math.sin(t * 3.2 + ph * 0.5) * (0.3 + 0.2 * walk);
    head.rotation.z = Math.sin(t * 1.2) * 0.04;
    wings.forEach((w, i) => { w.rotation.x = Math.sin(t * 2.2 + i * Math.PI) * 0.12; });
  };
  return root;
}


// ---------- Pets novos 15/12 (design aprovado pelo Gilberto) ----------
// Dragão Bebê roxo: bipede fofinho, barriguinha clara, asinhas e chifrinhos.
function babyDragon() {
  const root = new THREE.Group();
  const bodyMat = skin(0xa78bfa), bellyMat = skin(0xede9fe);
  const body = ball(0.2, bodyMat, 0, 0.3, 0, 0.95, 1.1, 0.9);
  root.add(body, ball(0.14, bellyMat, 0.07, 0.27, 0, 0.8, 1.15, 0.75));
  const head = new THREE.Group(); head.position.set(0.03, 0.62, 0); root.add(head);
  head.add(ball(0.215, bodyMat, 0, 0, 0, 1, 0.94, 1.02));
  head.add(ball(0.09, bellyMat, 0.14, -0.06, 0, 1.1, 0.7, 1.15)); // focinho curtinho
  head.add(ball(0.02, dark(), 0.22, -0.03, 0.035)); head.add(ball(0.02, dark(), 0.22, -0.03, -0.035));
  eyes(head, 0.16, 0.04, 0.095, 0.036);
  blush(head, 0.14, -0.05, 0.15, 0.042);
  for (const sd of [-1, 1]) {
    head.add(part(new THREE.ConeGeometry(0.04, 0.13, 10), skin(0x8b5cf6), -0.05, 0.2, sd * 0.1).rotateZ(-0.25));
    head.add(part(new THREE.ConeGeometry(0.055, 0.14, 4), skin(0xc4b5fd), -0.1, 0.02, sd * 0.2).rotateX(sd * 0.5)); // orelhinha
    const wing = part(new THREE.ConeGeometry(0.13, 0.3, 3), skin(0x8b5cf6, 0.5), -0.16, 0.42, sd * 0.16);
    wing.rotation.set(sd * 0.9, 0, 2.4); root.add(wing);
    root.add(ball(0.055, bodyMat, 0.1, 0.3, sd * 0.19, 0.8, 1.4, 0.8)); // bracinho
  }
  head.add(ball(0.035, skin(0x8b5cf6), 0.02, 0.21, 0)); // chifrinho do meio
  const legsD = [];
  for (const sd of [-1, 1]) { const L = leg(0.1, 0.055, bodyMat, 0.02, 0.14, sd * 0.1); L.userData.phase = sd > 0 ? Math.PI : 0; root.add(L); legsD.push(L); }
  const tail = new THREE.Group(); tail.position.set(-0.16, 0.2, 0); root.add(tail);
  tail.add(part(new THREE.CapsuleGeometry(0.045, 0.2, 6, 10), bodyMat, -0.12, -0.02, 0).rotateZ(1.15));
  tail.add(part(new THREE.ConeGeometry(0.05, 0.1, 4), skin(0x8b5cf6), -0.26, 0.03, 0).rotateZ(0.8));
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsD.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; }); root.position.y = Math.abs(Math.sin(ph)) * 0.02 * walk; tail.rotation.y = Math.sin(t * 3) * 0.3; head.rotation.z = Math.sin(t * 1.4) * 0.05; };
  return root;
}
// Axolote Rosa: corpinho rosa, guelras fofas dos lados e rabinho.
function axolotl() {
  const root = new THREE.Group();
  const mat = skin(0xf9a8d4, 0.55), gill = skin(0xec4899, 0.55);
  root.add(ball(0.19, mat, -0.04, 0.24, 0, 1.15, 0.95, 0.95));
  const head = new THREE.Group(); head.position.set(0.14, 0.4, 0); root.add(head);
  head.add(ball(0.21, mat, 0, 0, 0, 1, 0.9, 1.08));
  eyes(head, 0.16, 0.02, 0.09, 0.034);
  blush(head, 0.15, -0.06, 0.14, 0.045);
  head.add(ball(0.018, skin(0xbe185d), 0.2, -0.045, 0, 0.6, 0.5, 1.6)); // boquinha
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = part(new THREE.CapsuleGeometry(0.028, 0.11, 6, 10), gill, -0.08 - i * 0.015, 0.1 - i * 0.09, sd * 0.2);
    g.rotation.x = sd * (0.9 - i * 0.25); head.add(g);
  }
  const legsA = [];
  for (const [x, z, ph] of [[0.1, 0.13, 0], [0.1, -0.13, Math.PI], [-0.16, 0.13, Math.PI], [-0.16, -0.13, 0]]) {
    const L = leg(0.07, 0.04, mat, x, 0.12, z); L.userData.phase = ph; root.add(L); legsA.push(L);
  }
  const tail = new THREE.Group(); tail.position.set(-0.22, 0.22, 0); root.add(tail);
  tail.add(ball(0.09, mat, -0.1, 0, 0, 1.6, 0.85, 0.45));
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsA.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.4 * walk; }); root.position.y = Math.abs(Math.sin(ph)) * 0.018 * walk + Math.sin(t * 2) * 0.006; tail.rotation.y = Math.sin(t * 2.6) * 0.35; };
  return root;
}
// Capivara Fofa: marrom redondinha, focinho quadrado e laranjinha na cabeça.
function capybara() {
  const root = quadruped({ body: 0xb07a45, belly: 0xc98f5a, ear: 0x8a5a30, bodyScale: 1.05, legLen: 0.13, legR: 0.055, headScale: 1.02, tailLen: 0.03, tailR: 0.03, snout: 0.1 });
  root.add(ball(0.058, skin(0xf97316, 0.45), 0.3, 0.83, 0)); // laranjinha
  root.add(ball(0.022, skin(0x16a34a), 0.3, 0.9, 0, 1.4, 0.5, 0.8)); // folhinha
  return root;
}
// Raposa Estelar: laranja com estrelinhas brilhantes no pelo e rabo fofo.
function starFox() {
  const root = quadruped({ body: 0xf97316, belly: 0xfff7ed, ear: 0x9a3412, earLen: 0.13, tailLen: 0.34, tailR: 0.075, tipColor: 0xf8fafc, snout: 0.13 });
  for (let i = 0; i < 6; i++) root.add(part(new THREE.OctahedronGeometry(0.018, 0), glow(0xfde68a), 0.16 - i * 0.09, 0.42 + (i % 2) * 0.07, (i % 2 ? 0.2 : -0.2)));
  root.add(part(new THREE.OctahedronGeometry(0.024, 0), glow(0xfde68a), 0.42, 0.66, 0));
  return root;
}
// Gato Astronauta: gatinho laranja de capacete de vidro e mochilinha.
function astroCat() {
  const root = quadruped({ body: 0xfb923c, belly: 0xffffff, ear: 0xea580c, bodyScale: 0.88, legLen: 0.15, legR: 0.045, tailLen: 0.28, tailR: 0.03, tailUp: true, earLen: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28 });
  const helmet = part(new THREE.SphereGeometry(0.27, 24, 18), glass, 0.3, 0.52, 0);
  helmet.castShadow = false; root.add(helmet);
  const ring = part(new THREE.TorusGeometry(0.24, 0.028, 10, 26), skin(0xe2e8f0, 0.35), 0.3, 0.34, 0);
  ring.rotation.x = Math.PI / 2; root.add(ring);
  for (const sd of [-1, 1]) {
    root.add(part(new THREE.CapsuleGeometry(0.012, 0.07, 4, 8), skin(0xe2e8f0, 0.35), 0.22, 0.82, sd * 0.1).rotateZ(-0.3));
    root.add(ball(0.022, glow(0x22d3ee), 0.19, 0.88, sd * 0.1));
  }
  root.add(ball(0.11, skin(0xe2e8f0, 0.4), -0.24, 0.42, 0, 0.75, 1.15, 1)); // mochilinha
  root.add(ball(0.03, glow(0x22d3ee), -0.31, 0.46, 0));
  return root;
}
// Robôzinho Pet: branquinho, visor escuro com olhinhos ciano brilhantes e antena.
function robotPet() {
  const root = new THREE.Group();
  const white = skin(0xf8fafc, 0.35), gray = skin(0x94a3b8, 0.4);
  root.add(ball(0.17, white, 0, 0.3, 0, 0.95, 1.05, 0.9));
  root.add(ball(0.075, skin(0x0f172a, 0.3), 0.12, 0.3, 0, 0.55, 0.95, 1.05)); // barriguinha-tela
  root.add(ball(0.02, glow(0x22d3ee), 0.16, 0.3, 0));
  const head = new THREE.Group(); head.position.set(0, 0.62, 0); root.add(head);
  head.add(ball(0.21, white, 0, 0, 0, 1, 0.92, 1.05));
  head.add(ball(0.155, skin(0x0f172a, 0.25), 0.09, 0.01, 0, 0.72, 0.82, 1.05)); // visor
  for (const sd of [-1, 1]) {
    head.add(ball(0.042, glow(0x22d3ee), 0.19, 0.03, sd * 0.07, 0.55, 1.15, 1));
    head.add(part(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), gray, 0, 0, sd * 0.21).rotateX(Math.PI / 2)); // fonezinho
    const arm = leg(0.13, 0.035, gray, 0, 0.42, sd * 0.18); arm.rotation.x = sd * 0.25; root.add(arm);
  }
  head.add(ball(0.016, glow(0x22d3ee), 0.2, -0.055, 0, 0.5, 0.6, 1.8)); // boquinha de luz
  blush(head, 0.14, -0.07, 0.15, 0.034);
  head.add(part(new THREE.CapsuleGeometry(0.011, 0.06, 4, 8), gray, 0, 0.23, 0));
  head.add(ball(0.028, glow(0x22d3ee), 0, 0.29, 0));
  const legsR = [];
  for (const sd of [-1, 1]) { const L = leg(0.09, 0.045, gray, 0, 0.14, sd * 0.09); L.userData.phase = sd > 0 ? Math.PI : 0; root.add(L); legsR.push(L); }
  root.userData.update = (t, dt = 0, walk = 0) => { root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk; const ph = root.userData.stride; legsR.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; }); root.position.y = Math.abs(Math.sin(ph)) * 0.02 * walk + Math.sin(t * 2.2) * 0.006; head.rotation.z = Math.sin(t * 1.5) * 0.05; };
  return root;
}

// Macaco Esperto refeito 15/12 igualzinho ao real (pedido do Gilberto): pelo marrom,
// rosto e focinho bege em formato de coração, orelhas redondas dos lados, olhos grandes
// com brilho, narinas, boca, barriga clara, braços longos, rabo comprido enrolado, mãos e pés.
function monkey() {
  const root = new THREE.Group();
  const fur = skin(0x8a5a33, 0.85), furDark = skin(0x6b4423, 0.85);
  const face = skin(0xf0d3ac, 0.7), bellyMat = skin(0xe8c496, 0.8);
  // Corpo e barriga clara
  const body = ball(0.2, fur, 0, 0.32, 0, 0.95, 1.12, 0.9);
  root.add(body, ball(0.15, bellyMat, 0.105, 0.29, 0, 0.78, 1.22, 0.82));
  // Cabeça
  const head = new THREE.Group(); head.position.set(0.02, 0.66, 0); root.add(head);
  head.add(ball(0.215, fur, 0, 0, 0, 1, 0.96, 1.02));
  head.add(ball(0.07, furDark, -0.02, 0.2, 0, 1.1, 0.55, 1.1)); // topetinho de pelo
  // Rosto bege em coração: duas bochechas + testa clara
  head.add(ball(0.13, face, 0.1, 0.045, 0, 0.95, 0.82, 1.18));
  for (const sd of [-1, 1]) head.add(ball(0.085, face, 0.11, -0.045, sd * 0.085, 0.95, 0.95, 0.95));
  // Focinho bege projetado, narinas e boca
  head.add(ball(0.095, face, 0.17, -0.085, 0, 1.05, 0.72, 1.12));
  for (const sd of [-1, 1]) head.add(ball(0.016, dark(), 0.255, -0.06, sd * 0.032, 0.7, 0.9, 1));
  const mouth = part(new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI), skin(0x7c4a2d, 0.6), 0.245, -0.1, 0);
  mouth.rotation.set(0, Math.PI / 2, Math.PI); head.add(mouth); // sorrisinho
  // Sobrancelha de pelo sobre os olhos, igual macaco de verdade
  head.add(ball(0.09, furDark, 0.13, 0.13, 0, 0.8, 0.42, 1.55));
  eyes(head, 0.14, 0.045, 0.082, 0.032);
  blush(head, 0.16, -0.05, 0.15, 0.032);
  // Orelhas redondas dos lados, com parte de dentro bege
  for (const sd of [-1, 1]) {
    head.add(ball(0.085, fur, -0.02, 0.02, sd * 0.215, 0.55, 1, 1));
    head.add(ball(0.055, face, 0.005, 0.02, sd * 0.235, 0.45, 0.85, 0.85));
  }
  // Braços longos dos lados, com mãozinhas bege
  const arms = [];
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.02, 0.46, sd * 0.19); root.add(arm); arms.push(arm);
    const seg = part(new THREE.CapsuleGeometry(0.045, 0.24, 6, 12), fur, 0, -0.16, sd * 0.03);
    seg.rotation.x = sd * 0.18; arm.add(seg);
    arm.add(ball(0.055, face, 0.01, -0.34, sd * 0.07, 1, 0.85, 1)); // mão
    for (let f = -1; f <= 1; f++) arm.add(ball(0.018, face, 0.055, -0.37, sd * 0.07 + f * 0.032, 1.5, 0.7, 0.8)); // dedinhos
  }
  // Perninhas com pés bege e dedinhos
  const legsM = [];
  for (const sd of [-1, 1]) {
    const L = new THREE.Group(); L.position.set(0.02, 0.16, sd * 0.1);
    L.add(part(new THREE.CapsuleGeometry(0.055, 0.08, 6, 12), fur, 0, -0.07, 0));
    L.userData.phase = sd > 0 ? Math.PI : 0; root.add(L); legsM.push(L);
    root.add(ball(0.06, face, 0.09, 0.028, sd * 0.1, 1.6, 0.45, 1.05)); // pé
    for (let f = -1; f <= 1; f++) root.add(ball(0.017, face, 0.17, 0.025, sd * 0.1 + f * 0.034, 1.4, 0.7, 0.85));
  }
  // Rabo comprido enrolado, saindo atrás e subindo do lado (visível de frente)
  const tail = new THREE.Group(); tail.position.set(-0.15, 0.26, 0.1); root.add(tail);
  for (let i = 0; i < 28; i++) {
    const t = i / 27, a = t * Math.PI * 2.6;
    tail.add(ball(0.032 - t * 0.01, fur, -0.16 + Math.cos(a) * 0.11 * (1 - t * 0.35), -0.08 + t * 0.42, 0.1 + Math.sin(a) * 0.11 * (1 - t * 0.35)));
  }
  root.userData.update = (t, dt = 0, walk = 0) => {
    root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk;
    const ph = root.userData.stride;
    legsM.forEach((L) => { L.rotation.z = Math.sin(ph + L.userData.phase) * 0.45 * walk; });
    arms.forEach((a, i) => { a.rotation.z = Math.sin(ph + (i ? Math.PI : 0)) * 0.4 * walk + Math.sin(t * 2 + i * Math.PI) * 0.06; });
    root.position.y = Math.abs(Math.sin(ph)) * 0.025 * walk;
    tail.rotation.y = Math.sin(t * 2.2) * 0.18;
    head.rotation.z = Math.sin(t * 1.5) * 0.05;
  };
  return root;
}

const SPECIES = {
  '🐺': () => quadruped({ body: 0x64748b, belly: 0xe2e8f0, ear: 0x475569, tailUp: true, tailLen: 0.26, snout: 0.12 }),
  '🐕': () => quadruped({ body: 0xd97706, belly: 0xfef3c7, bodyScale: 0.78, legLen: 0.11, legR: 0.045, headScale: 1.1, longEars: false, earLen: 0.1, tailLen: 0.12, tailR: 0.035, tailUp: true }),
  '🐶': () => quadruped({ body: 0x92400e, belly: 0xfde68a, bodyScale: 0.9, legLen: 0.16, legR: 0.05, longEars: true }),
  '🐱': () => quadruped({ body: 0xf97316, belly: 0xffedd5, bodyScale: 0.85, legLen: 0.16, legR: 0.045, tailLen: 0.3, tailR: 0.028, tailUp: true, earLen: 0.1 }),
  '🐰': () => quadruped({ body: 0xf8fafc, belly: 0xffffff, bodyScale: 0.9, legLen: 0.12, legR: 0.04, longEars: true, tailLen: 0.05, tailR: 0.05, tail: 0xffffff, headScale: 1.05 }),
  '🦊': () => quadruped({ body: 0xea580c, belly: 0xfff7ed, ear: 0x9a3412, earLen: 0.12, tailLen: 0.34, tailR: 0.06, tailUp: false, tipColor: 0xf8fafc, snout: 0.16 }),
  '🐼': () => quadruped({ body: 0xf8fafc, belly: 0xffffff, legs: 0x111827, ear: 0x111827, mask: true, bodyScale: 1.1, legLen: 0.16, legR: 0.06, tailLen: 0.06, tailR: 0.05, tail: 0x111827 }),
  '🦄': () => quadruped({ body: 0xf5f3ff, belly: 0xffffff, legs: 0xe9d5ff, horn: 0xfacc15, tailUp: true, tailLen: 0.3, tail: 0xc084fc, bodyScale: 1.05 }),
  '🐺❄️': () => beast({ coat: 0xcbd5e1, under: 0xf1f5f9, accent: 0xbae6fd, accentGlow: 0.12, spikeMat: 'accent', spikes: 4, eye: 0x7dd3fc, legLen: 0.2, legR: 0.045, snout: 0.17, earLen: 0.1, tailLen: 0.28, tailLift: 0.45, tipMat: 'accent', neck: 0.45 }),
  '🐺🔥': () => beast({ coat: 0x44403c, under: 0x78716c, legs: 0x292524, accent: 0xf97316, accentGlow: 0.4, spikeMat: 'accent', spikes: 4, eye: 0xfbbf24, legLen: 0.2, legR: 0.045, snout: 0.17, earLen: 0.1, tailLen: 0.28, tailLift: 0.45, tipMat: 'accent', neck: 0.45 }),
  '🐉': () => beast({ size: 1.1, coat: 0x94a3b8, under: 0xe0f2fe, legs: 0x64748b, accent: 0xbae6fd, accentGlow: 0.2, spikeMat: 'accent', spikes: 6, eye: 0x67e8f9, legLen: 0.2, legR: 0.055, snout: 0.12, headSize: 1.2, horns: true, hornMat: 'bone', wings: 0x3b6b8a, tailLen: 0.36, tailLift: 0.35, tipMat: 'accent', neck: 0.55, neckLen: 1.2, bodyLen: 1.1 }),
  '🐲🔥': () => beast({ size: 1.1, coat: 0x7f1d1d, under: 0xb45309, legs: 0x3f1d1d, accent: 0xf97316, accentGlow: 0.45, spikeMat: 'accent', spikes: 6, eye: 0xfacc15, legLen: 0.2, legR: 0.055, snout: 0.12, headSize: 1.2, horns: true, hornMat: 'accent', wings: 0x431407, tailLen: 0.38, tailLift: 0.35, tipMat: 'accent', neck: 0.55, neckLen: 1.2, bodyLen: 1.1 }),
  '🐎🔥': () => beast({ size: 1.1, coat: 0x7c2d12, under: 0x9a3412, legs: 0x1c1917, accent: 0xf97316, accentGlow: 0.4, spikeMat: 'accent', spikes: 6, eye: 0xfbbf24, legLen: 0.42, legR: 0.05, snout: 0.22, headSize: 0.9, earLen: 0.08, tailLen: 0.36, tailLift: 0.2, tipMat: 'accent', neck: 0.7, neckLen: 1.3, bodyLen: 1.1 }),
  '🐲': () => quadruped({ body: 0xb91c1c, belly: 0xfca5a5, wings: 0x7f1d1d, horns: true, tailLen: 0.4, tailR: 0.055, tailUp: true, snout: 0.18, bodyScale: 1.15, legLen: 0.22 }),
  '🦁': () => quadruped({ body: 0xd4a04a, belly: 0xf5deb3, legs: 0xc08a3a, ear: 0xb9782e, maneBall: 0xb45309, tailUp: true, tailLen: 0.32, tipColor: 0xb45309, bodyScale: 1.08, legLen: 0.2, snout: 0.12 }),
  '🐯': () => quadruped({ body: 0xf97316, belly: 0xfef3c7, ear: 0x111827, stripes: true, tailUp: true, tailLen: 0.32, tipColor: 0x111827, bodyScale: 1.05, legLen: 0.2, snout: 0.12 }),
  '🐵': () => monkey(),
  '🪶✨': () => phoenix(),
  '🐎✨': () => quadruped({ body: 0xe2e8f0, belly: 0xf8fafc, legs: 0xcbd5e1, ear: 0xcbd5e1, legLen: 0.3, legR: 0.05, bodyScale: 1.15, snout: 0.16, tailLen: 0.3, tailR: 0.05, tail: 0x93c5fd, tipColor: 0x60a5fa, mane: 0x60a5fa }),
  '🦉🌙': () => bird({ kind: 'owl' }),
  '🧶': () => plush(),
  '🐧': () => bird({ kind: 'penguin' }),
  '🦉': () => bird({ kind: 'owl' }),
  '🦚': () => bird({ kind: 'peacock' }),
  '🐙': () => kraken(),
  '👾': () => alien(),
  '🦖': () => rex(),
  '🔥': () => quadruped({ body: 0xef4444, belly: 0xfde68a, horns: true, tailUp: true, tailLen: 0.3, tipColor: 0xf97316 }),
  // Montarias/companheiros dos 80 itens VIP novos (Baú VIP)
  '🐲⭐': () => quadruped({ body: 0x6d28d9, belly: 0xc4b5fd, wings: 0x4c1d95, horns: true, tailUp: true, tailLen: 0.4, tailR: 0.055, tailUp2: true, snout: 0.18, bodyScale: 1.15, legLen: 0.22 }),
  '🪶🌌': () => phoenix(),
  '🦄🌌': () => quadruped({ body: 0xede9fe, belly: 0xffffff, legs: 0xc4b5fd, horn: 0xfacc15, tailUp: true, tailLen: 0.32, tail: 0x818cf8, bodyScale: 1.08 }),
  '🐯⚡': () => quadruped({ body: 0xfb923c, belly: 0xffedd5, ear: 0x111827, stripes: true, tailUp: true, tailLen: 0.32, tipColor: 0x22d3ee, bodyScale: 1.08, legLen: 0.2, snout: 0.12 }),
  '🐺🌌': () => beast({ coat: 0x312e81, under: 0x6366f1, accent: 0xa5b4fc, accentGlow: 0.35, spikeMat: 'accent', spikes: 4, eye: 0xc7d2fe, legLen: 0.2, legR: 0.045, snout: 0.17, earLen: 0.1, tailLen: 0.3, tailLift: 0.45, tipMat: 'accent', neck: 0.45 }),
  '🤖👑': () => alien(),
  '🌟🐾': () => quadruped({ body: 0xa855f7, belly: 0xf3e8ff, ear: 0x7c3aed, tailUp: true, tailLen: 0.3, tipColor: 0xfacc15, bodyScale: 0.85, legLen: 0.15, headScale: 1.1 }),
  '👻🌌': () => quadruped({ body: 0xe0e7ff, belly: 0xffffff, wings: 0x818cf8, tailUp: true, tailLen: 0.34, tailR: 0.04, tipColor: 0xa855f7, bodyScale: 0.95, legLen: 0.14, headScale: 1.15 }),
  '🐉♾️': () => beast({ size: 1.25, coat: 0x4c1d95, under: 0x7c3aed, legs: 0x2e1065, accent: 0xec4899, accentGlow: 0.5, spikeMat: 'accent', spikes: 7, eye: 0xf0abfc, legLen: 0.22, legR: 0.06, snout: 0.13, headSize: 1.25, horns: true, hornMat: 'accent', wings: 0x6d28d9, tailLen: 0.42, tailLift: 0.35, tipMat: 'accent', neck: 0.6, neckLen: 1.25, bodyLen: 1.15 }),
  // Pets novos do baú comum e do Baú VIP
  '🐱🌙': () => quadruped({ body: 0xf9a8d4, belly: 0xfff1f2, ear: 0xec4899, tailUp: true, tailLen: 0.3, tailR: 0.028, tipColor: 0xfacc15, bodyScale: 0.82, legLen: 0.15, earLen: 0.1 }),
  '🐶☀️': () => quadruped({ body: 0xfbbf24, belly: 0xfffbeb, ear: 0xb45309, bodyScale: 0.85, legLen: 0.15, headScale: 1.1, tailLen: 0.16, tailUp: true }),
  '🐰❄️': () => quadruped({ body: 0xe0f2fe, belly: 0xffffff, ear: 0x7dd3fc, bodyScale: 0.88, legLen: 0.12, longEars: true, tailLen: 0.05, tailR: 0.05, tail: 0xffffff, headScale: 1.05 }),
  '🦊🍃': () => quadruped({ body: 0xf97316, belly: 0xfff7ed, ear: 0x166534, earLen: 0.12, tailLen: 0.34, tailR: 0.06, tipColor: 0x4ade80, snout: 0.16 }),
  '🐼🎋': () => quadruped({ body: 0xf8fafc, belly: 0xffffff, legs: 0x166534, ear: 0x111827, mask: true, bodyScale: 1.05, legLen: 0.15, legR: 0.058, tailLen: 0.06, tailR: 0.05, tail: 0x166534 }),
  '🦄🌈': () => quadruped({ body: 0xfdf2f8, belly: 0xffffff, legs: 0xf9a8d4, horn: 0xfacc15, tailUp: true, tailLen: 0.32, tail: 0x38bdf8, tipColor: 0xf472b6, mane: 0xc084fc, bodyScale: 1.08 }),
  '🐺🌈': () => beast({ coat: 0x065f46, under: 0xa7f3d0, accent: 0xf472b6, accentGlow: 0.35, spikeMat: 'accent', spikes: 4, eye: 0xfde68a, legLen: 0.2, legR: 0.045, snout: 0.17, earLen: 0.1, tailLen: 0.3, tailLift: 0.45, tipMat: 'accent', neck: 0.45 }),
  '🐉💎': () => beast({ size: 1.15, coat: 0x164e63, under: 0xa5f3fc, legs: 0x155e75, accent: 0x67e8f9, accentGlow: 0.45, spikeMat: 'accent', spikes: 6, eye: 0xecfeff, legLen: 0.21, legR: 0.058, snout: 0.12, headSize: 1.2, horns: true, hornMat: 'accent', wings: 0x0e7490, tailLen: 0.4, tailLift: 0.35, tipMat: 'accent', neck: 0.58, neckLen: 1.2, bodyLen: 1.12 }),
  '🐱🌌': () => quadruped({ body: 0x4c1d95, belly: 0xc4b5fd, ear: 0x7c3aed, tailUp: true, tailLen: 0.32, tailR: 0.03, tipColor: 0xfacc15, bodyScale: 0.88, legLen: 0.16, earLen: 0.1 }),
  '🦌✨': () => quadruped({ body: 0xb45309, belly: 0xfde68a, ear: 0x92400e, horns: true, legLen: 0.3, legR: 0.045, bodyScale: 1.05, snout: 0.14, tailLen: 0.14, tailUp: true, tipColor: 0xfacc15 }),
  // Pets novos 15/12 (design aprovado): Dragão Bebê, Axolote, Capivara, Raposa Estelar,
  // Coruja Cósmica, Pinguim Gelinho, Gato Astronauta e Robôzinho Pet.
  '🐲💜': () => babyDragon(),
  '🦎🌸': () => axolotl(),
  '🦫🍊': () => capybara(),
  '🦊✨': () => starFox(),
  '🦉🌌': () => bird({ kind: 'owl', body: 0x7c3aed, chest: 0x4c1d95, eyeGlow: 0xa855f7, stars: true }),
  '🐧🧣': () => bird({ kind: 'penguin', scarf: true }),
  '🐱🚀': () => astroCat(),
  '🤖💙': () => robotPet(),
  // Pets novos do baú comum (Patch 37)
  '🐢✨': () => quadruped({ body: 0x22c55e, belly: 0xdcfce7, ear: 0x15803d, bodyScale: 0.95, legLen: 0.11, legR: 0.05, tailLen: 0.08, headScale: 1.05, tipColor: 0xfacc15 }),
  '🐿️🌌': () => quadruped({ body: 0xa855f7, belly: 0xf3e8ff, ear: 0x7c3aed, earLen: 0.12, tailLen: 0.38, tailR: 0.07, tailUp: true, tipColor: 0xfacc15, bodyScale: 0.82, legLen: 0.13 }),
  '🐨🌙': () => quadruped({ body: 0x94a3b8, belly: 0xf1f5f9, ear: 0x64748b, earLen: 0.13, bodyScale: 0.95, legLen: 0.14, headScale: 1.15, tailLen: 0.05, tailR: 0.05 }),
  '🦔✨': () => quadruped({ body: 0xf59e0b, belly: 0xfffbeb, ear: 0xb45309, spikes: true, bodyScale: 0.85, legLen: 0.1, headScale: 1.05, tailLen: 0.05, tipColor: 0xfacc15 }),
  '🦝☄️': () => quadruped({ body: 0x64748b, belly: 0xe2e8f0, ear: 0x334155, mask: true, earLen: 0.1, tailLen: 0.34, tailR: 0.06, tailUp: true, tipColor: 0x22d3ee, bodyScale: 0.9, legLen: 0.14 }),
  '🦌🍃': () => quadruped({ body: 0x65a30d, belly: 0xecfccb, ear: 0x365314, horns: true, legLen: 0.3, legR: 0.045, bodyScale: 1.02, snout: 0.14, tailLen: 0.14, tailUp: true, tipColor: 0x4ade80 }),
};

// Pets com arte própria: a imagem vira um sprite redondo (as bordas somem) que flutua e fica sempre de frente para a câmera.
// Todos os pets agora são modelos 3D sólidos (nada de foto achatada).
const SPRITE_PETS = {};

// Recorta a imagem em quadrado e apaga as bordas com um degradê radial, para não aparecer a moldura.
function roundMaskedTexture(img) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const k = Math.max(256 / img.width, 256 / img.height) * 1.22; // um pouco de zoom para tirar o título e a moldura
  x.drawImage(img, (256 - img.width * k) / 2, (256 - img.height * k) / 2, img.width * k, img.height * k);
  x.globalCompositeOperation = 'destination-in';
  const grd = x.createRadialGradient(128, 128, 78, 128, 128, 116);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function spritePet(file) {
  const root = new THREE.Group();
  const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02 });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.25, 1.25, 1); sprite.position.y = 0.62;
  root.add(sprite);
  new THREE.TextureLoader().load(`/${file}`, (tex) => {
    mat.map = roundMaskedTexture(tex.image); mat.needsUpdate = true;
  });
  root.userData.update = (t, dt = 0, walk = 0) => {
    root.userData.stride = (root.userData.stride || 0) + dt * 9 * walk;
    sprite.position.y = 0.62 + Math.sin(t * 2.1) * 0.03 + Math.abs(Math.sin(root.userData.stride)) * 0.03 * walk;
  };
  return root;
}

// Pet visual: quem não tiver modelo próprio ganha um quadrúpede neutro, sempre sólido.
export function buildPetMesh(emoji) {
  const key = String(emoji || '').trim();
  if (SPRITE_PETS[key]) { const s = spritePet(SPRITE_PETS[key]); s.name = 'pet3d'; return s; }
  const make = SPECIES[key] || SPECIES[[...key][0]] || (() => quadruped({ body: 0x9ca3af, belly: 0xe5e7eb }));
  const pet = make();
  pet.name = 'pet3d';
  pet.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return pet;
}
