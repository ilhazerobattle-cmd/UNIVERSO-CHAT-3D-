// Minijogo Acertar o Rato 3D: 9 buracos, ratos que sobem e descem e toque
// direto no rato. Leve para celular fraco: geometrias/materiais compartilhados,
// câmera fixa (sem OrbitControls) e só os ratos ativos ficam visíveis.
// A agenda de aparições vem do servidor; este módulo só desenha e avisa o toque.
import * as THREE from '/vendor/three/build/three.module.js';
import {
  isSoftwareGl,
  getShadowTexture,
  disposeObjectTree,
  createRendererAndEnv,
  disposeRenderer,
  setupLoop,
} from '/avatar3d.js';
import { spatialAudio } from '/audio3d.js';

const HOLES = [
  [-1.55, -1.25], [0, -1.35], [1.55, -1.25],
  [-1.65, 0], [0, -0.05], [1.65, 0],
  [-1.55, 1.25], [0, 1.35], [1.55, 1.25],
];
const RAT_COLORS = [0x8b93a7, 0xa78bfa, 0x94a3b8, 0xb08968, 0x7dd3fc, 0xf9a8d4, 0xa3a380, 0x9ca3af, 0xc4b5fd];

function cheeseMesh(mat, darkMat, scale = 1) {
  const g = new THREE.Group();
  const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 3), mat);
  wedge.rotation.set(Math.PI / 2, 0, Math.PI / 6);
  wedge.castShadow = true;
  g.add(wedge);
  for (const [x, y, r] of [[-0.1, 0.05, 0.055], [0.11, -0.03, 0.04], [0.02, 0.13, 0.032]]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.025, 12), darkMat);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(x, y, 0.09);
    g.add(hole);
  }
  g.scale.setScalar(scale);
  return g;
}

export function mountRat3D(container, { onHit } = {}) {
  const width = container.clientWidth || 480;
  const height = container.clientHeight || 300;
  const { renderer, envTex } = createRendererAndEnv(width, height);
  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';

  const hint = document.createElement('div');
  hint.className = 'stage-hint';
  hint.textContent = '🐭 Toque no rato quando ele sair do buraco!';
  container.appendChild(hint);

  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.background = new THREE.Color(0x171126);
  scene.fog = new THREE.FogExp2(0x171126, 0.035);

  const camera = new THREE.PerspectiveCamera(43, width / height, 0.1, 60);
  camera.position.set(0, 4.15, 5.65);
  camera.lookAt(0, 0.15, -0.15);

  spatialAudio.attachToCamera(camera);
  const ambience = spatialAudio.createStageAmbience(scene, 'rato');

  scene.add(new THREE.HemisphereLight(0xfde68a, 0x312e81, 0.9));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.0);
  key.position.set(3.5, 7, 5);
  key.castShadow = !isSoftwareGl;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xfacc15, 1.15);
  rim.position.set(-4, 3, -5);
  scene.add(rim);

  const boardMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.82 });
  const boardEdgeMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.72 });
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x120b08, roughness: 0.95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.22, roughness: 0.48 });
  const cheeseDarkMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.62 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x9d174d, emissiveIntensity: 0.25, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  const world = new THREE.Group();
  scene.add(world);

  const board = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.28, 4.15), boardMat);
  board.position.y = -0.15;
  board.receiveShadow = true;
  world.add(board);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 4.4), boardEdgeMat);
  edge.position.y = -0.32;
  edge.receiveShadow = true;
  world.add(edge);

  // Fundo com queijos e estrelinhas, sem pesar: poucos objetos fixos.
  for (const [x, y, z, s, r] of [[-2.25, 0.55, -2.05, 0.9, -0.25], [2.25, 0.62, -2.05, 1.05, 0.25], [0, 1.05, -2.25, 0.75, 0]]) {
    const cheese = cheeseMesh(cheeseMat, cheeseDarkMat, s);
    cheese.position.set(x, y, z);
    cheese.rotation.z = r;
    world.add(cheese);
  }
  const starGeo = new THREE.OctahedronGeometry(0.055, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (let i = 0; i < 18; i++) {
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(-2.5 + (i % 6) * 1.0, 1.25 + Math.floor(i / 6) * 0.42, -2.35);
    star.scale.set(1, 1.45, 0.45);
    world.add(star);
  }

  const holeGeo = new THREE.CylinderGeometry(0.43, 0.48, 0.09, 24);
  const rimGeo = new THREE.TorusGeometry(0.43, 0.055, 8, 28);
  const shadowGeo = new THREE.PlaneGeometry(0.82, 0.82);
  const shadowMat = new THREE.MeshBasicMaterial({ map: getShadowTexture(), transparent: true, depthWrite: false, opacity: 0.42 });

  const bodyGeo = new THREE.SphereGeometry(0.34, 18, 13);
  const headGeo = new THREE.SphereGeometry(0.27, 18, 13);
  const earGeo = new THREE.SphereGeometry(0.13, 14, 10);
  const innerEarGeo = new THREE.SphereGeometry(0.082, 12, 8);
  const snoutGeo = new THREE.ConeGeometry(0.16, 0.34, 14);
  const noseGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const eyeGeo = new THREE.SphereGeometry(0.037, 10, 8);
  const toothGeo = new THREE.BoxGeometry(0.055, 0.11, 0.025);
  const pawGeo = new THREE.SphereGeometry(0.085, 12, 8);
  const tailGeo = new THREE.CapsuleGeometry(0.028, 0.52, 4, 8);
  const whiskerGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.34, 5);
  const hitGeo = new THREE.CylinderGeometry(0.52, 0.52, 1.25, 10);

  const rats = HOLES.map(([hx, hz], hole) => {
    const holeMesh = new THREE.Mesh(holeGeo, holeMat);
    holeMesh.position.set(hx, 0.015, hz);
    holeMesh.receiveShadow = true;
    world.add(holeMesh);
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.set(hx, 0.055, hz);
    rimMesh.castShadow = true;
    world.add(rimMesh);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(hx, 0.065, hz);
    world.add(shadow);

    const furMat = new THREE.MeshStandardMaterial({ color: RAT_COLORS[hole], roughness: 0.72 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
    const rat = new THREE.Group();
    rat.position.set(hx, -0.82, hz);
    rat.visible = false;

    const body = new THREE.Mesh(bodyGeo, furMat);
    body.scale.set(1, 1.12, 0.92);
    body.position.y = 0.28;
    body.castShadow = true;
    const belly = new THREE.Mesh(bodyGeo, bellyMat);
    belly.scale.set(0.68, 0.82, 0.55);
    belly.position.set(0, 0.2, 0.2);
    const head = new THREE.Mesh(headGeo, furMat);
    head.position.set(0, 0.72, 0.03);
    head.castShadow = true;
    rat.add(body, belly, head);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.scale.set(1, 1, 0.42);
      ear.position.set(sx * 0.2, 0.97, -0.02);
      const inner = new THREE.Mesh(innerEarGeo, pinkMat);
      inner.scale.set(1, 1, 0.3);
      inner.position.set(sx * 0.2, 0.97, 0.045);
      const eye = new THREE.Mesh(eyeGeo, darkMat);
      eye.position.set(sx * 0.105, 0.79, 0.255);
      const paw = new THREE.Mesh(pawGeo, pinkMat);
      paw.scale.set(1.15, 0.62, 1.25);
      paw.position.set(sx * 0.24, 0.12, 0.28);
      rat.add(ear, inner, eye, paw);
      for (let w = 0; w < 2; w++) {
        const whisker = new THREE.Mesh(whiskerGeo, whiteMat);
        whisker.position.set(sx * 0.22, 0.63 + w * 0.045, 0.31);
        whisker.rotation.z = sx * (Math.PI / 2 - 0.12 + w * 0.16);
        rat.add(whisker);
      }
    }

    const snout = new THREE.Mesh(snoutGeo, bellyMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.64, 0.28);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, 0.65, 0.47);
    const tooth = new THREE.Mesh(toothGeo, whiteMat);
    tooth.position.set(0, 0.52, 0.38);
    const tail = new THREE.Mesh(tailGeo, pinkMat);
    tail.position.set(0.34, 0.18, -0.18);
    tail.rotation.z = -1.05;
    tail.rotation.y = -0.35;
    rat.add(snout, nose, tooth, tail);

    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 0.48;
    hit.userData.hole = hole;
    rat.add(hit);
    world.add(rat);

    return {
      hole, x: hx, z: hz, rat, hit, furMat, bellyMat,
      event: null, amount: 0, hitAt: 0, wobble: Math.random() * Math.PI * 2,
    };
  });

  let events = [];
  let startAt = 0;
  let durationMs = 0;
  const hitIds = new Set();
  const pendingIds = new Set();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function setSchedule(nextEvents, nextStartAt, nextDurationMs) {
    events = Array.isArray(nextEvents) ? nextEvents.slice() : [];
    startAt = Number(nextStartAt) || Date.now();
    durationMs = Math.max(0, Number(nextDurationMs) || 0);
    hitIds.clear();
    pendingIds.clear();
    for (const r of rats) {
      r.event = null;
      r.amount = 0;
      r.hitAt = 0;
      r.rat.visible = false;
      r.rat.position.y = -0.82;
      r.rat.rotation.set(0, 0, 0);
      r.rat.scale.setScalar(1);
    }
  }

  function clearSchedule() {
    setSchedule([], 0, 0);
  }

  function markHit(id, ok = true) {
    const eventId = Number(id);
    pendingIds.delete(eventId);
    if (!ok) hitIds.delete(eventId);
    if (ok) {
      hitIds.add(eventId);
      const r = rats.find((x) => x.event?.id === eventId);
      if (r) r.hitAt = performance.now();
    }
  }

  function activeEventFor(hole, elapsed) {
    return events.find((ev) => ev.hole === hole && elapsed >= ev.at && elapsed <= ev.until && !hitIds.has(ev.id));
  }

  const onPointerDown = (e) => {
    if (!events.length || !startAt) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(rats.filter((r) => r.rat.visible && r.event).map((r) => r.hit), false);
    if (!hits.length) return;
    const hole = hits[0].object.userData.hole;
    const elapsed = Date.now() - startAt;
    const ev = activeEventFor(hole, elapsed);
    if (!ev || pendingIds.has(ev.id)) return;
    pendingIds.add(ev.id);
    // Acerto otimista só no visual; o servidor confirma e pode desfazer.
    markHit(ev.id, true);
    try {
      const out = onHit?.(ev.id);
      if (out && typeof out.catch === 'function') out.catch(() => markHit(ev.id, false));
    } catch {
      markHit(ev.id, false);
    }
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
  ro.observe(container);

  if (!isSoftwareGl) renderer.compile(scene, camera);

  const stopLoop = setupLoop(renderer, (dt, elapsed) => {
    ambience.update(elapsed);
    const gameElapsed = startAt ? Date.now() - startAt : -1;
    for (const r of rats) {
      const ev = gameElapsed >= 0 && gameElapsed <= durationMs + 250
        ? events.find((x) => x.hole === r.hole && gameElapsed >= x.at && gameElapsed <= x.until)
        : null;
      if (!ev) {
        r.event = null;
        r.amount = Math.max(0, r.amount - dt * 7);
      } else {
        r.event = ev;
        const span = Math.max(1, ev.until - ev.at);
        const p = Math.min(1, Math.max(0, (gameElapsed - ev.at) / span));
        const up = p < 0.18 ? p / 0.18 : p > 0.82 ? (1 - p) / 0.18 : 1;
        r.amount = hitIds.has(ev.id) ? Math.max(0, r.amount - dt * 10) : Math.max(0, Math.min(1, up));
      }
      const ease = 1 - Math.pow(1 - r.amount, 3);
      r.rat.visible = r.amount > 0.015;
      r.rat.position.y = -0.82 + ease * 0.82;
      const hitAge = r.hitAt ? (performance.now() - r.hitAt) / 1000 : 99;
      const squash = hitAge < 0.22 ? 1 - Math.sin((hitAge / 0.22) * Math.PI) * 0.28 : 1;
      r.rat.scale.set(2 - squash > 1.18 ? 1.18 : 1 + (1 - squash) * 0.55, squash, 1);
      r.rat.rotation.z = Math.sin(elapsed * 7 + r.wobble) * 0.035 * r.amount;
      r.rat.rotation.y = Math.sin(elapsed * 3.2 + r.wobble) * 0.08 * r.amount;
    }
    renderer.render(scene, camera);
  });

  return {
    setSchedule,
    clearSchedule,
    markHit,
    dispose() {
      stopLoop();
      ambience.dispose();
      spatialAudio.detachFromCamera(camera);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      disposeObjectTree(world);
      disposeRenderer(renderer, envTex);
      container.innerHTML = '';
    },
  };
}
