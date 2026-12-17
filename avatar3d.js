import * as THREE from '/vendor/three/build/three.module.js';
import { buildPetMesh } from './petmodel3d.js';
import { OrbitControls } from '/vendor/three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from '/vendor/three/examples/jsm/environments/RoomEnvironment.js';
import { spatialAudio } from '/audio3d.js';
import { buildNovatoScene, isNovatoName } from '/novatoscene.js';
import { buildAuroraScene } from '/aurorascene.js';
import { buildNamedPlanetScene, namedPlanetKey } from '/namedplanetscene.js';

export const isSoftwareGl = (() => {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa/i.test(ren);
  } catch {
    return true;
  }
})();

let _shadowTex = null;
export function getShadowTexture() {
  if (_shadowTex) return _shadowTex;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _shadowTex = new THREE.CanvasTexture(cv);
  return _shadowTex;
}

export function disposeObjectTree(obj) {
  if (!obj) return;
  obj.traverse((ch) => {
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) {
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const m of mats) {
        if (!m) continue;
        for (const k of Object.keys(m)) {
          const v = m[k];
          if (v && v.isTexture && v !== _shadowTex) v.dispose();
        }
        m.dispose();
      }
    }
  });
}

export function createRendererAndEnv(width, height) {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
  renderer.setSize(Math.max(1, width), Math.max(1, height), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // Visual vivo sem exagero. Em cada valor, 1 = sem alteração.
  renderer.domElement.style.filter = 'saturate(0.9) contrast(1.02)';
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let envTex = null;
  if (!isSoftwareGl) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      envTex = pmrem.fromScene(envScene, 0.04).texture;
      envScene.dispose();
      pmrem.dispose();
    } catch {
      envTex = null;
    }
  }
  return { renderer, envTex };
}

export function disposeRenderer(renderer, envTex) {
  if (envTex) envTex.dispose();
  if (renderer) renderer.dispose();
}

export function setupLoop(renderer, tick) {
  let raf = 0;
  let running = true;
  let prev = performance.now();
  const start = prev;
  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    const elapsed = (now - start) / 1000;
    try {
      tick(dt, elapsed);
    } catch (e) {
      console.error('3D loop error:', e);
    }
    if (running) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}

const OUTFIT_COLORS = {
  roupa_azul: 0x3b82f6,
  roupa_preta: 0x1e293b,
  roupa_terno: 0xd4af37,
  roupa_rosa: 0xec4899,
  roupa_roxa: 0x8b5cf6,
  roupa_vestido_ouro: 0xeab308,
  roupa_galactica: 0x0891b2,
  roupa_carmesim: 0xbe123c,
  roupa_neon: 0x06b6d4,
  roupa_imperial: 0x7c3aed,
  // Trajes de inverno (só caem no baú)
  roupa_hoodie_festivo: 0x0d9488,
  roupa_botas_inverno: 0x0e7490,
  roupa_luvas_tricot: 0xf5f5f4,
  roupa_capa_acolchoada: 0xb91c1c,
  roupa_sueter_la: 0xe7e5e4,
  roupa_cachecol_festivo: 0x166534,
  // Roupas dos baús do evento
  roupa_xadrez_vermelha: 0xdc2626,
  roupa_jaqueta_jeans: 0x2563eb,
  roupa_vestido_lilas: 0xa78bfa,
  roupa_terno_prata: 0xcbd5e1,
  roupa_armadura_dourada: 0xf59e0b,
  roupa_vestido_aurora: 0x2dd4bf,
  roupa_casaco_outono: 0xb45309,
  roupa_jaqueta_couro: 0x78350f,
  // Prêmio de 1.000 ⭐ no ranking
  roupa_mestre_ranking: 0xfacc15,
  // Roupas novas e exclusivas do Baú VIP
  roupa_vip_terno_safira: 0x1d4ed8,
  roupa_vip_vestido_rubi: 0xbe123c,
  // Roupas dos 80 itens VIP novos
  roupa_vip_jaqueta_cosmica: 0x312e81,
  roupa_vip_calca_estelar: 0x1e3a8a,
  roupa_vip_botas_gravitacionais: 0x0ea5e9,
  roupa_vip_armadura_divina: 0xf8fafc,
  // Roupas exclusivas do Acertar o Rato
  roupa_rato_camisa_queijo: 0xfacc15,
  roupa_rato_moletom_buraco: 0x78716c,
  roupa_rato_jaqueta_cacador: 0x166534,
  roupa_rato_armadura_rei: 0xb45309,
  // Roupas novas do baú comum e do Baú VIP
  roupa_bau_camiseta_arcoiris: 0xf472b6,
  roupa_bau_jaqueta_menta: 0x34d399,
  roupa_bau_moletom_pipoca: 0xfacc15,
  roupa_bau_vestido_limao: 0xa3e635,
  roupa_bau_calca_confete: 0x38bdf8,
  roupa_bau_botas_pocinha: 0x0ea5e9,
  roupa_bau2_hoodie_nebulosa: 0x7c3aed,
  roupa_bau2_camiseta_planeta: 0x06b6d4,
  roupa_bau2_jaqueta_cometa: 0xf97316,
  roupa_bau2_vestido_estrela: 0xfacc15,
  roupa_bau2_conjunto_praia: 0x2dd4bf,
  roupa_bau2_pijama_lua: 0x818cf8,
  roupa_vip_manto_aurora_imperial: 0x0f766e,
  roupa_vip_armadura_cristal_lunar: 0xa5f3fc,
  roupa_vip_vestido_cometa: 0x6366f1,
  roupa_vip_jaqueta_ouro_negro: 0x111827,
  roupa_bau3_camiseta_foguete: 0xef4444,
  roupa_bau3_moletom_morango: 0xfb7185,
  roupa_bau3_conjunto_oceano: 0x0284c7,
  roupa_raro_casaco_trovao: 0x334155,
  roupa_raro_vestido_brisa: 0x5eead4,
  roupa_mistico_manto_nevoa: 0x64748b,
  roupa_mistico_vestido_oraculo: 0x7c3aed,
  roupa_lendario_armadura_sol_nascente: 0xf97316,
  roupa_lendario_vestido_rainha_cometa: 0x6366f1,
  roupa_saco_sueter_girassol: 0xeab308,
  roupa_saco_jardineira_floresta: 0x166534,
  roupa_furacao_jaqueta_vento: 0x0ea5e9,
  roupa_furacao_conjunto_tempestade: 0x334155,
  roupa_vip2_armadura_estrela_suprema: 0xfacc15,
  roupa_vip2_vestido_galaxia_real: 0x7c3aed,
};

const CHAR_THEMES = {
  // Masculino
  piloto: { g: 'm', skin: 0xf1c29b, hair: 0x2c1e16, baseSuit: 0x3b82f6, eyes: 0x1e293b, accent: 0xfbbf24 },
  explorador_m: { g: 'm', skin: 0xe8b896, hair: 0x1e293b, baseSuit: 0x10b981, eyes: 0x0f172a, accent: 0x34d399 },
  cyber: { g: 'm', skin: 0xe5d5c8, hair: 0xe2e8f0, baseSuit: 0x0ea5e9, eyes: 0x22d3ee, accent: 0x38bdf8 },
  principe: { g: 'm', skin: 0xf5cba7, hair: 0xfbbf24, baseSuit: 0x6366f1, eyes: 0x3b82f6, accent: 0xfef08a },
  eclipse_m: { g: 'm', skin: 0xdcb495, hair: 0x1e1b4b, baseSuit: 0x7c3aed, eyes: 0xa855f7, accent: 0xc084fc },
  samurai_m: { g: 'm', skin: 0xeac09c, hair: 0x18181b, baseSuit: 0xb91c1c, eyes: 0x1e293b, accent: 0xf59e0b },
  lobo_m: { g: 'm', skin: 0xd8b298, hair: 0xcbd5e1, baseSuit: 0x334155, eyes: 0xf59e0b, accent: 0x94a3b8 },
  explorador_neve: { g: 'm', skin: 0xf1c29b, hair: 0x5b341e, baseSuit: 0x0d9488, eyes: 0x0c4a6e, accent: 0xe0f2fe },
  santa_streetwear: { g: 'm', skin: 0xd9a07a, hair: 0x3b2314, baseSuit: 0xb91c1c, eyes: 0x1e293b, accent: 0xfbbf24 },
  elf_inventor: { g: 'm', skin: 0x8fcf6a, hair: 0x7c4a2a, baseSuit: 0x166534, eyes: 0x15803d, accent: 0xfbbf24 },
  // Feminino
  estrela: { g: 'f', skin: 0xf5cba7, hair: 0x5b341e, baseSuit: 0xec4899, eyes: 0x312e81, accent: 0xfbbf24 },
  luna_f: { g: 'f', skin: 0xf7d5c0, hair: 0xf472b6, baseSuit: 0x06b6d4, eyes: 0x4f46e5, accent: 0xfde047 },
  valquiria: { g: 'f', skin: 0xf7d7c4, hair: 0xc084fc, baseSuit: 0x9333ea, eyes: 0x06b6d4, accent: 0xe9d5ff },
  aurora: { g: 'f', skin: 0xf0c9b1, hair: 0x2dd4bf, baseSuit: 0x0284c7, eyes: 0x0f766e, accent: 0x67e8f9 },
  ninja_m: { g: 'm', skin: 0xe8b896, hair: 0x0f0f12, baseSuit: 0x1f2937, eyes: 0x111827, accent: 0xdc2626 },
  viking_m: { g: 'm', skin: 0xf1c29b, hair: 0xfacc15, baseSuit: 0x78350f, eyes: 0x1e3a8a, accent: 0xb45309 },
  robo_m: { g: 'm', skin: 0xcbd5e1, hair: 0x475569, baseSuit: 0x64748b, eyes: 0x38bdf8, accent: 0x38bdf8 },
  sakura_f: { g: 'f', skin: 0xf7d7c4, hair: 0xf9a8d4, baseSuit: 0xfbcfe8, eyes: 0x9d174d, accent: 0xf472b6 },
  neon_f: { g: 'f', skin: 0xf5cba7, hair: 0x4ade80, baseSuit: 0x111827, eyes: 0x22d3ee, accent: 0xa3e635 },
  fada_f: { g: 'f', skin: 0xf8e0d0, hair: 0xe0f2fe, baseSuit: 0x7dd3fc, eyes: 0x0369a1, accent: 0xfde68a },
  dama_eclipse: { g: 'f', skin: 0xe6bfa5, hair: 0x18181b, baseSuit: 0xbe123c, eyes: 0xf43f5e, accent: 0xfda4af },
  kitsune_f: { g: 'f', skin: 0xfbe5d6, hair: 0xf8fafc, baseSuit: 0xe11d48, eyes: 0xf43f5e, accent: 0xfbcfe8 },
  imperatriz_f: { g: 'f', skin: 0xf3cbb0, hair: 0x4c1d95, baseSuit: 0x9333ea, eyes: 0xfbbf24, accent: 0xfde047 },
  borboleta_f: { g: 'f', skin: 0xf9d7c4, hair: 0xc084fc, baseSuit: 0x5eead4, eyes: 0x14b8a6, accent: 0xf472b6 },
};

// Plaquinha do planeta UNIFICADA com a autoridade de verdade (mesmo nome e
// mesma cor do chat/perfil/ranking — antes 0..6 usavam nome/cor diferentes).
const CARGO_COLORS = ['#94a3b8', '#22c55e', '#06b6d4', '#a855f7', '#f59e0b', '#ec4899', '#ef4444', '#ffffff', '#d4d4d8', '#3b82f6', '#ea580c', '#a855f7', '#f97316', '#7dd3fc', '#fb923c', '#0ea5e9', '#ef4444', '#e879f9', '#22ffcc'];
const CARGO_NAMES = ['Viajante', 'Sentinela', 'Comandante', 'Arconte', 'Celestial', 'Arquiteto', 'Dono', 'Branca', 'Preta', 'Azul Escuro', 'Laranja Escura', 'Galáxia Cósmica', 'Fogo Vivo', 'Gelo Cristal', 'Pôr do Sol', 'Oceano Profundo', 'Lava Vulcânica', 'Holográfico', 'Neon Pulsante'];
// TODAS as autoridades: plaquinha e nome em gradiente próprio, cada uma diferente.
const CARGO_GRAD = {
  0: 'linear-gradient(90deg,#94a3b8,#e2e8f0,#a5b4fc)', // Viajante: cinza-azulado→prata
  1: 'linear-gradient(90deg,#22c55e,#4ade80,#a7f3d0)', // Sentinela: verde→menta
  2: 'linear-gradient(90deg,#22d3ee,#67e8f9,#bae6fd)', // Comandante: ciano→azul claro
  3: 'linear-gradient(90deg,#c084fc,#e879f9,#f5d0fe)', // Arconte: roxo→lilás
  4: 'linear-gradient(90deg,#fbbf24,#fde047,#fef08a)', // Celestial: âmbar→dourado claro
  5: 'linear-gradient(90deg,#f472b6,#fb7185,#fbcfe8)', // Arquiteto: rosa→magenta
  6: 'linear-gradient(90deg,#f87171,#fbbf24,#fef08a)', // Dono: vermelho→ouro real
  7: 'linear-gradient(90deg,#e2e8f0,#ffffff,#cbd5e1)', // Branca: branco→prata cintilante
  8: 'linear-gradient(90deg,#d4d4d8,#ffffff,#a1a1aa)', // Preta: preto→cinza fumê (legível)
  9: 'linear-gradient(90deg,#60a5fa,#93c5fd,#dbeafe)', // Azul Escuro: azul→noite profunda
  10: 'linear-gradient(90deg,#fb923c,#fbbf24,#fde68a)', // Laranja Escura: queimado→âmbar escuro
  11: 'linear-gradient(90deg,#a855f7,#3b82f6,#ec4899)',
  12: 'linear-gradient(90deg,#ef4444,#f97316,#facc15)',
  13: 'linear-gradient(90deg,#38bdf8,#bae6fd,#ffffff)',
  14: 'linear-gradient(90deg,#ec4899,#fb923c,#a855f7)',
  15: 'linear-gradient(90deg,#0369a1,#0ea5e9,#34d399)',
  16: 'linear-gradient(90deg,#f87171,#fb923c,#fde047)',
  17: 'linear-gradient(90deg,#ef4444,#f97316,#facc15,#22c55e,#38bdf8,#a855f7,#ec4899)',
  18: 'linear-gradient(90deg,#22ffcc,#ff2fb3,#22d3ee)',
};
const cargoGradStyle = (cargo) => CARGO_GRAD[cargo]
  ? `background:${CARGO_GRAD[cargo]};-webkit-background-clip:text;background-clip:text;color:transparent;border-color:${CARGO_COLORS[cargo]};filter:drop-shadow(0 1px 1px #000) drop-shadow(0 0 4px ${CARGO_COLORS[cargo]}aa)${cargo === 18 ? ';animation:authPulse 1.6s ease-in-out infinite' : ''}`
  : `color:${CARGO_COLORS[cargo || 0] || '#94a3b8'}`;

function resolveSuitColor(m, theme) {
  if (m.outfit) {
    if (OUTFIT_COLORS[m.outfit]) return OUTFIT_COLORS[m.outfit];
    if (typeof m.outfit === 'string' && m.outfit.startsWith('#')) {
      return parseInt(m.outfit.slice(1), 16) || theme.baseSuit;
    }
  }
  return theme.baseSuit;
}

const AURA_SPECS = {
  aura_fogo: { primary: 0xf97316, secondary: 0xfef08a, count: 8, shape: 'ember', speed: 2.2 },
  aura_raio: { primary: 0x38bdf8, secondary: 0xe0f2fe, count: 7, shape: 'bolt', speed: 3.1 },
  aura_sombria: { primary: 0xa855f7, secondary: 0x1e1b4b, count: 7, shape: 'orb', speed: 1.7 },
  aura_sakura: { primary: 0xf472b6, secondary: 0xfbcfe8, count: 10, shape: 'petal', speed: 1.3 },
  aura_arcana: { primary: 0x22d3ee, secondary: 0x818cf8, count: 6, shape: 'rune', speed: 1.5 },
  aura_celestial: { primary: 0xfbbf24, secondary: 0xfef9c3, count: 8, shape: 'star', speed: 1.9 },
  aura_fogo_azul: { primary: 0x2563eb, secondary: 0x67e8f9, count: 10, shape: 'ember', speed: 2.4 },
  aura_magma: { primary: 0xea580c, secondary: 0xfbbf24, count: 10, shape: 'ember', speed: 2.0 },
  aura_estrelas: { primary: 0xfacc15, secondary: 0xffffff, count: 11, shape: 'star', speed: 1.8 },
  aura_petalas_sakura: { primary: 0xff8fb3, secondary: 0xffd6e7, count: 12, shape: 'petal', speed: 1.1 },
  // Auras dos baús do evento + extras da loja (escolhidas pelo Gilberto)
  aura_aurora_boreal: { primary: 0x34d399, secondary: 0x8b5cf6, count: 10, shape: 'orb', speed: 1.6 },
  aura_eclipse: { primary: 0x1e1b4b, secondary: 0xfbbf24, count: 9, shape: 'orb', speed: 1.5 },
  aura_luz_divina: { primary: 0xfef9c3, secondary: 0xffffff, count: 10, shape: 'petal', speed: 1.4 },
  aura_ciclone: { primary: 0xe0f2fe, secondary: 0x22d3ee, count: 10, shape: 'bolt', speed: 3.0 },
  aura_neon_cyber: { primary: 0x22d3ee, secondary: 0xec4899, count: 10, shape: 'bolt', speed: 2.8 },
  aura_veneno: { primary: 0x84cc16, secondary: 0x4ade80, count: 9, shape: 'orb', speed: 1.6 },
  aura_mestre_ranking: { primary: 0xfacc15, secondary: 0xffffff, count: 14, shape: 'star', speed: 2.2 },
  // Item lendário da troca da coleção completa: crepúsculo violeta + laranja do pôr do sol.
  aura_lendaria_crepusculo: { primary: 0x9333ea, secondary: 0xfb923c, count: 14, shape: 'star', speed: 2.0 },
  // Aura nova e exclusiva do Baú VIP: coroa solar dourada, bem visível.
  aura_vip_coroa_solar: { primary: 0xfbbf24, secondary: 0xffffff, count: 16, shape: 'star', speed: 2.4 },
  // Auras/efeitos dos 80 itens VIP novos
  aura_vip_celestial_vip: { primary: 0xfde68a, secondary: 0xffffff, count: 12, shape: 'star', speed: 2.2 },
  aura_vip_fogo_azul_vip: { primary: 0x2563eb, secondary: 0xffffff, count: 12, shape: 'ember', speed: 2.2 },
  aura_vip_roxa_lendaria: { primary: 0xa855f7, secondary: 0xffffff, count: 12, shape: 'orb', speed: 2.2 },
  aura_vip_dourada_imperial: { primary: 0xf59e0b, secondary: 0xffffff, count: 12, shape: 'star', speed: 2.2 },
  aura_vip_chuva_estrelas_vip: { primary: 0xfacc15, secondary: 0xffffff, count: 12, shape: 'star', speed: 2.2 },
  aura_vip_rastro_galaxia: { primary: 0x6366f1, secondary: 0xffffff, count: 12, shape: 'orb', speed: 2.2 },
  aura_vip_energia_cosmica: { primary: 0x22d3ee, secondary: 0xffffff, count: 12, shape: 'bolt', speed: 2.2 },
  aura_vip_particulas_diamante: { primary: 0xa5f3fc, secondary: 0xffffff, count: 12, shape: 'star', speed: 2.2 },
  aura_vip_brilho_nebulosa: { primary: 0xc084fc, secondary: 0xffffff, count: 12, shape: 'orb', speed: 2.2 },
  aura_vip_explosao_estrelas: { primary: 0xfb923c, secondary: 0xffffff, count: 12, shape: 'star', speed: 2.2 },
  aura_vip_chuva_meteoros: { primary: 0xfb923c, secondary: 0xffffff, count: 14, shape: 'ember', speed: 2.2 },
  aura_vip_campo_gravidade: { primary: 0x6366f1, secondary: 0xffffff, count: 14, shape: 'orb', speed: 2.2 },
  aura_vip_teletransporte_dourado: { primary: 0xfacc15, secondary: 0xffffff, count: 14, shape: 'bolt', speed: 2.2 },
  aura_vip_criador: { primary: 0xffffff, secondary: 0xfacc15, count: 18, shape: 'star', speed: 2.6 },
  aura_vip_constelacao_viva: { primary: 0x818cf8, secondary: 0xffffff, count: 18, shape: 'star', speed: 2.6 },
  aura_vip_poder_universo: { primary: 0xa855f7, secondary: 0xffffff, count: 18, shape: 'orb', speed: 2.6 },
  aura_branca: { primary: 0xe2e8f0, secondary: 0xffffff, count: 9, shape: 'star', speed: 1.6 },
  aura_preta: { primary: 0x334155, secondary: 0x38bdf8, count: 7, shape: 'orb', speed: 1.2 },
  aura_azul: { primary: 0x1e3a8a, secondary: 0x3b82f6, count: 8, shape: 'bolt', speed: 2.4 },
  // Auras exclusivas do Acertar o Rato
  aura_rato_poeira_queijo: { primary: 0xfacc15, secondary: 0xfef3c7, count: 8, shape: 'orb', speed: 1.5 },
  aura_rato_queijo_estelar: { primary: 0xf59e0b, secondary: 0xffffff, count: 11, shape: 'star', speed: 1.9 },
  aura_rato_rei_dourada: { primary: 0xfacc15, secondary: 0xffffff, count: 15, shape: 'star', speed: 2.3 },
  // Auras novas do baú comum e do Baú VIP
  aura_bau_bolhas: { primary: 0x7dd3fc, secondary: 0xffffff, count: 9, shape: 'orb', speed: 1.6 },
  aura_bau_confete: { primary: 0xf472b6, secondary: 0xffffff, count: 9, shape: 'star', speed: 1.6 },
  aura_bau_vagalumes: { primary: 0xa3e635, secondary: 0xffffff, count: 9, shape: 'orb', speed: 1.6 },
  aura_bau_nuvem: { primary: 0xe0f2fe, secondary: 0xffffff, count: 9, shape: 'petal', speed: 1.6 },
  aura_bau_arcoiris: { primary: 0xfb7185, secondary: 0xffffff, count: 9, shape: 'star', speed: 1.6 },
  aura_bau2_coracoes: { primary: 0xec4899, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_bau2_folhas: { primary: 0x4ade80, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_bau2_neve_dourada: { primary: 0xfbbf24, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_bau2_borboletas: { primary: 0xc084fc, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_bau2_brilhos: { primary: 0x22d3ee, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_bau2_arcoiris_vivo: { primary: 0xfb7185, secondary: 0xffffff, count: 10, shape: 'star', speed: 1.6 },
  aura_vip_borboletas_douradas: { primary: 0xfacc15, secondary: 0xffffff, count: 13, shape: 'petal', speed: 2.2 },
  aura_vip_oceano_celestial: { primary: 0x0ea5e9, secondary: 0xffffff, count: 13, shape: 'orb', speed: 2.2 },
  aura_vip_fenix_renascida: { primary: 0xf97316, secondary: 0xffffff, count: 13, shape: 'ember', speed: 2.2 },
  aura_vip_jardim_estelar: { primary: 0x4ade80, secondary: 0xffffff, count: 13, shape: 'petal', speed: 2.2 },
  aura_vip_eclipse_dourado: { primary: 0xfbbf24, secondary: 0xffffff, count: 13, shape: 'orb', speed: 2.2 },
  // Aura do Calendário de Natal (faltava o visual: equipada ficava invisível)
  aura_neve_estelar: { primary: 0x38bdf8, secondary: 0xffffff, count: 13, shape: 'star', speed: 1.7 },
  aura_bau3_girassois: { primary: 0xfacc15, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_bau3_pipocas: { primary: 0xfde68a, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_bau3_ondinhas: { primary: 0x38bdf8, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_raro_faiscas_azuis: { primary: 0x38bdf8, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_raro_petalas_vento: { primary: 0xf9a8d4, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_mistico_runas_girando: { primary: 0xa855f7, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_mistico_nevoa_roxa: { primary: 0x8b5cf6, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_lendario_chamas_reais: { primary: 0xf97316, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_lendario_meteoros_ouro: { primary: 0xfbbf24, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_saco_vagalumes_floresta: { primary: 0xa3e635, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_saco_folhas_outono: { primary: 0xf97316, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_furacao_redemoinho: { primary: 0x22d3ee, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_furacao_raios_circulares: { primary: 0xfacc15, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_furacao_folhas_voando: { primary: 0x4ade80, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_vip2_supernova: { primary: 0xfb923c, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_vip2_jardim_celestial: { primary: 0xf9a8d4, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
  aura_vip2_dragao_energia: { primary: 0x22d3ee, secondary: 0xffffff, count: 12, shape: 'star', speed: 1.9 },
};

// ---------- Acessórios dos 80 itens VIP novos ----------
// Um construtor por FORMA (coroa, asas, portal, trono, veículo...) com a cor
// de cada item: visual reconhecível no avatar sem 80 blocos repetidos e leve
// para celular fraco (poucas malhas por item).
const VIP_ACC_SPECS = {
  coroa_imperial_dourada_vip: ['crown', 0xfacc15, 1],
  mascara_galactica_vip: ['mask', 0x7c3aed, 1],
  asas_cristal_vip: ['wings', 0x7dd3fc, 1],
  capacete_nebulosa_vip: ['helmet', 0x6366f1, 1],
  oculos_cyber_vip_vip: ['glasses', 0x22d3ee, 1],
  capa_infinito_vip: ['cape', 0x4c1d95, 1],
  mascara_eclipse_vip: ['mask', 0x1e1b4b, 1],
  asas_anjo_douradas_vip: ['wings', 0xfde68a, 1],
  asas_demoniacas_roxas_vip: ['batwings', 0x7c3aed, 1],
  asas_energia_azul_vip: ['wings', 0x38bdf8, 1],
  asas_cristal_rosa_vip: ['wings', 0xf9a8d4, 1],
  asas_universo_vip: ['wings', 0x312e81, 1],
  asas_solares_vip: ['wings', 0xf59e0b, 1],
  asas_lunares_vip: ['wings', 0xcbd5e1, 1],
  asas_dragao_cosmico_vip: ['batwings', 0x6d28d9, 1],
  asas_holograficas_vip: ['wings', 0x67e8f9, 1],
  asas_infinito_vip: ['wings', 0xa855f7, 1],
  cajado_supremo_vip: ['staff', 0xf59e0b, 1],
  espada_estelar_vip: ['sword', 0xe2e8f0, 1],
  orbe_poder_vip: ['orb', 0xa855f7, 1],
  cristal_infinito_vip: ['crystal', 0x22d3ee, 1],
  relogio_dimensional_vip: ['clock', 0xfacc15, 1],
  livro_universos_vip: ['book', 0x312e81, 1],
  cetro_imperial_vip: ['staff', 0xfacc15, 1],
  diamante_cosmico_vip: ['gem', 0x67e8f9, 1],
  cubo_realidade_vip: ['cube', 0x38bdf8, 1],
  reliquia_celestial_vip: ['relic', 0xfde68a, 1],
  hoverboard_neon_vip: ['board', 0x22d3ee, 1],
  prancha_galactica_vip: ['board', 0x7c3aed, 1],
  nave_pessoal_vip_vip: ['ship', 0xcbd5e1, 1],
  disco_voador_dourado_vip: ['ufo', 0xfacc15, 1],
  moto_holografica_vip: ['moto', 0x67e8f9, 1],
  trono_imperial_vip: ['throne', 0xf59e0b, 1],
  sofa_flutuante_vip: ['sofa', 0x7c3aed, 1],
  poltrona_diamante_vip: ['chair', 0xa5f3fc, 1],
  cadeira_holografica_vip: ['chair', 0x67e8f9, 1],
  tapete_voador_vip: ['carpet', 0xbe123c, 1],
  coroa_universo_vip: ['crown', 0x6366f1, 1],
  anel_infinito_vip: ['ring', 0xfacc15, 1],
  colar_estrelas_vip: ['necklace', 0xfde68a, 1],
  pulseira_cosmica_vip: ['bracelet', 0x22d3ee, 1],
  mochila_galactica_vip: ['backpack', 0x312e81, 1],
  portal_particular_vip: ['portal', 0xa855f7, 1],
  mini_planeta_pessoal_vip: ['planet', 0x38bdf8, 1],
  satelite_companheiro_vip: ['satellite', 0xcbd5e1, 1],
  escudo_holografico_vip: ['shield', 0x67e8f9, 1],
  coroa_deuses_vip: ['crown', 0xfef08a, 1.25],
  asas_supremo_vip: ['wings', 0xfef08a, 1.25],
  trono_eternidade_vip: ['throne', 0x312e81, 1.25],
  portal_multiversal_vip: ['portal', 0xec4899, 1.25],
  coracao_galaxia_vip: ['heart', 0xec4899, 1.25],
  // Acessórios exclusivos do Acertar o Rato (mesmo construtor de formas)
  bone_rato_buraco: ['cap', 0x65a30d, 1],
  mochila_rato_queijo: ['backpack', 0xf59e0b, 1],
  oculos_rato_esperto: ['glasses', 0x38bdf8, 1],
  mascara_rato_lunar: ['mask', 0x6366f1, 1],
  asas_rato_voador: ['batwings', 0x7c3aed, 1],
  cajado_rato_queijo_cristal: ['staff', 0xfacc15, 1],
  escudo_rato_tampa_queijo: ['shield', 0xeab308, 1],
  coroa_rato_rei: ['crown', 0xfacc15, 1.12],
  asas_rato_dourado: ['wings', 0xf59e0b, 1.15],
  espada_rato_queijo_lendaria: ['sword', 0xfde68a, 1.12],
  portal_rato_buraco_dourado: ['portal', 0xf59e0b, 1.12],
  // Acessórios novos do baú comum e do Baú VIP (mesmo construtor de formas)
  bone_bau_sol: ['cap', 0xf59e0b, 1],
  chapeu_bau_cogumelo: ['cap', 0xdc2626, 1],
  oculos_bau_coracao: ['glasses', 0xec4899, 1],
  mochila_bau_melancia: ['backpack', 0x22c55e, 1],
  capa_bau_pipa: ['cape', 0xf97316, 1],
  asas_bau_borboleta: ['wings', 0xc084fc, 1],
  mascara_bau_gatinho: ['mask', 0xf9a8d4, 1],
  pingente_bau_estrela: ['necklace', 0xfacc15, 1],
  chapeu_bau2_sorvete: ['cap', 0xf9a8d4, 1],
  oculos_bau2_estrela: ['glasses', 0xfacc15, 1],
  mochila_bau2_nave: ['backpack', 0x22d3ee, 1],
  asas_bau2_abelha: ['wings', 0xfacc15, 1],
  mascara_bau2_panda: ['mask', 0xf8fafc, 1],
  coroa_bau2_flores: ['crown', 0xf472b6, 1],
  coroa_vip_safira_real: ['crown', 0x2563eb, 1],
  asas_vip_aurora_boreal: ['wings', 0x34d399, 1],
  asas_vip_fenix_azul: ['wings', 0x38bdf8, 1],
  mascara_vip_estrela_negra: ['mask', 0x111827, 1],
  capacete_vip_cometa: ['helmet', 0x7c3aed, 1],
  capa_vip_galaxia_real: ['cape', 0x312e81, 1],
  cajado_vip_lua_cheia: ['staff', 0xe2e8f0, 1],
  espada_vip_aurora: ['sword', 0x2dd4bf, 1],
  portal_vip_arco_iris: ['portal', 0xf472b6, 1],
  mochila_vip_ouro_estelar: ['backpack', 0xf59e0b, 1]
};
function buildVipAccessory(acc, ctx) {
  const spec = VIP_ACC_SPECS[acc];
  if (!spec) return false;
  const [shape, color, big] = spec;
  const { headGroup, upperBody, elbows, root, goldMat, swayParts } = ctx;
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.55, side: THREE.DoubleSide });
  const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  const M = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); return p; };
  const star = (x, y, z, r = 0.045, m = goldMat) => { const s = M(new THREE.OctahedronGeometry(r, 0), m, x, y, z); s.scale.set(1, 1.4, 0.5); return s; };
  const g = new THREE.Group();
  if (shape === 'crown') {
    g.add(M(new THREE.CylinderGeometry(0.185 * big, 0.165 * big, 0.09, 16), mat, 0, 0.46, 0));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2;
      g.add(M(new THREE.ConeGeometry(0.04, 0.15 * big, 4), mat, Math.cos(a) * 0.155, 0.57, Math.sin(a) * 0.155));
      g.add(star(Math.cos(a) * 0.185, 0.46, Math.sin(a) * 0.185, 0.028)); }
    g.add(star(0, 0.62 * big, 0.1, 0.06));
    headGroup.add(g);
  } else if (shape === 'cap') {
    g.add(M(new THREE.SphereGeometry(0.235, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat, 0, 0.3, 0));
    const brim = M(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 20), mat, 0, 0.34, 0.2);
    brim.scale.set(1, 1, 0.72);
    g.add(brim);
    g.add(star(0, 0.5, 0.08, 0.045));
    headGroup.add(g);
  } else if (shape === 'helmet') {
    g.add(M(new THREE.SphereGeometry(0.245, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mat, 0, 0.27, 0));
    g.add(M(new THREE.TorusGeometry(0.235, 0.028, 8, 26), goldMat, 0, 0.31, 0, Math.PI / 2));
    g.add(M(new THREE.BoxGeometry(0.24, 0.05, 0.03), glowMat, 0, 0.24, 0.22));
    g.add(star(0, 0.52, 0, 0.05));
    headGroup.add(g);
  } else if (shape === 'mask') {
    g.add(M(new THREE.BoxGeometry(0.26, 0.13, 0.06), mat, 0, 0.19, 0.2));
    for (const sx of [-1, 1]) {
      g.add(M(new THREE.ConeGeometry(0.045, 0.15, 4), mat, sx * 0.12, 0.36, 0.05, 0, 0, sx * -0.25));
      g.add(M(new THREE.BoxGeometry(0.07, 0.025, 0.02), glowMat, sx * 0.065, 0.21, 0.235));
    }
    g.add(star(0, 0.3, 0.22, 0.035));
    headGroup.add(g);
  } else if (shape === 'glasses') {
    g.add(M(new THREE.BoxGeometry(0.3, 0.07, 0.05), darkMat, 0, 0.24, 0.21));
    g.add(M(new THREE.BoxGeometry(0.28, 0.045, 0.02), glowMat, 0, 0.24, 0.24));
    headGroup.add(g);
  } else if (shape === 'wings' || shape === 'batwings') {
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const len = (0.56 - i * 0.08) * big;
      const f = M(new THREE.ConeGeometry(0.085 - i * 0.01, len, 5), i % 2 ? mat : glowMat,
        sx * (0.24 + i * 0.08), 0.42 - i * 0.06, -0.19 - i * 0.01, 0, sx * -0.28, sx * ((shape === 'batwings' ? 0.85 : 1.05) - i * 0.17));
      f.scale.z = 0.28; g.add(f);
    }
    g.add(star(0, 0.44, -0.18, 0.045));
    upperBody.add(g);
  } else if (shape === 'cape') {
    const cape = M(new THREE.BoxGeometry(0.46, 0.78, 0.025), mat, 0, 0.08, -0.21, 0.16);
    g.add(cape, star(0, 0.36, -0.24, 0.06));
    swayParts.push({ mesh: cape, baseX: 0.16, phase: 0.1 });
    upperBody.add(g);
  } else if (shape === 'staff' || shape === 'sword') {
    if (shape === 'staff') {
      g.add(M(new THREE.CylinderGeometry(0.018, 0.024, 0.64, 10), goldMat, 0, 0.08, 0));
      g.add(M(new THREE.SphereGeometry(0.04, 12, 10), goldMat, 0, -0.26, 0));
      g.add(star(0, 0.5, 0, 0.09, mat));
      g.add(M(new THREE.OctahedronGeometry(0.035, 0), glowMat, 0, 0.5, 0.05));
    } else {
      g.add(M(new THREE.BoxGeometry(0.07, 0.58, 0.016), mat, 0, 0.34, 0));
      g.add(M(new THREE.ConeGeometry(0.038, 0.12, 4), mat, 0, 0.69, 0));
      g.add(M(new THREE.BoxGeometry(0.17, 0.03, 0.04), goldMat, 0, 0.04, 0));
      g.add(M(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), darkMat, 0, -0.05, 0));
      g.add(star(0, 0.04, 0.04, 0.035));
    }
    g.position.set(0, -0.12, 0.03); g.rotation.z = -0.16;
    elbows[1].add(g);
  } else if (['orb', 'crystal', 'gem', 'cube', 'relic', 'heart'].includes(shape)) {
    // Item de poder flutuando ao lado da mão direita.
    if (shape === 'orb') { g.add(M(new THREE.SphereGeometry(0.11, 18, 14), glowMat, 0, 0, 0)); g.add(M(new THREE.TorusGeometry(0.14, 0.014, 8, 26), goldMat, 0, 0, 0, Math.PI / 2.4)); }
    else if (shape === 'cube') { g.add(M(new THREE.BoxGeometry(0.17, 0.17, 0.17), glowMat, 0, 0, 0, 0.5, 0.6)); g.add(M(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat, 0, 0, 0, 0.2, 0.9)); }
    else if (shape === 'heart') { const h = M(new THREE.OctahedronGeometry(0.11, 0), mat, 0, 0, 0); h.scale.set(1, 1.25, 0.7); h.rotation.z = Math.PI; g.add(h, star(0, 0.02, 0.07, 0.04)); }
    else if (shape === 'relic') { g.add(M(new THREE.CylinderGeometry(0.07, 0.1, 0.2, 8), goldMat, 0, -0.05, 0)); g.add(star(0, 0.14, 0, 0.08, mat)); }
    else { const c = M(new THREE.OctahedronGeometry(0.13, 0), mat, 0, 0, 0); c.scale.set(0.75, 1.5, 0.75); g.add(c, star(0.1, 0.12, 0.03, 0.035)); }
    g.position.set(0.34, 0.32, 0.18);
    upperBody.add(g);
  } else if (shape === 'clock') {
    g.add(M(new THREE.TorusGeometry(0.13, 0.03, 10, 28), goldMat, 0, 0, 0));
    g.add(M(new THREE.CircleGeometry(0.12, 24), mat, 0, 0, 0.005));
    g.add(M(new THREE.BoxGeometry(0.02, 0.1, 0.012), darkMat, 0, 0.035, 0.02));
    g.add(M(new THREE.BoxGeometry(0.085, 0.018, 0.012), darkMat, 0.03, 0, 0.02));
    g.position.set(-0.36, 0.42, 0.12);
    upperBody.add(g);
  } else if (shape === 'book') {
    g.add(M(new THREE.BoxGeometry(0.24, 0.3, 0.07), mat, 0, 0, 0, -0.25, 0.3));
    g.add(M(new THREE.BoxGeometry(0.2, 0.26, 0.02), new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.8 }), 0.01, 0.01, 0.045, -0.25, 0.3));
    g.add(star(0, 0.03, 0.07, 0.05));
    g.position.set(-0.34, 0.3, 0.2);
    upperBody.add(g);
  } else if (shape === 'board' || shape === 'carpet') {
    const deck = shape === 'board'
      ? M(new THREE.BoxGeometry(0.34, 0.035, 0.85), mat, 0, 0.05, 0)
      : M(new THREE.BoxGeometry(0.62, 0.025, 0.95), mat, 0, 0.05, 0);
    g.add(deck);
    g.add(M(new THREE.BoxGeometry(shape === 'board' ? 0.36 : 0.64, 0.02, 0.09), goldMat, 0, 0.045, 0.4));
    g.add(M(new THREE.BoxGeometry(shape === 'board' ? 0.36 : 0.64, 0.02, 0.09), goldMat, 0, 0.045, -0.4));
    g.add(M(new THREE.TorusGeometry(0.3, 0.014, 8, 30), glowMat, 0, 0.02, 0, Math.PI / 2));
    root.add(g);
  } else if (shape === 'ship' || shape === 'ufo' || shape === 'moto') {
    if (shape === 'ufo') {
      g.add(M(new THREE.CylinderGeometry(0.3, 0.36, 0.09, 22), mat, 0, 0, 0));
      g.add(M(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glowMat, 0, 0.04, 0));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(star(Math.cos(a) * 0.32, -0.02, Math.sin(a) * 0.32, 0.03)); }
    } else if (shape === 'ship') {
      g.add(M(new THREE.ConeGeometry(0.13, 0.42, 14), mat, 0, 0.12, 0));
      g.add(M(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 14), mat, 0, -0.18, 0));
      for (const sx of [-1, 1]) g.add(M(new THREE.BoxGeometry(0.16, 0.2, 0.03), glowMat, sx * 0.16, -0.24, 0, 0, 0, sx * 0.5));
      g.add(M(new THREE.ConeGeometry(0.07, 0.2, 10), glowMat, 0, -0.42, 0, Math.PI));
    } else {
      g.add(M(new THREE.BoxGeometry(0.16, 0.14, 0.62), glowMat, 0, 0.12, 0, -0.12));
      for (const z of [-0.3, 0.3]) g.add(M(new THREE.TorusGeometry(0.14, 0.035, 8, 20), mat, 0, -0.05, z, 0, Math.PI / 2));
      g.add(M(new THREE.BoxGeometry(0.05, 0.22, 0.05), mat, 0, 0.28, 0.3, 0.5));
    }
    g.position.set(-0.78, shape === 'moto' ? 0.22 : 0.85, 0.1);
    root.add(g);
  } else if (shape === 'throne' || shape === 'sofa' || shape === 'chair') {
    const w = shape === 'sofa' ? 0.85 : 0.55;
    g.add(M(new THREE.BoxGeometry(w, 0.16, 0.5), mat, 0, 0.34, 0));
    g.add(M(new THREE.BoxGeometry(w, shape === 'throne' ? 1.05 : 0.55, 0.13), mat, 0, shape === 'throne' ? 0.85 : 0.62, -0.24));
    for (const sx of [-1, 1]) {
      g.add(M(new THREE.BoxGeometry(0.11, 0.3, 0.48), mat, sx * (w / 2 - 0.02), 0.52, 0));
      g.add(M(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), goldMat, sx * (w / 2 - 0.07), 0.15, 0.18));
      g.add(M(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), goldMat, sx * (w / 2 - 0.07), 0.15, -0.18));
    }
    if (shape === 'throne') { g.add(star(0, 1.45, -0.2, 0.09)); g.add(M(new THREE.TorusGeometry(0.2, 0.025, 8, 24), goldMat, 0, 1.32, -0.24)); }
    if (shape === 'chair') g.add(M(new THREE.OctahedronGeometry(0.09, 0), glowMat, 0, 0.95, -0.24));
    g.position.set(0, 0, -0.62);
    root.add(g);
  } else if (shape === 'portal') {
    g.add(M(new THREE.TorusGeometry(0.52 * big, 0.055, 10, 36), mat, 0, 0.85, 0));
    g.add(M(new THREE.CircleGeometry(0.48 * big, 32), glowMat, 0, 0.85, -0.01));
    g.add(M(new THREE.TorusGeometry(0.4 * big, 0.02, 8, 32), goldMat, 0, 0.85, 0.03));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(star(Math.cos(a) * 0.55 * big, 0.85 + Math.sin(a) * 0.55 * big, 0.05, 0.035)); }
    g.position.set(0, 0, -0.72);
    root.add(g);
  } else if (shape === 'planet' || shape === 'satellite') {
    if (shape === 'planet') {
      g.add(M(new THREE.SphereGeometry(0.17, 20, 14), mat, 0, 0, 0));
      g.add(M(new THREE.TorusGeometry(0.27, 0.025, 8, 30), goldMat, 0, 0, 0, Math.PI / 2.25, 0, 0.35));
      g.add(star(0.2, 0.16, 0.05, 0.04));
    } else {
      g.add(M(new THREE.BoxGeometry(0.2, 0.14, 0.14), mat, 0, 0, 0, 0, 0.5));
      for (const sx of [-1, 1]) g.add(M(new THREE.BoxGeometry(0.3, 0.16, 0.02), glowMat, sx * 0.27, 0.02, 0, 0, 0.5, sx * 0.15));
      g.add(M(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), goldMat, 0, 0.16, 0, 0, 0, 0.4));
      g.add(star(0.06, 0.28, 0, 0.035));
    }
    g.position.set(0.52, 1.15, 0.05);
    root.add(g);
  } else if (shape === 'shield') {
    const sh = M(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 6), glowMat, 0, 0, 0, Math.PI / 2);
    sh.scale.set(0.85, 1, 1.15);
    g.add(sh, star(0, 0, 0.04, 0.07));
    g.position.set(-0.42, 0.42, 0.22);
    upperBody.add(g);
  } else if (shape === 'ring' || shape === 'necklace' || shape === 'bracelet') {
    if (shape === 'necklace') {
      g.add(M(new THREE.TorusGeometry(0.15, 0.016, 8, 26), goldMat, 0, 0.42, 0.13, 1.15));
      for (let i = -2; i <= 2; i++) g.add(star(i * 0.07, 0.31 - Math.abs(i) * 0.012, 0.24, 0.032, mat));
      upperBody.add(g);
    } else {
      g.add(M(new THREE.TorusGeometry(shape === 'ring' ? 0.07 : 0.09, 0.02, 8, 22), goldMat, 0, 0, 0));
      g.add(star(0, 0.09, 0.02, 0.045, mat));
      g.position.set(0.3, 0.18, 0.24);
      upperBody.add(g);
    }
  } else if (shape === 'backpack') {
    g.add(M(new THREE.BoxGeometry(0.34, 0.38, 0.17), mat, 0, 0.26, -0.28));
    g.add(M(new THREE.BoxGeometry(0.24, 0.15, 0.05), glowMat, 0, 0.18, -0.39));
    g.add(star(0, 0.36, -0.38, 0.055));
    for (const sx of [-0.11, 0.11]) g.add(M(new THREE.BoxGeometry(0.04, 0.36, 0.025), mat, sx, 0.28, 0.2));
    upperBody.add(g);
  } else {
    g.add(star(0, 0.45, 0.2, 0.09, mat));
    upperBody.add(g);
  }
  return true;
}

// Cor da aura sempre viva: aura escura (sombria, eclipse, preta...) clareia
// para o efeito não sumir no chão escuro do planeta.
function auraBrightColor(hex) {
  const c = new THREE.Color(hex);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  if (lum < 0.34) c.lerp(new THREE.Color(0xffffff), Math.min(0.62, (0.34 - lum) * 1.7));
  return c;
}

// ---------- Efeito da aura pelo ELEMENTO (pedido do Gilberto) ----------
// Nada de partícula em bolinha/pontinho: o efeito do elemento aparece grande
// ao redor do personagem — chama de fogo subindo, raio em zigue-zague
// piscando, pétala caindo, estrela de 5 pontas orbitando, floco de neve,
// bolha, confete, coração, folha, orbe de energia com halo, eclipse com
// fumaça... Cada elemento é desenhado num canvas (textura compartilhada por
// aura) e animado como sprite grande virado para a câmera: legível no
// celular e leve (geometria nenhuma, só ~16-20 sprites por aura).
const AURA_FX_BY_SHAPE = { ember: 'flame', bolt: 'bolt', petal: 'petal', star: 'star', orb: 'orb', rune: 'rune' };
const AURA_FX_OVERRIDE = {
  aura_celestial: 'flame', // Chama Divina
  aura_luz_divina: 'star',
  aura_sombria: 'eclipse', aura_eclipse: 'eclipse', aura_preta: 'eclipse',
  aura_vip_eclipse_dourado: 'eclipse',
  aura_aurora_boreal: 'nebula', aura_vip_rastro_galaxia: 'nebula',
  aura_vip_brilho_nebulosa: 'nebula', aura_vip_poder_universo: 'nebula',
  aura_vip_roxa_lendaria: 'nebula', aura_ciclone: 'swirl',
  aura_veneno: 'bubble', aura_vip_oceano_celestial: 'bubble',
  aura_neve_estelar: 'snow',
  aura_bau_bolhas: 'bubble', aura_bau_confete: 'confetti',
  aura_bau_vagalumes: 'firefly', aura_bau_nuvem: 'cloud', aura_bau_arcoiris: 'rainbow',
  aura_bau2_coracoes: 'heart', aura_bau2_folhas: 'leaf', aura_bau2_neve_dourada: 'snow', aura_bau2_borboletas: 'butterfly', aura_bau2_brilhos: 'spark', aura_bau2_arcoiris_vivo: 'rainbow',
  aura_vip_borboletas_douradas: 'butterfly', aura_vip_jardim_estelar: 'leaf',
  aura_vip_fenix_renascida: 'flame', aura_vip_chuva_meteoros: 'meteor',
  aura_vip_particulas_diamante: 'diamond', aura_vip_teletransporte_dourado: 'spark',
  aura_rato_poeira_queijo: 'cheese', aura_rato_queijo_estelar: 'cheese',
  aura_bau3_girassois: 'petal',
  aura_bau3_pipocas: 'confetti',
  aura_bau3_ondinhas: 'bubble',
  aura_raro_faiscas_azuis: 'bolt',
  aura_raro_petalas_vento: 'petal',
  aura_mistico_runas_girando: 'rune',
  aura_mistico_nevoa_roxa: 'nebula',
  aura_lendario_chamas_reais: 'flame',
  aura_lendario_meteoros_ouro: 'meteor',
  aura_saco_vagalumes_floresta: 'firefly',
  aura_saco_folhas_outono: 'leaf',
  aura_furacao_redemoinho: 'swirl',
  aura_furacao_raios_circulares: 'bolt',
  aura_furacao_folhas_voando: 'leaf',
  aura_vip2_supernova: 'meteor',
  aura_vip2_jardim_celestial: 'petal',
  aura_vip2_dragao_energia: 'flame',
};
// Como cada elemento se move: sobe / cai / orbita / pisca / voa.
const AURA_FX_MODE = {
  flame: 'rise', spark: 'rise', bubble: 'rise', heart: 'rise', cheese: 'rise',
  petal: 'fall', snow: 'fall', confetti: 'fall', leaf: 'fall', diamond: 'fall', meteor: 'meteor',
  bolt: 'flicker', butterfly: 'flutter', firefly: 'flutter',
  star: 'orbit', orb: 'orbit', eclipse: 'orbit', nebula: 'orbit', swirl: 'orbit',
  cloud: 'orbit', rune: 'orbit', rainbow: 'orbit',
};
// Tamanho grande e legível no celular: [largura, altura] do sprite.
const AURA_FX_SIZE = {
  flame: [0.44, 0.7], bolt: [0.4, 0.68], petal: [0.4, 0.4], star: [0.42, 0.42],
  snow: [0.42, 0.42], bubble: [0.4, 0.4], confetti: [0.28, 0.4], heart: [0.4, 0.4],
  leaf: [0.4, 0.4], orb: [0.5, 0.5], eclipse: [0.58, 0.58], spark: [0.26, 0.62],
  diamond: [0.38, 0.38], butterfly: [0.46, 0.38], cloud: [0.54, 0.42], rune: [0.44, 0.44],
  cheese: [0.4, 0.4], meteor: [0.66, 0.66], rainbow: [0.58, 0.42], firefly: [0.4, 0.4],
  nebula: [0.62, 0.62], swirl: [0.58, 0.58],
};
// Elemento desenhado com cor própria (sem brilho aditivo, para não lavar a cor).
const AURA_FX_NORMAL_BLEND = new Set(['petal', 'snow', 'confetti', 'leaf', 'bubble', 'cloud', 'cheese', 'butterfly', 'eclipse', 'heart', 'rainbow']);

const _auraFxTex = new Map();
function auraFxTexture(fx, colA, colB) {
  const key = `${fx}|${colA.getHexString()}|${colB.getHexString()}`;
  if (_auraFxTex.has(key)) return _auraFxTex.get(key);
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d');
  const A = `#${colA.getHexString()}`, B = `#${colB.getHexString()}`;
  const cx = N / 2, cy = N / 2;
  const grad = (x0, y0, x1, y1, stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    for (const [o, col] of stops) g.addColorStop(o, col);
    return g;
  };
  const radial = (x, y, r, stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    for (const [o, col] of stops) g.addColorStop(o, col);
    return g;
  };
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (fx === 'flame') {
    // Língua de chama: ponta tremulando em cima, núcleo branco quente embaixo.
    const tongue = (w, h, bend, fill, alpha) => {
      c.globalAlpha = alpha; c.fillStyle = fill; c.beginPath();
      c.moveTo(cx - w, cy + h * 0.52);
      c.quadraticCurveTo(cx - w * 1.05, cy - h * 0.05, cx + bend, cy - h * 0.58);
      c.quadraticCurveTo(cx + w * 0.75, cy - h * 0.08, cx + w, cy + h * 0.52);
      c.quadraticCurveTo(cx, cy + h * 0.72, cx - w, cy + h * 0.52);
      c.fill();
    };
    tongue(34, 108, 10, grad(0, N, 0, 0, [[0, A], [0.55, A], [1, `${A}00`]]), 0.95);
    tongue(22, 84, 7, grad(0, N, 0, 14, [[0, B], [0.7, B], [1, `${B}00`]]), 0.95);
    tongue(11, 56, 4, grad(0, N, 0, 34, [[0, '#ffffff'], [1, '#ffffff00']]), 0.95);
  } else if (fx === 'bolt') {
    // Raio em zigue-zague com brilho ao redor e núcleo branco.
    const bolt = (fill, alpha, blur) => {
      c.globalAlpha = alpha; c.fillStyle = fill;
      c.shadowColor = A; c.shadowBlur = blur; c.beginPath();
      c.moveTo(cx + 16, 4); c.lineTo(cx - 20, cy + 8); c.lineTo(cx - 2, cy + 8);
      c.lineTo(cx - 18, N - 4); c.lineTo(cx + 24, cy - 14); c.lineTo(cx + 4, cy - 14);
      c.closePath(); c.fill(); c.shadowBlur = 0;
    };
    bolt(A, 0.55, 18); bolt(B, 0.95, 8); bolt('#ffffff', 0.95, 0);
    c.save(); c.translate(cx, cy); c.scale(0.45, 0.92); c.translate(-cx, -cy);
    bolt('#ffffff', 0.9, 0); c.restore();
  } else if (fx === 'petal' || fx === 'leaf') {
    // Pétala/folha grande com nervura, ponta em cima e base embaixo.
    c.fillStyle = grad(0, 0, 0, N, [[0, B], [0.45, A], [1, A]]);
    c.beginPath();
    c.moveTo(cx, 8);
    c.quadraticCurveTo(cx + 40, cy - 8, cx + 18, cy + 34);
    c.quadraticCurveTo(cx + 6, N - 10, cx, N - 6);
    c.quadraticCurveTo(cx - 6, N - 10, cx - 18, cy + 34);
    c.quadraticCurveTo(cx - 40, cy - 8, cx, 8);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx, 14); c.quadraticCurveTo(cx + 4, cy, cx, N - 12); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.35)';
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(cx, 38 + i * 22);
      c.quadraticCurveTo(cx + s * 16, 30 + i * 22, cx + s * 26, 22 + i * 24); c.stroke();
    }
  } else if (fx === 'star') {
    // Estrela de 5 pontas brilhando, com halo atrás.
    c.fillStyle = radial(cx, cy, 60, [[0, `${A}aa`], [1, `${A}00`]]);
    c.fillRect(0, 0, N, N);
    const starPath = (rO, rI) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? rO : rI, a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    };
    c.shadowColor = A; c.shadowBlur = 16;
    starPath(52, 22); c.fillStyle = grad(0, 8, 0, N - 8, [[0, '#ffffff'], [0.35, B], [1, A]]); c.fill();
    c.shadowBlur = 0; starPath(30, 13); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
  } else if (fx === 'snow') {
    // Floco de neve de 6 braços com ramificações.
    c.strokeStyle = B; c.shadowColor = A; c.shadowBlur = 10;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.save(); c.translate(cx, cy); c.rotate(a);
      c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -52); c.stroke();
      c.lineWidth = 5;
      for (const [y, len] of [[-26, 17], [-40, 13]]) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(-len, y - len); c.stroke();
        c.beginPath(); c.moveTo(0, y); c.lineTo(len, y - len); c.stroke();
      }
      c.restore();
    }
    c.shadowBlur = 0; c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fill();
  } else if (fx === 'bubble') {
    // Bolha transparente grande com brilho de luz no canto.
    c.fillStyle = radial(cx - 14, cy - 16, 56, [[0, 'rgba(255,255,255,0.5)'], [0.55, `${A}33`], [1, `${A}66`]]);
    c.beginPath(); c.arc(cx, cy, 52, 0, Math.PI * 2); c.fill();
    c.strokeStyle = B; c.lineWidth = 4; c.globalAlpha = 0.9;
    c.beginPath(); c.arc(cx, cy, 52, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1; c.strokeStyle = '#ffffff'; c.lineWidth = 7;
    c.beginPath(); c.arc(cx, cy, 40, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.arc(cx + 24, cy + 26, 6, 0, Math.PI * 2); c.fill();
  } else if (fx === 'confetti') {
    // Papelzinho de confete (a cor vem do tint de cada sprite: arco-íris).
    c.fillStyle = '#ffffff';
    c.beginPath();
    if (c.roundRect) c.roundRect(cx - 20, 14, 40, 100, 8); else c.rect(cx - 20, 14, 40, 100);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath();
    if (c.roundRect) c.roundRect(cx - 20, 14, 16, 100, 8); else c.rect(cx - 20, 14, 16, 100);
    c.fill();
  } else if (fx === 'heart') {
    c.shadowColor = A; c.shadowBlur = 14;
    c.fillStyle = grad(0, 16, 0, N - 8, [[0, B], [0.5, A], [1, A]]);
    c.beginPath();
    c.moveTo(cx, N - 12);
    c.bezierCurveTo(6, cy + 18, 10, 14, 38, 14);
    c.bezierCurveTo(54, 14, cx, 28, cx, 42);
    c.bezierCurveTo(cx, 28, N - 54, 14, N - 38, 14);
    c.bezierCurveTo(N - 10, 14, N - 6, cy + 18, cx, N - 12);
    c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.beginPath(); c.ellipse(42, 38, 11, 7, -0.6, 0, Math.PI * 2); c.fill();
  } else if (fx === 'orb' || fx === 'firefly') {
    // Esfera de energia grande com núcleo branco e halo forte (não é pontinho).
    c.fillStyle = radial(cx, cy, 62, [[0, '#ffffff'], [0.22, B], [0.5, A], [0.78, `${A}55`], [1, `${A}00`]]);
    c.fillRect(0, 0, N, N);
    c.strokeStyle = `${B}cc`; c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy, 34, 0, Math.PI * 2); c.stroke();
    if (fx === 'firefly') { // asinhas do vagalume
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (const s of [-1, 1]) {
        c.beginPath(); c.ellipse(cx + s * 30, cy - 22, 24, 11, s * -0.7, 0, Math.PI * 2); c.fill();
      }
    }
  } else if (fx === 'eclipse') {
    // Eclipse: disco escuro com borda brilhante + fumaça ao redor.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, x = cx + Math.cos(a) * 34, y = cy + Math.sin(a) * 34;
      c.fillStyle = radial(x, y, 30, [[0, 'rgba(24,16,48,0.55)'], [1, 'rgba(24,16,48,0)']]);
      c.fillRect(0, 0, N, N);
    }
    c.shadowColor = B; c.shadowBlur = 18;
    c.strokeStyle = B; c.lineWidth = 7;
    c.beginPath(); c.arc(cx, cy, 36, 0, Math.PI * 2); c.stroke();
    c.shadowBlur = 0;
    c.fillStyle = radial(cx, cy, 36, [[0, '#17102e'], [0.85, '#241547'], [1, '#3b2566']]);
    c.beginPath(); c.arc(cx, cy, 36, 0, Math.PI * 2); c.fill();
    c.strokeStyle = A; c.lineWidth = 3; c.globalAlpha = 0.85;
    c.beginPath(); c.arc(cx, cy, 43, Math.PI * 0.15, Math.PI * 0.75); c.stroke();
  } else if (fx === 'spark') {
    // Faísca de energia alongada subindo.
    c.fillStyle = grad(0, N, 0, 0, [[0, `${A}00`], [0.45, A], [0.8, B], [1, '#ffffff']]);
    c.shadowColor = A; c.shadowBlur = 14;
    c.beginPath();
    c.moveTo(cx, 2); c.quadraticCurveTo(cx + 13, cy, cx + 5, N - 6);
    c.lineTo(cx - 5, N - 6); c.quadraticCurveTo(cx - 13, cy, cx, 2);
    c.fill(); c.shadowBlur = 0;
  } else if (fx === 'diamond') {
    c.shadowColor = A; c.shadowBlur = 12;
    c.fillStyle = grad(0, 10, 0, N - 10, [[0, '#ffffff'], [0.4, B], [1, A]]);
    c.beginPath();
    c.moveTo(cx - 34, 34); c.lineTo(cx - 14, 12); c.lineTo(cx + 14, 12); c.lineTo(cx + 34, 34);
    c.lineTo(cx, N - 10); c.closePath(); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx - 34, 34); c.lineTo(cx + 34, 34); c.stroke();
    c.beginPath(); c.moveTo(cx - 14, 12); c.lineTo(cx - 8, 34); c.lineTo(cx, N - 10); c.stroke();
    c.beginPath(); c.moveTo(cx + 14, 12); c.lineTo(cx + 8, 34); c.lineTo(cx, N - 10); c.stroke();
  } else if (fx === 'butterfly') {
    // Borboleta de asas grandes (o bater de asas é na animação, escala X).
    for (const s of [-1, 1]) {
      c.fillStyle = grad(cx, 0, cx + s * 56, 0, [[0, B], [1, A]]);
      c.beginPath(); c.ellipse(cx + s * 30, cy - 18, 30, 20, s * -0.55, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(cx + s * 24, cy + 20, 23, 16, s * 0.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath(); c.arc(cx + s * 36, cy - 24, 6, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#3b2b12';
    c.beginPath(); c.ellipse(cx, cy, 6, 30, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#3b2b12'; c.lineWidth = 3;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(cx, cy - 28);
      c.quadraticCurveTo(cx + s * 14, cy - 46, cx + s * 20, cy - 42); c.stroke();
    }
  } else if (fx === 'cloud') {
    c.fillStyle = radial(cx, cy, 60, [[0, 'rgba(255,255,255,0.95)'], [0.7, `${B}cc`], [1, `${A}00`]]);
    for (const [x, y, r] of [[44, 78, 26], [66, 62, 32], [90, 78, 24], [64, 84, 28]]) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  } else if (fx === 'rune') {
    // Círculo rúnico: anel, losango e pontos de energia.
    c.shadowColor = A; c.shadowBlur = 12;
    c.strokeStyle = A; c.lineWidth = 6;
    c.beginPath(); c.arc(cx, cy, 46, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = B; c.lineWidth = 4;
    c.beginPath();
    c.moveTo(cx, cy - 34); c.lineTo(cx + 26, cy); c.lineTo(cx, cy + 34); c.lineTo(cx - 26, cy);
    c.closePath(); c.stroke();
    c.shadowBlur = 0; c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = B;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      c.beginPath(); c.arc(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, 5, 0, Math.PI * 2); c.fill();
    }
  } else if (fx === 'cheese') {
    // Fatia de queijo do rato, com furinhos.
    c.fillStyle = grad(0, 20, 0, N - 16, [[0, B], [1, A]]);
    c.beginPath();
    c.moveTo(14, N - 26); c.lineTo(cx + 6, 20); c.lineTo(N - 14, N - 26);
    c.quadraticCurveTo(cx, N - 6, 14, N - 26); c.fill();
    c.fillStyle = 'rgba(180,110,0,0.55)';
    for (const [x, y, r] of [[52, 84, 10], [82, 92, 7], [66, 62, 6], [44, 100, 5]]) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  } else if (fx === 'meteor') {
    // Meteoro caindo na diagonal: cabeça de fogo + cauda de faíscas.
    c.save(); c.translate(cx, cy); c.rotate(-0.7);
    c.fillStyle = grad(0, -60, 0, 30, [[0, `${A}00`], [0.6, A], [1, B]]);
    c.beginPath();
    c.moveTo(0, -62); c.quadraticCurveTo(17, -6, 13, 26); c.lineTo(-13, 26);
    c.quadraticCurveTo(-17, -6, 0, -62); c.fill();
    c.fillStyle = radial(0, 30, 26, [[0, '#ffffff'], [0.45, B], [0.8, A], [1, `${A}00`]]);
    c.fillRect(-30, 2, 60, 60);
    c.restore();
  } else if (fx === 'rainbow') {
    const bands = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
    bands.forEach((col, i) => {
      c.strokeStyle = col; c.lineWidth = 9; c.globalAlpha = 0.92;
      c.beginPath(); c.arc(cx, cy + 34, 52 - i * 9, Math.PI, Math.PI * 2); c.stroke();
    });
    c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,0.95)';
    for (const x of [22, N - 22]) {
      c.beginPath(); c.arc(x, cy + 34, 15, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(x + (x < cx ? 13 : -13), cy + 40, 11, 0, Math.PI * 2); c.fill();
    }
  } else { // nebula / swirl: redemoinho de energia colorida
    for (let arm = 0; arm < 3; arm++) {
      c.strokeStyle = arm % 2 ? B : A; c.globalAlpha = 0.85;
      c.shadowColor = A; c.shadowBlur = 10; c.lineWidth = 9 - arm * 2;
      c.beginPath();
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, a = arm * 2.1 + t * 3.4, r = 6 + t * 50;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.92;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.shadowBlur = 0; c.globalAlpha = 1;
    c.fillStyle = radial(cx, cy, 26, [[0, '#ffffff'], [0.5, B], [1, `${B}00`]]);
    c.fillRect(0, 0, N, N);
  }
  c.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  _auraFxTex.set(key, tex);
  return tex;
}

function buildAuraGroup(auraId) {
  // Aura sem spec nunca fica invisível: cai num visual padrão bem visível.
  const spec = AURA_SPECS[auraId] || { primary: 0xa855f7, secondary: 0xfacc15, count: 12, shape: 'star', speed: 2.0 };
  const fx = AURA_FX_OVERRIDE[auraId] || AURA_FX_BY_SHAPE[spec.shape] || 'star';
  const group = new THREE.Group();
  const rings = [];
  const motes = [];
  const colA = auraBrightColor(spec.primary);
  const colB = auraBrightColor(spec.secondary);
  const basic = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, ...extra,
  });

  // Brilho macio no chão (disco com degradê) — sem bolha ao redor do corpo.
  const glowGeom = new THREE.CircleGeometry(0.85, 36);
  glowGeom.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(glowGeom, basic(colA, 0.3, { map: emberTexture(), blending: THREE.AdditiveBlending }));
  halo.position.y = 0.012;
  group.add(halo);

  // Círculo mágico no chão: anel grosso e forte + anel interno + arcos girando.
  const rimGeom = new THREE.RingGeometry(0.58, 0.72, auraId === 'aura_arcana' ? 6 : 48);
  rimGeom.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeom, basic(colA, 0.92, { side: THREE.DoubleSide }));
  rim.position.y = 0.02;
  group.add(rim);
  rings.push({ mesh: rim, axis: 'y', spd: spec.speed * 0.35 });

  const innerGeom = new THREE.RingGeometry(0.38, 0.45, auraId === 'aura_arcana' ? 6 : 40);
  innerGeom.rotateX(-Math.PI / 2);
  const inner = new THREE.Mesh(innerGeom, basic(colB, 0.75, { side: THREE.DoubleSide }));
  inner.position.y = 0.022;
  group.add(inner);
  rings.push({ mesh: inner, axis: 'y', spd: -spec.speed * 0.5 });

  const arcs = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const arcGeom = new THREE.RingGeometry(0.78, 0.88, 20, 1, (i / 3) * Math.PI * 2, 1.25);
    arcGeom.rotateX(-Math.PI / 2);
    const arc = new THREE.Mesh(arcGeom, basic(colB, 0.85, { side: THREE.DoubleSide }));
    arc.position.y = 0.018;
    arcs.add(arc);
  }
  group.add(arcs);
  rings.push({ mesh: arcs, axis: 'y', spd: -spec.speed * 0.8 });

  // O EFEITO do elemento, grande, ao redor do personagem (sprites desenhados).
  const texA = auraFxTexture(fx, colA, colB);
  const texB = auraFxTexture(fx, colB, colA);
  const [fxW, fxH] = AURA_FX_SIZE[fx] || [0.36, 0.36];
  const mode = AURA_FX_MODE[fx] || 'orbit';
  const premium = spec.count >= 13;
  const count = fx === 'bolt' ? 12 : premium ? 20 : 16;
  const confettiColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7, 0xec4899];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: i % 2 === 0 ? texA : texB,
      transparent: true, opacity: 0.96, depthWrite: false,
      blending: AURA_FX_NORMAL_BLEND.has(fx) ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    if (fx === 'confetti') mat.color = new THREE.Color(confettiColors[i % confettiColors.length]);
    else if (fx === 'rainbow' && i % 2 === 1) mat.color = new THREE.Color(0xffffff);
    const mesh = new THREE.Sprite(mat);
    const phase = (i / count) * Math.PI * 2;
    const rad = 0.5 + (i % 3) * 0.11;
    const sizeMul = 0.95 + ((i * 37) % 10) / 25; // 0,95–1,31: grande, tamanhos variados
    mesh.scale.set(fxW * sizeMul, fxH * sizeMul, 1);
    mesh.position.set(Math.cos(phase) * rad, 0.2 + (i / count) * 1.4, Math.sin(phase) * rad);
    group.add(mesh);
    motes.push({
      mesh, fx, mode, phase, rad, off: i / count,
      speed: spec.speed * (0.85 + (i % 3) * 0.15),
      w: fxW * sizeMul, h: fxH * sizeMul,
      spin: (i % 2 === 0 ? 1 : -1) * (0.7 + (i % 4) * 0.35),
    });
  }

  return { group, rings, motes, halo, fx };
}

// Anima o efeito do elemento: chama sobe tremulando, pétala/neve/confete cai
// girando, estrela orbita piscando, raio pisca em volta, borboleta voa...
function tickAuraFx(aura, elapsed, dt) {
  if (!aura) return;
  const pulse = 1 + Math.sin(elapsed * 3.1) * 0.05;
  if (aura.halo) {
    aura.halo.scale.set(pulse, 1, pulse);
    aura.halo.material.opacity = 0.24 + (Math.sin(elapsed * 3.1) + 1) * 0.07;
  }
  for (const r of aura.rings) { r.mesh.rotation[r.axis] += dt * r.spd; r.mesh.scale.setScalar(pulse); }
  for (const m of aura.motes) {
    const t = elapsed * m.speed + m.phase;
    let ang = m.phase + elapsed * m.speed * 0.55;
    let rad = m.rad + Math.sin(t * 1.3) * 0.05;
    let y = 0.85 + Math.sin(t * 1.7) * 0.42;
    let sx = m.w, sy = m.h, op = 0.96;
    if (m.mode === 'rise' || m.mode === 'fall' || m.mode === 'meteor') {
      const k = (m.off + elapsed * 0.16 * m.speed) % 1;
      const env = Math.pow(Math.sin(Math.PI * k), 0.55);
      y = m.mode === 'rise' ? 0.06 + k * 1.72 : 1.82 - k * 1.72;
      op = 0.96 * Math.min(1, env * 1.6);
      const grow = m.fx === 'flame' ? 0.75 + k * 0.55 : 0.8 + env * 0.35;
      sx = m.w * grow; sy = m.h * grow;
      if (m.fx === 'flame') { // chama tremula e balança
        sy *= 1 + Math.sin(elapsed * 13 + m.phase * 7) * 0.22;
        sx *= 1 + Math.sin(elapsed * 11 + m.phase * 5) * 0.12;
        m.mesh.material.rotation = Math.sin(elapsed * 6 + m.phase * 9) * 0.16;
      } else if (m.fx === 'bubble' || m.fx === 'heart') {
        ang += Math.sin(elapsed * 2.4 + m.phase * 6) * 0.18;
        if (m.fx === 'heart') { const beat = 1 + Math.max(0, Math.sin(elapsed * 5 + m.phase * 4)) * 0.22; sx *= beat; sy *= beat; }
      } else { // pétala, folha, neve, confete, diamante: cai girando e balançando
        m.mesh.material.rotation += dt * m.spin * (m.fx === 'confetti' ? 3.2 : 1.6);
        ang += Math.sin(elapsed * 1.8 + m.phase * 8) * 0.22;
        sx *= 0.55 + Math.abs(Math.sin(elapsed * 2.6 + m.phase * 6)) * 0.45; // vira de lado
      }
      if (m.mode === 'meteor') { ang = m.phase; rad = m.rad + (0.5 - k) * 0.55; }
    } else if (m.mode === 'flicker') { // raio: pisca e troca de lugar ao redor
      const slot = Math.floor(elapsed * 2.6 + m.off * 7);
      const rnd = Math.abs(Math.sin(slot * 127.1 + m.phase * 311.7)) % 1;
      ang = m.phase + slot * 0.9 + rnd * 0.7;
      y = 0.35 + rnd * 1.15;
      const on = Math.sin(elapsed * 17 + m.phase * 13) + Math.sin(elapsed * 29 + m.phase * 7);
      op = on > 0.55 ? 0.98 : 0.06;
      const jitter = 0.9 + Math.abs(Math.sin(elapsed * 23 + m.phase * 11)) * 0.35;
      sx = m.w * jitter; sy = m.h * jitter;
      m.mesh.material.rotation = (rnd - 0.5) * 0.7;
    } else if (m.mode === 'flutter') { // borboleta/vagalume voando ao redor
      ang = m.phase + elapsed * m.speed * 0.8;
      rad = m.rad + Math.sin(elapsed * 1.9 + m.phase * 5) * 0.14;
      y = 0.75 + Math.sin(elapsed * 2.7 + m.phase * 9) * 0.45;
      if (m.fx === 'butterfly') sx = m.w * (0.45 + Math.abs(Math.sin(elapsed * 14 + m.phase * 8)) * 0.55);
      else op = 0.45 + Math.abs(Math.sin(elapsed * 3.4 + m.phase * 10)) * 0.55;
      m.mesh.material.rotation = Math.sin(elapsed * 2.2 + m.phase * 6) * 0.3;
    } else { // orbita: estrela, orbe, eclipse, nebulosa, nuvem, runa, arco-íris
      const tw = 1 + Math.sin(elapsed * 4.2 + m.phase * 8) * 0.24;
      sx = m.w * tw; sy = m.h * tw;
      op = 0.78 + Math.abs(Math.sin(elapsed * 3.1 + m.phase * 7)) * 0.22;
      if (m.fx === 'nebula' || m.fx === 'swirl' || m.fx === 'rune') m.mesh.material.rotation += dt * m.spin * 1.4;
      else if (m.fx === 'star') m.mesh.material.rotation = Math.sin(elapsed * 2 + m.phase * 6) * 0.45;
    }
    m.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
    m.mesh.scale.set(sx, sy, 1);
    m.mesh.material.opacity = op;
  }
}

const AUTH_THEMES = [
  { color: 0x94a3b8, glow: 0xcbd5e1, blades: 0, rings: 1 }, // 0 Viajante (com estrelas)
  { color: 0x22c55e, glow: 0x86efac, blades: 2, rings: 1 }, // 1 Sentinela
  { color: 0x06b6d4, glow: 0x67e8f9, blades: 4, rings: 2 }, // 2 Comandante
  { color: 0xa855f7, glow: 0xd8b4fe, blades: 4, rings: 2 }, // 3 Arconte
  { color: 0xf59e0b, glow: 0xfde047, blades: 6, rings: 2 }, // 4 Celestial
  { color: 0xec4899, glow: 0x38bdf8, blades: 6, rings: 3 }, // 5 Arquiteto
  { color: 0xef4444, glow: 0xfbbf24, blades: 8, rings: 3 }, // 6 Dono
];

// ---------- Aura de autoridade: chamas/fumaça animadas atrás do personagem (estilo Galaxy Chat) ----------
const FLAME_THEMES = [
  { core: '#e2e8f0', mid: '#94a3b8', out: '#334155', smoke: '#1e293b', size: 1.35, tongues: 7, ember: 0xcbd5e1, fx: 'poeira', fxB: '#e2e8f0', fxC: '#64748b' }, // 0 Viajante: poeira estelar suave
  { core: '#eafff0', mid: '#22c55e', out: '#064e2b', smoke: '#04210f', size: 1.55, tongues: 9, ember: 0x86efac, fx: 'folhas', fxB: '#6ee7b7', fxC: '#15803d' },   // 1 Sentinela
  { core: '#e6fdff', mid: '#06b6d4', out: '#0b3a70', smoke: '#04182e', size: 1.7, tongues: 11, ember: 0x67e8f9, fx: 'comando', fxB: '#a5f3fc', fxC: '#0369a1' },  // 2 Comandante
  { core: '#f6e6ff', mid: '#a855f7', out: '#3b0764', smoke: '#14032a', size: 1.85, tongues: 12, ember: 0xd8b4fe, fx: 'arcana', fxB: '#e9d5ff', fxC: '#7e22ce' }, // 3 Arconte
  { core: '#fffbe0', mid: '#f59e0b', out: '#7c2d12', smoke: '#2a0e04', size: 2.0, tongues: 14, ember: 0xfde047, fx: 'celestial', fxB: '#fde68a', fxC: '#b45309' },  // 4 Celestial
  { core: '#e6f4ff', mid: '#ec4899', out: '#1e3a8a', smoke: '#0b0f33', size: 2.15, tongues: 16, ember: 0xf9a8d4, fx: 'arquiteto', fxB: '#f9a8d4', fxC: '#be185d' }, // 5 Arquiteto
  { core: '#fff3c4', mid: '#ef4444', out: '#2a0000', smoke: '#0a0000', size: 2.4, tongues: 18, ember: 0xfbbf24, fx: 'dono', fxB: '#fbbf24', fxC: '#991b1b' },  // 6 Dono
  { core: '#ffffff', mid: '#e2e8f0', out: '#94a3b8', smoke: '#475569', size: 2.55, tongues: 20, ember: 0xffffff, fx: 'branca', fxB: '#e2e8f0', fxC: '#94a3b8' }, // 7 Branca
  { core: '#111111', mid: '#27272a', out: '#000000', smoke: '#000000', size: 2.7, tongues: 22, ember: 0x9ca3af, fx: 'preta', fxB: '#52525b', fxC: '#000000' }, // 8 Preta (fumaça negra + brasas cinzentas)
  { core: '#dbeafe', mid: '#1e40af', out: '#172554', smoke: '#0f172a', size: 2.85, tongues: 24, ember: 0x60a5fa, fx: 'azulnoite', fxB: '#93c5fd', fxC: '#172554' }, // 9 Azul Escuro
  { core: '#ffedd5', mid: '#c2410c', out: '#7c2d12', smoke: '#431407', size: 3.0, tongues: 26, ember: 0xf97316, fx: 'brasas', fxB: '#fbbf24', fxC: '#7c2d12' }, // 10 Laranja Escura
  // Especiais 11..18: aura própria do elemento (fx), nada de bolinha.
  { core: '#c084fc', mid: '#a855f7', out: '#1e1b4b', smoke: '#170b33', size: 3.05, tongues: 10, ember: 0xe879f9, fx: 'galaxia', fxB: '#38bdf8', fxC: '#ec4899' }, // 11 Galáxia Cósmica
  { core: '#fff7cc', mid: '#f97316', out: '#991b1b', smoke: '#2a0a04', size: 3.05, tongues: 26, ember: 0xfacc15, fx: 'fogo' }, // 12 Fogo Vivo
  { core: '#bae6fd', mid: '#38bdf8', out: '#075985', smoke: '#0c2a44', size: 3.05, tongues: 10, ember: 0xe0f2fe, fx: 'gelo', fxB: '#38bdf8', fxC: '#ffffff' }, // 13 Gelo Cristal
  { core: '#fde68a', mid: '#fb923c', out: '#86198f', smoke: '#330a2e', size: 3.1, tongues: 10, ember: 0xfda4af, fx: 'sol', fxB: '#ec4899', fxC: '#a855f7' }, // 14 Pôr do Sol
  { core: '#a5f3fc', mid: '#0ea5e9', out: '#164e63', smoke: '#062a38', size: 3.1, tongues: 10, ember: 0x67e8f9, fx: 'oceano', fxB: '#34d399', fxC: '#0369a1' }, // 15 Oceano Profundo
  { core: '#fde68a', mid: '#dc2626', out: '#450a0a', smoke: '#000000', size: 3.15, tongues: 24, ember: 0xf97316, fx: 'lava', fxB: '#fbbf24', fxC: '#7f1d1d' }, // 16 Lava Vulcânica
  { core: '#f0abfc', mid: '#e879f9', out: '#312e81', smoke: '#1e1b4b', size: 3.15, tongues: 10, ember: 0xfacc15, fx: 'holo', fxB: '#38bdf8', fxC: '#22c55e' }, // 17 Holográfico
  { core: '#5eead4', mid: '#14b8a6', out: '#831843', smoke: '#2a0a24', size: 3.2, tongues: 10, ember: 0xff2fb3, fx: 'neon', fxB: '#ff2fb3', fxC: '#22d3ee' }, // 18 Neon Pulsante
];
const _flameCache = new Map();
let _emberTex = null;
function seededRand(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Saturação BAIXA (pedido do Gilberto 16/12): mistura a cor com o cinza
// da própria luminosidade e clareia um pouco — aura suave/transparente
// igual das fotos/Galaxy, sem ficar direta/feia atrapalhando a vista.
function softColor(hex, k = 0.18) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  r = r + (lum - r) * k; g = g + (lum - g) * k; b = b + (lum - b) * k;
  r += (255 - r) * 0.06; g += (255 - g) * 0.06; b += (255 - b) * 0.06;
  const h = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}
function softTheme(th) {
  return { ...th, core: softColor(th.core, 0.08), mid: softColor(th.mid, 0.1), out: softColor(th.out, 0.14),
    smoke: softColor(th.smoke, 0.14), fxB: th.fxB ? softColor(th.fxB, 0.14) : th.fxB, fxC: th.fxC ? softColor(th.fxC, 0.14) : th.fxC };
}
function flameCanvas(thRaw, frame) {
  const th = softTheme(thRaw);
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'); const rnd = seededRand(1000 + th.tongues * 13);
  const cx = N / 2, cy = N * 0.58, R = N * 0.48;
  const ph = frame / 4 * Math.PI * 2;
  try { c.filter = 'blur(1px)'; } catch {}
  // Labareda ANIMADA atras do personagem, igual da versao antiga (print do
  // Gilberto 16/12): silhueta de chama com pontas subindo e balancando,
  // nucleo claro embaixo no meio, personagem totalmente visivel na frente.
  // Saturacao baixa/suave igual Galaxy: cores pastel, transparente.
  const baseY = N * 0.94;
  const tongueSeed = Array.from({length: 9}, () => 0.75 + rnd() * 0.45);
  const drawFlame = (scale, color, alpha, swayK) => {
    const wHalf = N * 0.40 * scale;
    const topY = N * (0.94 - 0.88 * scale);
    // corpo solido da labareda (gota larga) + pontas por cima
    const swayTop = Math.sin(ph * 1.3) * N * 0.03 * swayK;
    c.beginPath();
    c.moveTo(cx - wHalf, baseY);
    c.bezierCurveTo(cx - wHalf * 1.08, baseY - (baseY - topY) * 0.45, cx - wHalf * 0.42, topY + (baseY - topY) * 0.28, cx + swayTop, topY);
    c.bezierCurveTo(cx + wHalf * 0.42, topY + (baseY - topY) * 0.28, cx + wHalf * 1.08, baseY - (baseY - topY) * 0.45, cx + wHalf, baseY);
    c.quadraticCurveTo(cx, baseY + N * 0.03, cx - wHalf, baseY);
    c.closePath();
    const gb = c.createLinearGradient(0, topY, 0, baseY);
    gb.addColorStop(0, color + 'd9'); gb.addColorStop(0.55, color + 'f2'); gb.addColorStop(1, color + 'ff');
    c.globalAlpha = alpha; c.fillStyle = gb; c.fill(); c.globalAlpha = 1;
    c.beginPath();
    c.moveTo(cx - wHalf, baseY);
    const tips = 9;
    for (let i = 0; i < tips; i++) {
      const u = i / (tips - 1);              // 0 esquerda .. 1 direita
      const x = cx + (u - 0.5) * 2 * wHalf;
      const centerK = 1 - Math.abs(u - 0.5) * 0.85; // ki Dragon Ball: meio alto e pontas dos lados tambem sobem em volta do corpo
      const wave = Math.sin(ph + i * 1.7) * 0.10 + Math.sin(ph * 2 + i * 3.1) * 0.05;
      const h = (0.45 + 0.55 * centerK) * tongueSeed[i % tongueSeed.length] * (1 + wave);
      const tipY = baseY - (baseY - topY) * h;
      const tipX = x + Math.sin(ph + i * 2.3) * N * 0.04 * swayK + (u - 0.5) * N * 0.09; // pontas abrem pra fora, em volta do personagem
      const valleyX = x + wHalf / tips;
      const valleyY = baseY - (baseY - topY) * h * 0.45;
      c.quadraticCurveTo(x - wHalf / tips * 0.7, tipY + (baseY - tipY) * 0.45, tipX, tipY);
      if (i < tips - 1) c.quadraticCurveTo(tipX + wHalf / tips * 0.8, tipY + (baseY - tipY) * 0.5, valleyX, valleyY);
    }
    c.quadraticCurveTo(cx + wHalf * 1.05, baseY - N * 0.18 * scale, cx + wHalf * 0.82, baseY);
    c.quadraticCurveTo(cx, baseY + N * 0.03, cx - wHalf, baseY);
    c.closePath();
    const g = c.createLinearGradient(0, topY, 0, baseY);
    g.addColorStop(0, color + 'cc'); g.addColorStop(0.55, color + 'e6'); g.addColorStop(1, color + 'f2');
    c.globalAlpha = alpha; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
  };
  c.globalCompositeOperation = 'source-over';
  drawFlame(1.0, th.out, 0.88, 1);        // contorno externo suave
  drawFlame(0.82, th.mid, 0.92, 1.25);    // corpo da chama na cor do tema
  drawFlame(0.48, th.core, 0.72, 1.5);    // nucleo claro igual do print antigo
  // Autoridades especiais: o EFEITO do elemento desenhado por cima das
  // chamas (estrelas girando, cristais, raios, ondas, lava, anéis, neon).
  // Canvas cacheado em 4 quadros — custo zero por frame no Moto G9.
  if (th.fx && th.fx !== 'fogo') {
    const B = th.fxB || th.mid, C = th.fxC || th.core, ph = frame / 4;
    c.save(); c.beginPath(); c.ellipse(cx, N * 0.55, N * 0.34, N * 0.44, 0, 0, Math.PI * 2); c.clip(); // efeito do tema dentro da labareda
    c.lineCap = 'round';
    if (th.fx === 'galaxia') {
      for (let arm = 0; arm < 3; arm++) {
        c.strokeStyle = [th.mid, B, C][arm]; c.globalAlpha = 0.85; c.lineWidth = 7 - arm;
        c.shadowColor = c.strokeStyle; c.shadowBlur = 9; c.beginPath();
        for (let i = 0; i <= 24; i++) {
          const t = i / 24, ang = arm * 2.1 + ph * Math.PI * 2 + t * 3.6, r = 8 + t * R * 0.82;
          const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.9;
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.shadowBlur = 0;
      for (let i = 0; i < 26; i++) { // estrelas de 4 pontas
        const ang = rnd() * Math.PI * 2, r = R * (0.25 + rnd() * 0.7);
        const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.92, s2 = 3 + rnd() * 6;
        c.globalAlpha = 0.55 + rnd() * 0.45; c.fillStyle = i % 3 ? '#ffffff' : C;
        c.beginPath(); c.moveTo(x, y - s2); c.quadraticCurveTo(x, y, x + s2, y); c.quadraticCurveTo(x, y, x, y + s2); c.quadraticCurveTo(x, y, x - s2, y); c.quadraticCurveTo(x, y, x, y - s2); c.fill();
      }
    } else if (th.fx === 'gelo') {
      for (let i = 0; i < 9; i++) { // cristais de gelo apontando pra fora
        const ang = -Math.PI / 2 + (i / 8 - 0.5) * 2.5 + (rnd() - 0.5) * 0.15;
        const r0 = R * 0.34, len = R * (0.42 + rnd() * 0.3), w = 7 + rnd() * 7;
        const bx = cx + Math.cos(ang) * r0, by = cy + Math.sin(ang) * r0;
        const tx = cx + Math.cos(ang) * (r0 + len), ty = cy + Math.sin(ang) * (r0 + len);
        const px = -Math.sin(ang), py = Math.cos(ang);
        c.globalAlpha = 0.8; c.fillStyle = i % 2 ? B : '#e0f2fe';
        c.beginPath(); c.moveTo(bx + px * w, by + py * w); c.lineTo(tx, ty); c.lineTo(bx - px * w, by - py * w); c.closePath(); c.fill();
        c.globalAlpha = 0.9; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
      }
      for (let i = 0; i < 18; i++) { // flocos caindo (quadro desloca)
        const x = cx + (rnd() - 0.5) * R * 1.7, y = cy - R * 0.85 + ((rnd() + ph) % 1) * R * 1.6, s2 = 3 + rnd() * 5;
        c.globalAlpha = 0.75; c.strokeStyle = '#ffffff'; c.lineWidth = 1.8;
        for (let k = 0; k < 3; k++) { const a2 = k * Math.PI / 3; c.beginPath(); c.moveTo(x - Math.cos(a2) * s2, y - Math.sin(a2) * s2); c.lineTo(x + Math.cos(a2) * s2, y + Math.sin(a2) * s2); c.stroke(); }
      }
    } else if (th.fx === 'sol') {
      for (let i = 0; i < 12; i++) { // raios quentes do pôr do sol
        const ang = (i / 12) * Math.PI * 2 + ph * 0.5, r0 = R * 0.42, len = R * (i % 2 ? 0.34 : 0.52);
        const bx = cx + Math.cos(ang) * r0, by = cy + Math.sin(ang) * r0;
        const tx = cx + Math.cos(ang) * (r0 + len), ty = cy + Math.sin(ang) * (r0 + len);
        const px = -Math.sin(ang) * 8, py = Math.cos(ang) * 8;
        c.globalAlpha = 0.75; c.fillStyle = [th.mid, B, C][i % 3];
        c.beginPath(); c.moveTo(bx + px, by + py); c.lineTo(tx, ty); c.lineTo(bx - px, by - py); c.closePath(); c.fill();
      }
      const sg = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
      sg.addColorStop(0, '#fff7ccdd'); sg.addColorStop(0.55, th.mid + '88'); sg.addColorStop(1, B + '00');
      c.globalAlpha = 1; c.fillStyle = sg; c.beginPath(); c.arc(cx, cy, R * 0.5, 0, Math.PI * 2); c.fill();
    } else if (th.fx === 'oceano') {
      for (let wv = 0; wv < 4; wv++) { // ondas empilhadas balançando
        const y0 = cy + R * 0.55 - wv * R * 0.3, amp = 9 + wv * 2;
        c.globalAlpha = 0.8 - wv * 0.12; c.strokeStyle = [C, th.mid, B, '#a5f3fc'][wv]; c.lineWidth = 7 - wv;
        c.shadowColor = th.mid; c.shadowBlur = 7; c.beginPath();
        for (let x = cx - R * 0.92; x <= cx + R * 0.92; x += 6) {
          const y = y0 + Math.sin((x - cx) / 26 + ph * Math.PI * 2 + wv * 1.4) * amp;
          if (x === cx - R * 0.92) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.shadowBlur = 0;
      for (let i = 0; i < 16; i++) { // bolhas subindo (anel com brilho, não bolinha cheia)
        const x = cx + (rnd() - 0.5) * R * 1.5, y = cy + R * 0.7 - ((rnd() + ph) % 1) * R * 1.55, r = 3 + rnd() * 7;
        c.globalAlpha = 0.85; c.strokeStyle = '#cffafe'; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, Math.max(1.2, r * 0.22), 0, Math.PI * 2); c.fill();
      }
    } else if (th.fx === 'lava') {
      for (let i = 0; i < 8; i++) { // lava escorrendo das laterais
        const x = cx + (i / 7 - 0.5) * R * 1.35 + (rnd() - 0.5) * 10;
        const y0 = cy - R * (0.35 + rnd() * 0.4), len = R * (0.5 + rnd() * 0.55) * (0.75 + ph * 0.4);
        const grd = c.createLinearGradient(x, y0, x, y0 + len);
        grd.addColorStop(0, B); grd.addColorStop(0.5, th.mid); grd.addColorStop(1, C);
        c.globalAlpha = 0.92; c.strokeStyle = grd; c.lineWidth = 6 + rnd() * 6;
        c.shadowColor = th.mid; c.shadowBlur = 10; c.beginPath();
        c.moveTo(x, y0); c.quadraticCurveTo(x + (rnd() - 0.5) * 22, y0 + len * 0.55, x + (rnd() - 0.5) * 14, y0 + len); c.stroke();
        c.fillStyle = B; c.beginPath(); c.arc(x, y0 + len, 4.5, 0, Math.PI * 2); c.fill();
      }
      c.shadowBlur = 0;
      for (let i = 0; i < 20; i++) { // faíscas
        const x = cx + (rnd() - 0.5) * R * 1.7, y = cy + (rnd() - 0.65) * R * 1.6;
        c.globalAlpha = 0.6 + rnd() * 0.4; c.fillStyle = i % 2 ? B : '#f97316';
        c.beginPath(); c.arc(x, y, 1.6 + rnd() * 2.4, 0, Math.PI * 2); c.fill();
      }
    } else if (th.fx === 'holo') {
      const rainbow = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
      for (let ring = 0; ring < 3; ring++) { // anéis arco-íris metálicos girando
        const r = R * (0.52 + ring * 0.2), seg = 14;
        for (let i = 0; i < seg; i++) {
          const a0 = (i / seg) * Math.PI * 2 + ph * Math.PI * 2 * (ring % 2 ? -1 : 1);
          c.globalAlpha = 0.9; c.strokeStyle = rainbow[(i + ring * 2) % rainbow.length]; c.lineWidth = 8 - ring * 2;
          c.shadowColor = c.strokeStyle; c.shadowBlur = 8;
          c.beginPath(); c.arc(cx, cy, r, a0, a0 + (Math.PI * 2 / seg) * 0.82); c.stroke();
        }
      }
      c.shadowBlur = 0;
    } else if (th.fx === 'neon') {
      for (let ring = 0; ring < 3; ring++) { // anel de luz pulsante (quadro = pulso)
        const pulse = 0.86 + Math.sin(ph * Math.PI * 2 + ring * 1.1) * 0.14;
        const r = R * (0.45 + ring * 0.24) * pulse;
        c.globalAlpha = 0.95 - ring * 0.18; c.strokeStyle = [th.mid, B, C][ring]; c.lineWidth = 7 - ring * 1.6;
        c.shadowColor = c.strokeStyle; c.shadowBlur = 16;
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
        c.globalAlpha *= 0.55; c.lineWidth = 2.4; c.strokeStyle = '#ffffff';
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      }
      c.shadowBlur = 0;
    } else if (th.fx === 'poeira') { // poeira estelar suave (Viajante)
      for (let i = 0; i < 30; i++) { const x = cx + (rnd()-0.5)*R*1.8, y = cy + (rnd()-0.55)*R*1.7, s2 = 2+rnd()*5;
        c.globalAlpha = 0.35+rnd()*0.5; c.fillStyle = i%3 ? B : '#ffffff';
        c.beginPath(); c.moveTo(x,y-s2); c.quadraticCurveTo(x,y,x+s2,y); c.quadraticCurveTo(x,y,x,y+s2); c.quadraticCurveTo(x,y,x-s2,y); c.quadraticCurveTo(x,y,x,y-s2); c.fill(); }
      c.globalAlpha = 0.5; c.strokeStyle = B; c.lineWidth = 3; c.setLineDash([4,9]); c.lineDashOffset = -ph*40;
      c.beginPath(); c.arc(cx, cy, R*0.72, 0, Math.PI*2); c.stroke(); c.setLineDash([]);
    } else if (th.fx === 'folhas') { // folhas subindo (Sentinela)
      for (let i = 0; i < 16; i++) { const x = cx + (rnd()-0.5)*R*1.6 + Math.sin(ph*6+i)*10, y = cy + R*0.75 - ((rnd()+ph)%1)*R*1.6, s2 = 7+rnd()*9, a = rnd()*Math.PI*2 + ph*3;
        c.save(); c.translate(x,y); c.rotate(a); c.globalAlpha = 0.9; c.fillStyle = i%2 ? th.mid : B;
        c.beginPath(); c.moveTo(0,-s2); c.quadraticCurveTo(s2*0.8,0,0,s2); c.quadraticCurveTo(-s2*0.8,0,0,-s2); c.fill();
        c.strokeStyle = C; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0,-s2); c.lineTo(0,s2); c.stroke(); c.restore(); }
    } else if (th.fx === 'comando') { // anéis de comando + chevrons (Comandante)
      for (let ring = 0; ring < 3; ring++) { const r = R*(0.45+ring*0.22)*(1+Math.sin(ph*Math.PI*2+ring)*0.04);
        c.globalAlpha = 0.9-ring*0.18; c.strokeStyle = [th.mid,B,C][ring]; c.lineWidth = 6-ring; c.shadowColor = th.mid; c.shadowBlur = 10;
        c.setLineDash([26,12]); c.lineDashOffset = (ring%2?-1:1)*ph*70; c.beginPath(); c.arc(cx,cy,r,0,Math.PI*2); c.stroke(); }
      c.setLineDash([]); c.shadowBlur = 0;
      for (let i = 0; i < 3; i++) { const y = cy - R*0.55 + i*16; c.globalAlpha = 0.95; c.strokeStyle = B; c.lineWidth = 5;
        c.beginPath(); c.moveTo(cx-22,y+10); c.lineTo(cx,y-8); c.lineTo(cx+22,y+10); c.stroke(); }
    } else if (th.fx === 'arcana') { // névoa arcana + runas (Arconte)
      for (let i = 0; i < 10; i++) { const ang = i/10*Math.PI*2 + ph*Math.PI*2, r = R*0.72, x = cx+Math.cos(ang)*r, y = cy+Math.sin(ang)*r*0.92;
        c.save(); c.translate(x,y); c.rotate(ang+Math.PI/2); c.globalAlpha = 0.95; c.strokeStyle = i%2?B:th.mid; c.lineWidth = 3; c.shadowColor = th.mid; c.shadowBlur = 9;
        c.strokeRect(-7,-7,14,14); c.beginPath(); c.moveTo(0,-10); c.lineTo(0,10); c.moveTo(-6,0); c.lineTo(6,0); c.stroke(); c.restore(); }
      c.shadowBlur = 0; c.globalAlpha = 0.65; c.strokeStyle = C; c.lineWidth = 3;
      c.beginPath(); for (let i=0;i<=6;i++){ const a=i/6*Math.PI*2+ph; const x=cx+Math.cos(a)*R*0.5, y=cy+Math.sin(a)*R*0.46; if(i===0)c.moveTo(x,y); else c.lineTo(x,y);} c.stroke();
    } else if (th.fx === 'celestial') { // raios de sol + penas de luz (Celestial)
      for (let i = 0; i < 10; i++) { const ang = i/10*Math.PI*2 + ph*0.6, r0=R*0.4, len=R*(i%2?0.36:0.55);
        const bx=cx+Math.cos(ang)*r0, by=cy+Math.sin(ang)*r0, tx=cx+Math.cos(ang)*(r0+len), ty=cy+Math.sin(ang)*(r0+len);
        const px=-Math.sin(ang)*7, py=Math.cos(ang)*7; c.globalAlpha=0.85; c.fillStyle=i%2?th.mid:B;
        c.beginPath(); c.moveTo(bx+px,by+py); c.lineTo(tx,ty); c.lineTo(bx-px,by-py); c.closePath(); c.fill(); }
      for (let i = 0; i < 8; i++) { const x=cx+(rnd()-0.5)*R*1.5, y=cy+R*0.6-((rnd()+ph)%1)*R*1.4;
        c.save(); c.translate(x,y); c.rotate((rnd()-0.5)*1.2); c.globalAlpha=0.9; c.fillStyle='#fffbe0';
        c.beginPath(); c.moveTo(0,-13); c.quadraticCurveTo(7,0,0,13); c.quadraticCurveTo(-7,0,0,-13); c.fill(); c.restore(); }
    } else if (th.fx === 'arquiteto') { // cristais/blocos de construção (Arquiteto)
      for (let i = 0; i < 10; i++) { const ang=i/10*Math.PI*2 - ph*Math.PI*2, r=R*0.74, x=cx+Math.cos(ang)*r, y=cy+Math.sin(ang)*r*0.92, s2=10+(i%3)*4;
        c.save(); c.translate(x,y); c.rotate(ph*Math.PI*2+i); c.globalAlpha=0.92; c.fillStyle=i%2?th.mid:B; c.shadowColor=th.mid; c.shadowBlur=8;
        c.beginPath(); c.moveTo(0,-s2); c.lineTo(s2*0.7,0); c.lineTo(0,s2); c.lineTo(-s2*0.7,0); c.closePath(); c.fill();
        c.fillStyle='#ffffff'; c.globalAlpha=0.8; c.beginPath(); c.moveTo(0,-s2); c.lineTo(s2*0.7,0); c.lineTo(0,0); c.closePath(); c.fill(); c.restore(); }
      c.shadowBlur=0; c.globalAlpha=0.6; c.strokeStyle=B; c.lineWidth=3; c.setLineDash([8,7]); c.lineDashOffset=ph*50;
      c.strokeRect(cx-R*0.48, cy-R*0.44, R*0.96, R*0.88); c.setLineDash([]);
    } else if (th.fx === 'dono') { // coroa dourada + chamas reais (Dono, o mais imponente)
      const cw=R*1.05, chh=R*0.52, x0=cx-cw/2, y0=cy-R*0.92;
      const grd=c.createLinearGradient(x0,y0,x0,y0+chh); grd.addColorStop(0,'#fff7cc'); grd.addColorStop(0.55,B); grd.addColorStop(1,'#b45309');
      c.globalAlpha=0.98; c.fillStyle=grd; c.shadowColor=B; c.shadowBlur=18; c.beginPath();
      c.moveTo(x0,y0+chh); c.lineTo(x0,y0+chh*0.35); c.lineTo(x0+cw*0.25,y0+chh*0.72); c.lineTo(cx,y0); c.lineTo(x0+cw*0.75,y0+chh*0.72); c.lineTo(x0+cw,y0+chh*0.35); c.lineTo(x0+cw,y0+chh); c.closePath(); c.fill();
      c.shadowBlur=0; c.fillStyle=C; c.fillRect(x0,y0+chh*0.82,cw,chh*0.18);
      [[cx,y0-4,9],[x0+4,y0+chh*0.3,7],[x0+cw-4,y0+chh*0.3,7]].forEach(([x,y,r])=>{ c.fillStyle='#fff7cc'; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); });
      [[0.3,'#ef4444'],[0.5,'#38bdf8'],[0.7,'#22c55e']].forEach(([k,col])=>{ c.fillStyle=col; c.beginPath(); c.arc(x0+cw*k,y0+chh*0.62,6,0,Math.PI*2); c.fill(); });
      for (let i=0;i<22;i++){ const x=cx+(rnd()-0.5)*R*1.8, y=cy+(rnd()-0.6)*R*1.6; c.globalAlpha=0.6+rnd()*0.4; c.fillStyle=i%2?B:'#ffffff';
        c.beginPath(); c.arc(x,y,1.8+rnd()*2.6,0,Math.PI*2); c.fill(); }
    } else if (th.fx === 'branca') { // luz branca + neve brilhante (Branca)
      const wg=c.createRadialGradient(cx,cy,0,cx,cy,R*0.85); wg.addColorStop(0,'#ffffffcc'); wg.addColorStop(0.6,'#e2e8f066'); wg.addColorStop(1,'#ffffff00');
      c.globalAlpha=1; c.fillStyle=wg; c.beginPath(); c.arc(cx,cy,R*0.85,0,Math.PI*2); c.fill();
      for (let i=0;i<20;i++){ const x=cx+(rnd()-0.5)*R*1.7, y=cy-R*0.85+((rnd()+ph)%1)*R*1.65, s2=3+rnd()*6;
        c.globalAlpha=0.85; c.strokeStyle='#ffffff'; c.lineWidth=2; c.shadowColor=B; c.shadowBlur=6;
        for(let k=0;k<3;k++){const a2=k*Math.PI/3+ph; c.beginPath(); c.moveTo(x-Math.cos(a2)*s2,y-Math.sin(a2)*s2); c.lineTo(x+Math.cos(a2)*s2,y+Math.sin(a2)*s2); c.stroke();} }
      c.shadowBlur=0;
    } else if (th.fx === 'preta') { // fumaça escura densa (Preta)
      for (let i=0;i<16;i++){ const x=cx+(rnd()-0.5)*R*1.45, y=cy+R*0.55-((rnd()+ph*0.7)%1)*R*1.5, r=R*(0.18+rnd()*0.24);
        const g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,'rgba(10,10,12,0.85)'); g.addColorStop(0.7,'rgba(39,39,42,0.45)'); g.addColorStop(1,'rgba(0,0,0,0)');
        c.globalAlpha=1; c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); }
      for (let i=0;i<12;i++){ const x=cx+(rnd()-0.5)*R*1.5, y=cy+(rnd()-0.6)*R*1.5; c.globalAlpha=0.5+rnd()*0.5; c.fillStyle=B;
        c.beginPath(); c.arc(x,y,1.5+rnd()*2.2,0,Math.PI*2); c.fill(); }
    } else if (th.fx === 'azulnoite') { // chamas azuis da noite + lua (Azul Escuro)
      c.globalAlpha=0.95; c.fillStyle=B; c.shadowColor=th.mid; c.shadowBlur=14;
      c.beginPath(); c.arc(cx+R*0.55,cy-R*0.62,R*0.2,0,Math.PI*2); c.fill();
      c.shadowBlur=0; c.globalCompositeOperation='destination-out'; c.globalAlpha=1;
      c.beginPath(); c.arc(cx+R*0.66,cy-R*0.7,R*0.18,0,Math.PI*2); c.fill(); c.globalCompositeOperation='lighter';
      for (let i=0;i<24;i++){ const x=cx+(rnd()-0.5)*R*1.8, y=cy+(rnd()-0.6)*R*1.65, s2=2+rnd()*4.5;
        c.globalAlpha=0.45+rnd()*0.55; c.fillStyle=i%3?'#ffffff':B;
        c.beginPath(); c.moveTo(x,y-s2); c.quadraticCurveTo(x,y,x+s2,y); c.quadraticCurveTo(x,y,x,y+s2); c.quadraticCurveTo(x,y,x-s2,y); c.quadraticCurveTo(x,y,x,y-s2); c.fill(); }
    } else if (th.fx === 'brasas') { // brasas incandescentes subindo (Laranja Escura)
      for (let i=0;i<34;i++){ const x=cx+(rnd()-0.5)*R*1.6+Math.sin(ph*7+i)*8, y=cy+R*0.8-((rnd()+ph)%1)*R*1.75, r=2+rnd()*5;
        c.globalAlpha=0.55+rnd()*0.45; c.fillStyle=['#fbbf24','#f97316','#ea580c','#fff7cc'][i%4]; c.shadowColor='#f97316'; c.shadowBlur=9;
        c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill(); }
      c.shadowBlur=0;
      for (let i=0;i<7;i++){ const x=cx+(i/6-0.5)*R*1.2, y0=cy+R*0.62, len=R*(0.3+rnd()*0.35);
        c.globalAlpha=0.8; c.strokeStyle=C; c.lineWidth=5; c.beginPath(); c.moveTo(x,y0); c.quadraticCurveTo(x+10,y0-len*0.6,x-6,y0-len); c.stroke(); }
    }
    c.globalAlpha = 1; c.restore();
  }
  // Raios de ki nas autoridades fortes (referencia git-saiyan MIT, arte propria):
  // arcos eletricos em zigue-zague dos lados da chama, mudam a cada quadro.
  if (th.size >= 2.85 || th.fx === 'dono') {
    c.lineCap = 'round'; c.shadowColor = th.core; c.shadowBlur = 7;
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, seed = seededRand(7000 + frame * 131 + i * 17 + th.tongues);
      let x = cx + side * N * (0.3 + seed() * 0.12), y = baseY - seed() * N * 0.15;
      c.strokeStyle = i % 2 ? '#ffffff' : th.core; c.globalAlpha = 0.75; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (seed() - 0.5) * N * 0.16; y -= N * (0.1 + seed() * 0.09); c.lineTo(x, y); }
      c.stroke();
    }
    c.shadowBlur = 0; c.globalAlpha = 1;
  }
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = 'rgba(0,0,0,0)'; c.fillRect(0, 0, N, N);
  c.globalCompositeOperation = 'source-over';
  return cv;
}
function smokeCanvas(thRaw, variant) {
  const th = softTheme(thRaw);
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'); const rnd = seededRand(555 + variant * 31 + th.tongues);
  const cx = N / 2, cy = N * 0.58, R = N * 0.48;
  for (let i = 0; i < 38; i++) {
    const a = (rnd() - 0.5) * 2 * 2.3, d = R * (0.3 + 0.62 * rnd());
    const x = cx + Math.sin(a) * d, y = cy - Math.cos(a) * d, r = R * (0.2 + 0.2 * rnd());
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, th.smoke + '38'); g.addColorStop(0.7, th.out + '1a'); g.addColorStop(1, th.out + '00');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  return cv;
}
// Véu da FRENTE (print do Gilberto 16/12, versão antiga): o personagem fica
// Personagem um pouquinho mais NA FRENTE (Gilberto 16/12): véu bem menor,
// mais baixo e mais transparente; chama envolve atrás/lados. Véu é a labareda
// com o meio apagado em degradê: sobram as pontas dos lados e a chama embaixo
// na frente das pernas, sem cobrir rosto nem tronco. Saturação baixa/suave.
function veilCanvas(th, frame) {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d');
  c.drawImage(flameCanvas(th, frame), 0, 0);
  c.globalCompositeOperation = 'destination-out';
  // apaga o centro (rosto/tronco) com borda suave
  c.save(); c.translate(N / 2, N * 0.44); c.scale(0.68, 1);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, N * 0.48);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.78, 'rgba(0,0,0,0.98)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, N * 0.48, 0, Math.PI * 2); c.fill(); c.restore();
  // apaga o topo: na frente só embaixo e nos lados, igual do print
  const gt = c.createLinearGradient(0, 0, 0, N * 0.42);
  gt.addColorStop(0, 'rgba(0,0,0,1)'); gt.addColorStop(0.7, 'rgba(0,0,0,0.8)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gt; c.fillRect(0, 0, N, N * 0.42); // pontas da frente sobem dos lados do corpo, igual ki em volta
  c.globalCompositeOperation = 'source-over';
  return cv;
}
function flameAssets(cargo) {
  let a = _flameCache.get(cargo);
  if (a) return a;
  const th = FLAME_THEMES[cargo];
  a = { fire: [0, 1, 2, 3].map((f) => new THREE.CanvasTexture(flameCanvas(th, f))), veil: [0, 1, 2, 3].map((f) => new THREE.CanvasTexture(veilCanvas(th, f))), smoke: [0, 1].map((v) => new THREE.CanvasTexture(smokeCanvas(th, v))) };
  _flameCache.set(cargo, a); return a;
}
function emberTexture() {
  if (_emberTex) return _emberTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d');
  const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 32, 32); return (_emberTex = new THREE.CanvasTexture(cv));
}

function buildAuthorityBackGroup(m) {
  if (m.showAuth === false) return null;
  const cargo = Math.min(18, Math.max(0, Number(m.cargo) || 0));
  const th = FLAME_THEMES[cargo]; if (!th) return null;
  const assets = flameAssets(cargo);
  const group = new THREE.Group();
  // Autoridade AO REDOR do personagem igual Dragon Ball (Gilberto 16/12,
  // referencia de formato git-saiyan, MIT; arte/codigo proprios):
  // energia de ki subindo em volta do corpo inteiro. Personagem dentro,
  // (Gilberto 16/12): labareda animada maior que o personagem atras, pontas
  // dos lados envolvendo o corpo e um veu bem transparente na frente embaixo
  // (pernas dentro da chama, rosto/tronco livres). Saturacao baixa/suave
  // igual Galaxy, sem atrapalhar a vista.
  group.position.set(0, 0.48, 0);
  const size = th.size * 1.26;
  const geo = new THREE.PlaneGeometry(size, size);
  const mk = (map, opacity) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const smoke = new THREE.Mesh(geo, mk(assets.smoke[0], 0.26)); smoke.position.set(0, 0.16, -0.38); smoke.scale.setScalar(1.05);
  const fireBack = new THREE.Mesh(geo, mk(assets.fire[0], 0.92)); fireBack.position.set(0, 0.2, -0.32);
  const fireInner = new THREE.Mesh(geo, mk(assets.fire[2], 0.55)); fireInner.position.set(0, 0.12, -0.27); fireInner.scale.setScalar(0.86);
  // pontas laterais envolvendo: planos estreitos virados, chama dos lados do corpo
  const sideGeo = new THREE.PlaneGeometry(size * 0.62, size * 0.96);
  const sideL = new THREE.Mesh(sideGeo, mk(assets.veil[1], 0.68));
  sideL.position.set(-size * 0.21, 0.1, 0.1); sideL.rotation.y = 0.62; sideL.renderOrder = 4;
  const sideR = new THREE.Mesh(sideGeo, mk(assets.veil[3], 0.68));
  sideR.position.set(size * 0.21, 0.1, 0.1); sideR.rotation.y = -0.62; sideR.renderOrder = 4;
  // veu da frente: so embaixo/lados, centro apagado no canvas (rosto livre)
  const veil = new THREE.Mesh(geo, mk(assets.veil[0], 0.52));
  veil.position.set(0, -0.02, 0.56); veil.scale.setScalar(0.94); veil.renderOrder = 5;
  group.add(smoke, fireBack, fireInner, sideL, sideR, veil);

  // brasinhas subindo nas bordas da labareda
  const motes = [];
  const emberMat = new THREE.SpriteMaterial({ map: emberTexture(), color: th.ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const n = Math.min(18, 8 + cargo);
  for (let i = 0; i < n; i++) {
    const sp = new THREE.Sprite(emberMat.clone()); group.add(sp);
    motes.push({ sp, off: i / n, ang: (i / n) * Math.PI * 2, rad: size * (0.3 + (i % 3) * 0.045), sp_: 0.22 + (i % 4) * 0.06, s: 0.035 + (i % 3) * 0.018 });
  }
  const tick = (t, dt, ph = 0) => {
    const f = Math.floor(t * 10 + ph * 3); // quadros da chama: pontas sobem/balancam
    fireBack.material.map = assets.fire[f % 4];
    fireInner.material.map = assets.fire[(f + 2) % 4];
    veil.material.map = assets.veil[(f + 1) % 4];
    sideL.material.map = assets.veil[(f + 2) % 4];
    sideR.material.map = assets.veil[f % 4];
    smoke.material.map = assets.smoke[Math.floor(t * 1.2 + ph) % 2];
    const rise = 1 + Math.sin(t * 5.2 + ph) * 0.035 + Math.sin(t * 9.1 + ph * 2) * 0.02; // labareda respirando pra cima
    fireBack.scale.set(1 + Math.sin(t * 3.4 + ph) * 0.025, rise, 1);
    fireInner.scale.set(0.86 * (1 + Math.sin(t * 4.1 + ph + 1) * 0.03), 0.86 * (2 - rise), 1);
    fireBack.position.x = Math.sin(t * 2.6 + ph) * 0.035;   // balanco da chama
    fireInner.position.x = Math.sin(t * 3.3 + ph + 2) * -0.03;
    fireBack.rotation.z = Math.sin(t * 2.2 + ph) * 0.045;
    fireInner.rotation.z = Math.sin(t * 2.9 + ph + 1) * -0.05;
    smoke.rotation.z = Math.sin(t * 0.5 + ph) * 0.06;
    const fl = 0.9 + 0.1 * Math.sin(t * 11 + ph * 2) * Math.sin(t * 6.7 + ph);
    fireBack.material.opacity = 0.92 * fl; fireInner.material.opacity = 0.55 * (1.9 - fl);
    // veu da frente e pontas dos lados balancam junto, sempre bem transparentes
    veil.scale.set(0.94 * (1 + Math.sin(t * 3.8 + ph + 2) * 0.02), 0.94 * (1 + Math.sin(t * 5.6 + ph) * 0.03), 1);
    veil.position.x = Math.sin(t * 2.9 + ph + 1) * 0.03;
    veil.rotation.z = Math.sin(t * 2.5 + ph + 2) * -0.04;
    veil.material.opacity = 0.52 * (1.9 - fl);
    sideL.rotation.z = Math.sin(t * 3.1 + ph) * 0.05; sideR.rotation.z = Math.sin(t * 3.1 + ph + 2) * -0.05;
    sideL.material.opacity = sideR.material.opacity = 0.68 * fl;
    for (const e of motes) {
      const k = (t * e.sp_ + e.off) % 1;
      const a = e.ang + t * 0.7; // filetes de ki girando e subindo EM VOLTA do corpo inteiro
      e.sp.position.set(Math.cos(a) * e.rad * (1 - k * 0.3), -0.45 + k * size * 1.05, Math.sin(a) * e.rad * 0.55);
      e.sp.material.opacity = Math.sin(Math.PI * k) * 0.5;
      e.sp.scale.set(e.s * (1.2 - k * 0.6), e.s * 4.2 * (1.2 - k * 0.6), 1);
    }
  };
  return { group, rings: [], orbiters: [], tick };
}

function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function dampAngle(cur, target, lambda, dt) {
  const diff = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return cur + diff * (1 - Math.exp(-lambda * dt));
}

function animateCharacter(anim, dt, elapsed, moving = false, phaseOffset = 0, emoteMode = 'idle') {
  if (!anim) return;
  const st = anim.state || (anim.state = { walkBlend: 0, walkPhase: 0, emoteBlend: 0, lastEmote: 'idle' });
  const activeEmote = moving ? 'idle' : (emoteMode || 'idle');
  st.walkBlend = damp(st.walkBlend, moving ? 1 : 0, 12, dt);
  if (anim.pet?.userData?.update) anim.pet.userData.update(elapsed, dt, st.walkBlend);
  st.emoteBlend = damp(st.emoteBlend, activeEmote !== 'idle' ? 1 : 0, 10, dt);
  if (st.walkBlend > 0.005) st.walkPhase += dt * (4.5 + 6.5 * st.walkBlend);

  const wb = st.walkBlend;
  const eb = st.emoteBlend;
  const wp = st.walkPhase;
  const ib = Math.max(0, 1 - wb) * Math.max(0, 1 - eb);

  // Stride swing
  const stride = Math.sin(wp) * 0.62 * wb;
  const bounceWalk = Math.abs(Math.sin(wp)) * 0.042 * wb;

  // Idle subtle breathing & sway
  const breath = Math.sin(elapsed * 2.3 + phaseOffset);
  const sway = Math.sin(elapsed * 1.15 + phaseOffset);

  // Rig bounce / jump / dance vertical motion (keeps floor shadow & ground aura ring planted)
  let rigY = bounceWalk + breath * 0.008 * ib;
  let rigRotX = 0;
  let rigRotY = 0;
  let rigRotZ = sway * 0.022 * ib;
  let upperRotX = 0.09 * wb + breath * 0.025 * ib;
  let upperRotY = Math.cos(wp) * 0.085 * wb + sway * 0.03 * ib;
  let upperRotZ = -sway * 0.02 * ib;
  let headRotX = -0.04 * wb + Math.sin(elapsed * 1.4 + phaseOffset) * 0.055 * ib;
  let headRotY = Math.sin(elapsed * 0.85 + phaseOffset) * 0.16 * ib;
  let headRotZ = Math.cos(elapsed * 1.1 + phaseOffset) * 0.035 * ib;

  // Default arm & leg angles
  let lLegX = stride;
  let rLegX = -stride;
  let lLegZ = 0;
  let rLegZ = 0;
  let lKneeX = Math.max(0, -Math.sin(wp)) * 0.62 * wb;
  let rKneeX = Math.max(0, Math.sin(wp)) * 0.62 * wb;
  let lArmX = -stride * 0.88 + breath * 0.04 * ib;
  let rArmX = stride * 0.88 - breath * 0.04 * ib;
  let lArmZ = -0.07 - 0.03 * wb - breath * 0.025 * ib;
  let rArmZ = 0.07 + 0.03 * wb + breath * 0.025 * ib;
  let lElbowX = -0.18 - Math.max(0, Math.sin(wp)) * 0.34 * wb;
  let rElbowX = -0.18 - Math.max(0, -Math.sin(wp)) * 0.34 * wb;
  let lElbowZ = 0;
  let rElbowZ = 0;
  let forceClosedEyes = false;

  if (eb > 0.01 && activeEmote === 'wave') {
    const wv = Math.sin(elapsed * 9.5);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.35, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 2.35 + wv * 0.25, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -0.2, eb);
    rElbowZ = THREE.MathUtils.lerp(0, -0.45 + wv * 0.35, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.18, eb);
    headRotZ = THREE.MathUtils.lerp(headRotZ, 0.11, eb);
    headRotY = THREE.MathUtils.lerp(headRotY, 0.12, eb);
    upperRotZ = THREE.MathUtils.lerp(upperRotZ, -0.05, eb);
  } else if (eb > 0.01 && activeEmote === 'clap') {
    const cl = Math.abs(Math.sin(elapsed * 9));
    lArmX = THREE.MathUtils.lerp(lArmX, -1.05, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -1.05, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, 0.28 + cl * 0.26, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, -0.28 - cl * 0.26, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -0.75, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -0.75, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, Math.sin(elapsed * 4.5) * 0.06, eb);
  } else if (eb > 0.01 && activeEmote === 'dance') {
    const bt = elapsed * 7.2;
    const step = Math.sin(bt);
    const groove = Math.cos(bt * 0.5);
    rigY += Math.abs(step) * 0.075 * eb;
    rigRotZ += groove * 0.09 * eb;
    upperRotY += groove * 0.28 * eb;
    upperRotX += Math.sin(bt * 2) * 0.07 * eb;
    lLegX = THREE.MathUtils.lerp(lLegX, Math.max(0, step) * 0.32, eb);
    rLegX = THREE.MathUtils.lerp(rLegX, Math.max(0, -step) * 0.32, eb);
    lKneeX = THREE.MathUtils.lerp(lKneeX, Math.abs(step) * 0.42, eb);
    rKneeX = THREE.MathUtils.lerp(rKneeX, Math.abs(step) * 0.42, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.8 + step * 0.65, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.8 - step * 0.65, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.45 - groove * 0.22, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.45 - groove * 0.22, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -0.85, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -0.85, eb);
    headRotZ += groove * 0.12 * eb;
  } else if (eb > 0.01 && (activeEmote === 'jump' || activeEmote === 'cheer')) {
    const jt = Math.abs(Math.sin(elapsed * 5.4));
    rigY += jt * 0.26 * eb;
    upperRotX = THREE.MathUtils.lerp(upperRotX, -0.08 * jt, eb);
    lLegX = THREE.MathUtils.lerp(lLegX, -0.25 * jt, eb);
    rLegX = THREE.MathUtils.lerp(rLegX, -0.25 * jt, eb);
    lKneeX = THREE.MathUtils.lerp(lKneeX, 0.55 * jt, eb);
    rKneeX = THREE.MathUtils.lerp(rKneeX, 0.55 * jt, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -2.55 + jt * 0.24, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 2.55 - jt * 0.24, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.15, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.15, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, -0.14 * jt, eb);
  } else if (eb > 0.01 && activeEmote === 'bow') {
    const bAmt = 0.62 * eb;
    upperRotX = THREE.MathUtils.lerp(upperRotX, bAmt, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, 0.22, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.7, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, -0.28, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -1.15, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, 0.28, eb);
  } else if (eb > 0.01 && activeEmote === 'laugh') {
    const ha = Math.sin(elapsed * 14);
    rigY += Math.abs(ha) * 0.03 * eb;
    upperRotX = THREE.MathUtils.lerp(upperRotX, -0.22 + ha * 0.09, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, -0.2 + ha * 0.11, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.55 + ha * 0.12, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.55 - ha * 0.12, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -1.1, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -1.1, eb);
  } else if (eb > 0.01 && activeEmote === 'holdhands') {
    // Mãos dadas: braço direito estendido para a frente, como segurando a mão
    // de alguém, corpo levemente inclinado para o lado da mão.
    const sw = Math.sin(elapsed * 2.1);
    rigY += Math.abs(sw) * 0.012 * eb;
    upperRotX = THREE.MathUtils.lerp(upperRotX, 0.1, eb);
    upperRotY = THREE.MathUtils.lerp(upperRotY, 0.12, eb);
    headRotZ = THREE.MathUtils.lerp(headRotZ, 0.1, eb);
    headRotY = THREE.MathUtils.lerp(headRotY, 0.18, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -1.15, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.12, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -0.3, eb);
    rElbowZ = THREE.MathUtils.lerp(rElbowZ, -0.12, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.5, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.12, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -0.55, eb);
  } else if (eb > 0.01 && activeEmote === 'kiss') {
    // Beijar: mão direita vai à boca e se estende para a frente, mandando beijo.
    const pk = Math.max(0, Math.sin(elapsed * 5.2));
    rArmX = THREE.MathUtils.lerp(rArmX, -1.25 + pk * 0.55, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.1, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -1.5 + pk * 1.1, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.4, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -0.9, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, -0.14 + pk * 0.1, eb);
    headRotZ = THREE.MathUtils.lerp(headRotZ, 0.12, eb);
    upperRotX = THREE.MathUtils.lerp(upperRotX, -0.06, eb);
    rigY += pk * 0.02 * eb;
  } else if (eb > 0.01 && activeEmote === 'spin') {
    rigY += (0.14 + Math.abs(Math.sin(elapsed * 4)) * 0.08) * eb;
    rigRotY = (elapsed * 7.2) % (Math.PI * 2);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -1.35, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 1.35, eb);
    lLegZ = THREE.MathUtils.lerp(0, -0.12, eb);
    rLegZ = THREE.MathUtils.lerp(0, 0.12, eb);
  } else if (eb > 0.01 && activeEmote === 'sit') {
    rigY = THREE.MathUtils.lerp(rigY, -0.22, eb);
    upperRotX = THREE.MathUtils.lerp(upperRotX, -0.05 + breath * 0.02, eb);
    lLegX = THREE.MathUtils.lerp(lLegX, -1.42, eb);
    rLegX = THREE.MathUtils.lerp(rLegX, -1.42, eb);
    lLegZ = THREE.MathUtils.lerp(0, -0.14, eb);
    rLegZ = THREE.MathUtils.lerp(0, 0.14, eb);
    lKneeX = THREE.MathUtils.lerp(lKneeX, 1.48, eb);
    rKneeX = THREE.MathUtils.lerp(rKneeX, 1.48, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.45, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.45, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.16, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.16, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -0.58, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -0.58, eb);
    headRotY = THREE.MathUtils.lerp(headRotY, Math.sin(elapsed * 0.9) * 0.18, eb);
  } else if (eb > 0.01 && activeEmote === 'sleep') {
    rigRotX = THREE.MathUtils.lerp(0, -Math.PI / 2, eb);
    rigY = THREE.MathUtils.lerp(rigY, 0.2 + breath * 0.01, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.22, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.22, eb);
    headRotZ = THREE.MathUtils.lerp(headRotZ, 0.2, eb);
    forceClosedEyes = eb > 0.5;
  } else if (eb > 0.01 && activeEmote === 'float') {
    rigY = THREE.MathUtils.lerp(rigY, 0.28 + Math.sin(elapsed * 2.2) * 0.065, eb);
    upperRotX = THREE.MathUtils.lerp(upperRotX, 0.04, eb);
    lLegX = THREE.MathUtils.lerp(lLegX, -1.18, eb);
    rLegX = THREE.MathUtils.lerp(rLegX, -1.18, eb);
    lLegZ = THREE.MathUtils.lerp(0, -0.38, eb);
    rLegZ = THREE.MathUtils.lerp(0, 0.38, eb);
    lKneeX = THREE.MathUtils.lerp(lKneeX, 1.65, eb);
    rKneeX = THREE.MathUtils.lerp(rKneeX, 1.65, eb);
    lArmX = THREE.MathUtils.lerp(lArmX, -0.45, eb);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.45, eb);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.35, eb);
    rArmZ = THREE.MathUtils.lerp(rArmZ, 0.35, eb);
    lElbowX = THREE.MathUtils.lerp(lElbowX, -1.05, eb);
    rElbowX = THREE.MathUtils.lerp(rElbowX, -1.05, eb);
    headRotX = THREE.MathUtils.lerp(headRotX, 0.09, eb);
    forceClosedEyes = eb > 0.5;
  }

  if (anim.rig) {
    anim.rig.position.y = rigY;
    anim.rig.rotation.x = rigRotX;
    anim.rig.rotation.y = activeEmote === 'spin' ? rigRotY : dampAngle(anim.rig.rotation.y, 0, 12, dt);
    anim.rig.rotation.z = rigRotZ;
  }
  if (anim.upperBody) {
    anim.upperBody.rotation.x = upperRotX;
    anim.upperBody.rotation.y = upperRotY;
    anim.upperBody.rotation.z = upperRotZ;
  }
  if (anim.head) {
    anim.head.rotation.x = headRotX;
    anim.head.rotation.y = headRotY;
    anim.head.rotation.z = headRotZ;
  }
  if (anim.legs?.length >= 2) {
    anim.legs[0].rotation.x = lLegX;
    anim.legs[1].rotation.x = rLegX;
    anim.legs[0].rotation.z = lLegZ;
    anim.legs[1].rotation.z = rLegZ;
  }
  if (anim.knees?.length >= 2) {
    anim.knees[0].rotation.x = lKneeX;
    anim.knees[1].rotation.x = rKneeX;
  }
  if (anim.arms?.length >= 2) {
    anim.arms[0].rotation.x = lArmX;
    anim.arms[0].rotation.z = lArmZ;
    anim.arms[1].rotation.x = rArmX;
    anim.arms[1].rotation.z = rArmZ;
  }
  if (anim.elbows?.length >= 2) {
    anim.elbows[0].rotation.x = lElbowX;
    anim.elbows[0].rotation.z = lElbowZ;
    anim.elbows[1].rotation.x = rElbowX;
    anim.elbows[1].rotation.z = rElbowZ;
  }

  // Natural eye blink cycle (or closed for sleep/meditate)
  if (anim.eyes?.length) {
    const blinkCycle = (elapsed * 0.9 + phaseOffset * 1.7) % 3.8;
    const blink = forceClosedEyes ? 0.14 : (blinkCycle > 3.64 ? Math.max(0.12, Math.abs(Math.cos(((blinkCycle - 3.64) / 0.16) * Math.PI))) : 1);
    for (const ey of anim.eyes) ey.scale.y = 1.25 * blink;
  }

  // Secondary cloth / tail / hair sway
  if (anim.swayParts?.length) {
    for (const sp of anim.swayParts) {
      sp.mesh.rotation.x = sp.baseX + wb * 0.24 + Math.sin(elapsed * 2.8 + sp.phase) * (0.04 + wb * 0.08);
      if (sp.swayY) sp.mesh.rotation.y = Math.sin(elapsed * 3.4 + sp.phase) * (0.12 + wb * 0.14);
    }
  }

  if (anim.butterflies?.length) {
    for (const bf of anim.butterflies) {
      const a = bf.phase + elapsed * 1.8;
      bf.mesh.position.set(Math.cos(a) * 0.44, bf.baseY + Math.sin(elapsed * 4 + bf.phase) * 0.08, Math.sin(a) * 0.44);
      bf.mesh.rotation.y = -a;
    }
  }
  if (anim.aura) tickAuraFx(anim.aura, elapsed, dt);
  if (anim.authority) {
    anim.authority.group.position.y = 0.48 + Math.sin(elapsed * 2.2 + phaseOffset) * 0.028;
    if (anim.authority.tick) anim.authority.tick(elapsed, dt, phaseOffset);
    for (const r of anim.authority.rings) r.mesh.rotation.z = elapsed * r.spd;
    for (const o of anim.authority.orbiters) {
      const a = o.phase + elapsed * o.spd;
      o.mesh.position.set(Math.cos(a) * o.rad, Math.sin(a) * o.rad, -0.04);
      o.mesh.rotation.y = elapsed * 2.5;
    }
  }
}

export function buildCharacterMesh(member = {}, forGame = false) {
  const m = member || {};
  const fallbackFem = m.g === 'f';
  const charId = m.char || (fallbackFem ? 'estrela' : 'piloto');
  const theme = CHAR_THEMES[charId] || (fallbackFem ? CHAR_THEMES.estrela : CHAR_THEMES.piloto);
  const isFem = (theme.g || m.g) === 'f';
  const suitHex = resolveSuitColor(m, theme);
  const traje = m.traje || null;

  const root = new THREE.Group();

  if (!forGame) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: getShadowTexture(), transparent: true, depthWrite: false, opacity: 0.45 }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.008;
    root.add(sh);
  }

  // Rig group sits on root (bounce/jump moves rig without lifting floor shadow or ground aura)
  const rig = new THREE.Group();
  root.add(rig);

  // Upper body pivoted at hip height (y = 0.44)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.44, 0);
  rig.add(upperBody);

  let primaryColor = suitHex;
  let secondaryColor = 0x1e293b;
  // Calça/Botas VIP vestem pernas/pés, não o tronco.
  if (!traje && (m.outfit === 'roupa_vip_calca_estelar' || m.outfit === 'roupa_bau_calca_confete')) { primaryColor = theme.baseSuit; secondaryColor = suitHex; }
  if (!traje && (m.outfit === 'roupa_vip_botas_gravitacionais' || m.outfit === 'roupa_bau_botas_pocinha')) { primaryColor = theme.baseSuit; }
  if (traje === 'coelho_estelar') { primaryColor = 0xf8fafc; secondaryColor = 0x18181b; }
  else if (traje === 'astronauta') { primaryColor = 0xe2e8f0; secondaryColor = 0x38bdf8; }
  else if (traje === 'cyber_ninja') { primaryColor = 0x0f172a; secondaryColor = 0x22d3ee; }
  else if (traje === 'dragao_rubi') { primaryColor = 0xbe123c; secondaryColor = 0xfbbf24; }
  else if (traje === 'guardiao_celestial') { primaryColor = 0xf8fafc; secondaryColor = 0xf59e0b; }
  else if (traje === 'fantasma_cosmico') { primaryColor = 0x312e81; secondaryColor = 0x38bdf8; }
  else if (traje === 'papai_noel') { primaryColor = 0xdc2626; secondaryColor = 0x991b1b; }
  else if (traje === 'mamae_noel') { primaryColor = 0xdc2626; secondaryColor = 0xf1f5f9; }
  else if (traje === 'astronauta_galactico') { primaryColor = 0xf8fafc; secondaryColor = 0xdbeafe; }
  else if (traje === 'pirata_espaco') { primaryColor = 0x1e293b; secondaryColor = 0x78350f; }
  else if (traje === 'ninja_neon') { primaryColor = 0x18181b; secondaryColor = 0x7c3aed; }
  else if (traje === 'rei_cosmico') { primaryColor = 0x6d28d9; secondaryColor = 0x4c1d95; }
  else if (traje === 'rainha_estrelas') { primaryColor = 0x312e81; secondaryColor = 0x7c3aed; }
  else if (traje === 'jogador_brasil') { primaryColor = 0xfacc15; secondaryColor = 0x16a34a; }

  const skinMat = new THREE.MeshStandardMaterial({ color: theme.skin, roughness: 0.68, metalness: 0.04 });
  const suitMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: traje === 'guardiao_celestial' ? 0.25 : 0.52,
    metalness: (traje === 'astronauta' || traje === 'dragao_rubi' || traje === 'guardiao_celestial') ? 0.45 : 0.14,
  });
  const secMat = new THREE.MeshStandardMaterial({ color: secondaryColor, roughness: 0.48, metalness: 0.28 });
  const hairMat = new THREE.MeshStandardMaterial({ color: theme.hair, roughness: 0.72, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: theme.eyes, emissive: theme.eyes, emissiveIntensity: 0.4, roughness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.85 });
  const accentMat = new THREE.MeshStandardMaterial({ color: theme.accent || 0x38bdf8, emissive: theme.accent || 0x38bdf8, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.4 });
  const swayParts = [];

  // Articulated 2-segment Legs (Hip -> Thigh -> Knee -> Shin + Shoe)
  const legs = [];
  const knees = [];
  const legSpread = isFem ? 0.095 : 0.11;
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1 : 1;
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sx * legSpread, 0.44, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFem ? 0.066 : 0.074, isFem ? 0.056 : 0.064, 0.2, 10),
      secMat,
    );
    thigh.position.y = -0.1;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.2, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(isFem ? 0.055 : 0.063, isFem ? 0.048 : 0.056, 0.19, 10),
      secMat,
    );
    shin.position.y = -0.095;
    shin.castShadow = true;
    kneePivot.add(shin);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(isFem ? 0.11 : 0.125, 0.085, 0.185),
      traje === 'coelho_estelar' ? suitMat
        : (!traje && (m.outfit === 'roupa_vip_botas_gravitacionais' || m.outfit === 'roupa_bau_botas_pocinha'))
          ? new THREE.MeshStandardMaterial({ color: suitHex, roughness: 0.35, metalness: 0.3, emissive: suitHex, emissiveIntensity: 0.25 })
          : secMat,
    );
    shoe.position.set(0, -0.195, 0.032);
    shoe.castShadow = true;
    kneePivot.add(shoe);

    if (traje === 'coelho_estelar') {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.7 }));
      puff.position.set(0, -0.165, 0.115);
      kneePivot.add(puff);
    }

    rig.add(hipPivot);
    legs.push(hipPivot);
    knees.push(kneePivot);
  }

  // Sculpted Torso (distinct Male athletic vs Female silhouette) attached inside upperBody
  if (isFem) {
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.25, 12), suitMat);
    chest.position.y = 0.34;
    chest.castShadow = true;
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.195, 0.22, 12), suitMat);
    hips.position.y = 0.12;
    hips.castShadow = true;
    upperBody.add(chest, hips);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.165, 0.46, 12), suitMat);
    torso.position.y = 0.24;
    torso.castShadow = true;
    upperBody.add(torso);
  }

  // Belt & Clothing Silhouettes (when not wearing full traje override)
  if (!traje && m.outfit) {
    const trimMat = (m.outfit === 'roupa_terno' || m.outfit === 'roupa_vestido_ouro' || m.outfit === 'roupa_imperial' || m.outfit === 'roupa_vip_terno_safira' || m.outfit === 'roupa_vip_vestido_rubi')
      ? goldMat
      : (m.outfit === 'roupa_neon' || m.outfit === 'roupa_galactica')
        ? new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.85, roughness: 0.2 })
        : secMat;

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(isFem ? 0.165 : 0.185, isFem ? 0.175 : 0.185, 0.055, 14), trimMat);
    belt.position.y = 0.07;
    upperBody.add(belt);

    if (m.outfit === 'roupa_rosa' || m.outfit === 'roupa_vestido_ouro' || m.outfit === 'roupa_vip_vestido_rubi') {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.3, 0.26, 16), suitMat);
      skirt.position.y = -0.05;
      skirt.castShadow = true;
      upperBody.add(skirt);
      if (m.outfit === 'roupa_vip_vestido_rubi') {
        // Vestido VIP Rubi Celeste: gema celeste no cinto dourado.
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.9, roughness: 0.15 }));
        gem.scale.set(1, 1.35, 0.55);
        gem.position.set(0, 0.07, 0.19);
        upperBody.add(gem);
      }
    } else if (m.outfit === 'roupa_terno' || m.outfit === 'roupa_imperial' || m.outfit === 'roupa_vip_terno_safira') {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.04), trimMat);
      tie.position.set(0, 0.27, 0.19);
      upperBody.add(tie);
      if (m.outfit === 'roupa_vip_terno_safira') {
        // Terno VIP Safira Imperial: lapelas douradas + broche de coroa.
        for (const sx of [-1, 1]) {
          const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.025), goldMat);
          lapel.position.set(sx * 0.085, 0.27, 0.185);
          lapel.rotation.z = sx * 0.22;
          upperBody.add(lapel);
        }
        const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
        pin.scale.set(1.25, 0.8, 0.45);
        pin.position.set(0.13, 0.38, 0.2);
        upperBody.add(pin);
      }
      if (m.outfit === 'roupa_imperial') {
        const sash = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.03), new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.65, side: THREE.DoubleSide }));
        sash.position.set(0, 0.18, -0.19);
        sash.rotation.x = 0.14;
        upperBody.add(sash);
        swayParts.push({ mesh: sash, baseX: 0.14, phase: 0.4 });
      }
    } else if (m.outfit === 'roupa_neon' || m.outfit === 'roupa_galactica' || m.outfit === 'roupa_carmesim') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), trimMat);
      stripe.position.set(0, 0.32, 0.18);
      upperBody.add(stripe);
    }
  }

  // Character-specific body accents (when not overridden by full traje)
  if (!traje) {
    if (charId === 'cyber') {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), accentMat);
      core.position.set(0, 0.31, 0.19);
      upperBody.add(core);
    } else if (charId === 'principe') {
      const capelet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.025), new THREE.MeshStandardMaterial({ color: 0x4338ca, roughness: 0.55, side: THREE.DoubleSide }));
      capelet.position.set(0, 0.23, -0.19);
      capelet.rotation.x = 0.16;
      upperBody.add(capelet);
      swayParts.push({ mesh: capelet, baseX: 0.16, phase: 0.2 });
    } else if (charId === 'eclipse_m') {
      const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.7 }));
      scarf.position.y = 0.45;
      upperBody.add(scarf);
    } else if (charId === 'explorador_neve') {
      const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 }));
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.y = 0.46;
      upperBody.add(furCollar);
    } else if (charId === 'santa_streetwear') {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 20, Math.PI), goldMat);
      chain.position.set(0, 0.42, 0.15);
      chain.rotation.x = Math.PI + 0.25;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.03), goldMat);
      trim.position.set(0.12, 0.2, 0.19);
      const trimL = trim.clone();
      trimL.position.x = -0.12;
      upperBody.add(chain, trim, trimL);
    } else if (charId === 'elf_inventor') {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 }));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.46;
      upperBody.add(scarf);
      for (const [gx, gy] of [[0.1, 0.22], [-0.1, 0.12], [0.02, 0.05]]) {
        const gear = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 10), goldMat);
        gear.position.set(gx, gy, 0.18);
        upperBody.add(gear);
      }
    } else if (charId === 'samurai_m') {
      for (const sx of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.16), goldMat);
        plate.position.set(sx * 0.25, 0.44, 0);
        plate.rotation.z = sx * -0.24;
        upperBody.add(plate);
      }
    } else if (charId === 'lobo_m') {
      const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.048, 8, 16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.y = 0.46;
      upperBody.add(furCollar);
    } else if (charId === 'luna_f') {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.26, 0.18, 14), accentMat);
      skirt.position.y = -0.02;
      upperBody.add(skirt);
    } else if (charId === 'borboleta_f') {
      // Asas de borboleta (rosa e turquesa), que batem devagar, e antenas com bolinhas roxas
      const wingPivot = new THREE.Group();
      wingPivot.position.set(0, 0.22, -0.13);
      const pinkWing = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55, side: THREE.DoubleSide });
      const tealWing = new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.55, side: THREE.DoubleSide });
      const purpleDot = new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0xa855f7, emissiveIntensity: 0.4, roughness: 0.4 });
      for (const side of [-1, 1]) {
        const up = new THREE.Mesh(new THREE.ShapeGeometry((() => { const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.34, 0.42, 0, Math.PI * 2, false, 0); return sh; })()), pinkWing);
        up.position.set(side * 0.2, 0.12, 0);
        up.rotation.y = side * 0.35;
        up.scale.set(1, 1, 1);
        const low = new THREE.Mesh(new THREE.ShapeGeometry((() => { const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.24, 0.26, 0, Math.PI * 2, false, 0); return sh; })()), tealWing);
        low.position.set(side * 0.17, -0.14, -0.01);
        low.rotation.y = side * 0.35;
        wingPivot.add(up, low);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), purpleDot);
        dot.position.set(side * 0.27, 0.14, 0.01);
        wingPivot.add(dot);
      }
      upperBody.add(wingPivot);
      swayParts.push({ mesh: wingPivot, baseX: 0, phase: 0.2, swayY: true });
      const antennaMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.5 });
      for (const side of [-1, 1]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), antennaMat);
        stick.position.set(side * 0.07, 0.84, 0);
        stick.rotation.z = side * -0.35;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), purpleDot);
        ball.position.set(side * 0.13, 0.95, 0);
        upperBody.add(stick, ball);
      }
    } else if (charId === 'kitsune_f') {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.06, -0.16);
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf472b6, emissiveIntensity: 0.22, roughness: 0.7 });
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 10), tailMat);
      tail.position.set(0, -0.06, -0.12);
      tail.rotation.x = -1.05;
      tailPivot.add(tail);
      upperBody.add(tailPivot);
      swayParts.push({ mesh: tailPivot, baseX: 0, phase: 0.6, swayY: true });
    } else if (charId === 'imperatriz_f') {
      const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.14, 12, 1, true), goldMat);
      mantle.position.y = 0.44;
      upperBody.add(mantle);
    }
  }

  // Traje body details (all inside upperBody)
  if (traje === 'coelho_estelar') {
    const half = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.18, 0.462, 12, 1, false, 0, Math.PI), secMat);
    half.position.y = 0.24;
    upperBody.add(half);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), goldMat);
    star.position.set(0, 0.27, 0.195);
    upperBody.add(star);
  } else if (traje === 'astronauta') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.12), suitMat);
    pack.position.set(0, 0.28, -0.2);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }));
    gauge.position.set(0, 0.3, 0.19);
    upperBody.add(pack, gauge);
  } else if (traje === 'cyber_ninja') {
    for (const sx of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.5, 0.02), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.95 }));
      blade.position.set(sx * 0.06, 0.32, -0.2);
      blade.rotation.z = sx * 0.42;
      upperBody.add(blade);
    }
  } else if (traje === 'dragao_rubi') {
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), goldMat);
      pauldron.position.set(sx * 0.25, 0.46, 0);
      upperBody.add(pauldron);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), suitMat);
    tail.position.set(0, -0.02, -0.24);
    tail.rotation.x = -1.1;
    upperBody.add(tail);
    swayParts.push({ mesh: tail, baseX: -1.1, phase: 0.8, swayY: true });
  } else if (traje === 'guardiao_celestial') {
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.1, 8), goldMat);
      pauldron.position.set(sx * 0.25, 0.47, 0);
      pauldron.rotation.z = sx * 0.35;
      upperBody.add(pauldron);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 1.1 }));
    core.position.set(0, 0.3, 0.195);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.025), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 }));
    cape.position.set(0, 0.18, -0.2);
    cape.rotation.x = 0.14;
    upperBody.add(core, cape);
    swayParts.push({ mesh: cape, baseX: 0.14, phase: 0 });
  } else if (traje === 'fantasma_cosmico') {
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.62, 14, 1, true), new THREE.MeshStandardMaterial({
      color: 0x4c1d95, emissive: 0x312e81, emissiveIntensity: 0.55, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    }));
    cloak.position.y = 0.14;
    upperBody.add(cloak);
  } else if (traje === 'astronauta_galactico') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.13), suitMat);
    pack.position.set(0, 0.28, -0.21);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 1 }));
    panel.position.set(0, 0.32, 0.2);
    const beltA = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 14), secMat);
    beltA.position.y = 0.08;
    upperBody.add(pack, panel, beltA);
    for (const sx of [-1, 1]) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
      light.position.set(sx * 0.09, 0.42, -0.29);
      upperBody.add(light);
    }
  } else if (traje === 'pirata_espaco') {
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.2, 0.09, 14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }));
    sash.position.y = 0.1;
    upperBody.add(sash);
    for (const sx of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.4, 0.03), goldMat);
      trim.position.set(sx * 0.09, 0.26, 0.2);
      trim.rotation.z = sx * 0.12;
      upperBody.add(trim);
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));
      boot.position.y = -0.13;
      knees[sx < 0 ? 0 : 1].add(boot);
    }
    for (const y of [0.2, 0.3, 0.4]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), goldMat);
      btn.position.set(0, y, 0.215);
      upperBody.add(btn);
    }
  } else if (traje === 'ninja_neon') {
    const neon = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.2, roughness: 0.2 });
    for (const sx of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.03), neon);
      stripe.position.set(sx * 0.1, 0.26, 0.2);
      stripe.rotation.z = sx * -0.35;
      upperBody.add(stripe);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.02), neon);
      blade.position.set(sx * 0.07, 0.3, -0.2);
      blade.rotation.z = sx * 0.5;
      upperBody.add(blade);
    }
    const beltN = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 14), neon);
    beltN.position.y = 0.09;
    upperBody.add(beltN);
  } else if (traje === 'rei_cosmico') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.03), new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.55, side: THREE.DoubleSide }));
    cape.position.set(0, 0.12, -0.21);
    cape.rotation.x = 0.13;
    upperBody.add(cape);
    swayParts.push({ mesh: cape, baseX: 0.13, phase: 0.2 });
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), goldMat);
      pauldron.position.set(sx * 0.26, 0.47, 0);
      upperBody.add(pauldron);
    }
    const beltR = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 14), goldMat);
    beltR.position.y = 0.09;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1 }));
    gem.position.set(0, 0.3, 0.21);
    upperBody.add(beltR, gem);
  } else if (traje === 'rainha_estrelas') {
    const dressMat = new THREE.MeshStandardMaterial({ color: 0x4338ca, emissive: 0x312e81, emissiveIntensity: 0.65, roughness: 0.35, transparent: true, opacity: 0.96, side: THREE.DoubleSide });
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.36, 0.42, 18, 1, true), dressMat);
    skirt.position.y = -0.1;
    upperBody.add(skirt);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfde68a : 0xe0f2fe }));
      const rr = 0.24 + (i % 3) * 0.045;
      star.position.set(Math.cos(a) * rr, -0.02 - (i % 4) * 0.07, Math.sin(a) * rr);
      upperBody.add(star);
    }
    const beltQ = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.05, 14), goldMat);
    beltQ.position.y = 0.1;
    upperBody.add(beltQ);
  } else if (traje === 'jogador_brasil') {
    const green = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.18, 14), green);
    shorts.position.y = 0.0;
    upperBody.add(shorts);
    // Número 10 no peito (canvas)
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#15803d'; cx.font = 'bold 84px Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('10', 64, 68);
    const numTex = new THREE.CanvasTexture(cv);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
    num.position.set(0, 0.26, 0.215);
    upperBody.add(num);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 18), green);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.47;
    upperBody.add(collar);
    for (const knee of knees) {
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.13, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.8 }));
      sock.position.y = -0.12;
      knee.add(sock);
    }
  } else if (m.cargo === 6) {
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldMat);
    badge.position.set(0, 0.28, 0.19);
    upperBody.add(badge);
  }

  // Articulated 2-segment Arms (Shoulder -> UpperArm -> Elbow -> Forearm + Hand)
  const arms = [];
  const elbows = [];
  const armOffset = isFem ? 0.22 : 0.255;
  const armRadius = isFem ? 0.046 : 0.055;
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1 : 1;
    const armPivot = new THREE.Group();
    armPivot.position.set(sx * armOffset, 0.43, 0);

    const armMat = traje === 'coelho_estelar' && i === 0 ? secMat : suitMat;
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(armRadius, 0.11, 6, 8), armMat);
    upperArm.position.y = -0.075;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.15, 0);
    armPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(armRadius * 0.9, 0.1, 6, 8), armMat);
    forearm.position.y = -0.065;
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(armRadius * 1.02, 8, 8),
      traje === 'coelho_estelar' ? new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.7 }) : skinMat,
    );
    hand.position.y = -0.14;
    elbowPivot.add(hand);

    upperBody.add(armPivot);
    arms.push(armPivot);
    elbows.push(elbowPivot);
  }

  // Cetro do Rei Cósmico na mão direita
  if (traje === 'rei_cosmico') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), goldMat);
    staff.position.set(0, -0.12, 0.05);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x8b5cf6, emissiveIntensity: 1.4, transparent: true, opacity: 0.92 }));
    orb.position.set(0, 0.26, 0.05);
    elbows[1].add(staff, orb);
  }

  // Trajes Papai Noel e Mamãe Noel
  if (traje === 'papai_noel' || traje === 'mamae_noel') {
    const mamae = traje === 'mamae_noel';
    const fur = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
    const black = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
    const ring = (parent, radius, tube, y, mat = fur) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 28), mat);
      t.rotation.x = Math.PI / 2;
      t.position.y = y;
      parent.add(t);
    };
    const box = (w, h, d, x, y, z, mat) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, y, z);
      upperBody.add(b);
    };
    // Saia do vestido (Mamãe) ou barra do casaco (Papai), com pelúcia na ponta
    const skirtH = mamae ? 0.26 : 0.14;
    const skirtR = mamae ? 0.3 : 0.23;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, skirtR, skirtH, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, side: THREE.DoubleSide }));
    skirt.position.y = 0.07 - skirtH / 2;
    upperBody.add(skirt);
    ring(upperBody, skirtR, 0.032, 0.07 - skirtH);
    ring(upperBody, isFem ? 0.16 : 0.18, 0.03, 0.09, black); // cinto
    box(0.09, 0.065, 0.025, 0, 0.09, isFem ? 0.19 : 0.21, goldMat); // fivela
    ring(upperBody, 0.15, 0.045, 0.46); // gola
    if (mamae) {
      box(0.17, 0.2, 0.02, 0, -0.04, 0.265, fur); // avental
      for (const y of [0.2, 0.28, 0.36]) box(0.032, 0.032, 0.03, 0, y, 0.18, goldMat); // botões
    } else {
      box(0.05, 0.32, 0.03, 0, 0.28, 0.2, fur); // faixa do casaco
    }
    for (const knee of knees) {
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.068, 0.11, 12), black);
      boot.position.y = -0.14;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.095, 0.2), black);
      foot.position.set(0, -0.195, 0.034);
      knee.add(boot, foot);
      ring(knee, 0.07, 0.02, -0.085);
    }
    for (const elbow of elbows) ring(elbow, armRadius, 0.022, -0.105); // punhos
  }

  // Shoulder bunny for coelho_estelar
  if (traje === 'coelho_estelar') {
    const bunny = new THREE.Group();
    bunny.position.set(-0.24, 0.52, 0.04);
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), suitMat);
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), suitMat);
    bHead.position.set(0, 0.1, 0.02);
    bunny.add(bBody, bHead);
    for (const ex of [-0.028, 0.028]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 6), suitMat);
      ear.position.set(ex, 0.18, 0.01);
      bunny.add(ear);
    }
    upperBody.add(bunny);
  }

  // Head inside upperBody
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.51, 0);
  upperBody.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), skinMat);
  head.position.y = 0.22;
  head.castShadow = true;
  headGroup.add(head);

  // Eyes (+ Feminine lashes)
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(sx * 0.075, 0.23, 0.185);
    eye.scale.set(1, 1.25, 0.6);
    headGroup.add(eye);
    eyes.push(eye);
    if (isFem) {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.02), new THREE.MeshBasicMaterial({ color: 0x18181b }));
      lash.position.set(sx * 0.08, 0.268, 0.195);
      lash.rotation.z = sx * -0.18;
      headGroup.add(lash);
    }
  }

  // Hair / Helmets (distinct per traje & character!)
  if (traje === 'astronauta') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.255, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.8 }),
    );
    helmet.position.y = 0.22;
    headGroup.add(helmet);
  } else if (traje === 'coelho_estelar') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), suitMat);
    hood.position.y = 0.23;
    headGroup.add(hood);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.19, 6, 8), sx < 0 ? secMat : suitMat);
      ear.position.set(sx * 0.11, 0.5, -0.02);
      ear.rotation.z = sx * -0.18;
      headGroup.add(ear);
    }
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.06), secMat);
    mask.position.set(0, 0.23, 0.19);
    headGroup.add(mask);
  } else if (traje === 'cyber_ninja') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.224, 14, 12), secMat);
    hood.position.y = 0.22;
    headGroup.add(hood);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.07), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.2 }));
    visor.position.set(0, 0.23, 0.19);
    headGroup.add(visor);
  } else if (traje === 'dragao_rubi') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.228, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), suitMat);
    helm.position.y = 0.23;
    headGroup.add(helm);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 8), goldMat);
      horn.position.set(sx * 0.13, 0.45, -0.02);
      horn.rotation.z = sx * -0.38;
      headGroup.add(horn);
    }
  } else if (traje === 'guardiao_celestial') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.228, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), goldMat);
    helm.position.y = 0.23;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.24), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }));
    crest.position.set(0, 0.46, -0.02);
    headGroup.add(helm, crest);
  } else if (traje === 'fantasma_noel') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.238, 14, 12), suitMat); hood.position.y = 0.22; headGroup.add(hood);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.052, 8, 20), secMat); brim.position.y = 0.28; brim.rotation.x = Math.PI / 2; headGroup.add(brim);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.31, 12), suitMat); hat.position.set(0.06, 0.48, -0.03); hat.rotation.z = -0.32; headGroup.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), secMat); pom.position.set(0.18, 0.35, -0.02); headGroup.add(pom);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.19, 0.055), new THREE.MeshStandardMaterial({ color: 0xf4f2e9 })); mask.position.set(0, 0.22, 0.19); headGroup.add(mask);
    for (const sx of [-1,1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), new THREE.MeshBasicMaterial({ color: 0x080808 })); eye.position.set(sx*0.075,0.24,0.225); eye.scale.y=1.5; headGroup.add(eye); }
  } else if (traje === 'papai_noel' || traje === 'mamae_noel') {
    const mamae = traje === 'mamae_noel';
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
    const ball = (r, x, y, z, mat = white) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      b.position.set(x, y, z);
      headGroup.add(b);
      return b;
    };
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), white);
    hair.position.y = 0.24;
    hair.rotation.x = -0.35;
    headGroup.add(hair);
    if (mamae) {
      for (const sx of [-1, 1]) ball(0.075, sx * 0.19, 0.16, -0.04); // cabelo lateral
      ball(0.1, 0, 0.2, -0.2); // coque
      for (const sx of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 18), goldMat);
        rim.position.set(sx * 0.075, 0.225, 0.222);
        headGroup.add(rim);
      }
    } else {
      // Barba, bigode e nariz rosado
      ball(0.12, 0, 0.06, 0.13).scale.set(1.25, 1.1, 0.7);
      for (const sx of [-1, 1]) {
        ball(0.075, sx * 0.13, 0.11, 0.13);
        ball(0.045, sx * 0.055, 0.15, 0.21).scale.set(1.5, 0.7, 0.8);
      }
      ball(0.03, 0, 0.18, 0.215, new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.6 }));
    }
    // O gorro do traje sai de cena se o jogador equipar outro item no topo da cabeça
    const outroChapeu = ['coroa_real', 'cartola_estelar', 'chapeu_noel', 'colecao_patch_gorro_natal', 'colecao_patch_coroa_neve', 'bone_estelar', 'chapeu_palha', 'coroa_cristal', 'coroa_mestre_ranking', 'bone_rato_buraco', 'coroa_rato_rei', 'bone_bau_sol', 'chapeu_bau_cogumelo', 'coroa_vip_safira_real', 'capacete_vip_cometa', 'chapeu_bruxo'].includes(m.acc);
    if (!outroChapeu) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.232, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), red);
      dome.position.y = 0.25;
      headGroup.add(dome);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.04, 8, 24), white);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.32;
      headGroup.add(trim);
      if (mamae) {
        ball(0.055, 0, 0.5, -0.02);
      } else {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 14), red);
        cone.position.set(0.05, 0.55, -0.02);
        cone.rotation.z = -0.4;
        headGroup.add(cone);
        ball(0.058, 0.11, 0.69, -0.02);
      }
    }
  } else if (traje === 'astronauta_galactico') {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.4 }));
    helmet.position.y = 0.22;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 24), suitMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06;
    headGroup.add(helmet, rim);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), secMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(sx * 0.25, 0.22, 0);
      headGroup.add(ear);
    }
    const hairA = new THREE.Mesh(new THREE.SphereGeometry(0.218, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairA.position.y = 0.25;
    headGroup.add(hairA);
  } else if (traje === 'pirata_espaco') {
    const hairP = new THREE.Mesh(new THREE.SphereGeometry(0.222, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairP.position.y = 0.26;
    hairP.rotation.x = -0.35;
    headGroup.add(hairP);
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 18), hatMat);
    brim.position.y = 0.42;
    brim.scale.set(1, 1, 0.82);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hatMat);
    dome.position.y = 0.44;
    const trimH = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.018, 6, 24), goldMat);
    trimH.rotation.x = Math.PI / 2;
    trimH.position.y = 0.4;
    trimH.scale.set(1, 0.82, 1);
    headGroup.add(brim, dome, trimH);
    // Caveira branca na frente do chapéu
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    skull.position.set(0, 0.47, 0.19);
    skull.scale.set(1, 1.1, 0.55);
    headGroup.add(skull);
    for (const sx of [-1, 1]) {
      const eyeS = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), new THREE.MeshBasicMaterial({ color: 0x18181b }));
      eyeS.position.set(sx * 0.022, 0.48, 0.225);
      headGroup.add(eyeS);
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.13, 6), skull.material);
      bone.position.set(0, 0.415, 0.2);
      bone.rotation.z = sx * 0.7;
      headGroup.add(bone);
    }
    // Tapa-olho
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.5 }));
    patch.rotation.x = Math.PI / 2;
    patch.position.set(-0.075, 0.23, 0.2);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.02), patch.material);
    strap.position.set(0, 0.27, 0.19);
    strap.rotation.z = 0.35;
    headGroup.add(patch, strap);
  } else if (traje === 'ninja_neon') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 }));
    hood.position.y = 0.22;
    headGroup.add(hood);
    const neon = new THREE.MeshStandardMaterial({ color: 0xd946ef, emissive: 0xc026d3, emissiveIntensity: 1.6, roughness: 0.15 });
    // Máscara com X neon sobre os olhos
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.05), new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4 }));
    mask.position.set(0, 0.23, 0.19);
    headGroup.add(mask);
    for (const sx of [-1, 1]) {
      for (const rz of [0.7, -0.7]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.02), neon);
        bar.position.set(sx * 0.075, 0.23, 0.22);
        bar.rotation.z = rz;
        headGroup.add(bar);
      }
    }
    const tailH = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), hood.material);
    tailH.position.set(0.14, 0.12, -0.16);
    tailH.rotation.z = 0.5;
    headGroup.add(tailH);
  } else if (traje === 'rei_cosmico' || traje === 'rainha_estrelas') {
    const rainha = traje === 'rainha_estrelas';
    const hairC = new THREE.Mesh(new THREE.SphereGeometry(0.222, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      rainha ? new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.6 }) : hairMat);
    hairC.position.y = 0.26;
    hairC.rotation.x = -0.35;
    headGroup.add(hairC);
    if (rainha) {
      const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.42, 12), hairC.material);
      longHair.position.set(0, 0.05, -0.09);
      headGroup.add(longHair);
      swayParts.push({ mesh: longHair, baseX: 0, phase: 0.4 });
      for (const sx of [-1, 1]) {
        const earring = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), goldMat);
        earring.position.set(sx * 0.21, 0.1, 0.02);
        headGroup.add(earring);
      }
    } else {
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairMat);
      beard.position.set(0, 0.07, 0.15);
      beard.scale.set(1.05, 0.5, 0.6);
      headGroup.add(beard);
    }
    // Coroa dourada com pontas e joias
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.165, 0.09, 14), goldMat);
    crownBase.position.y = 0.44;
    headGroup.add(crownBase);
    const jewelCols = [0xa855f7, 0x22d3ee, 0x34d399, 0xec4899, 0xfacc15];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 4), goldMat);
      tip.position.set(Math.cos(a) * 0.165, 0.53, Math.sin(a) * 0.165);
      headGroup.add(tip);
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0),
        new THREE.MeshStandardMaterial({ color: jewelCols[i], emissive: jewelCols[i], emissiveIntensity: 0.9 }));
      jewel.position.set(Math.cos(a) * 0.185, 0.44, Math.sin(a) * 0.185);
      headGroup.add(jewel);
    }
    if (!rainha) {
      const orbTop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 }));
      orbTop.position.y = 0.62;
      headGroup.add(orbTop);
    }
  } else if (traje === 'jogador_brasil') {
    const hairJ = new THREE.Mesh(new THREE.SphereGeometry(0.224, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 }));
    hairJ.position.y = 0.27;
    hairJ.rotation.x = -0.35;
    headGroup.add(hairJ);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 6), hairJ.material);
      spike.position.set(i * 0.06, 0.44 - Math.abs(i) * 0.015, 0.04);
      spike.rotation.z = -i * 0.25;
      headGroup.add(spike);
    }
  } else if (traje === 'fantasma_cosmico') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.232, 14, 12), new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.7 }));
    hood.position.y = 0.22;
    headGroup.add(hood);
    for (const sx of [-1, 1]) {
      const gEye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      gEye.position.set(sx * 0.075, 0.23, 0.205);
      headGroup.add(gEye);
    }
  } else if (m.penteado && ['cabelo_moicano_neon','cabelo_rosa_longo','cabelo_cacheado_black','cabelo_azul_degrade','cabelo_loiro_ondulado','cabelo_roxo_chanel','cabelo_raro_onda_marinha','cabelo_mistico_prata_lunar','cabelo_lendario_chama_dourada','cabelo_saco_tranca_flores','cabelo_furacao_vento_espetado','cabelo_vip2_galaxia_dourada'].includes(m.penteado)) {
    // Penteado comprado troca o cabelo do personagem (design aprovado 15/12)
    const pent = m.penteado;
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
    const cap = (color, r = 0.224, h = 0.58) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI * h), mat(color));
      c.position.y = 0.26; c.rotation.x = -0.38; headGroup.add(c); return c;
    };
    if (pent === 'cabelo_moicano_neon') {
      cap(0x1f2937, 0.218, 0.5);
      const neonMat = mat(0x0ea5e9, { emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.3 });
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38 - Math.abs(i - 2.5) * 0.04, 6), neonMat);
        spike.position.set(0, 0.56 - Math.abs(i - 2.5) * 0.02, 0.14 - i * 0.055);
        spike.rotation.x = -0.18 + i * 0.06;
        spike.scale.x = 1.05;
        headGroup.add(spike);
      }
    } else if (pent === 'cabelo_rosa_longo') {
      cap(0xf9a8d4);
      const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.52, 14), mat(0xf9a8d4));
      longHair.position.set(0, 0.02, -0.13);
      headGroup.add(longHair);
      swayParts.push({ mesh: longHair, baseX: 0, phase: 0.5 });
      for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.4, 8), mat(0xfbcfe8));
        side.position.set(sx * 0.19, 0.05, 0.05);
        headGroup.add(side);
      }
      const bowMat = mat(0xec4899, { emissive: 0xdb2777, emissiveIntensity: 0.35 });
      for (const sx of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), bowMat);
        loop.position.set(0.16 + sx * 0.045, 0.36, 0.13);
        loop.scale.set(1.3, 0.75, 0.6);
        loop.rotation.z = sx * 0.5;
        headGroup.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), bowMat);
      knot.position.set(0.16, 0.36, 0.15);
      headGroup.add(knot);
    } else if (pent === 'cabelo_cacheado_black') {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), mat(0x18181b, { roughness: 0.95 }));
      afro.position.y = 0.37;
      afro.scale.set(1, 0.92, 1);
      headGroup.add(afro);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), afro.material);
        curl.position.set(Math.cos(a) * 0.23, 0.36 + Math.sin(i * 2.7) * 0.1, Math.sin(a) * 0.23);
        headGroup.add(curl);
      }
    } else if (pent === 'cabelo_azul_degrade') {
      cap(0x1e3a8a);
      const cols = [0x1d4ed8, 0x2563eb, 0x0ea5e9, 0x38bdf8, 0x7dd3fc];
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24 - Math.abs(i) * 0.03, 6), mat(cols[i + 2], { emissive: cols[i + 2], emissiveIntensity: 0.25 }));
        spike.position.set(i * 0.065, 0.48 - Math.abs(i) * 0.02, 0.02);
        spike.rotation.z = -i * 0.28;
        spike.rotation.x = -0.15;
        headGroup.add(spike);
      }
    } else if (pent === 'cabelo_loiro_ondulado') {
      cap(0xfde68a);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.36, 14), mat(0xfcd34d));
      back.position.set(0, 0.08, -0.09);
      headGroup.add(back);
      swayParts.push({ mesh: back, baseX: 0, phase: 0.35 });
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const wave = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat(i % 2 ? 0xfde68a : 0xfcd34d));
          wave.position.set(sx * 0.2, 0.2 - i * 0.11, 0.03 + (i % 2) * 0.03);
          headGroup.add(wave);
        }
      }
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
      pin.position.set(0.17, 0.34, 0.14);
      pin.scale.set(1, 1.3, 0.5);
      headGroup.add(pin);
    } else if (pent === 'cabelo_roxo_chanel') {
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.24, 0.34, 16), mat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 0.3 }));
      bob.position.set(0, 0.2, -0.1);
      headGroup.add(bob);
      cap(0xa855f7, 0.226, 0.55);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfde68a : 0xe9d5ff }));
        spark.position.set(Math.cos(a) * 0.235, 0.16 + (i % 3) * 0.09, Math.sin(a) * 0.235 - 0.04);
        headGroup.add(spark);
      }
    } else {
      // Penteados novos dos baús (Patch 52): cabelo colorido com brilho, cada um na sua cor
      const PENT_COL = { cabelo_raro_onda_marinha:0x0ea5e9,cabelo_mistico_prata_lunar:0xe2e8f0,cabelo_lendario_chama_dourada:0xf59e0b,cabelo_saco_tranca_flores:0x92400e,cabelo_furacao_vento_espetado:0x38bdf8,cabelo_vip2_galaxia_dourada:0xf59e0b };
      const col = PENT_COL[pent] || 0xf472b6;
      cap(col);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.38, 14), mat(col, { emissive: col, emissiveIntensity: 0.22 }));
      back.position.set(0, 0.06, -0.1);
      headGroup.add(back);
      swayParts.push({ mesh: back, baseX: 0, phase: 0.4 });
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22 - Math.abs(i) * 0.025, 6), mat(col, { emissive: col, emissiveIntensity: 0.35 }));
        spike.position.set(i * 0.07, 0.5 - Math.abs(i) * 0.02, 0.0);
        spike.rotation.z = -i * 0.3;
        headGroup.add(spike);
      }
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
      pin.position.set(0.18, 0.34, 0.14);
      headGroup.add(pin);
    }
  } else {
    // Character-specific 3D hairstyles & signature head traits!
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.222, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairTop.position.y = 0.24;
    hairTop.rotation.x = -0.15;
    headGroup.add(hairTop);

    if (charId === 'piloto') {
      const goggleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 14), secMat);
      goggleBand.position.y = 0.35;
      headGroup.add(goggleBand);
      for (const sx of [-0.07, 0.07]) {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), accentMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(sx, 0.36, 0.2);
        headGroup.add(lens);
      }
    } else if (charId === 'explorador_m') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.228, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), accentMat);
      cap.position.y = 0.25;
      const brimBack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7), secMat);
      brimBack.position.set(0, 0.32, -0.16);
      headGroup.add(cap, brimBack);
    } else if (charId === 'cyber') {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), hairMat);
        spike.position.set(i * 0.055, 0.44 - Math.abs(i) * 0.02, 0.03);
        spike.rotation.z = -i * 0.22;
        spike.rotation.x = 0.2;
        headGroup.add(spike);
      }
      const monocle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.04), accentMat);
      monocle.position.set(0.075, 0.23, 0.21);
      headGroup.add(monocle);
    } else if (charId === 'principe') {
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.018, 8, 20), goldMat);
      circlet.rotation.x = Math.PI / 2;
      circlet.position.y = 0.36;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }));
      gem.position.set(0, 0.37, 0.22);
      headGroup.add(circlet, gem);
    } else if (charId === 'eclipse_m') {
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.35;
        const lock = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.17, 6), i % 2 === 0 ? hairMat : accentMat);
        lock.position.set(Math.sin(a) * 0.13, 0.43, -0.02);
        lock.rotation.z = -a * 0.7;
        headGroup.add(lock);
      }
    } else if (charId === 'samurai_m') {
      const bun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 10), hairMat);
      bun.position.set(0, 0.46, -0.07);
      bun.rotation.x = -0.35;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.224, 0.224, 0.045, 16), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
      band.position.y = 0.34;
      headGroup.add(bun, band);
    } else if (charId === 'lobo_m') {
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 5), hairMat);
        ear.position.set(sx * 0.13, 0.44, 0.01);
        ear.rotation.z = sx * -0.26;
        headGroup.add(ear);
      }
    } else if (charId === 'explorador_neve') {
      const beanieMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.9 });
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.228, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), beanieMat);
      beanie.position.y = 0.25;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 }));
      pom.position.y = 0.48;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.03, 8, 20), accentMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.3;
      headGroup.add(beanie, pom, band);
      for (const sx of [-1, 1]) {
        const muff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.028, 8, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 }));
        muff.rotation.y = Math.PI / 2;
        muff.position.set(sx * 0.25, 0.2, 0);
        headGroup.add(muff);
      }
    } else if (charId === 'santa_streetwear') {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.36, 12), hatMat);
      hat.position.set(0.07, 0.46, -0.03);
      hat.rotation.z = -0.4;
      const hatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.045, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
      hatTrim.rotation.x = Math.PI / 2;
      hatTrim.position.y = 0.3;
      const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
      hatPom.position.set(0.2, 0.3, -0.02);
      headGroup.add(hat, hatTrim, hatPom);
      const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.15, metalness: 0.4 });
      for (const sx of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.03), shadesMat);
        lens.position.set(sx * 0.075, 0.235, 0.215);
        headGroup.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.02), shadesMat);
      bridge.position.set(0, 0.24, 0.215);
      headGroup.add(bridge);
    } else if (charId === 'elf_inventor') {
      const capMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      cap.position.y = 0.25;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 }));
      pom.position.y = 0.47;
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 18), goldMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.33;
      headGroup.add(cap, pom, brim);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), skinMat);
        ear.position.set(sx * 0.23, 0.2, 0);
        ear.rotation.z = sx * -1.15;
        headGroup.add(ear);
      }
      const goggleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 14), goldMat);
      goggleBand.position.y = 0.34;
      headGroup.add(goggleBand);
      for (const sx of [-0.07, 0.07]) {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), accentMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(sx, 0.35, 0.2);
        headGroup.add(lens);
      }
    } else if (charId === 'estrela') {
      const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 10), hairMat);
      hairBack.position.set(0, 0.11, -0.08);
      const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 6, 18, Math.PI), goldMat);
      tiara.position.set(0, 0.37, 0.04);
      const starGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
      starGem.position.set(0, 0.46, 0.12);
      headGroup.add(hairBack, tiara, starGem);
      swayParts.push({ mesh: hairBack, baseX: 0, phase: 0.3 });
    } else if (charId === 'luna_f') {
      for (const sx of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8), hairMat);
        tail.position.set(sx * 0.23, 0.18, -0.05);
        tail.rotation.z = sx * 0.32;
        const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), accentMat);
        bow.position.set(sx * 0.2, 0.34, -0.02);
        headGroup.add(tail, bow);
      }
    } else if (charId === 'valquiria') {
      for (const sx of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
        bun.position.set(sx * 0.17, 0.43, -0.02);
        const wingPin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), accentMat);
        wingPin.position.set(sx * 0.22, 0.39, 0.05);
        wingPin.rotation.z = sx * 0.45;
        headGroup.add(bun, wingPin);
      }
    } else if (charId === 'aurora') {
      const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.46, 12), hairMat);
      longHair.position.set(0, 0.06, -0.09);
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), accentMat);
      pin.position.set(-0.14, 0.35, 0.13);
      headGroup.add(longHair, pin);
      swayParts.push({ mesh: longHair, baseX: 0, phase: 0.5 });
    } else if (charId === 'dama_eclipse') {
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.225, 0.24, 12), hairMat);
      bob.position.set(0, 0.16, -0.05);
      const streak = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), accentMat);
      streak.position.set(0.17, 0.18, 0.12);
      headGroup.add(bob, streak);
    } else if (charId === 'kitsune_f') {
      const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.38, 10), hairMat);
      hairBack.position.set(0, 0.09, -0.09);
      headGroup.add(hairBack);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.16, 6), hairMat);
        ear.position.set(sx * 0.13, 0.45, 0.01);
        ear.rotation.z = sx * -0.24;
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 5), accentMat);
        inner.position.set(sx * 0.13, 0.44, 0.035);
        inner.rotation.z = sx * -0.24;
        headGroup.add(ear, inner);
      }
      swayParts.push({ mesh: hairBack, baseX: 0, phase: 0.4 });
    } else if (charId === 'imperatriz_f') {
      const pony = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 10), hairMat);
      pony.position.set(0, 0.26, -0.22);
      pony.rotation.x = 0.42;
      const diadem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.06, 8), goldMat);
      diadem.position.set(0, 0.43, 0.04);
      headGroup.add(pony, diadem);
      swayParts.push({ mesh: pony, baseX: 0.42, phase: 0.25 });
    } else if (isFem) {
      const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 10), hairMat);
      hairBack.position.set(0, 0.11, -0.08);
      headGroup.add(hairBack);
    }
  }

  // Accessories (head accessories in headGroup, torso/back accessories in upperBody!)
  const acc = m.acc || null;
  const butterflies = [];
  if (acc === 'asas_anjo' || acc === 'asas_dragao') {
    const dragao = acc === 'asas_dragao';
    const wingMat = new THREE.MeshStandardMaterial({
      color: dragao ? 0x7c3aed : 0xf8fafc,
      emissive: dragao ? 0x4c1d95 : 0xfde68a, emissiveIntensity: dragao ? 0.55 : 0.45,
      roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.96,
    });
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.08, 0.42, -0.16);
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.145 - i * 0.02, 0.55 - i * 0.07, 8), wingMat);
        feather.position.set(sx * (0.22 + i * 0.04), 0.16 - i * 0.12, -0.02 - i * 0.015);
        feather.rotation.z = sx * (0.85 + i * 0.3);
        feather.scale.z = 0.45;
        pivot.add(feather);
      }
      if (dragao) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), goldMat);
        claw.position.set(sx * 0.42, 0.34, -0.03);
        claw.rotation.z = sx * -0.6;
        pivot.add(claw);
      }
      upperBody.add(pivot);
      swayParts.push({ mesh: pivot, baseX: 0, phase: sx, swayY: true });
    }
  } else if (acc === 'oculos_neon') {
    const cols = [0x22d3ee, 0xec4899];
    [-1, 1].forEach((sx, i) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 20),
        new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 1.3, roughness: 0.2 }));
      rim.position.set(sx * 0.08, 0.235, 0.215);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 18),
        new THREE.MeshStandardMaterial({ color: cols[i], transparent: true, opacity: 0.35, emissive: cols[i], emissiveIntensity: 0.5, side: THREE.DoubleSide }));
      lens.position.set(sx * 0.08, 0.235, 0.212);
      headGroup.add(rim, lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.8 }));
    bridge.position.set(0, 0.25, 0.215);
    headGroup.add(bridge);
  } else if (acc === 'chapeu_bruxo') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.03, 20), hatMat);
    brim.position.y = 0.38;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.46, 16), hatMat);
    cone.position.set(0.03, 0.6, -0.02);
    cone.rotation.z = -0.14;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.06, 16), goldMat);
    band.position.y = 0.42;
    headGroup.add(brim, cone, band);
    for (const [x, y, z] of [[-0.08, 0.55, 0.13], [0.09, 0.66, 0.08], [0, 0.46, 0.19], [-0.13, 0.44, 0.1]]) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMat);
      star.position.set(x, y, z);
      star.scale.set(1, 1.35, 0.5);
      headGroup.add(star);
    }
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.016, 6, 14, Math.PI * 1.4), goldMat);
    moon.position.set(0.14, 0.52, 0.12);
    moon.rotation.z = 0.8;
    headGroup.add(moon);
  } else if (acc === 'fone_gamer_rgb') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.026, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 }));
    band.position.y = 0.24;
    headGroup.add(band);
    const rgb = [0xec4899, 0x22d3ee, 0xa3e635, 0xfacc15, 0xa855f7];
    for (let i = 0; i < 5; i++) {
      const a = (i / 4) * Math.PI;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8),
        new THREE.MeshBasicMaterial({ color: rgb[i] }));
      dot.position.set(Math.cos(a) * 0.235, 0.24 + Math.sin(a) * 0.235, 0);
      headGroup.add(dot);
    }
    [-1, 1].forEach((sx, i) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 14),
        new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: rgb[i * 3], emissiveIntensity: 0.85, roughness: 0.35 }));
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.235, 0.22, 0);
      headGroup.add(cup);
    });
    const micArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 6),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5 }));
    micArm.position.set(0.2, 0.13, 0.09);
    micArm.rotation.z = 0.9;
    micArm.rotation.x = -0.5;
    const mic = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    mic.position.set(0.13, 0.1, 0.15);
    headGroup.add(micArm, mic);
  } else if (acc === 'mochila_foguete_laranja') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.3 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.7 });
    for (const sx of [-1, 1]) {
      const rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.3, 12), silver);
      rocket.position.set(sx * 0.15, 0.3, -0.22);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 12), bodyMat);
      tip.position.set(sx * 0.15, 0.51, -0.22);
      const win = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }));
      win.position.set(sx * 0.15, 0.36, -0.29);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 10),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.92 }));
      flame.rotation.x = Math.PI;
      flame.position.set(sx * 0.15, 0.07, -0.22);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.09), bodyMat);
      fin.position.set(sx * 0.22, 0.18, -0.22);
      upperBody.add(rocket, tip, win, flame, fin);
    }
    const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.05), bodyMat);
    strapB.position.set(0, 0.3, -0.17);
    upperBody.add(strapB);
  } else if (acc === 'oculos_cyber') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.065, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.15 }),
    );
    visor.position.set(0, 0.23, 0.2);
    headGroup.add(visor);
  } else if (acc === 'fones_pulsar') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 8, 18, Math.PI), secMat);
    band.position.y = 0.24;
    headGroup.add(band);
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.8 }));
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.23, 0.22, 0);
      headGroup.add(cup);
    }
  } else if (acc === 'cartola_estelar') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 16), secMat);
    brim.position.y = 0.42;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.22, 16), secMat);
    top.position.y = 0.54;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.045, 16), goldMat);
    ribbon.position.y = 0.46;
    headGroup.add(brim, top, ribbon);
  } else if (acc === 'orelhas_gatinho') {
    const catMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.5 });
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), catMat);
      ear.position.set(sx * 0.12, 0.45, 0.02);
      ear.rotation.z = sx * -0.22;
      headGroup.add(ear);
    }
  } else if (acc === 'coroa_real') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.075, 12), goldMat);
    base.position.y = 0.45;
    headGroup.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), goldMat);
      tip.position.set(Math.cos(a) * 0.145, 0.51, Math.sin(a) * 0.145);
      headGroup.add(tip);
    }
  } else if (acc === 'mascara_oni') {
    const oniMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, emissive: 0x9f1239, emissiveIntensity: 0.5, roughness: 0.35 });
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.06), oniMat);
    mask.position.set(0, 0.17, 0.2);
    headGroup.add(mask);
    for (const sx of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), goldMat);
      tusk.position.set(sx * 0.085, 0.19, 0.23);
      headGroup.add(tusk);
    }
  } else if (acc === 'capa_heroi') {
    const capeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, side: THREE.DoubleSide });
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.025), capeMat);
    cape.position.set(0, 0.16, -0.2);
    cape.rotation.x = 0.16;
    upperBody.add(cape);
    swayParts.push({ mesh: cape, baseX: 0.16, phase: 0.1 });
  } else if (acc === 'mochila_foguete') {
    for (const sx of [-0.09, 0.09]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), secMat);
      tank.position.set(sx, 0.28, -0.21);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      flame.rotation.x = Math.PI;
      flame.position.set(sx, 0.05, -0.21);
      upperBody.add(tank, flame);
    }
  } else if (acc === 'asas_luz') {
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.65, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.02), wingMat);
      wing.position.set(sx * 0.34, 0.36, -0.18);
      wing.rotation.y = sx * -0.38;
      wing.rotation.z = sx * 0.25;
      upperBody.add(wing);
    }
  } else if (acc === 'aura_borboletas') {
    const bMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      const bf = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.07), bMat);
      const baseY = 0.82 + (i % 3) * 0.16;
      bf.position.set(Math.cos(a) * 0.44, baseY, Math.sin(a) * 0.44);
      root.add(bf);
      butterflies.push({ mesh: bf, phase: a, baseY });
    }
  } else if (acc === 'chapeu_noel' || acc === 'colecao_patch_gorro_natal') {
    const estelar = acc === 'colecao_patch_gorro_natal';
    const red = new THREE.MeshStandardMaterial({ color: estelar ? 0x1d4ed8 : 0xdc2626, roughness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.232, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), red);
    dome.position.y = 0.25;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.04, 8, 24), white);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.32;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 14), red);
    cone.position.set(0.05, 0.55, -0.02);
    cone.rotation.z = -0.4;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), estelar ? goldMat : white);
    pom.position.set(0.11, 0.69, -0.02);
    headGroup.add(dome, trim, cone, pom);
    if (estelar) {
      for (const [x, y, z] of [[-0.07, 0.5, 0.1], [0.07, 0.55, 0.09], [0, 0.43, 0.2]]) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), goldMat);
        star.position.set(x, y, z);
        headGroup.add(star);
      }
    }
  } else if (acc === 'chifres_rena') {
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    for (const sx of [-1, 1]) {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.24, 8), antlerMat);
      main.position.set(sx * 0.15, 0.49, 0);
      main.rotation.z = sx * -0.4;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.12, 8), antlerMat);
      branch.position.set(sx * 0.21, 0.53, 0);
      branch.rotation.z = sx * -1.2;
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldMat);
      bell.position.set(sx * 0.265, 0.52, 0);
      headGroup.add(main, branch, bell);
    }
  } else if (acc === 'fones_floco') {
    const ice = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.6, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.022, 8, 18, Math.PI), ice);
    band.position.y = 0.24;
    headGroup.add(band);
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 6), secMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.235, 0.22, 0);
      headGroup.add(cup);
      for (let i = 0; i < 3; i++) {
        const ray = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.15, 0.015), ice);
        ray.position.set(sx * 0.268, 0.22, 0);
        ray.rotation.x = (i * Math.PI) / 3;
        headGroup.add(ray);
      }
    }
  } else if (acc === 'mochila_estelar') {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x4338ca, roughness: 0.6 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.16), bagMat);
    bag.position.set(0, 0.25, -0.27);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.05), secMat);
    pocket.position.set(0, 0.17, -0.37);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
    star.position.set(0, 0.32, -0.36);
    upperBody.add(bag, pocket, star);
    for (const sx of [-0.1, 0.1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.025), bagMat);
      strap.position.set(sx, 0.28, 0.2);
      upperBody.add(strap);
    }
  } else if (['presente_natal', 'biscoito_natal', 'chocolate_quente', 'meia_natal', 'bengala_doce', 'treno_presentes'].includes(acc)) {
    const paint = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
    const red = paint(0xdc2626), white = paint(0xf8fafc), green = paint(0x15803d), brown = paint(0xb45309), dark = paint(0x4a2511);
    const item = new THREE.Group();
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const p = new THREE.Mesh(geo, m);
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, rz);
      item.add(p);
    };
    const gift = (size, x, y, z, m) => {
      add(new THREE.BoxGeometry(size, size, size), m, x, y, z);
      add(new THREE.BoxGeometry(size * 1.04, size * 1.04, size * 0.2), goldMat, x, y, z);
      add(new THREE.BoxGeometry(size * 0.2, size * 1.04, size * 1.04), goldMat, x, y, z);
      add(new THREE.SphereGeometry(size * 0.16, 8, 6), goldMat, x, y + size * 0.6, z);
    };
    if (acc === 'presente_natal') {
      gift(0.16, 0, -0.03, 0.08, red);
    } else if (acc === 'biscoito_natal') {
      // boneco de gengibre
      add(new THREE.SphereGeometry(0.045, 10, 8), brown, 0, 0.11, 0.07);
      add(new THREE.BoxGeometry(0.075, 0.09, 0.03), brown, 0, 0.035, 0.07);
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(0.07, 0.03, 0.03), brown, sx * 0.06, 0.05, 0.07, 0, 0, sx * 0.3);
        add(new THREE.BoxGeometry(0.032, 0.07, 0.03), brown, sx * 0.028, -0.035, 0.07, 0, 0, sx * 0.25);
        add(new THREE.SphereGeometry(0.008, 6, 6), white, sx * 0.017, 0.12, 0.114);
      }
      for (const y of [0.055, 0.02]) add(new THREE.SphereGeometry(0.01, 6, 6), red, 0, y, 0.09);
    } else if (acc === 'chocolate_quente') {
      add(new THREE.CylinderGeometry(0.065, 0.055, 0.12, 16), red, 0, 0.02, 0.08);
      add(new THREE.CylinderGeometry(0.057, 0.057, 0.008, 16), dark, 0, 0.082, 0.08);
      add(new THREE.TorusGeometry(0.035, 0.011, 8, 14), red, 0.07, 0.02, 0.08);
      for (const x of [-0.022, 0.024]) add(new THREE.BoxGeometry(0.026, 0.022, 0.026), white, x, 0.095, 0.08, 0, 0.5, 0);
    } else if (acc === 'meia_natal') {
      add(new THREE.CylinderGeometry(0.06, 0.055, 0.17, 12), red, 0, -0.08, 0.05);
      add(new THREE.CapsuleGeometry(0.052, 0.07, 6, 10), red, 0, -0.17, 0.1, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), white, 0, 0.01, 0.05);
      add(new THREE.SphereGeometry(0.03, 8, 8), green, -0.02, 0.05, 0.05);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), white, 0.025, 0.07, 0.05, 0, 0, -0.2);
    } else if (acc === 'bengala_doce') {
      // gancho na mão e haste para baixo, com listras
      for (let i = 0; i < 8; i++) add(new THREE.CylinderGeometry(0.022, 0.022, 0.048, 10), i % 2 ? white : red, 0, -0.024 - i * 0.048, 0.06);
      add(new THREE.TorusGeometry(0.055, 0.022, 8, 16, Math.PI), red, 0, 0, 0.115, 0, Math.PI / 2, 0);
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 10), white, 0, -0.025, 0.17);
    }
    if (acc === 'treno_presentes') {
      add(new THREE.BoxGeometry(0.34, 0.05, 0.5), red, 0, 0.12, 0);
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(0.03, 0.13, 0.5), red, sx * 0.17, 0.19, 0);
        add(new THREE.BoxGeometry(0.03, 0.025, 0.56), goldMat, sx * 0.14, 0.02, 0.02);
        add(new THREE.TorusGeometry(0.055, 0.013, 8, 14, Math.PI), goldMat, sx * 0.14, 0.075, 0.3, 0, -Math.PI / 2, -Math.PI / 2);
        for (const z of [-0.16, 0.16]) add(new THREE.BoxGeometry(0.025, 0.09, 0.025), goldMat, sx * 0.14, 0.065, z);
      }
      gift(0.17, -0.04, 0.23, -0.12, green);
      gift(0.13, 0.05, 0.21, 0.08, paint(0x2563eb));
      gift(0.09, -0.03, 0.19, 0.19, paint(0xa855f7));
      item.position.set(-0.66, 0, 0.08);
      root.add(item); // no chão, do lado oposto ao pet
    } else {
      item.position.set(0, -0.14, 0); // na mão direita do personagem
      elbows[1].add(item);
    }
  } else if (acc === 'manoplas') {
    const wool = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.95 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 });
    elbows.forEach((elbow, i) => {
      const sx = i === 0 ? -1 : 1;
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(armRadius * 1.5, 12, 10), wool);
      mitt.position.y = -0.15;
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(armRadius * 0.65, 8, 8), wool);
      thumb.position.set(-sx * armRadius * 1.1, -0.13, 0.04);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(armRadius, 0.022, 8, 14), cuffMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.095;
      elbow.add(mitt, thumb, cuff);
    });
  } else if (acc === 'oculos_festivos') {
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.4, transparent: true, opacity: 0.6 });
    for (const sx of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 8, 18), goldMat);
      rim.position.set(sx * 0.077, 0.23, 0.228);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 18), lensMat);
      lens.position.set(sx * 0.077, 0.23, 0.226);
      headGroup.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.012), goldMat);
    bridge.position.set(0, 0.24, 0.23);
    headGroup.add(bridge);
  } else if (acc === 'colecao_patch_coroa_neve') {
    const ice = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.7, roughness: 0.2 });
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 24), ice);
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.43;
    headGroup.add(base);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const h = i % 2 ? 0.08 : 0.14;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, h, 4), ice);
      tip.position.set(Math.sin(a) * 0.18, 0.43 + h / 2, Math.cos(a) * 0.18);
      const flake = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), ice);
      flake.position.set(Math.sin(a) * 0.18, 0.46 + h, Math.cos(a) * 0.18);
      headGroup.add(tip, flake);
    }
  } else if (acc === 'colecao_patch_estrela_chat') {
    // Balão de chat com estrela, flutuando ao lado da cabeça.
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.3 });
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), white);
    balloon.scale.set(1.15, 0.9, 0.35);
    balloon.position.set(0.36, 0.48, 0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), white);
    tail.position.set(0.28, 0.37, 0);
    tail.rotation.z = Math.PI + 0.7;
    headGroup.add(balloon, tail);
    for (const z of [0.055, -0.055]) {
      const star = buildSupStar().userData.supStar;
      star.scale.setScalar(0.5);
      star.position.set(0.36, 0.48, z);
      headGroup.add(star);
    }
  } else if (acc === 'colecao_patch_laco_presente') {
    const bow = new THREE.Group();
    bow.position.set(0.07, 0.45, 0.07);
    bow.rotation.z = -0.25;
    for (const sx of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.028, 8, 18), goldMat);
      loop.scale.set(1.2, 0.8, 1);
      loop.position.x = sx * 0.09;
      loop.rotation.z = sx * 0.3;
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.02), goldMat);
      ribbon.position.set(sx * 0.05, -0.05, 0.05);
      ribbon.rotation.z = sx * 0.6;
      bow.add(loop, ribbon);
    }
    bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), goldMat));
    headGroup.add(bow);
  } else if (acc === 'bone_estelar') {
    // Boné Estelar (Baú Raro): boné azul-marinho com estrela dourada na frente.
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.6 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), capMat);
    dome.position.y = 0.26;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.16), capMat);
    brim.position.set(0, 0.3, 0.28);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat);
    star.position.set(0, 0.42, 0.2);
    headGroup.add(dome, brim, star);
  } else if (acc === 'pingente_lua') {
    // Pingente de Lua (Baú Raro): lua crescente dourada no peito.
    const moonMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.7, roughness: 0.3 });
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, 0.012), goldMat);
    cord.position.set(0, 0.4, 0.2);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 16, Math.PI * 1.35), moonMat);
    crescent.position.set(0, 0.3, 0.21);
    const moonStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), moonMat);
    moonStar.position.set(0.07, 0.33, 0.21);
    upperBody.add(cord, crescent, moonStar);
  } else if (acc === 'mascara_raposa') {
    // Máscara de Raposa (Baú Místico): máscara laranja com orelhas pontudas.
    const foxMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
    const foxWhite = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.7 });
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.06), foxMat);
    mask.position.set(0, 0.17, 0.2);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.04), foxWhite);
    snout.position.set(0, 0.14, 0.23);
    headGroup.add(mask, snout);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), foxMat);
      ear.position.set(sx * 0.12, 0.46, 0);
      ear.rotation.z = sx * -0.2;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 4), foxWhite);
      inner.position.set(sx * 0.12, 0.45, 0.02);
      inner.rotation.z = sx * -0.2;
      headGroup.add(ear, inner);
    }
  } else if (acc === 'asas_morcego') {
    // Asas de Morcego (Baú Místico): asas escuras com brilho roxo.
    const batMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x7c3aed, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.02), batMat);
      wing.position.set(sx * 0.36, 0.34, -0.18);
      wing.rotation.y = sx * -0.38;
      wing.rotation.z = sx * 0.3;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), batMat);
      tip.position.set(sx * 0.58, 0.52, -0.18);
      tip.rotation.z = sx * -0.7;
      upperBody.add(wing, tip);
    }
  } else if (acc === 'coroa_cristal') {
    // Coroa de Cristal (Baú Lendário): coroa de gelo azul brilhante com cristais.
    const ice = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.8, roughness: 0.15 });
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), ice);
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.44;
    headGroup.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), ice);
      gem.position.set(Math.cos(a) * 0.15, 0.52, Math.sin(a) * 0.15);
      headGroup.add(gem);
    }
  } else if (acc === 'espada_costas') {
    // Espada nas Costas (Baú Lendário): espada presa na diagonal nas costas.
    const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.25 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 }));
    grip.position.set(0.14, 0.62, -0.22);
    grip.rotation.z = -0.7;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), goldMat);
    guard.position.set(0.07, 0.52, -0.22);
    guard.rotation.z = -0.7;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.55, 0.015), steel);
    blade.position.set(-0.1, 0.22, -0.22);
    blade.rotation.z = -0.7;
    const swordTip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), steel);
    swordTip.position.set(-0.27, -0.02, -0.22);
    swordTip.rotation.z = -0.7 + Math.PI;
    upperBody.add(grip, guard, blade, swordTip);
  } else if (acc === 'chapeu_palha') {
    // Chapéu de Palha (Saco de Árvore): chapéu amarelo de aba larga com faixa marrom.
    const straw = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.9 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 20), straw);
    brim.position.y = 0.42;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.13, 16), straw);
    top.position.y = 0.49;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.04, 16), bandMat);
    band.position.y = 0.44;
    headGroup.add(brim, top, band);
  } else if (acc === 'cesta_flores') {
    // Cesta de Flores (Saco de Árvore): cestinha com flores coloridas na mão direita.
    const basket = new THREE.Group();
    const wicker = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const bbody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.09, 12), wicker);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI), wicker);
    handle.position.y = 0.05;
    basket.add(bbody, handle);
    const petalColors = [0xf472b6, 0xfacc15, 0xfb7185, 0xa78bfa, 0xffffff];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshStandardMaterial({ color: petalColors[i], roughness: 0.6 }));
      flower.position.set(Math.cos(a) * 0.05, 0.07, Math.sin(a) * 0.05);
      basket.add(flower);
    }
    basket.position.set(0, -0.14, 0);
    elbows[1].add(basket);
  } else if (acc === 'cetro_vip_estrela_real') {
    // Cetro VIP Estrela Real (Baú VIP): cetro dourado na mão direita, com
    // estrela real brilhante, gema rubi e mini-coroa no topo.
    const scepter = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.62, 10), goldMat);
    shaft.position.y = 0.08;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), goldMat);
    pommel.position.y = -0.25;
    const starTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 1.15, roughness: 0.15, metalness: 0.7 }));
    starTop.scale.set(1, 1.45, 0.5);
    starTop.position.y = 0.48;
    const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 0.9, roughness: 0.15 }));
    ruby.position.set(0, 0.48, 0.045);
    scepter.add(shaft, pommel, starTop, ruby);
    for (let i = -1; i <= 1; i++) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 4), goldMat);
      tip.position.set(i * 0.045, 0.63, 0);
      scepter.add(tip);
    }
    scepter.position.set(0, -0.12, 0.03);
    scepter.rotation.z = -0.16;
    elbows[1].add(scepter);
  } else if (acc === 'asas_vip_fenix_dourada') {
    // Asas VIP Fênix Dourada (Baú VIP): penas em camadas laranja, rubi e ouro.
    const featherMats = [
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45, roughness: 0.45, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4, roughness: 0.5, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.4, side: THREE.DoubleSide }),
    ];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const len = 0.58 - i * 0.07;
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.085 - i * 0.008, len, 5), featherMats[i % 3]);
        feather.scale.z = 0.28;
        feather.position.set(sx * (0.22 + i * 0.075), 0.42 - i * 0.055, -0.19 - i * 0.008);
        feather.rotation.z = sx * (1.05 - i * 0.16);
        feather.rotation.y = sx * -0.28;
        upperBody.add(feather);
      }
      const shoulderGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), featherMats[2]);
      shoulderGem.position.set(sx * 0.14, 0.42, -0.17);
      upperBody.add(shoulderGem);
    }
  } else if (VIP_ACC_SPECS[acc]) {
    buildVipAccessory(acc, { headGroup, upperBody, elbows, root, goldMat, swayParts });
  } else if (acc === 'coroa_mestre_ranking') {
    // Coroa Mestre do Ranking (prêmio de 1.000 ⭐): coroa dourada alta com
    // pontas, joias brilhantes e uma estrela grande na frente.
    const crownGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.18, metalness: 0.9 });
    const crownGem = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfde68a, emissiveIntensity: 1.1, roughness: 0.15 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.165, 0.085, 16), crownGold);
    base.position.y = 0.455;
    headGroup.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 8, 28), crownGold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.5;
    headGroup.add(rim);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 4), crownGold);
      tip.position.set(Math.cos(a) * 0.155, 0.565, Math.sin(a) * 0.155);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), crownGem);
      gem.position.set(Math.cos(a) * 0.185, 0.46, Math.sin(a) * 0.185);
      headGroup.add(tip, gem);
    }
    const frontStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), crownGem);
    frontStar.scale.set(1, 1.35, 0.45);
    frontStar.position.set(0, 0.56, 0.19);
    headGroup.add(frontStar);
  }

  // VIP Crown (escondida quando um chapéu ou coroa já ocupa o topo da cabeça)
  const topoOcupado = ['coroa_real', 'cartola_estelar', 'chapeu_noel', 'colecao_patch_gorro_natal', 'colecao_patch_coroa_neve', 'colecao_patch_laco_presente', 'bone_estelar', 'chapeu_palha', 'coroa_cristal', 'coroa_mestre_ranking', 'coroa_imperial_dourada_vip', 'coroa_universo_vip', 'coroa_deuses_vip', 'capacete_nebulosa_vip', 'bone_rato_buraco', 'coroa_rato_rei', 'bone_bau_sol', 'chapeu_bau_cogumelo', 'coroa_vip_safira_real', 'capacete_vip_cometa', 'chapeu_bruxo'].includes(acc);
  if (m.vip && !topoOcupado && traje !== 'papai_noel' && traje !== 'mamae_noel') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 5), goldMat);
    crown.position.set(0, 0.49, 0);
    headGroup.add(crown);
  }

  // Aura Skin (stays grounded on root)
  const aura = m.aura ? buildAuraGroup(m.aura) : null;
  if (aura) root.add(aura.group);

  // Authority System Behind the Character (follows upperBody lean & height smoothly)
  const authority = !forGame ? buildAuthorityBackGroup(m) : null;
  if (authority) {
    authority.group.position.set(0, 0.48, -0.28);
    upperBody.add(authority.group);
  }

  root.userData.anim = {
    arms,
    elbows,
    legs,
    knees,
    head: headGroup,
    eyes,
    upperBody,
    rig,
    root,
    swayParts,
    butterflies,
    aura,
    authority,
    state: { walkBlend: 0, walkPhase: 0, emoteBlend: 0 },
  };

  // Pet 3D de carne e osso, em pé no chão, ao lado do personagem.
  if (m.pet) {
    try {
      const pet = buildPetMesh(m.pet);
      pet.position.set(0.72, 0, 0.12);
      // Os modelos de pet têm o focinho em +X; o personagem olha para +Z. Girar -90° deixa o pet de frente.
      pet.rotation.y = -Math.PI / 2;
      root.add(pet);
      root.userData.anim.pet = pet;
    } catch (e) { console.debug('Pet 3D fallback', e); }
  }
  return root;
}

const PLANET_THEMES = {
  chat: { bg: 0x090b24, floor: 0x1e293b, rim: 0x3b82f6, glow: 0x60a5fa },
  prison: { bg: 0x0f111a, floor: 0x27272a, rim: 0x64748b, glow: 0x94a3b8 },
  vip: { bg: 0x1a0e24, floor: 0x311042, rim: 0xfbbf24, glow: 0xfde047 },
  bowling: { bg: 0x1a1008, floor: 0x3b1f0e, rim: 0xf97316, glow: 0xfb923c },
  cannon: { bg: 0x1b0b0b, floor: 0x3f1d1d, rim: 0xef4444, glow: 0xf87171 },
  zombie: { bg: 0x08170e, floor: 0x143320, rim: 0x22c55e, glow: 0x4ade80 },
  fishing: { bg: 0x061529, floor: 0x0c3454, rim: 0x0ea5e9, glow: 0x38bdf8 },
  rato: { bg: 0x171126, floor: 0x365314, rim: 0xfacc15, glow: 0xfde68a },
  novato: { bg: 0x04061c, floor: 0x4a5670, rim: 0x22d3ee, glow: 0x38bdf8, rough: 0.32, metal: 0.55 },
  aurora: { bg: 0x02040f, floor: 0x0c3b47, rim: 0x2dd4bf, glow: 0x5eead4, rough: 0.2, metal: 0.4 },
};

// Estrela dourada de supervisor flutuando sobre a cabeça do personagem.
function buildSupStar() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.075 : 0.17;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geo.translate(0, 0, -0.025);
  const star = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.6 }));
  g.add(star);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(253,224,71,0.9)'); gr.addColorStop(1, 'rgba(253,224,71,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(0.6, 0.6, 1); g.add(glow);
  g.position.set(0, 1.92, 0);
  g.userData.supStar = star;
  return g;
}
function attachSup(mesh, m) {
  if (!m?.sup || !mesh) return;
  const st = buildSupStar();
  mesh.add(st);
  mesh.userData.supGroup = st;
}

export function mountPreview(container, initialMember) {
  const width = container.clientWidth || 320;
  const height = container.clientHeight || 185;
  const { renderer, envTex } = createRendererAndEnv(width, height);

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.background = new THREE.Color(0x0b0b24);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
  camera.position.set(0, 1.38, 2.95);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.target.set(0, 0.82, 0);
  controls.update();

  scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x0f172a, 0.95));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(2.5, 4, 3);
  scene.add(key);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.78, 0.12, 28),
    new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.55 }),
  );
  ped.position.y = -0.06;
  scene.add(ped);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.7, 32),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.005;
  scene.add(ring);

  let animMode = 'idle';
  const animBar = document.createElement('div');
  animBar.className = 'pv-animbar';
  const poses = [
    ['idle', '😌', 'Normal'],
    ['walk', '🚶', 'Andar'],
    ['wave', '👋', 'Acenar'],
    ['clap', '👏', 'Aplaudir'],
    ['dance', '💃', 'Dançar'],
    ['sit', '🪑', 'Sentar'],
    ['float', '🧘', 'Meditar'],
    ['sleep', '😴', 'Deitar'],
    ['bow', '🙇', 'Reverência'],
    ['spin', '🌀', 'Girar'],
    ['cheer', '🎉', 'Comemorar'],
    ['holdhands', '🤝', 'Mãos dadas'],
    ['kiss', '💋', 'Beijar'],
  ];
  animBar.innerHTML = poses.map(([id, ic, lbl]) => `<button type="button" class="pv-pose${id === 'idle' ? ' on' : ''}" data-pose="${id}" title="${lbl}">${ic}</button>`).join('');
  const stopEvt = (ev) => ev.stopPropagation();
  animBar.addEventListener('pointerdown', stopEvt);
  animBar.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const btn = ev.target.closest('[data-pose]');
    if (!btn) return;
    animMode = btn.dataset.pose || 'idle';
    animBar.querySelectorAll('.pv-pose').forEach((b) => b.classList.toggle('on', b === btn));
  });
  container.appendChild(animBar);

  let mesh = null;
  function frameProfileCharacter() {
    if (!mesh) return;
    const w = Math.max(1, container.clientWidth || width);
    const h = Math.max(1, container.clientHeight || height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Enquadra pela altura e largura. Em telas estreitas, calcular só pela
    // altura aproxima demais a câmera e corta o avatar nas laterais.
    mesh.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(mesh);
    if (!bounds.isEmpty()) {
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const hfov = 2 * Math.atan(Math.tan(vfov * 0.5) * Math.max(0.2, camera.aspect));
      const fitHeight = (Math.max(0.8, size.y) * 0.5) / Math.tan(vfov * 0.5);
      const fitWidth = (Math.max(0.65, size.x) * 0.5) / Math.tan(hfov * 0.5);
      const distance = Math.max(2.8, fitHeight, fitWidth) * 1.22;
      controls.target.set(center.x, center.y, center.z);
      camera.position.set(center.x, center.y, center.z + distance);
      camera.near = 0.05;
      camera.far = Math.max(60, distance * 10);
      camera.updateProjectionMatrix();
      camera.lookAt(center);
      controls.update();
    }
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  }
  function applyMember(member) {
    if (mesh) {
      scene.remove(mesh);
      disposeObjectTree(mesh);
    }
    mesh = buildCharacterMesh(member, false);
    scene.add(mesh);
  }
  applyMember(initialMember || { name: 'Você', g: 'm', cargo: 0 });
  // Enquadra o personagem assim que ele é criado; sem isso a câmera pode
  // permanecer apontada para a posição padrão e o avatar parecer invisível.
  frameProfileCharacter();

  const ro = new ResizeObserver(() => {
    const w = Math.max(1, container.clientWidth || 320);
    const h = Math.max(1, container.clientHeight || 185);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    frameProfileCharacter();
  });
  ro.observe(container);

  const stopLoop = setupLoop(renderer, (dt, elapsed) => {
    controls.update();
    if (mesh) {
      mesh.rotation.y += dt * 0.55;
      animateCharacter(mesh.userData.anim, dt, elapsed, animMode === 'walk', 0, animMode === 'walk' ? 'idle' : animMode);
    }
    renderer.render(scene, camera);
  });

  return {
    update(member) {
      applyMember(member);
      frameProfileCharacter();
    },
    setAnim(mode) {
      animMode = mode || 'idle';
      animBar.querySelectorAll('.pv-pose').forEach((b) => b.classList.toggle('on', b.dataset.pose === animMode));
    },

    dispose() {
      stopLoop();
      ro.disconnect();
      controls.dispose();
      if (mesh) disposeObjectTree(mesh);
      disposeObjectTree(ped);
      ring.geometry.dispose();
      ring.material.dispose();
      disposeRenderer(renderer, envTex);
      container.innerHTML = '';
    },
  };
}

export function mountStage(container, { planetType = 'chat', planetName = '', members = [], myName = '', myCargo = 0, onSelectMember, onMove, sceneKey = 'auto', decor = [], isPlacing = null, onFloorTap = null, onTreeTap = null }) {
  const WALK_R = 4.4; // raio andável do palco (o chão visível vai até 4.6)
  const width = container.clientWidth || 480;
  const height = container.clientHeight || 235;
  const { renderer, envTex } = createRendererAndEnv(width, height);

  container.innerHTML = '';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const ov = document.createElement('div');
  ov.className = 'stage3d-ov';
  container.appendChild(ov);

  const hint = document.createElement('div');
  hint.className = 'stage-hint';
  hint.textContent = '🕹️ Mova • Toque no avatar';
  container.appendChild(hint);

  // Virtual joystick
  const joy = document.createElement('div');
  joy.className = 'stage-joy';
  const knob = document.createElement('div');
  knob.className = 'stage-joy-knob';
  joy.appendChild(knob);
  container.appendChild(joy); // Analógico de volta (a pedido do Gilberto): testa se não trava.

  const scene = new THREE.Scene();
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 80);
  camera.position.set(0, 3.15, 4.1); // mais perto do personagem

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = false; // sem zoom: a visão fica na distância inicial, sem aproximar nem afastar
  controls.minDistance = 3.2;
  controls.maxDistance = 10.5;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI / 2 - 0.12;
  controls.target.set(0, 0.7, 0);
  controls.update();

  spatialAudio.attachToCamera(camera);
  const ambience = spatialAudio.createStageAmbience(scene, planetType);

  scene.add(new THREE.HemisphereLight(0xe0e7ff, 0x0f172a, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.85);
  key.position.set(4, 8, 5);
  key.castShadow = !isSoftwareGl;
  scene.add(key);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.18 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.24, 40), floorMat);
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  scene.add(floor);

  const rimMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide });
  const rim = new THREE.Mesh(new THREE.RingGeometry(3.85, 4.02, 40), rimMat);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.01;
  scene.add(rim);

  // ---------- Decoração do planeta (árvores, bolas e carros) ----------
  const decorGroup = new THREE.Group(); decorGroup.name = 'decor';
  scene.add(decorGroup);
  const decorItems = new Map(); // id -> { kind, obj }
  function makeDecorMesh(kind) {
    const g = new THREE.Group();
    const mat = (c, r = .5, m = .2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const part = (geo, m, pos, rot) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(...pos); if (rot) mesh.rotation.set(...rot); g.add(mesh); return mesh; };
    if (kind === 'arvore') {
      part(new THREE.CylinderGeometry(.08, .11, .55, 8), mat(0x7c4a21, .9, 0), [0, .275, 0]);
      part(new THREE.ConeGeometry(.42, .9, 10), mat(0x22c55e, .6, 0), [0, .95, 0]);
    } else if (kind === 'bola') {
      part(new THREE.SphereGeometry(.22, 20, 14), mat(0xf59e0b, .35, .1), [0, .22, 0]);
    } else if (kind === 'arvore_natal') {
      part(new THREE.CylinderGeometry(.07, .09, .3, 8), mat(0x7c4a21, .9, 0), [0, .15, 0]);
      part(new THREE.ConeGeometry(.42, .55, 12), mat(0x15803d, .6, 0), [0, .52, 0]);
      part(new THREE.ConeGeometry(.32, .45, 12), mat(0x16a34a, .6, 0), [0, .8, 0]);
      part(new THREE.ConeGeometry(.2, .35, 12), mat(0x22c55e, .6, 0), [0, 1.02, 0]);
      part(new THREE.OctahedronGeometry(.08, 0), mat(0xfacc15, .25, .6), [0, 1.27, 0]);
      for (const [x, y, z, c] of [[.2, .45, .1, 0xef4444], [-.18, .7, -.1, 0x38bdf8], [.12, .9, -.14, 0xfacc15], [-.14, .5, .18, 0xf472b6]]) part(new THREE.SphereGeometry(.04, 8, 6), mat(c, .3, .4), [x, y, z]);
      // neve nas copas
      const snow = mat(0xf8fafc, .5, 0);
      part(new THREE.ConeGeometry(.3, .18, 12), snow, [0, .72, 0]);
      part(new THREE.ConeGeometry(.22, .14, 12), snow, [0, .95, 0]);
      part(new THREE.ConeGeometry(.12, .1, 12), snow, [0, 1.13, 0]);
      // aumenta só a árvore (tronco, copas, enfeites, neve e estrela)
      const tree = new THREE.Group();
      tree.add(...g.children);
      tree.scale.setScalar(1.8);
      g.add(tree);
      g.userData.tree = tree;
      // renas ao redor da árvore, viradas para ela
      const fur = mat(0x9a6b3f, .8, 0), antler = mat(0x5b3716, .8, 0), nose = mat(0xef4444, .3, 0);
      for (const [rx, rz] of [[-1.35, .35], [1.35, .35], [.8, 1.25]]) {
        const rena = new THREE.Group();
        const add = (geo, m, x, y, z, tilt = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.z = tilt; rena.add(p); };
        add(new THREE.BoxGeometry(.18, .2, .36), fur, 0, .34, 0);
        add(new THREE.BoxGeometry(.11, .2, .11), fur, 0, .47, .17);
        add(new THREE.BoxGeometry(.16, .15, .18), fur, 0, .6, .22);
        add(new THREE.SphereGeometry(.035, 8, 6), nose, 0, .58, .33);
        add(new THREE.BoxGeometry(.06, .07, .05), antler, 0, .4, -.2);
        for (const sx of [-1, 1]) {
          add(new THREE.CylinderGeometry(.012, .018, .2, 6), antler, sx * .08, .76, .2, -sx * .5);
          add(new THREE.CylinderGeometry(.009, .012, .09, 6), antler, sx * .14, .77, .2, -sx * 1.3);
          for (const lz of [-.12, .12]) add(new THREE.CylinderGeometry(.025, .022, .25, 6), fur, sx * .06, .125, lz);
        }
        rena.position.set(rx, 0, rz);
        rena.rotation.y = Math.atan2(-rx, -rz);
        g.add(rena);
      }
      // presentes ao redor da base
      const gifts = [[.72, .17, .3, 0xdc2626, .34], [-.7, .15, .34, 0x2563eb, .3], [.22, .14, .78, 0xa855f7, .28]];
      for (const [x, y, z, c, sz] of gifts) {
        part(new THREE.BoxGeometry(sz, sz, sz), mat(c, .4, .1), [x, y, z]);
        part(new THREE.BoxGeometry(sz + .01, .02, sz * .3), mat(0xfacc15, .3, .5), [x, y + sz / 2, z]);
      }
      // trenó atrás da árvore
      const wood = mat(0x92400e, .7, 0);
      part(new THREE.BoxGeometry(.5, .14, .26), wood, [0, .22, -.95]);
      part(new THREE.BoxGeometry(.56, .04, .03), mat(0xcbd5e1, .3, .6), [0, .1, -.84]);
      part(new THREE.BoxGeometry(.56, .04, .03), mat(0xcbd5e1, .3, .6), [0, .1, -1.06]);
      // rena puxando o trenó
      const deer = mat(0x9a6b3f, .8, 0);
      part(new THREE.BoxGeometry(.3, .18, .16), deer, [0, .42, -1.55]);
      part(new THREE.BoxGeometry(.14, .14, .14), deer, [0, .55, -1.72]);
      part(new THREE.BoxGeometry(.06, .06, .06), mat(0xef4444, .3, 0), [0, .55, -1.8]);
      for (const [lx, lz] of [[.1, -.08], [-.1, -.08], [.1, .08], [-.1, .08]]) part(new THREE.CylinderGeometry(.02, .02, .22, 6), deer, [lx, .22 - .0, -1.55 + lz * .6]);
      for (const sx of [-1, 1]) part(new THREE.ConeGeometry(.02, .14, 5), wood, [sx * .05, .7, -1.72], [0, 0, sx * .5]);
    } else if (kind === 'presente') {
      part(new THREE.BoxGeometry(.3, .24, .3), mat(0xdc2626, .4, .1), [-.14, .12, 0]);
      part(new THREE.BoxGeometry(.26, .2, .26), mat(0x2563eb, .4, .1), [.18, .1, .08]);
      part(new THREE.BoxGeometry(.32, .03, .06), mat(0xfacc15, .3, .5), [-.14, .25, 0]);
      part(new THREE.BoxGeometry(.06, .03, .28), mat(0xfacc15, .3, .5), [.18, .21, .08]);
      g.children.forEach((m) => { m.position.multiplyScalar(1.4); m.scale.setScalar(1.4); }); // pilha de presentes maior
    } else {
      part(new THREE.BoxGeometry(.6, .18, .32), mat(0x38bdf8, .3, .6), [0, .2, 0]);
      part(new THREE.BoxGeometry(.32, .16, .26), mat(0x0f172a, .2, .5), [-.03, .36, 0]);
      for (const [wx, wz] of [[.2, .18], [.2, -.18], [-.2, .18], [-.2, -.18]]) part(new THREE.CylinderGeometry(.09, .09, .06, 12), mat(0x111827, .9, 0), [wx, .09, wz], [Math.PI / 2, 0, 0]);
    }
    return g;
  }
  function setDecorList(list) {
    const seen = new Set();
    for (const it of Array.isArray(list) ? list : []) {
      seen.add(it.id);
      let ent = decorItems.get(it.id);
      if (!ent || ent.kind !== it.kind) {
        if (ent) { decorGroup.remove(ent.obj); disposeObjectTree(ent.obj); }
        ent = { kind: it.kind, obj: makeDecorMesh(it.kind) };
        decorGroup.add(ent.obj); decorItems.set(it.id, ent);
      }
      ent.obj.position.set(Number(it.x) || 0, 0, Number(it.z) || 0);
      ent.obj.rotation.y = Number(it.ry) || 0;
    }
    for (const [id, ent] of decorItems) {
      if (!seen.has(id)) { decorGroup.remove(ent.obj); disposeObjectTree(ent.obj); decorItems.delete(id); }
    }
  }
  setDecorList(decor);

  let novato = null; // cenário especial dos planetas Novato
  let prisonBars = null; // grades ao redor da prisão
  function buildPrisonBars() {
    // Cenário de prisão: muro de pedra em volta, torres de vigia nos cantos e holofotes.
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.95, metalness: 0.05 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9, metalness: 0.1 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.2 });
    const R = 5.4, H = 1.6, N = 24, seg = (2 * Math.PI * R) / N;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(seg * 0.96, H, 0.32), stone);
      wall.position.set(Math.cos(a) * R, H / 2, Math.sin(a) * R);
      wall.rotation.y = -a + Math.PI / 2;
      g.add(wall);
      if (i % 3 === 0) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.36), dark);
        merlon.position.set(Math.cos(a) * R, H + 0.1, Math.sin(a) * R);
        merlon.rotation.y = -a + Math.PI / 2;
        g.add(merlon);
      }
    }
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 12), stone);
      tower.position.set(Math.cos(a) * R, 1.6, Math.sin(a) * R);
      g.add(tower);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.6, 12), dark);
      roof.position.set(Math.cos(a) * R, 3.5, Math.sin(a) * R);
      g.add(roof);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lampMat);
      lamp.position.set(Math.cos(a) * R, 3.1, Math.sin(a) * R);
      g.add(lamp);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.08, side: THREE.DoubleSide }));
      beam.position.set(Math.cos(a) * R * 0.5, 2.2, Math.sin(a) * R * 0.5);
      beam.lookAt(0, 0, 0);
      g.add(beam);
    }
    return g;
  }
  let novatoRoom = false; // planeta Novato 1 a 4, mesmo que o jogador tenha escolhido outro cenário
  let scenery = null; // cenário Lago das Auroras
  let namedScenery = null;
  // forced: 'auto' segue o planeta; senão é o cenário escolhido pelo jogador (só no aparelho dele).
  const SCENE_NAMED = ['caurion', 'larfeliz', 'universe', 'solsticio', 'batepapo', 'voidx', 'raiodesol', 'vip'];
  function applyPlanetTheme(t, name = '', forced = 'auto') {
    novatoRoom = t === 'chat' && isNovatoName(name);
    const auto = !forced || forced === 'auto';
    const namedKey = auto ? (t === 'vip' ? 'vip' : (t === 'chat' ? namedPlanetKey(name) : null)) : (SCENE_NAMED.includes(forced) ? forced : null);
    const useNamed = !!namedKey;
    // Planetas de chat padrão usam o cenário rico (o mesmo da sala Novato).
    const useNovato = auto ? (t === 'chat' && !useNamed) : forced === 'novato';
    const useAurora = auto ? (t === 'chat' && !useNamed && !useNovato) : forced === 'aurora';
    const namedThemes = {
      caurion: { bg: 0x06132e, floor: 0x101d36, rim: 0x20bfff, glow: 0x397dff, rough: .35, metal: .65 },
      larfeliz: { bg: 0x182b43, floor: 0x78634b, rim: 0xffc66d, glow: 0x5a9c62, rough: .85, metal: .08 },
      universe: { bg: 0x09051e, floor: 0x17132f, rim: 0x9d72ff, glow: 0x3d9dff, rough: .3, metal: .65 },
      solsticio: { bg: 0x321407, floor: 0x4b2b12, rim: 0xffb52e, glow: 0xffe08a, rough: .5, metal: .35 },
      batepapo: { bg: 0x08153a, floor: 0x14234c, rim: 0x43d9ff, glow: 0x8b7bff, rough: .35, metal: .55 },
      voidx: { bg: 0x10051f, floor: 0x21102f, rim: 0xb34cff, glow: 0x5c20a8, rough: .4, metal: .5 },
      raiodesol: { bg: 0x164a73, floor: 0x8bba91, rim: 0xffdc69, glow: 0x39c7c2, rough: .8, metal: .1 },
      vip: { bg: 0x2a1454, floor: 0xd9b36a, rim: 0xffc84a, glow: 0xffc84a, rough: .4, metal: .45 },
    };
    const th = (useNamed ? namedThemes[namedKey] : null) || PLANET_THEMES[useNovato ? 'novato' : (useAurora ? 'aurora' : (auto ? t : 'chat'))] || PLANET_THEMES.chat;
    scene.background = new THREE.Color(th.bg);
    floorMat.color.setHex(th.floor);
    floorMat.roughness = th.rough ?? 0.75;
    floorMat.metalness = th.metal ?? 0.18;
    rimMat.color.setHex(th.rim);
    controls.maxDistance = useNovato ? 13 : (useAurora ? 12 : (namedKey === 'vip' ? 13 : 10.5));
    if (namedKey === 'vip') { camera.position.set(controls.target.x, 4.9, controls.target.z + 8.4); }
    if (useNovato && !novato) {
      try {
        novato = buildNovatoScene({ light: isSoftwareGl, park: !novatoRoom });
        scene.add(novato.group);
      } catch (err) { console.error('cenário Novato:', err); novato = null; } // sem o cenário, o palco normal continua
    } else if (!useNovato && novato) {
      scene.remove(novato.group);
      novato.dispose();
      novato = null;
    }
    if (useAurora && !scenery) {
      try {
        scenery = buildAuroraScene({ light: isSoftwareGl });
        scene.add(scenery.group);
      } catch (err) { console.error('cenário Aurora:', err); scenery = null; } // sem o cenário, o palco normal continua
    } else if (!useAurora && scenery) {
      scene.remove(scenery.group);
      scenery.dispose();
      scenery = null;
    }
    if (useNamed && (!namedScenery || namedScenery.key !== namedKey)) {
      if (namedScenery) { scene.remove(namedScenery.scene.group); namedScenery.scene.dispose(); namedScenery = null; }
      try {
        const built = buildNamedPlanetScene(namedKey);
        if (built) { scene.add(built.group); namedScenery = { key: namedKey, scene: built }; }
      } catch (err) { console.error('cenário especial:', err); namedScenery = null; }
    } else if (!useNamed && namedScenery) {
      scene.remove(namedScenery.scene.group);
      namedScenery.scene.dispose();
      namedScenery = null;
    }
    if (t === 'prison' && !prisonBars) {
      prisonBars = buildPrisonBars();
      scene.add(prisonBars);
    } else if (t !== 'prison' && prisonBars) {
      scene.remove(prisonBars);
      prisonBars.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      prisonBars = null;
    }
  }
  applyPlanetTheme(planetType, planetName, sceneKey);

  let curMyName = myName;
  let curMyCargo = myCargo;
  let myEnt = null; // referência direta ao avatar local (não depende só do nome)
  let typingSet = new Set();
  const avatars = new Map(); // name -> { member, mesh, x, z, ry, tx, tz, try, sig, lbl, bubEl, typEl }

  function memberSig(m) {
    return [m.g, m.char, m.cargo, m.stars, m.showAuth !== false, m.vip, m.outfit, m.traje, m.penteado, m.acc, m.aura, m.pet, !!m.sup, m.nameColor, !!m.jail, m.guildTag].join('|');
  }

  // Nascimento pertinho do centro (mesmos pontos do servidor): quem entra aparece
  // na frente da câmera. O círculo largo antigo jogava o outro pra fora da tela
  // ou atrás da câmera no celular — parecia invisível.
  const SPAWN_SLOTS = [
    [0, 0.35], [0.7, 0.35], [-0.7, 0.35], [1.4, 0.1], [-1.4, 0.1],
    [0.7, -0.45], [-0.7, -0.45], [0, -0.7], [1.4, -0.8], [-1.4, -0.8],
    [0.35, 1.05], [-0.35, 1.05], [1.05, 1.0], [-1.05, 1.0], [0, -1.45],
    [0.8, -1.45], [-0.8, -1.45], [1.7, -1.5], [-1.7, -1.5], [0, 1.7],
  ];
  function defaultSlot(index) {
    const s = SPAWN_SLOTS[index % SPAWN_SLOTS.length];
    const lap = Math.floor(index / SPAWN_SLOTS.length);
    return { x: s[0] + lap * 0.18, z: s[1] - lap * 0.18, ry: 0 };
  }
  // Posição vinda da rede: só aceita número finito dentro do palco.
  function safePos(pos, index) {
    const x = Number(pos?.x), z = Number(pos?.z), ry = Number(pos?.ry);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return defaultSlot(index);
    const r = Math.hypot(x, z), max = 4.4;
    const k = r > max ? max / r : 1;
    return { x: x * k, z: z * k, ry: Number.isFinite(ry) ? ry : 0 };
  }

  // ---------- Guia Estelar (antigo Botzinho): personagem de apoio que anda sozinho no planeta Novato (só visual) ----------
  const BOT_NAME = 'Guia Estelar';
  let botEnt = null;
  function addBot() {
    const m = { name: BOT_NAME, g: 'm', cargo: 0, bio: 'Bot do planeta Novato' };
    const mesh = buildCharacterMesh(m, false);
    mesh.userData.memberName = BOT_NAME;
    scene.add(mesh);
    const lbl = document.createElement('div');
    ov.appendChild(lbl);
    botEnt = { member: m, mesh, x: 1.5, z: -1.2, ry: 0, tx: 1.5, tz: -1.2, try: 0, emote: 'idle', emotePersistent: false, emoteUntil: 0, sig: '', lbl, wait: 1.5 };
    avatars.set(BOT_NAME, botEnt);
    updateLabelContent(botEnt);
  }
  function removeBot() {
    if (!botEnt) return;
    scene.remove(botEnt.mesh); disposeObjectTree(botEnt.mesh); botEnt.lbl.remove();
    avatars.delete(BOT_NAME); botEnt = null;
  }
  function updateBot(dt) {
    const temBot = novatoRoom; // o Guia Estelar só fica nos planetas Novato
    if (temBot && !botEnt) addBot();
    if (!temBot && botEnt) removeBot();
    if (!botEnt) return;
    botEnt.wait -= dt;
    if (botEnt.wait <= 0) { // escolhe um ponto novo dentro da área andável
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * WALK_R * 0.85;
      botEnt.tx = Math.cos(a) * r; botEnt.tz = Math.sin(a) * r;
      botEnt.try = Math.atan2(botEnt.tx - botEnt.x, botEnt.tz - botEnt.z);
      botEnt.wait = 3 + Math.random() * 4;
    }
  }

  function updateLabelContent(ent) {
    const m = ent.member;
    const canAct = (curMyCargo >= 2 && (m.cargo || 0) < curMyCargo) || m.name !== curMyName;
    ent.lbl.className = 'av3d-lbl' + (canAct ? ' can' : '') + ((m.cargo || 0) === 6 ? ' owner' : '');
    const supOnly = !!m.sup && !(m.cargo || 0);
    const rankColor = supOnly ? '#facc15' : (CARGO_COLORS[m.cargo || 0] || '#94a3b8');
    const rankName = supOnly ? '⭐ Supervisor' : (CARGO_NAMES[m.cargo || 0] || 'Viajante');
    const rankStyle = supOnly ? `color:${rankColor};text-shadow:0 1px 2px #000,0 0 4px #000` : cargoGradStyle(m.cargo || 0);
    const nmColor = /^#[0-9a-fA-F]{3,8}$/.test(m.nameColor || '') ? m.nameColor : rankColor;
    const nmStyle = (!m.nameColor && !supOnly && CARGO_GRAD[m.cargo || 0]) ? cargoGradStyle(m.cargo || 0) : `color:${nmColor};text-shadow:0 1px 2px #000,0 0 4px #000`;
    const nmSafe = String(m.name || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const isTyp = typingSet.has(m.name);

    ent.lbl.innerHTML =
      (isTyp ? `<div class="av3d-typ"><i></i><i></i><i></i></div>` : '') +
      `<span class="av3d-rank" style="border-color:${rankColor}"><b class="av3d-txt" style="${rankStyle}">${rankName}</b></span>` +
      `<span class="av3d-nm" style="border-color:${rankColor}99"><b class="av3d-txt" style="${nmStyle}">${m.vip ? '👑' : ''}${m.jail ? '🔒' : ''}${nmSafe}</b></span>`;
  }

  function safeMesh(m) {
    let mesh = null;
    try { mesh = buildCharacterMesh(m, false); } catch (err) {
      console.error('avatar:', m.name, err);
      try { mesh = buildCharacterMesh({ name: m.name, g: m.g }, false); } catch { mesh = null; } // versão básica, sem itens
    }
    if (!mesh || !mesh.children?.length) {
      // Último recurso: boneco simples, mas NUNCA invisível por item quebrado.
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 6, 12), new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.6 }));
      body.position.y = 0.62;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), new THREE.MeshStandardMaterial({ color: 0xf2c49b, roughness: 0.7 }));
      head.position.y = 1.28;
      mesh.add(body, head);
      mesh.userData.anim = null;
    }
    mesh.visible = true;
    mesh.scale.setScalar(1);
    mesh.traverse((o) => { o.visible = true; if (o.isMesh) o.frustumCulled = false; });
    return mesh;
  }

  function syncMembers(list, selfName, selfCargo) {
    if (selfName !== undefined) { curMyName = selfName; myEnt = avatars.get(curMyName) || myEnt; }
    if (selfCargo !== undefined) curMyCargo = selfCargo;
    const seen = new Set();
    const arr = Array.isArray(list) ? list : [];

    arr.forEach((m, idx) => {
     try {
      if (!m?.name) return;
      seen.add(m.name);
      const sig = memberSig(m);
      let ent = avatars.get(m.name);
      const slot = safePos(m.pos, idx);

      if (!ent) {
        const mesh = safeMesh(m);
        attachSup(mesh, m);
        mesh.position.set(slot.x || 0, 0, slot.z || 0);
        mesh.rotation.y = slot.ry || 0;
        mesh.userData.memberName = m.name;
        scene.add(mesh);

        const lbl = document.createElement('div');
        lbl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (onSelectMember) onSelectMember(ent.member);
        });
        ov.appendChild(lbl);

        ent = {
          member: m,
          mesh,
          x: slot.x || 0,
          z: slot.z || 0,
          ry: slot.ry || 0,
          tx: slot.x || 0,
          tz: slot.z || 0,
          try: slot.ry || 0,
          emote: m.action?.emote || 'idle',
          emotePersistent: !!m.action?.persistent,
          emoteUntil: m.action?.until || 0,
          sig,
          lbl,
        };
        avatars.set(m.name, ent);
        if (m.name === curMyName) myEnt = ent;
      } else {
        ent.member = m;
        if (m.action?.emote && m.name !== curMyName) {
          ent.emote = m.action.emote;
          ent.emotePersistent = !!m.action.persistent;
          ent.emoteUntil = m.action.until || 0;
        }
        if (ent.sig !== sig) {
          scene.remove(ent.mesh);
          disposeObjectTree(ent.mesh);
          ent.mesh = safeMesh(m);
          attachSup(ent.mesh, m);
          ent.mesh.position.set(ent.x, (ent.flyY || 0) + (ent.vipFly ? Math.sin(elapsed * 2.4 + ent.x) * .09 : 0), ent.z);
          ent.mesh.rotation.y = ent.ry;
          ent.mesh.userData.memberName = m.name;
          scene.add(ent.mesh);
          ent.sig = sig;
        }
        if (m.pos && m.name !== curMyName) {
          const sp = safePos(m.pos, idx);
          ent.tx = sp.x;
          ent.tz = sp.z;
          ent.try = sp.ry;
          // Longe demais (troca de planeta/teleporte): aparece já no lugar,
          // sem atravessar o palco nem ficar escondido atrás da câmera.
          if (Math.hypot(ent.tx - ent.x, ent.tz - ent.z) > 2.2) { ent.x = ent.tx; ent.z = ent.tz; ent.ry = ent.try; }
        }
        if (m.pos && m.name === curMyName) {
          // Nasceu/trocou de planeta: o servidor manda o ponto de nascimento.
          // Se estamos longe dele, é troca de planeta — pula pra lá na hora.
          const sp = safePos(m.pos, idx);
          if (Math.hypot(sp.x - ent.x, sp.z - ent.z) > 1.6) {
            ent.x = ent.tx = sp.x; ent.z = ent.tz = sp.z; ent.ry = ent.try = sp.ry;
          }
        }
        ent.mesh.visible = true;
      }
      updateLabelContent(ent);
     } catch (err) { console.error('syncMembers:', m?.name, err); } // um avatar com problema não derruba os outros
    });

    for (const [name, ent] of avatars) {
      if (name === BOT_NAME) continue; // o bot não vem da lista de membros
      if (!seen.has(name)) {
        scene.remove(ent.mesh);
        disposeObjectTree(ent.mesh);
        ent.lbl.remove();
        avatars.delete(name);
      }
    }
  }
  syncMembers(members, myName, myCargo);

  // Joystick + keyboard movement for self
  let joyX = 0;
  let joyY = 0;
  let joyPid = null;
  const keys = new Set();
  let lastMoveSent = 0;

  function updateJoyFromPointer(ev) {
    const rect = joy.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = ev.clientX - cx;
    const dy = ev.clientY - cy;
    const maxR = rect.width * 0.36;
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(maxR, dist);
    const nx = (dx / dist) * (clamped / maxR);
    const ny = (dy / dist) * (clamped / maxR);
    joyX = nx;
    joyY = ny;
    knob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
  }

  const onJoyDown = (ev) => {
    ev.stopPropagation();
    joyPid = ev.pointerId;
    joy.classList.add('on');
    try { joy.setPointerCapture?.(ev.pointerId); } catch {}
    updateJoyFromPointer(ev);
  };
  const onJoyMove = (ev) => {
    if (joyPid !== ev.pointerId) return;
    updateJoyFromPointer(ev);
  };
  const onJoyUp = (ev) => {
    if (joyPid !== ev.pointerId) return;
    joyPid = null;
    joyX = 0;
    joyY = 0;
    joy.classList.remove('on');
    knob.style.transform = '';
  };
  joy.addEventListener('pointerdown', onJoyDown);
  joy.addEventListener('pointermove', onJoyMove);
  joy.addEventListener('pointerup', onJoyUp);
  joy.addEventListener('pointercancel', onJoyUp);
  // Fallback por toque (alguns celulares não entregam pointermove direito):
  // usa os mesmos handlers, com o identificador do toque como pointerId.
  joy.addEventListener('touchstart', (ev) => { ev.preventDefault(); const t = ev.changedTouches[0]; if (t) onJoyDown({ pointerId: 't' + t.identifier, clientX: t.clientX, clientY: t.clientY, stopPropagation: () => {} }); }, { passive: false });
  joy.addEventListener('touchmove', (ev) => { ev.preventDefault(); const t = ev.changedTouches[0]; if (t) onJoyMove({ pointerId: 't' + t.identifier, clientX: t.clientX, clientY: t.clientY }); }, { passive: false });
  joy.addEventListener('touchend', (ev) => { const t = ev.changedTouches[0]; if (t) onJoyUp({ pointerId: 't' + t.identifier }); });
  joy.addEventListener('touchcancel', (ev) => { const t = ev.changedTouches[0]; if (t) onJoyUp({ pointerId: 't' + t.identifier }); });

  const onKeyDown = (e) => {
    if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      keys.add(e.code);
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Tap on 3D canvas to select member or walk to floor point
  const raycaster = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let downPos = null;
  const onCanvasDown = (ev) => {
    downPos = { x: ev.clientX, y: ev.clientY };
  };
  const onCanvasUp = (ev) => {
    if (!downPos) return;
    const moved = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
    downPos = null;
    if (moved > 8) return;

    const rect = renderer.domElement.getBoundingClientRect();
    ptr.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    ptr.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ptr, camera);

    const meshes = [...avatars.values()].map((a) => a.mesh);
    const hits = raycaster.intersectObjects(meshes, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj && !obj.userData.memberName) obj = obj.parent;
      const ent = obj ? avatars.get(obj.userData.memberName) : null;
      if (ent && onSelectMember) {
        onSelectMember(ent.member);
        return;
      }
    }

    // Toque na árvore de Natal (só nos galhos e tronco) = sacudir
    const trees = [...decorItems.values()].map((e) => e.obj.userData.tree).filter(Boolean);
    if (onTreeTap && !(isPlacing && isPlacing()) && raycaster.intersectObjects(trees, true).length) {
      onTreeTap();
      return;
    }

    const floorHit = raycaster.intersectObject(floor, false);
    if (floorHit.length) {
      const pt = floorHit[0].point;
      const r = Math.hypot(pt.x, pt.z);
      const tx = r > WALK_R ? (pt.x / r) * WALK_R : pt.x;
      const tz = r > WALK_R ? (pt.z / r) * WALK_R : pt.z;
      if (isPlacing && isPlacing()) { if (onFloorTap) onFloorTap(tx, tz); return; }
      const meEnt = myEnt || avatars.get(curMyName);
      if (meEnt) {
        meEnt.tx = tx;
        meEnt.tz = tz;
        meEnt.try = Math.atan2(tx - meEnt.x, tz - meEnt.z);
        if (onMove) onMove(tx, tz, meEnt.try);
      }
    }
  };
  renderer.domElement.addEventListener('pointerdown', onCanvasDown);
  renderer.domElement.addEventListener('pointerup', onCanvasUp);

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth || 480;
    const h = container.clientHeight || 235;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
  ro.observe(container);


  // ---------- Efeitos dos comandos VIP (/vip voar, fogos, chuvaouro...) ----------
  const vipParticles = []; // {mesh, vx,vy,vz, life, spin}
  const vipCoinGeo = () => new THREE.CylinderGeometry(.11,.11,.035,14);
  function vipSpawn(mesh, vel, life, spin = 0) {
    scene.add(mesh);
    vipParticles.push({ mesh, vx: vel[0], vy: vel[1], vz: vel[2], life, spin });
    if (vipParticles.length > 260) { const old = vipParticles.shift(); scene.remove(old.mesh); disposeObjectTree(old.mesh); }
  }
  function vipFogos() {
    const cores = [0xff4d6d, 0xffc84a, 0x4dd8ff, 0x9d72ff, 0x51e88a];
    for (let b = 0; b < 3; b++) {
      const cx = (Math.random() - .5) * 7, cy = 5.2 + Math.random() * 1.6, cz = -3.5 + (Math.random() - .5) * 4;
      const mat = new THREE.MeshBasicMaterial({ color: cores[b % cores.length], transparent: true, opacity: 1 });
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, e = Math.acos(Math.random() * 2 - 1), sp = 1.5 + Math.random() * 1.1;
        const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat);
        m.position.set(cx, cy, cz);
        vipSpawn(m, [Math.sin(e) * Math.cos(a) * sp, Math.cos(e) * sp, Math.sin(e) * Math.sin(a) * sp], 1.5 + Math.random() * .5);
      }
    }
  }
  function vipChuvaOuro(ent) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: .85, roughness: .25, emissive: 0x8a570e, emissiveIntensity: .6 });
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(vipCoinGeo(), mat);
      m.position.set(ent.x + (Math.random() - .5) * 3.4, 3.4 + Math.random() * 1.8, ent.z + (Math.random() - .5) * 3.4);
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      vipSpawn(m, [(Math.random() - .5) * .3, -(1.1 + Math.random() * .8), (Math.random() - .5) * .3], 3.2, 6 + Math.random() * 6);
    }
  }
  function vipBrilho(ent) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 1 });
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(.07), mat);
      m.position.set(ent.x + Math.cos(a) * .62, .25 + Math.random() * 1.3, ent.z + Math.sin(a) * .62);
      vipSpawn(m, [Math.cos(a) * .35, .8 + Math.random() * .5, Math.sin(a) * .35], 1.6, 5);
    }
  }
  function vipTapeteMesh() {
    const g = new THREE.Group();
    const red = new THREE.Mesh(new THREE.BoxGeometry(1.15, .05, 2.1), new THREE.MeshStandardMaterial({ color: 0xb3122e, roughness: .6 }));
    red.position.y = .045; g.add(red);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8ad39, metalness: .7, roughness: .3 });
    for (const x of [-.63, .63]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.11, .06, 2.1), goldMat); b.position.set(x, .05, 0); g.add(b); }
    return g;
  }
  function updateVipFx(dt) {
    for (let i = vipParticles.length - 1; i >= 0; i--) {
      const pt = vipParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) { scene.remove(pt.mesh); disposeObjectTree(pt.mesh); vipParticles.splice(i, 1); continue; }
      pt.vy -= dt * 1.15; // gravidade leve: fogos caem devagar, moeda flutua
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(.08, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      if (pt.spin) { pt.mesh.rotation.x += pt.spin * dt; pt.mesh.rotation.y += pt.spin * .7 * dt; }
      if (pt.mesh.material && pt.mesh.material.transparent && pt.life < .6) pt.mesh.material.opacity = Math.max(0, pt.life / .6);
    }
    for (const ent of avatars.values()) {
      const alvo = ent.vipFly ? 1.55 : 0;
      ent.flyY = (ent.flyY || 0) + (alvo - (ent.flyY || 0)) * Math.min(1, dt * 2.6);
      if (ent.vipTapete) {
        ent.vipTapete.position.set(ent.x, 0, ent.z);
        ent.vipTapete.rotation.y = ent.ry;
      }
    }
  }

  const proj = new THREE.Vector3();
  // Câmera seguindo o seu personagem: câmera e alvo andam junto com o seu avatar,
  // então você continua podendo girar e dar zoom sem perder a posição.
  let followX = null;
  let followZ = null;
  const stopLoop = setupLoop(renderer, (dt, elapsed) => {
    try {
    const meFollow = myEnt || avatars.get(curMyName);
    if (meFollow) {
      // Câmera presa no seu personagem: a cada quadro, a mira e a câmera acompanham o avatar exatamente (sem atraso).
      const dx = meFollow.x - controls.target.x;
      const dz = meFollow.z - controls.target.z;
      camera.position.x += dx;
      camera.position.z += dz;
      controls.target.x += dx;
      controls.target.z += dz;
    }
    controls.update();
    ambience.update(elapsed);
    if (novato) novato.update(dt, elapsed);
    updateBot(dt);
    if (scenery) scenery.update(dt, elapsed);
    if (namedScenery) namedScenery.scene.update(dt, elapsed);
    updateVipFx(dt);



    const now = Date.now();
    // Joystick & keyboard drive self avatar
    let ix = joyX;
    let iz = joyY;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
    // Controle Bluetooth: analógico esquerdo anda (fica parado se algum menu estiver aberto)
    if (typeof navigator !== 'undefined' && navigator.getGamepads && !document.querySelector('.umodal-ov:not([hidden])')) {
      const pad = (navigator.getGamepads() || []).find((p) => p && p.connected);
      if (pad) {
        const lx = pad.axes[0] || 0, ly = pad.axes[1] || 0;
        if (Math.abs(lx) > 0.18) ix += lx;
        if (Math.abs(ly) > 0.18) iz += ly;
      }
    }
    // O personagem olha para a câmera (+Z), então os eixos precisam ser invertidos:
    // empurrar para cima anda para a frente (em direção à câmera), e esquerda/direita também ficam certas.
    ix = -ix;
    iz = -iz;
    // Relativo à câmera: girar a câmera gira junto a direção do analógico.
    try {
      const az = controls.getAzimuthalAngle();
      if (az) { const c = Math.cos(az), sn = Math.sin(az); const rx = ix * c + iz * sn; iz = -ix * sn + iz * c; ix = rx; }
    } catch {}
    if (Math.hypot(ix, iz) > 0.12) {
      const meEnt = myEnt || avatars.get(curMyName);
      if (meEnt) {
        const len = Math.hypot(ix, iz);
        const speed = 2.6 * Math.min(1, len);
        let nx = meEnt.x + (ix / len) * speed * dt;
        let nz = meEnt.z + (iz / len) * speed * dt;
        const r = Math.hypot(nx, nz);
        if (r > WALK_R) { nx = (nx / r) * WALK_R; nz = (nz / r) * WALK_R; }
        const nry = Math.atan2(ix, iz);
        // Anda na hora (sem esperar o loop de interpolação): o boneco move
        // direto, senão no celular fraco ele anda aos trancos.
        meEnt.x = nx;
        meEnt.z = nz;
        meEnt.tx = nx;
        meEnt.tz = nz;
        meEnt.try = nry;
        if (onMove && now - lastMoveSent > 90) {
          lastMoveSent = now;
          onMove(nx, nz, nry);
        }
      }
    }

    const w = container.clientWidth || 480;
    const h = container.clientHeight || 235;

    for (const ent of avatars.values()) {
      const dx = ent.tx - ent.x;
      const dz = ent.tz - ent.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.035;
      if (moving) {
        const step = Math.min(dist, 3.2 * dt);
        ent.x += (dx / dist) * step;
        ent.z += (dz / dist) * step;
        if (ent.emotePersistent) {
          ent.emotePersistent = false;
          ent.emote = 'idle';
          ent.emoteUntil = 0;
        }
      }
      ent.ry = dampAngle(ent.ry, ent.try, 13, dt);
      ent.mesh.position.set(ent.x, 0, ent.z);
      ent.mesh.rotation.y = ent.ry;
      const sg = ent.mesh.userData.supGroup;
      if (sg) { sg.userData.supStar.rotation.y = elapsed * 1.8 - ent.ry; sg.position.y = 1.92 + Math.sin(elapsed * 2.2) * 0.04; }

      const activeEmote = (!moving && (ent.emotePersistent || ent.emoteUntil > now)) ? ent.emote : 'idle';
      const anim = ent.mesh.userData.anim;
      if (anim) animateCharacter(anim, dt, elapsed, moving, ent.x * 1.3 + ent.z * 0.7, activeEmote);
    }

    // A câmera segue o personagem DEPOIS que ele andou neste quadro, e só então os nomes são
    // projetados. Antes a câmera ficava 1 quadro atrasada: o boneco saía do centro/do nick.
    const meCam = myEnt || avatars.get(curMyName);
    if (meCam) {
      const cdx = meCam.x - controls.target.x;
      const cdz = meCam.z - controls.target.z;
      camera.position.x += cdx; camera.position.z += cdz;
      controls.target.x += cdx; controls.target.z += cdz;
    }
    camera.updateMatrixWorld(true);
    for (const ent of avatars.values()) {
      proj.set(ent.x, (ent.mesh.userData.supGroup ? 2.2 : 1.56) + (ent.flyY || 0), ent.z).project(camera);
      // Atrás da câmera o proj.z passa de 1 e o x/y inverte: esconde só nesse caso.
      // Fora do enquadramento lateral, o nome fica preso na borda — a pessoa
      // nunca some por completo, dá pra saber pra que lado ela está.
      const behind = proj.z > 1;
      if (behind) {
        ent.lbl.style.display = 'none';
      } else {
        ent.lbl.style.display = 'flex';
        const sx = Math.max(42, Math.min(w - 42, (proj.x * 0.5 + 0.5) * w));
        const sy = Math.max(44, Math.min(h - 6, (-proj.y * 0.5 + 0.5) * h));
        ent.lbl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      }
    }

    } catch (e) {
      console.error('stage tick error:', e);
    } finally {
      renderer.render(scene, camera);
    }
  });

  // Força a primeira pintura do palco: em vários celulares o primeiro quadro
  // do loop não aparece até uma interação/redimensionamento (o palco ficava
  // escuro e o personagem invisível). Renderiza um quadro na hora e confere
  // o tamanho de novo quando o layout assentar, como um resize faria.
  const forceFirstPaint = () => {
    const w2 = container.clientWidth || 480;
    const h2 = container.clientHeight || 235;
    camera.aspect = w2 / h2;
    camera.updateProjectionMatrix();
    renderer.setSize(w2, h2, false);
    renderer.render(scene, camera);
  };
  forceFirstPaint();
  requestAnimationFrame(forceFirstPaint);
  setTimeout(forceFirstPaint, 120);

  return {
    setDecor(list) { setDecorList(list); },
    shakeTree() {
      for (const ent of decorItems.values()) {
        const tree = ent.obj.userData.tree;
        if (!tree) continue;
        const start = performance.now();
        const step = () => {
          const t = (performance.now() - start) / 1000;
          tree.rotation.z = t < 1.2 ? Math.sin(t * 28) * 0.09 * (1 - t / 1.2) : 0;
          if (t < 1.2) requestAnimationFrame(step);
        };
        step();
      }
    },
    setPlanet(t, name = '') {
      applyPlanetTheme(t, name, sceneKey);
      ambience.setPlanet(t);
    },
    setMembers(list, selfName, selfCargo) {
      syncMembers(list, selfName, selfCargo);
    },
    setMemberPos(name, x, z, ry) {
      const ent = avatars.get(name);
      if (!ent || name === curMyName) return;
      const sp = safePos({ x, z, ry }, 0);
      ent.tx = sp.x;
      ent.tz = sp.z;
      ent.try = sp.ry;
    },
    setTyping(names) {
      typingSet = new Set(Array.isArray(names) ? names : []);
      for (const ent of avatars.values()) updateLabelContent(ent);
    },
    triggerChat(name, text) {
      if (!name || !text) return;
      const ent = avatars.get(name);
      if (ent) {
        updateLabelContent(ent);
        if (!ent.emotePersistent && (!ent.emoteUntil || ent.emoteUntil < Date.now())) {
          ent.emote = 'wave';
          ent.emoteUntil = Date.now() + 1400;
        }
      }
    },
    vipFx(name, action, on) {
      const ent = avatars.get(name);
      if (action === 'fogos') { vipFogos(); return; }
      if (!ent) return;
      if (action === 'voar') ent.vipFly = !!on;
      else if (action === 'tapete') {
        if (on && !ent.vipTapete) { ent.vipTapete = vipTapeteMesh(); scene.add(ent.vipTapete); }
        if (!on && ent.vipTapete) { scene.remove(ent.vipTapete); disposeObjectTree(ent.vipTapete); ent.vipTapete = null; }
      }
      else if (action === 'chuvaouro') vipChuvaOuro(ent);
      else if (action === 'danca' || action === 'foto') vipBrilho(ent);
      else if (action === 'trono') {
        ent.x = 0; ent.z = -3.05; ent.tx = 0; ent.tz = -3.05; ent.try = 0; ent.ry = 0;
        ent.vipFly = false;
        vipBrilho(ent);
      }
    },
    triggerEmote(name, emote = 'wave', persistent = false) {
      const ent = avatars.get(name);
      if (!ent) return;
      if (!emote || emote === 'idle') {
        ent.emote = 'idle';
        ent.emotePersistent = false;
        ent.emoteUntil = 0;
        return;
      }
      ent.emote = emote;
      ent.emotePersistent = !!persistent;
      ent.emoteUntil = persistent ? 0 : (Date.now() + 2800);
    },
    dispose() {
      stopLoop();
      ambience.dispose();
      spatialAudio.detachFromCamera(camera);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      joy.removeEventListener('pointerdown', onJoyDown);
      joy.removeEventListener('pointermove', onJoyMove);
      joy.removeEventListener('pointerup', onJoyUp);
      joy.removeEventListener('pointercancel', onJoyUp);
      renderer.domElement.removeEventListener('pointerdown', onCanvasDown);
      renderer.domElement.removeEventListener('pointerup', onCanvasUp);
      controls.dispose();
      for (const ent of avatars.values()) {
        disposeObjectTree(ent.mesh);
        ent.lbl.remove();
      }
      for (const ent of avatars.values()) if (ent.vipTapete) { scene.remove(ent.vipTapete); disposeObjectTree(ent.vipTapete); }
      for (const pt of vipParticles) { scene.remove(pt.mesh); disposeObjectTree(pt.mesh); }
      vipParticles.length = 0;
      avatars.clear();
      if (novato) { scene.remove(novato.group); novato.dispose(); novato = null; }
      if (scenery) { scene.remove(scenery.group); scenery.dispose(); scenery = null; }
      if (namedScenery) { scene.remove(namedScenery.scene.group); namedScenery.scene.dispose(); namedScenery = null; }
      scene.remove(decorGroup); disposeObjectTree(decorGroup); decorItems.clear();
      disposeObjectTree(floor);
      rim.geometry.dispose();
      rimMat.dispose();
      disposeRenderer(renderer, envTex);
      container.innerHTML = '';
    },
  };
}
