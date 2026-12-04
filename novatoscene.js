// Cenário dos planetas Novato: ilha flutuante no espaço com plaza futurista.
// Usado por avatar3d.js (mountStage). O chão circular de raio 4 (plaza) continua sendo o chão andável.
import * as THREE from '/vendor/three/build/three.module.js';

const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const rr = (a, b) => a + (b - a) * rnd();

function canvasTex(w, h, draw, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function glowSprite(color, size, opacity = 1) {
  const tex = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, color);
    g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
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
}

export function isNovatoName(n) { return /^novato\b/i.test(String(n || '')); }

export function buildNovatoScene({ light = false, park = false } = {}) {
  const root = new THREE.Group();
  root.name = 'novato-scene';
  const anim = []; // funções (dt, t) chamadas por frame

  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, ...extra });
  const glow = (color) => new THREE.MeshBasicMaterial({ color });
  const metal = std(0x5b6578, { roughness: 0.4, metalness: 0.65 });
  const metalDark = std(0x2d3548, { roughness: 0.45, metalness: 0.6 });
  const cyan = glow(0x38bdf8);
  const cyanBright = glow(0x7dd3fc);
  const add = (m, parent = root) => { parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, parent); };

  // ---------- céu: nebulosa + estrelas ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.MeshBasicMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      map: canvasTex(2048, 1024, (c, w, h) => {
        c.fillStyle = '#04061c'; c.fillRect(0, 0, w, h);
        const blob = (x, y, r, col, a) => {
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
          c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        };
        for (let i = 0; i < 26; i++) {
          const pal = ['rgba(124,58,237,A)', 'rgba(79,70,229,A)', 'rgba(37,99,235,A)', 'rgba(168,85,247,A)', 'rgba(14,116,144,A)'];
          blob(rr(0, w), rr(60, h - 60), rr(160, 380), pal[i % pal.length], rr(0.18, 0.4).toFixed(2));
        }
        for (let i = 0; i < 2600; i++) {
          const a = rr(0.35, 1); const s = rnd() < 0.06 ? rr(1.8, 3) : rr(0.6, 1.5);
          c.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
          c.beginPath(); c.arc(rr(0, w), rr(0, h), s, 0, 7); c.fill();
        }
      }),
    }),
  );
  add(sky);

  // ---------- sol ----------
  const sun = glowSprite('rgba(251,146,60,0.95)', 15);
  sun.position.set(-30, 13, -40); add(sun);
  const sunCore = glowSprite('rgba(254,240,138,1)', 4.2);
  sunCore.position.copy(sun.position); add(sunCore);

  // ---------- planeta grande ----------
  const planetTex = canvasTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1d4ed8'); g.addColorStop(0.5, '#2563eb'); g.addColorStop(1, '#1e3a8a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(${rr(70, 140) | 0},${rr(130, 170) | 0},${rr(90, 130) | 0},${rr(0.5, 0.85).toFixed(2)})`;
      c.beginPath(); c.ellipse(rr(0, w), rr(20, h - 20), rr(8, 40), rr(5, 22), rr(0, 3), 0, 7); c.fill();
    }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.beginPath(); c.ellipse(rr(0, w), rr(0, h), rr(15, 55), rr(2, 7), rr(-0.3, 0.3), 0, 7); c.fill();
    }
  });
  const bigPlanet = new THREE.Mesh(new THREE.SphereGeometry(9, 40, 28), new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.9, metalness: 0, emissive: 0x0b2a7a, emissiveIntensity: 0.55 }));
  bigPlanet.position.set(27, 15, -38); add(bigPlanet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(9.7, 32, 20), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  atmo.position.copy(bigPlanet.position); add(atmo);
  anim.push((dt) => { bigPlanet.rotation.y += dt * 0.02; });

  const planet2 = new THREE.Mesh(new THREE.SphereGeometry(5, 28, 18), new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.9, emissive: 0x083344, emissiveIntensity: 0.7 }));
  planet2.position.set(-34, 9, -30); add(planet2);

  // ---------- asteroides ----------
  const asteroids = [];
  const astMat = std(0x6b5b50, { roughness: 0.95, metalness: 0.05, flatShading: true });
  const astPos = [[-11, 7, -10], [10, 6.5, -13], [-15, 3, -2], [13, 2.5, -5], [4, 10, -9], [-6, -4, -12], [16, 8, -18], [-19, 9, -16], [8, -3, -14]];
  astPos.forEach(([x, y, z], i) => {
    const g = new THREE.IcosahedronGeometry(rr(0.45, 1.15), 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const f = rr(0.78, 1.2); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, astMat);
    m.position.set(x, y, z);
    add(m);
    asteroids.push({ m, y0: y, sp: rr(0.1, 0.35), ph: i * 1.7, rx: rr(0.05, 0.3), rz: rr(0.05, 0.3) });
  });
  anim.push((dt, t) => {
    for (const a of asteroids) {
      a.m.rotation.x += dt * a.rx; a.m.rotation.z += dt * a.rz;
      a.m.position.y = a.y0 + Math.sin(t * a.sp + a.ph) * 0.35;
    }
  });

  // ---------- ilha: topo de grama + borda de pedra + base rochosa ----------
  const ISLAND_R = 6.1;
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R, 0.32, 48), std(0x3f8f3a, { roughness: 0.95, metalness: 0 }));
  grass.position.y = -0.2; add(grass);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 0.12, ISLAND_R + 0.12, 0.3, 48, 1, true), std(0x6b7280, { roughness: 0.9, metalness: 0.1 }));
  lip.position.y = -0.2; add(lip);

  const rockGeo = new THREE.CylinderGeometry(ISLAND_R + 0.05, 1.1, 5.2, 28, 6, true);
  {
    const p = rockGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 2.55) continue; // borda de cima fica lisa
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const n = 1 + Math.sin(a * 5 + y * 1.3) * 0.07 + Math.sin(a * 11 - y * 2.1) * 0.05 + (rnd() - 0.5) * 0.08;
      p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n);
    }
    rockGeo.computeVertexNormals();
  }
  const rock = new THREE.Mesh(rockGeo, std(0x4b4458, { roughness: 0.95, metalness: 0.05, flatShading: true }));
  rock.position.y = -2.95; add(rock);
  // cristais brilhantes na base
  for (let i = 0; i < 7; i++) {
    const a = rr(0, 6.28), r = rr(1.2, 3);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, rr(0.6, 1.2), 5), glow(i % 2 ? 0x38bdf8 : 0x818cf8));
    c.position.set(Math.cos(a) * r, -4.8 - rr(0, 0.3), Math.sin(a) * r); c.rotation.x = Math.PI; add(c);
  }

  // ---------- plaza: anéis luminosos ----------
  const ringMat = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: op < 1, opacity: op });
  const flatRing = (r0, r1, mat, y = 0.012) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return add(m); };
  flatRing(1.35, 1.42, ringMat(0x22d3ee));
  flatRing(2.55, 2.6, ringMat(0x3b82f6, 0.8));
  flatRing(3.25, 3.29, ringMat(0x38bdf8, 0.55));
  flatRing(4.25, 4.29, ringMat(0x38bdf8, 0.5)); // anel externo: acompanha o chão maior
  flatRing(4.5, 4.52, ringMat(0x1e40af, 0.6));
  // placas (linhas radiais)
  for (let i = 0; i < 6; i++) {
    const l = box(0.025, 0.004, 9.2, ringMat(0x1e3a8a, 0.9), 0, 0.011, 0);
    l.rotation.y = (i / 6) * Math.PI;
  }

  // ---------- caminho de entrada (frente) ----------
  const path = box(1.7, 0.2, 2.5, std(0x64748b, { roughness: 0.5, metalness: 0.5 }), 0, -0.1, 5.15);
  box(0.06, 0.02, 2.5, cyan, -0.78, 0.005, 5.15); box(0.06, 0.02, 2.5, cyan, 0.78, 0.005, 5.15);
  for (const sx of [-1, 1]) {
    box(0.1, 0.5, 2.5, metal, sx * 0.9, 0.2, 5.15);
    box(0.04, 0.04, 2.5, cyanBright, sx * 0.9, 0.46, 5.15);
  }
  void path;

  if (!park) {
  // ---------- fonte com globo holográfico ----------
  const fountain = new THREE.Group(); add(fountain);
  const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.28, 40), metalDark); baseCyl.position.y = 0.14; fountain.add(baseCyl);
  const baseCyl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.22, 36), metal); baseCyl2.position.y = 0.39; fountain.add(baseCyl2);
  for (const [r, y] of [[0.98, 0.29], [0.66, 0.5]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 56), cyanBright); t.rotation.x = Math.PI / 2; t.position.y = y; fountain.add(t);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.7, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 0.85; fountain.add(beam);
  const globeTex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#0b5fd6'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(103,232,249,${rr(0.5, 0.9).toFixed(2)})`; c.beginPath(); c.ellipse(rr(0, w), rr(15, h - 15), rr(6, 24), rr(4, 14), rr(0, 3), 0, 7); c.fill(); }
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), new THREE.MeshBasicMaterial({ map: globeTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  globe.position.y = 1.3; fountain.add(globe);
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.54, 2), new THREE.MeshBasicMaterial({ color: 0xa5f3fc, wireframe: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  wire.position.y = 1.3; fountain.add(wire);
  const hring1 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.012, 6, 64), cyanBright); hring1.position.y = 1.3; hring1.rotation.x = Math.PI / 2.2; fountain.add(hring1);
  const hring2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.01, 6, 64), glow(0x93c5fd)); hring2.position.y = 1.3; hring2.rotation.x = Math.PI / 2.2; hring2.rotation.y = 1.0; fountain.add(hring2);
  const halo = glowSprite('rgba(56,189,248,0.9)', 2.4, 0.9); halo.position.y = 1.3; fountain.add(halo);
  anim.push((dt, t) => {
    globe.rotation.y += dt * 0.5; wire.rotation.y -= dt * 0.25;
    hring1.rotation.z += dt * 0.7; hring2.rotation.z -= dt * 0.55;
    globe.position.y = wire.position.y = halo.position.y = 1.3 + Math.sin(t * 1.4) * 0.05;
    halo.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.15;
  });

  }

  // ---------- prédio central ----------
  const bld = new THREE.Group(); bld.position.set(0, 0, -5.0); add(bld);
  const tower = box(1.6, 5.2, 1.3, std(0x6b7385, { roughness: 0.4, metalness: 0.6 }), 0, 2.6, -0.2, bld);
  box(0.55, 4.4, 0.08, cyanBright, 0, 2.7, 0.47, bld);       // faixa central luminosa
  box(0.85, 0.9, 1.0, metal, 0, 5.6, -0.2, bld);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 4), metal); tip.position.set(0, 6.6, -0.2); tip.rotation.y = Math.PI / 4; bld.add(tip);
  box(0.3, 1.0, 0.06, cyan, 0, 5.7, 0.33, bld);
  for (const sx of [-1, 1]) {
    box(0.6, 3.4, 0.7, metal, sx * 1.05, 1.7, -0.1, bld);
    box(0.12, 2.4, 0.06, cyan, sx * 1.05, 1.8, 0.28, bld);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 4), metalDark); sp.position.set(sx * 1.05, 3.9, -0.1); sp.rotation.y = Math.PI / 4; bld.add(sp);
    box(0.08, 0.7, 0.08, cyanBright, sx * 1.05, 4.6, -0.1, bld);
  }
  // anéis/passarelas
  for (const [r, y, sc] of [[2.9, 3.4, 0.55], [2.3, 4.2, 0.5]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 8, 64), metal); t.rotation.x = Math.PI / 2; t.position.set(0, y, -0.2); t.scale.set(1, sc, 1); bld.add(t);
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 6, 64), cyanBright); t2.rotation.x = Math.PI / 2; t2.position.set(0, y + 0.1, -0.2); t2.scale.set(1, sc, 1); bld.add(t2);
  }
  // alas laterais com janelas
  const winMat = glow(0xfde68a);
  for (const sx of [-1, 1]) {
    const wing = box(2.8, 1.5, 1.7, std(0x586174, { roughness: 0.5, metalness: 0.5 }), sx * 2.9, 0.75, 0.1, bld);
    box(2.8, 0.06, 1.7, cyan, sx * 2.9, 1.52, 0.1, bld);
    for (let i = 0; i < 4; i++) box(0.4, 0.55, 0.04, winMat, sx * 2.9 + (i - 1.5) * 0.62, 0.7, 0.97, bld);
    void wing;
  }
  box(1.7, 1.6, 1.6, std(0x586174, { roughness: 0.5, metalness: 0.5 }), 0, 0.8, 0.55, bld);
  for (let i = 0; i < 3; i++) box(0.38, 0.8, 0.04, winMat, (i - 1) * 0.5, 0.75, 1.36, bld);
  // escadas
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) box(1.1, 0.1, 0.34, metalDark, sx * 1.3, 0.05 + i * 0.1, 1.55 - i * 0.0, bld).position.z = 1.9 - i * 0.28 + 0.3;
  void tower;

  // ---------- portais ----------
  function portal(x, z, ry, col, colDark) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.2, 10, 40), metal); frame.position.y = 1.35; g.add(frame);
    const frame2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, 40), glow(col)); frame2.position.set(0, 1.35, 0.17); g.add(frame2);
    box(2.9, 0.32, 0.8, metalDark, 0, 0.16, 0, g);
    const swirlTex = canvasTex(256, 256, (c, w, h) => {
      const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#' + col.toString(16).padStart(6, '0')); gr.addColorStop(1, '#' + colDark.toString(16).padStart(6, '0'));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3;
      for (let k = 0; k < 7; k++) { c.beginPath(); for (let a = 0; a < 18; a += 0.2) { const r = a * 7 + k * 3; c.lineTo(128 + Math.cos(a + k) * r, 128 + Math.sin(a + k) * r); } c.stroke(); }
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
    disc.position.set(0, 1.35, 0.02); g.add(disc);
    const h = glowSprite('#' + col.toString(16).padStart(6, '0'), 3.4, 0.55); h.position.set(0, 1.35, 0.1); g.add(h);
    anim.push((dt, t) => { disc.rotation.z += dt * 0.9; h.material.opacity = 0.45 + Math.sin(t * 2 + x) * 0.12; });
    return g;
  }
  if (!park) {
    portal(-4.2, -1.7, 0.85, 0x2563eb, 0x1e3a8a);
    portal(4.2, -1.7, -0.85, 0xa855f7, 0x581c87);
  }

  // ---------- árvores ----------
  function tree(x, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); add(g);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.1, 7), std(0x6b4423, { roughness: 1, metalness: 0 })); trunk.position.y = 0.55; g.add(trunk);
    const leafMat = std(0x2f9e44, { roughness: 0.9, metalness: 0, flatShading: true });
    const leafMat2 = std(0x3fb950, { roughness: 0.9, metalness: 0, flatShading: true });
    [[0, 1.7, 0, 0.75], [0.35, 1.4, 0.15, 0.55], [-0.35, 1.45, -0.1, 0.55], [0.05, 2.15, 0.05, 0.5]].forEach(([a, b, c, r], i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), i % 2 ? leafMat2 : leafMat); m.position.set(a, b, c); g.add(m);
    });
  }
  [[-5.0, -3.4, 1.25], [5.0, -3.4, 1.25], [-5.2, 1.8, 1.4], [5.1, 1.9, 1.35], [-2.9, -4.6, 0.95], [3.0, -4.7, 0.95], [-4.1, 4.0, 1.0], [4.2, 4.0, 1.0], [-5.6, -0.4, 1.0]].forEach(([x, z, s]) => tree(x, z, s));

  // ---------- bancos, postes, jardineiras ----------
  const wood = std(0x8b5a2b, { roughness: 0.8, metalness: 0 });
  function bench(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); add(g);
    box(0.9, 0.06, 0.28, wood, 0, 0.34, 0, g); box(0.9, 0.3, 0.05, wood, 0, 0.58, -0.14, g);
    box(0.06, 0.34, 0.26, metalDark, -0.4, 0.17, 0, g); box(0.06, 0.34, 0.26, metalDark, 0.4, 0.17, 0, g);
  }
  function lamp(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); add(g);
    box(0.16, 0.8, 0.16, metalDark, 0, 0.4, 0, g);
    box(0.26, 0.36, 0.26, glow(0xbae6fd), 0, 0.98, 0, g);
    box(0.32, 0.06, 0.32, metal, 0, 1.2, 0, g);
    const s = glowSprite('rgba(125,211,252,0.8)', 1.2, 0.8); s.position.y = 0.98; g.add(s);
  }
  function planter(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); add(g);
    box(1.0, 0.32, 0.5, metal, 0, 0.16, 0, g); box(0.92, 0.03, 0.04, cyan, 0, 0.33, 0.22, g);
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), std(0x22a447, { roughness: 1, metalness: 0, flatShading: true })); b.position.set((i - 2) * 0.18, 0.42 + (i % 2) * 0.05, 0); g.add(b); }
  }
  [[-3.2, 2.6], [3.2, 2.6], [-1.2, -3.9], [1.2, -3.9]].forEach(([x, z]) => bench(x * 1.18, z * 1.18));
  [[-3.9, 2.0], [3.9, 2.0], [-3.9, -2.8], [3.9, -2.8], [-1.6, 4.1], [1.6, 4.1]].forEach(([x, z]) => lamp(x, z));
  [[-2.4, 3.4], [2.4, 3.4]].forEach(([x, z]) => planter(x * 1.2, z * 1.2));

  // ---------- cachoeiras nas bordas ----------
  const fallTex = canvasTex(64, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) {
      const x = rr(0, w), len = rr(40, 170), y = rr(0, h);
      const g = c.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(186,230,253,0)'); g.addColorStop(0.5, 'rgba(125,211,252,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x, y, rr(1.5, 4), len);
    }
  }, { repeat: true });
  fallTex.repeat.set(2, 1);
  const waterfalls = [];
  for (const mid of [Math.PI * 0.72, Math.PI * 0.28]) { // frente-esquerda e frente-direita (z positivo)
    const len = 0.7;
    const geo = new THREE.CylinderGeometry(ISLAND_R + 0.16, ISLAND_R + 0.16, 9, 16, 1, true, mid - len / 2, len);
    const w = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: fallTex.clone(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0x7dd3fc }));
    w.material.map.repeat.set(2, 1); w.material.map.needsUpdate = true;
    w.position.y = -4.5; add(w); waterfalls.push(w);
    const mist = glowSprite('rgba(125,211,252,0.7)', 3.2, 0.55);
    mist.position.set(Math.cos(mid) * (ISLAND_R + 0.2), -0.1, Math.sin(mid) * (ISLAND_R + 0.2)); add(mist);
  }
  anim.push((dt) => { for (const w of waterfalls) w.material.map.offset.y -= dt * 0.9; });

  // ---------- luzes do cenário ----------
  if (!light) {
    const l1 = new THREE.PointLight(0x38bdf8, 18, 9, 1.6); l1.position.set(0, 1.6, 0); add(l1);
    const l2 = new THREE.PointLight(0x3b82f6, 10, 7, 1.6); l2.position.set(-4.0, 1.5, -1.5); add(l2);
    const l3 = new THREE.PointLight(0xa855f7, 10, 7, 1.6); l3.position.set(4.0, 1.5, -1.5); add(l3);
    const l4 = new THREE.DirectionalLight(0xfdba74, 0.6); l4.position.set(-8, 6, -6); add(l4);
  }

  return {
    group: root,
    update(dt, t) { for (const f of anim) f(dt, t); },
    dispose() { disposeTree(root); },
  };
}
