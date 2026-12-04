// Cenário "Lago das Auroras": céu noturno com aurora boreal, um planeta com anéis no horizonte,
// luas, um lago de cristal com ondulações, vaga-lumes e cristais flutuando.
// Usado por avatar3d.js (mountStage) nos planetas de chat comuns (os Novato têm cenário próprio).
import * as THREE from '/vendor/three/build/three.module.js';

const rnd = (() => { let s = 4242; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const rr = (a, b) => a + (b - a) * rnd();

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowSprite(color, size, opacity = 1) {
  const tex = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, color);
    g.addColorStop(0.6, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}

function skyTexture() {
  return canvasTex(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#02030f');
    g.addColorStop(0.42, '#0a1638');
    g.addColorStop(0.58, '#123a5e');
    g.addColorStop(0.7, '#0e4a57');
    g.addColorStop(1, '#041a22');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const blob = (x, y, r, col) => {
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let i = 0; i < 10; i++) blob(rr(0, w), rr(0, h * 0.45), rr(140, 320), rnd() > 0.5 ? 'rgba(96,165,250,0.12)' : 'rgba(168,85,247,0.11)');
    for (let i = 0; i < 1100; i++) {
      c.fillStyle = `rgba(255,255,255,${rr(0.3, 1).toFixed(2)})`;
      const s = rnd() > 0.94 ? 2.4 : 1.2;
      c.fillRect(rr(0, w), rr(0, h * 0.62), s, s);
    }
  });
}

function auroraTexture(colA, colB) {
  return canvasTex(512, 256, (c, w, h) => {
    for (let i = 0; i < 46; i++) {
      const x = rr(0, w), bw = rr(3, 18);
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.35, colA); g.addColorStop(0.7, colB); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = rr(0.25, 0.7);
      c.fillStyle = g; c.fillRect(x, 0, bw, h);
    }
    c.globalAlpha = 1;
  });
}

function bandTexture(colors) {
  return canvasTex(512, 256, (c, w, h) => {
    const n = 22;
    for (let i = 0; i < n; i++) {
      c.fillStyle = colors[Math.floor(rnd() * colors.length)];
      c.globalAlpha = rr(0.55, 0.95);
      c.fillRect(0, (i / n) * h, w, h / n + 2);
    }
    c.globalAlpha = 1;
  });
}

export function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((ch) => {
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) {
      for (const m of (Array.isArray(ch.material) ? ch.material : [ch.material])) {
        for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose();
        m.dispose();
      }
    }
  });
  obj.removeFromParent?.();
}

export function buildAuroraScene({ light = false } = {}) {
  const root = new THREE.Group();
  root.name = 'aurora-scene';
  const anim = []; // (dt, t) por quadro
  const add = (m, parent = root) => { parent.add(m); return m; };

  // ---------- céu com estrelas e nebulosas ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 40, 20),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  add(sky);

  // ---------- aurora boreal: três faixas que deslizam pelo céu ----------
  const auroraSets = [
    [0x34d399, 0x2dd4bf, 0.55, 0.012, -2.4, 15],
    [0x60a5fa, 0xa78bfa, 0.42, -0.008, 0.9, 18],
    [0xf0abfc, 0x67e8f9, 0.3, 0.006, 2.6, 13],
  ];
  for (const [ca, cb, op, speed, ang, y] of auroraSets) {
    const tex = auroraTexture('#' + ca.toString(16).padStart(6, '0'), '#' + cb.toString(16).padStart(6, '0'));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const band = new THREE.Mesh(new THREE.PlaneGeometry(90, 24, 1, 1), mat);
    const rad = 38;
    band.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
    band.lookAt(0, y, 0);
    add(band);
    anim.push((dt, t) => {
      tex.offset.x += dt * speed;
      mat.opacity = op * (0.8 + 0.2 * Math.sin(t * 0.9 + ang * 3));
      band.scale.y = 1 + 0.08 * Math.sin(t * 0.5 + ang);
    });
  }

  // ---------- planeta gigante com anéis no horizonte ----------
  const ringPlanet = new THREE.Group();
  ringPlanet.position.set(-26, 11, -30);
  add(ringPlanet);
  const giant = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 48, 32),
    new THREE.MeshStandardMaterial({ map: bandTexture(['#fbbf24', '#f59e0b', '#fde68a', '#d97706', '#fcd34d']), roughness: 0.85, emissive: 0x3b2a08, emissiveIntensity: 0.35 }),
  );
  add(giant, ringPlanet);
  const tilt = new THREE.Group();
  tilt.rotation.set(1.22, 0, 0.32);
  add(tilt, ringPlanet);
  for (const [r1, r2, col, op] of [[9, 10.2, 0xfde68a, 0.55], [10.4, 11.2, 0xfef3c7, 0.35], [11.5, 13.8, 0xfcd34d, 0.5]]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r1, r2, 128),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, fog: false }),
    );
    add(ring, tilt);
  }
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(6.9, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false }),
  );
  add(atmo, ringPlanet);
  // lua que orbita o planeta gigante
  const orbitMoon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
  add(orbitMoon, ringPlanet);
  anim.push((dt, t) => {
    ringPlanet.rotation.y += dt * 0.02;
    orbitMoon.position.set(Math.cos(t * 0.35) * 9.6, 0.8 * Math.sin(t * 0.35), Math.sin(t * 0.35) * 9.6);
  });

  // ---------- planetas menores e luas ----------
  const pink = new THREE.Group(); pink.position.set(24, 15, -38); add(pink);
  pink.add(new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 20), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.7, emissive: 0x6b1d4a, emissiveIntensity: 0.4 })));
  pink.add(glowSprite('rgba(244,114,182,0.7)', 9, 0.5));
  const teal = new THREE.Group(); teal.position.set(34, 6, 16); add(teal);
  teal.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.8, emissive: 0x064e4b, emissiveIntensity: 0.5 })));
  const moon = new THREE.Group(); moon.position.set(-14, 22, 36); add(moon);
  moon.add(new THREE.Mesh(new THREE.SphereGeometry(1.8, 28, 18), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95 })));
  moon.add(glowSprite('rgba(203,213,225,0.45)', 6, 0.35));
  anim.push((dt, t) => { pink.rotation.y += dt * 0.05; teal.position.y = 6 + Math.sin(t * 0.3) * 0.4; });

  // ---------- lago de cristal (o chão andável do palco continua por baixo) ----------
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0b4f63, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.84 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.95, 72), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.012;
  water.receiveShadow = true;
  add(water);

  // ondulações que se espalham a partir de pontos do lago
  const rippleGeo = new THREE.RingGeometry(0.9, 1, 56);
  const ripples = Array.from({ length: 4 }, (_, i) => {
    const m = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    add(m);
    return { m, age: -i * 0.8, px: 0, pz: 0 };
  });
  const placeRipple = (r) => {
    const a = rr(0, Math.PI * 2), d = Math.sqrt(rnd()) * 3.2;
    r.px = Math.cos(a) * d; r.pz = Math.sin(a) * d;
  };
  ripples.forEach(placeRipple);
  anim.push((dt) => {
    for (const r of ripples) {
      r.age += dt;
      if (r.age < 0) { r.m.visible = false; continue; }
      if (r.age > 3) { r.age = 0; placeRipple(r); }
      const k = r.age / 3;
      r.m.visible = true;
      r.m.position.x = r.px; r.m.position.z = r.pz;
      r.m.scale.setScalar(0.25 + k * 3.4);
      r.m.material.opacity = (1 - k) * 0.55;
    }
  });

  // nenúfares com flores rosas na borda do lago
  const padMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 });
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5, emissive: 0x831843, emissiveIntensity: 0.3 });
  const pads = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rr(-0.2, 0.2), d = rr(2.6, 3.5);
    const pad = new THREE.Group();
    pad.position.set(Math.cos(a) * d, 0.03, Math.sin(a) * d);
    add(pad);
    pad.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 28), padMat));
    if (i % 3 === 0) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), petalMat);
      flower.position.y = 0.12;
      pad.add(flower);
    }
    pads.push(pad);
  }
  anim.push((dt, t) => pads.forEach((p, i) => { p.position.y = 0.03 + Math.sin(t * 1.1 + i) * 0.012; }));

  // ---------- cristais flutuando em órbita ----------
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.92 });
  const crystals = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
    m.scale.set(1, 1.6, 1);
    add(m);
    crystals.push({ m, a: (i / 6) * Math.PI * 2, r: rr(6.2, 7.6), y: rr(3.2, 5.2), spd: rr(0.12, 0.2) * (i % 2 ? 1 : -1) });
  }
  anim.push((dt, t) => {
    for (const c of crystals) {
      c.a += dt * c.spd;
      c.m.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(t * 0.8 + c.a) * 0.35, Math.sin(c.a) * c.r);
      c.m.rotation.y += dt * 0.9;
      c.m.rotation.x += dt * 0.4;
    }
  });

  // ---------- vaga-lumes / poeira de luz ----------
  const MOTES = 150;
  const motePos = new Float32Array(MOTES * 3);
  const moteData = Array.from({ length: MOTES }, () => ({ a: rr(0, Math.PI * 2), r: rr(0.8, 8.5), y: rr(0.5, 4.5), ph: rr(0, 6.28), spd: rr(0.05, 0.22) }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xbef264, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  add(motes);
  anim.push((dt, t) => {
    moteData.forEach((m, i) => {
      m.a += dt * m.spd;
      motePos[i * 3] = Math.cos(m.a) * m.r;
      motePos[i * 3 + 1] = m.y + Math.sin(t * 1.3 + m.ph) * 0.35;
      motePos[i * 3 + 2] = Math.sin(m.a) * m.r;
    });
    moteGeo.attributes.position.needsUpdate = true;
  });

  // ---------- estrela cadente ocasional ----------
  const shootGeo = new THREE.BoxGeometry(0.05, 0.05, 5);
  const shootMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const shoot = add(new THREE.Mesh(shootGeo, shootMat));
  shoot.visible = false;
  const sh = { next: 4, life: 0, active: false, d: new THREE.Vector3() };
  anim.push((dt) => {
    if (!sh.active) {
      sh.next -= dt;
      if (sh.next > 0) return;
      const a = rr(0, Math.PI * 2);
      shoot.position.set(Math.cos(a) * 40, rr(22, 30), Math.sin(a) * 40);
      sh.d.set(-Math.sin(a), -0.32, Math.cos(a)).normalize();
      shoot.lookAt(shoot.position.clone().add(sh.d));
      sh.life = 0; sh.active = true; shoot.visible = true;
      return;
    }
    sh.life += dt;
    shoot.position.addScaledVector(sh.d, dt * 38);
    shootMat.opacity = Math.max(0, 1 - sh.life / 1.4);
    if (sh.life > 1.4) { sh.active = false; shoot.visible = false; sh.next = rr(5, 10); }
  });

  // ---------- luzes do cenário ----------
  if (!light) {
    const l1 = new THREE.PointLight(0x2dd4bf, 9, 12, 1.6); l1.position.set(0, 2.4, 0); add(l1);
    const l2 = new THREE.PointLight(0xa78bfa, 7, 14, 1.6); l2.position.set(-5, 3, -4); add(l2);
    const l3 = new THREE.DirectionalLight(0xfde68a, 0.5); l3.position.set(-10, 8, -8); add(l3);
  }

  return {
    group: root,
    update(dt, t) { for (const f of anim) f(dt, t); },
    dispose() { disposeTree(root); },
  };
}
