// UNIVERSO CHAT — servidor sem dependências de runtime (Node 18+; o `three` só serve o visual 3D). Tempo real via SSE + POST.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Opcional: sem o pacote (ou sem internet) o servidor liga normalmente, só a IA musical fica desligada.
let GoogleGenAI = null;
let Type = new Proxy({}, { get: (_, k) => String(k) });
try { ({ GoogleGenAI, Type } = await import('@google/genai')); } catch { console.warn('Pacote @google/genai ausente: IA musical desligada.'); }
import { createGithubStore } from './githubstore.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUB = fs.existsSync(path.join(DIR, 'public')) ? path.join(DIR, 'public') : DIR;
const PORT = Number(process.env.PORT) || 3000;
const FILE = process.env.DATA_FILE || path.join(DIR, 'data.json');
const ENV_DEV_NAME = (process.env.DEV_NAME || '').trim();
const DEV_NAME = (!ENV_DEV_NAME || /^(seunome|ibertox|admin|dono)$/i.test(ENV_DEV_NAME)) ? 'IIBERTOX' : ENV_DEV_NAME;
// Senha do Dono: SÓ vem da variável de ambiente DEV_PASS (nunca escrita no código).
const DEV_PASS = (process.env.DEV_PASS || '').trim();
const isValidOwnerPass = (pw) => !!DEV_PASS && pw === DEV_PASS;
const CARGOS = ['Viajante', 'Sentinela', 'Comandante', 'Arconte', 'Celestial', 'Arquiteto', 'Dono', 'Branca', 'Preta', 'Azul Escuro', 'Laranja Escura', 'Galáxia Cósmica', 'Fogo Vivo', 'Gelo Cristal', 'Pôr do Sol', 'Oceano Profundo', 'Lava Vulcânica', 'Holográfico', 'Neon Pulsante'];
const R = { GUARD: 1, MOD: 2, IMP: 3, SOB: 4, ARQ: 5, DEV: 6 };
const MAX_CARGO = 18; // 0..6 antigos + prestígio 7..10 + 8 autoridades especiais de efeito 11..18 (Galáxia Cósmica..Neon Pulsante)
// Autoridade do Dono: savedCargo = guarda do Dono (sempre 6 = Dono, poder
// máximo); earnedCargo = autoridade CONQUISTADA jogando (Viajante..Arquiteto e
// prestígio Branca..Neon Pulsante, nunca 6), que é para onde ele cai no
// /sairdono. As duas ficam salvas na conta e NUNCA são apagadas por
// /sairdono, /dono, reinício ou restauração de backup.
// Progresso de autoridade: sobe jogando (ações dos minijogos) e com estrelas,
// por TODAS as autoridades de prestígio. O Dono (6) nunca é automático — é só
// do Gilberto — então o caminho pula do Arquiteto (5) para a Branca (7):
// Viajante→Sentinela→Comandante→Arconte→Celestial→Arquiteto→Branca→Preta→
// Azul Escuro→Laranja Escura→Galáxia Cósmica→Fogo Vivo→Gelo Cristal→
// Pôr do Sol→Oceano Profundo→Lava Vulcânica→Holográfico→Neon Pulsante.
const AUTO_PATH = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
// Pontos para sair de cada autoridade rumo à próxima (1 estrela = 10 pontos).
// Acumulado em estrelas: Sentinela 10 · Comandante 30 · Arconte 70 ·
// Celestial 140 · Arquiteto 250 · Branca 410 · Preta 630 · Azul Escuro 930 ·
// Laranja Escura 1330 · Galáxia Cósmica 1800 · Fogo Vivo 2400 ·
// Gelo Cristal 3200 · Pôr do Sol 4200 · Oceano Profundo 5500 ·
// Lava Vulcânica 7200 · Holográfico 9500 · Neon Pulsante 12500.
const AUTO_NEED = { 0: 100, 1: 200, 2: 400, 3: 700, 4: 1100, 5: 1600, 7: 2200, 8: 3000, 9: 4000, 10: 4700, 11: 6000, 12: 8000, 13: 10000, 14: 13000, 15: 17000, 16: 23000, 17: 30000 };
const STAR_POINTS = 10;                       // 1 estrela = 10 pontos de progresso
const PLAY_POINTS = 1;                        // 1 ação de jogo = 1 ponto
const PLAY_POINT_GAP_MS = 2000;               // limite: no máximo 1 ponto a cada 2s por jogador
const nextAutoCargo = (c) => { const i = AUTO_PATH.indexOf(c); return i >= 0 && i < AUTO_PATH.length - 1 ? AUTO_PATH[i + 1] : null; };
// Pontos acumulados para ALCANÇAR a autoridade c partindo de Viajante.
const reachCost = (c) => { let s = 0; for (const p of AUTO_PATH) { if (p === c) break; s += AUTO_NEED[p] || 0; } return s; };
// Autoridade que progride: no modo Dono (cargo 6) quem progride é a conquistada.
const effCargo = (u) => ((u?.cargo || 0) === R.DEV ? (u.earnedCargo || 0) : (u?.cargo || 0));
const normNameKey = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const validSavedCargo = (v) => (Number(v) >= R.DEV && Number(v) <= MAX_CARGO) ? Math.trunc(Number(v)) : 0;
function normalizeOwnerAuthority(u) {
  if (!u || typeof u !== 'object') return u;
  u.cargo = Math.min(MAX_CARGO, Math.max(0, Math.trunc(Number(u.cargo) || 0)));
  u.savedVip = !!u.savedVip;
  // Conta IIBERTOX só nasce com a senha do Dono: o nome prova a marca mesmo em
  // conta antiga (de antes da marca isOwner existir).
  u.isOwner = !!u.isOwner || normNameKey(u.name) === normNameKey(DEV_NAME);
  // Autoridade conquistada: prestígio 0..18, nunca Dono (6). Guarda antiga
  // 7..18 era prestígio guardado — dobra para a conquistada, sem perder nada.
  let earned = Math.min(MAX_CARGO, Math.max(0, Math.trunc(Number(u.earnedCargo) || 0)));
  if (earned === R.DEV) earned = R.ARQ;
  const saved = validSavedCargo(u.savedCargo);
  if (saved > R.DEV) earned = Math.max(earned, saved);
  if (u.cargo !== R.DEV) earned = Math.max(earned, u.cargo);
  if ((Number(u.stars) || 0) * STAR_POINTS >= AUTO_NEED[0]) earned = Math.max(earned, R.GUARD);
  u.earnedCargo = earned;
  // A guarda do Dono é sempre o cargo Dono (6), poder máximo. O prestígio
  // 7..18 vive na autoridade conquistada, para onde o /sairdono cai — assim
  // voltar com /dono nunca deixa o Dono sem poderes.
  u.savedCargo = u.isOwner ? R.DEV : 0;
  if (u.isOwner && u.cargo === R.DEV) u.savedVip = u.savedVip || !!u.vip;
  return u;
}
// Cargo 7-18 é só aparência/prestígio: o poder máximo continua sendo o Dono (6).
// Para permissões, quem tem 7-18 vale como Arquiteto (5) — nunca como Dono.
const permCargo = (c) => (c === R.DEV ? R.DEV : Math.min(c || 0, R.ARQ));
const TYPES = ['chat', 'prison', 'vip', 'bowling', 'cannon', 'zombie', 'fishing', 'cave', 'soccer', 'rato'];

// ---------- Economia dos minijogos (ajuste aqui) ----------
// Multiplica as recompensas de TODOS os minijogos (boliche, zumbi, pesca, canhão, futebol, caverna).
// 1 = como era · 0.5 = metade. Cosmos são arredondados de forma justa
// (ex.: 0,5 de 1 Cosmos = 50% de chance de 1 Cosmos), então a média bate com o valor configurado.
const GAME_ECON = { coins: 0.5, unigema: 0.5, keys: 0.5 };
const gameCoins = (n) => (n > 0 ? Math.floor(n * GAME_ECON.coins + Math.random()) : 0);

let db = {
  users: {},
  planets: [
    ...[1, 2, 3, 4].map((i) => ({ n: `Novato ${i}`, t: 'chat' })),
    { n: 'Boliche', t: 'bowling' },
    { n: 'Canhão', t: 'cannon' },
    { n: 'Zumbis', t: 'zombie' },
    { n: 'Pesca', t: 'fishing' },
    { n: 'Caverna do Guardião', t: 'cave' },
    { n: 'Futebol', t: 'soccer' },
    { n: 'Acertar o Rato', t: 'rato', icon: '🐭' },
    { n: 'Prisão 1', t: 'prison' },
    { n: 'Salão VIP', t: 'vip' },
  ],
  guilds: {},
  topics: [],
  reports: [],
  plugNovato: { enabled: true, exemptOwner: true, exemptMods: false, kickedCount: 0 },
};
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch {}
// Backup das contas no GitHub privado (sem Firebase nem credenciais Google).
const gh = createGithubStore({
  token: process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPO,
  branch: process.env.GITHUB_BRANCH, path: process.env.GITHUB_DATA_PATH, apiBase: process.env.GITHUB_API_BASE,
});
// ---------- rotação das chaves das contas (invalida chaves vazadas) ----------
// A chave da conta vazava para outros jogadores (corrigido na proteção contra
// hackers). Quem pegou uma chave antiga ainda poderia usá-la, então TODAS as
// contas ganham uma chave nova uma única vez (marcador db.keyRotation) e a
// chave antiga para de funcionar. Código da conta e senha não mudam: a pessoa
// entra de novo e recebe a chave nova. Todas as referências internas por
// chave (amigos, guilda, família, planeta, Correio, denúncias, silenciar/
// bloquear, códigos, pedidos, tópicos, posts, decoração...) são remapeadas.
const KEY_ROTATION_V = 1;
// Campos de texto livre nunca são remapeados: se um texto antigo tiver uma
// chave velha escrita, ela já não vale nada — trocar pelo valor novo vazaria
// a chave nova para quem lê o texto.
const KEY_REMAP_SKIP = new Set(['txt', 'text', 'msg', 'message', 'body', 'caption', 'bio', 'desc', 'description', 'title', 'name', 'authorName', 'fromName', 'toName', 'ownerName', 'leaderName', 'byName', 'reason', 'photo', 'gallery', 'data', 'passHash', 'code', 'pass']);
function remapKeysDeep(node, map, field = '') {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const v = node[i];
      if (typeof v === 'string') { if (!KEY_REMAP_SKIP.has(field) && map.has(v)) node[i] = map.get(v); }
      else remapKeysDeep(v, map, field);
    }
    return node;
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (typeof v === 'string') {
      if (!KEY_REMAP_SKIP.has(k) && map.has(v)) node[k] = map.get(v);
    } else if (v && typeof v === 'object') remapKeysDeep(v, map, k);
    const nk = map.has(k) ? map.get(k) : k;
    if (nk !== k) { node[nk] = node[k]; delete node[k]; }
  }
  return node;
}
// Identidade estável da conta entre snapshots: o código da conta (não muda na
// rotação). Sem código (conta muito antiga), cai para a própria chave.
const accIdentity = (acc, fallbackKey) => (acc && typeof acc.code === 'string' && acc.code) ? 'code:' + acc.code : 'key:' + (acc?.key || fallbackKey || '');
function rotateAllAccountKeys() {
  if ((Number(db.keyRotation?.v) || 0) >= KEY_ROTATION_V) return 0;
  const map = new Map();
  for (const acc of [...Object.values(db.users || {}), ...Object.values(db.deletedUsers || {})]) {
    const old = acc?.key;
    if (typeof old === 'string' && old && !map.has(old)) map.set(old, crypto.randomUUID());
  }
  for (const k of [...Object.keys(db.users || {}), ...Object.keys(db.deletedUsers || {})]) {
    if (!map.has(k)) map.set(k, crypto.randomUUID());
  }
  if (map.size) remapKeysDeep(db, map);
  for (const [k, acc] of Object.entries(db.users || {})) if (acc && typeof acc === 'object') acc.key = k;
  for (const [k, acc] of Object.entries(db.deletedUsers || {})) if (acc && typeof acc === 'object') acc.key = k;
  db.keyRotation = { v: KEY_ROTATION_V, at: Date.now() };
  return map.size;
}

// Junta o backup do GitHub com o que já existe aqui (mantém a versão mais
// recente de cada conta). A mesclagem é pela identidade (código da conta),
// não só pela chave: um backup anterior à rotação não duplica a conta nem
// ressuscita a chave vazada — a versão vencedora de um snapshot sem rotação
// ganha uma chave nova e todas as referências antigas são remapeadas.
const applyCloud = (cloud) => {
  const local = db;
  const localRot = Number(local.keyRotation?.v) || 0;
  const cloudRot = Number(cloud.keyRotation?.v) || 0;
  const rotated = Math.max(localRot, cloudRot) >= KEY_ROTATION_V;
  db = { ...local, ...cloud };
  const mergeAccounts = (localMap, cloudMap, stampField) => {
    const byId = new Map(); // identidade -> { acc, side, stamp, versions }
    const seenKeys = new Map(); // identidade -> chaves históricas vistas
    const add = (mapObj, side) => {
      for (const [k, acc] of Object.entries(mapObj || {})) {
        if (!acc || typeof acc !== 'object') continue;
        const id = accIdentity(acc, k);
        if (!seenKeys.has(id)) seenKeys.set(id, new Set());
        if (acc.key) seenKeys.get(id).add(acc.key);
        seenKeys.get(id).add(k);
        const stamp = Number(acc[stampField]) || 0;
        const cur = byId.get(id);
        if (!cur) byId.set(id, { acc, side, stamp, versions: [acc] });
        else {
          cur.versions.push(acc);
          if (stamp > cur.stamp || (stamp === cur.stamp && side === 'local')) { cur.acc = acc; cur.side = side; cur.stamp = stamp; }
        }
      }
    };
    add(cloudMap, 'cloud');
    add(localMap, 'local');
    return { byId, seenKeys };
  };
  const usersM = mergeAccounts(local.users, cloud.users, 'savedAt');
  const deletedM = mergeAccounts(local.deletedUsers, cloud.deletedUsers, 'deletedAt');
  // Conta ativa não fica também na lixeira (restaurada não ressuscita apagada).
  for (const id of usersM.byId.keys()) deletedM.byId.delete(id);
  const finalUsers = {}, finalDeleted = {}, finalKeyById = new Map();
  const decide = (merged, target) => {
    for (const [id, { acc, side }] of merged.byId) {
      const sideRotated = (side === 'local' ? localRot : cloudRot) >= KEY_ROTATION_V;
      let finalKey = acc.key;
      // Veio de snapshot anterior à rotação: a chave velha (possivelmente
      // vazada) nunca volta — ganha uma nova na hora.
      if (rotated && !sideRotated) finalKey = crypto.randomUUID();
      if (!finalKey) finalKey = crypto.randomUUID();
      acc.key = finalKey;
      target[finalKey] = acc;
      finalKeyById.set(id, finalKey);
    }
  };
  decide(usersM, finalUsers);
  decide(deletedM, finalDeleted);
  // A guarda da autoridade do Dono nunca regride numa restauração: a versão
  // vencedora herda o maior valor entre as versões da mesma conta.
  for (const { acc, versions } of usersM.byId.values()) {
    if (versions.length < 2) continue;
    acc.isOwner = versions.some((v) => v.isOwner);
    acc.savedCargo = Math.max(...versions.map((v) => validSavedCargo(v.savedCargo)));
    acc.savedVip = versions.some((v) => v.savedVip);
    acc.earnedCargo = Math.max(...versions.map((v) => Number(v.earnedCargo) || 0));
    // Estrelas já convertidas em progresso: fica o maior marcador, para a
    // migração retroativa não creditar a mesma estrela duas vezes.
    if (versions.some((v) => v.progressStars != null)) acc.progressStars = Math.max(...versions.map((v) => Number(v.progressStars) || 0));
  }
  db.users = finalUsers;
  db.deletedUsers = finalDeleted;
  // Referências a qualquer chave histórica da pessoa apontam para a final.
  const keyMap = new Map();
  for (const merged of [usersM, deletedM]) {
    for (const [id, keys] of merged.seenKeys) {
      const fk = finalKeyById.get(id);
      if (!fk) continue;
      for (const old of keys) if (old && old !== fk) keyMap.set(old, fk);
    }
  }
  if (keyMap.size) remapKeysDeep(db, keyMap);
  if (rotated) db.keyRotation = (localRot >= cloudRot ? local.keyRotation : cloud.keyRotation) || { v: KEY_ROTATION_V, at: Date.now() };
  else delete db.keyRotation;
  for (const u of Object.values(db.users)) { try { normalizeUser(u); } catch { normalizeOwnerAuthority(u); } }
  // Coleções que o backup antigo pode não ter.
  db.orders = Array.isArray(db.orders) ? db.orders : [];
  db.guilds = (db.guilds && typeof db.guilds === 'object') ? db.guilds : {};
  db.giftCodes = (db.giftCodes && typeof db.giftCodes === 'object') ? db.giftCodes : {};
  db.caveRedeemCodes = (db.caveRedeemCodes && typeof db.caveRedeemCodes === 'object') ? db.caveRedeemCodes : {};
  db.vipCodes = (db.vipCodes && typeof db.vipCodes === 'object') ? db.vipCodes : {};
  db.reports = Array.isArray(db.reports) ? db.reports : [];
  db.topics = Array.isArray(db.topics) ? db.topics : [];
  db.planets = Array.isArray(db.planets) ? db.planets : [];
};
let ghRestoreTimer = null;
let ghStartup = null; // resultado da leitura inicial, aplicado logo depois que o banco termina de montar
if (gh.enabled) {
  console.log(`[backup] backup ativo: repositório ${gh.repo}${gh.branch ? ` (branch ${gh.branch})` : ''}.`);
  for (let tent = 1; tent <= 3 && !ghStartup; tent++) { // tenta até 3 vezes antes de passar para as tentativas em segundo plano
    try { ghStartup = { cloud: await Promise.race([gh.restore(), new Promise((_, rej) => setTimeout(() => rej(new Error('GitHub demorou mais de 15 s')), 15000))]) }; }
    catch (e) { console.error(`[backup] leitura inicial, tentativa ${tent} falhou:`, e.message); if (tent < 3) await new Promise((r) => setTimeout(r, 3000)); }
  }
  if (ghStartup) {
    if (ghStartup.cloud && typeof ghStartup.cloud === 'object') {
      applyCloud(ghStartup.cloud);
      console.log(`[backup] restaurado: ${Object.keys(db.users).length} conta(s) carregada(s) do backup (branch ${gh.branch}).`);
    } else {
      console.log(`[backup] conexão OK (branch ${gh.branch}); ainda não há backup, o primeiro será criado em instantes.`);
    }
  } else {
    console.error('[backup] NÃO foi possível ler o backup. As contas não serão enviadas até a leitura funcionar (para não apagar o backup). Nova tentativa a cada 60 s. Confira GITHUB_TOKEN e GITHUB_REPO.');
    // Continua tentando em segundo plano; quando conseguir, restaura e passa a salvar.
    ghRestoreTimer = setInterval(async () => {
      try {
        const cloud = await gh.restore();
        clearInterval(ghRestoreTimer); ghRestoreTimer = null;
        if (cloud && typeof cloud === 'object') {
          applyCloud(cloud);
          // O backup pode trazer planeta pessoal órfão/de conta deletada:
          // coloca à venda já, sem esperar reinício nem a próxima lista.
          try { migrateOrphanPersonalPlanetsForSale(); pushPlanets(); } catch {}
          // E contas com estrela suficiente sobem de autoridade já (retroativo).
          try { migrateAllAuthorityProgress(); } catch {}
        }
        console.log(`[backup] leitura funcionou: ${Object.keys(db.users || {}).length} conta(s) no servidor; backup religado.`);
        gh.schedule(true);
      } catch (e) { console.error('[backup] ainda sem acesso ao backup:', e.message); }
    }, 60000);
    ghRestoreTimer.unref?.();
  }
} else {
  console.warn('Backup remoto desativado: defina GITHUB_TOKEN e GITHUB_REPO para preservar contas entre reinícios/deploys no Render.');
}

if (!Array.isArray(db.planets)) db.planets = [];
db.planets = db.planets.filter((p) => p && typeof p.n === 'string' && TYPES.includes(p.t));
// Prisões 1 a 3 sempre existem (idempotente).
for (const n of ['Prisão 1', 'Prisão 2', 'Prisão 3']) if (!db.planets.some((p) => p.n === n)) db.planets.push({ n, t: 'prison' });
if (!db.planets.length) {
  db.planets = [
    ...[1, 2, 3, 4].map((i) => ({ n: `Novato ${i}`, t: 'chat' })),
    { n: 'Boliche', t: 'bowling' },
    { n: 'Canhão', t: 'cannon' },
    { n: 'Zumbis', t: 'zombie' },
    { n: 'Pesca', t: 'fishing' },
    { n: 'Caverna do Guardião', t: 'cave' },
    { n: 'Futebol', t: 'soccer' },
    { n: 'Acertar o Rato', t: 'rato', icon: '🐭' },
    { n: 'Prisão 1', t: 'prison' },
    { n: 'Salão VIP', t: 'vip' },
  ];
}
if (!db.planets.some((p) => p.t === 'zombie')) db.planets.push({ n: 'Zumbis', t: 'zombie' });
if (!db.planets.some((p) => p.t === 'fishing')) db.planets.push({ n: 'Pesca', t: 'fishing' });
if (!db.planets.some((p) => p.t === 'cave')) db.planets.push({ n: 'Caverna do Guardião', t: 'cave' });
if (!db.planets.some((p) => p.t === 'soccer')) db.planets.push({ n: 'Futebol', t: 'soccer' });
if (!db.planets.some((p) => p.t === 'rato')) db.planets.push({ n: 'Acertar o Rato', t: 'rato', icon: '🐭' });
// Planetas sociais oficiais adicionados nesta versão (preserva planetas já criados).
for (const p of [
  { n: 'Lar Feliz', t: 'chat', icon: '🏡' },
  { n: 'Raio de Sol', t: 'chat', icon: '☀️' },
  { n: 'Bate-papo Universo', t: 'chat', icon: '🌌' },
  { n: 'Solstício', t: 'chat', icon: '🌅' },
  { n: 'VOIDX', t: 'chat', icon: '🕳️' },
  { n: 'Caurion', t: 'chat', icon: '🪐' },
]) if (!db.planets.some((x) => x.n.toLowerCase() === p.n.toLowerCase())) db.planets.push(p);

db.caveRedeemCodes ||= {};
db.giftCodes ||= {};
db.vipCodes ||= {};
db.guilds ||= {};
db.topics = Array.isArray(db.topics) ? db.topics.filter((t) => !(t.official && t.id === 1)) : [];
db.posts = Array.isArray(db.posts) ? db.posts : [];
db.reports = Array.isArray(db.reports) ? db.reports : [];
db.helpReqs = Array.isArray(db.helpReqs) ? db.helpReqs : [];
db.feedbacks = Array.isArray(db.feedbacks) ? db.feedbacks : [];
db.aiSongs = Array.isArray(db.aiSongs) ? db.aiSongs : [];
db.plugNovato = { enabled: true, exemptOwner: true, exemptMods: false, kickedCount: 0, ...(db.plugNovato || {}) };
// Contas apagadas (lixeira): ficam aqui 30 dias para o Dono restaurar; depois somem para sempre.
db.deletedUsers = (db.deletedUsers && typeof db.deletedUsers === 'object' && !Array.isArray(db.deletedUsers)) ? db.deletedUsers : {};
const DELETED_KEEP_MS = 30 * 86400000; // 30 dias


// Código curto da conta (login sem senha, estilo Galaxy). Ex.: K7QX-M3PA
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function genLoginCode() {
  const used = new Set([...Object.values(db.users || {}), ...Object.values(db.deletedUsers || {})].map((x) => x?.code || x?.snap?.code).filter(Boolean));
  for (;;) {
    const b = crypto.randomBytes(8); let c = '';
    for (let i = 0; i < 8; i++) c += CODE_CHARS[b[i] % CODE_CHARS.length];
    if (!used.has(c)) return c;
  }
}
const fmtCode = (c) => (c ? `${c.slice(0, 4)}-${c.slice(4)}` : '');
const userByCode = (c) => { const n = normCode(c); return n.length === 8 ? Object.values(db.users).find((x) => x.code === n) : null; };
// O cliente identifica o outro jogador pelo NOME (a chave da conta não sai do
// servidor). Aceita chave antiga também, para cliente desatualizado não quebrar.
const userByNameOrKey = (v) => db.users[v] || Object.values(db.users).find((x) => norm(x.name) === norm(v)) || null;

function normalizeUser(u) {
  if (!u || typeof u !== 'object') return;
  if (!u.code || !/^[A-Z2-9]{8}$/.test(u.code)) u.code = genLoginCode();
  if (!Array.isArray(u.gallery)) u.gallery = [];
  u.favPlanets = Array.isArray(u.favPlanets) ? u.favPlanets.filter((x) => typeof x === 'string').slice(0, 30) : [];
  u.decorInv = (u.decorInv && typeof u.decorInv === 'object') ? u.decorInv : {};
  u.driving = null;
  u.cargo = Math.min(MAX_CARGO, Math.max(0, Math.trunc(Number(u.cargo) || 0)));
  u.lastSeen = Number(u.lastSeen) || 0;
  u.profileViews = Array.isArray(u.profileViews) ? u.profileViews.filter((v) => v && v.key && v.name).slice(0, 30) : [];
  u.profileViewsTotal = Math.max(0, Number(u.profileViewsTotal) || 0);
  u.vipPermanent = !!u.vipPermanent;
  if (u.vipPermanent) u.vip = true;
  // Marca de Dono + guarda (savedCargo) + autoridade conquistada (earnedCargo):
  // sobrevivem a /sairdono, troca de nome, reinício e restauração de backup.
  normalizeOwnerAuthority(u);
  u.coins = Number(u.coins) || 0;
  u.uc = Number(u.uc) || 0;
  u.stars = Number(u.stars) || 0;
  u.ranking1000Reward = !!u.ranking1000Reward;
  // Coleção: quantas vezes já trocou a coleção completa (a troca é repetível).
  // Quem já tinha trocado no sistema antigo (colecDone) conta como 1.
  u.colecDone = Array.isArray(u.colecDone) ? u.colecDone : [];
  u.colecInfoOn = !!u.colecInfoOn; // cartão da coleção aparece na info/perfil (interruptor "Ativar na Info")
  u.infoFavorites = Array.isArray(u.infoFavorites) ? [...new Set(u.infoFavorites.filter((x) => typeof x === 'string' && x.length <= 160))].slice(0, 30) : [];
  u.colecTradeCount = Math.max(0, Math.trunc(Number(u.colecTradeCount) || 0)) || (u.colecDone.includes('reliquias_crepusculo') ? 1 : 0);
  u.progress = Math.max(0, Number(u.progress) || 0);
  u.chests = Number(u.chests) || 0;
  u.vipChestAt = Number(u.vipChestAt) || 0; // última abertura do Baú VIP (cooldown de 1h)
  u.inv ||= {};
  u.tools = Array.isArray(u.tools) ? u.tools : [];
  u.items = Array.isArray(u.items) ? u.items : [];
  u.balls = Array.isArray(u.balls) && u.balls.length ? u.balls : ['verde', 'vermelha'];
  // Migração das bolas (dez/2026): preta removida (reembolso de 80 Cosmos, 1 vez);
  // prata → branca, gold → amarela, fire → fogo. Roda 1 vez na inicialização:
  // depois da migração não sobra chave antiga, então não repete o reembolso.
  {
    const mig = { prata: 'branca', gold: 'amarela', fire: 'fogo' };
    const validas = ['verde', 'vermelha', 'eletrica', 'branca', 'amarela', 'fogo', 'cosmica'];
    if (u.balls.includes('preto')) { u.balls = u.balls.filter((b) => b !== 'preto'); u.coins = (Number(u.coins) || 0) + 80; }
    u.balls = [...new Set(u.balls.map((b) => mig[b] || b).filter((b) => validas.includes(b)))];
    if (!u.balls.length) u.balls = ['verde', 'vermelha'];
  }
  u.armas = Array.isArray(u.armas) && u.armas.length ? u.armas : ['pistola'];
  u.varas = Array.isArray(u.varas) && u.varas.length ? u.varas : ['vara_bambu'];
  u.unlockedChars = Array.isArray(u.unlockedChars) && u.unlockedChars.length ? u.unlockedChars : ['piloto', 'estrela'];
  u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
  u.best.fishing ||= 0;
  u.mail = Array.isArray(u.mail) ? u.mail : [];
  u.friends = Array.isArray(u.friends) ? u.friends : [];
  u.friendReqs = Array.isArray(u.friendReqs) ? u.friendReqs : [];
  u.family = u.family && typeof u.family === 'object' ? u.family : {};
  u.family.spouse = u.family.spouse || null;
  u.family.parents = Array.isArray(u.family.parents) ? u.family.parents : [];
  u.family.children = Array.isArray(u.family.children) ? u.family.children : [];
  u.famReqs = Array.isArray(u.famReqs) ? u.famReqs : [];
  // Correio: pessoas silenciadas/bloqueadas no PV (chaves de conta; valem ao sair e entrar).
  u.mailMuted = Array.isArray(u.mailMuted) ? [...new Set(u.mailMuted.filter((x) => typeof x === 'string'))].slice(0, 200) : [];
  u.mailBlocked = Array.isArray(u.mailBlocked) ? [...new Set(u.mailBlocked.filter((x) => typeof x === 'string'))].slice(0, 200) : [];
  u.guildInvites = Array.isArray(u.guildInvites) ? u.guildInvites : [];
  u.redeemed = Array.isArray(u.redeemed) ? u.redeemed : [];
  u.createdAt ||= Date.now();
  u.savedAt ||= Date.now();
}
for (const u of Object.values(db.users || {})) normalizeUser(u);

// Troca a chave de todas as contas uma única vez (invalida as que vazaram).
// Roda depois da restauração do backup e antes de salvar/backup de novo,
// então o backup já nasce com as chaves novas. Sessão aberta com chave
// antiga cai para a tela de entrada; código e senha continuam os mesmos.
{
  const rotatedKeys = rotateAllAccountKeys();
  if (rotatedKeys) console.log(`[segurança] chave de ${rotatedKeys} conta(s) trocada; chaves antigas invalidadas.`);
  // Grava o banco já mesclado/rotacionado: um reinício logo em seguida não
  // volta ao arquivo anterior à rotação nem ao backup antigo.
  try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); }
  catch (e) { console.error('erro ao salvar o banco na partida:', e.message); }
}

// ---------- divulgação do Discord ----------
const DISCORD_RE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,32}$/i;
db.discord = { url: process.env.DISCORD_URL || 'https://discord.gg/V28vGAvy', auto: true, ...(db.discord || {}) };
const discordMsg = () => `💬 Entre no nosso Discord e fique por dentro de tudo!\n${db.discord.url}`;

if (gh.enabled) { gh.attach(() => db); if (ghStartup) gh.schedule(true); } // salva logo na partida, mesmo sem ninguém criar conta
let timer;
const markAccountsSaved = () => {
  const stamp = Date.now();
  for (const account of Object.values(db.users || {})) {
    if (account && typeof account === 'object') account.savedAt = stamp;
  }
};
const persistLocal = () => {
  try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); }
  catch (e) { console.error('erro ao salvar:', e.message); }
};
const flushAll = async () => {
  clearTimeout(timer);
  persistLocal();
  await gh.flush();
};
const save = () => {
  markAccountsSaved();
  clearTimeout(timer);
  timer = setTimeout(() => {
    persistLocal();
    gh.schedule(false);
  }, 400);
};
const saveNow = () => {
  markAccountsSaved();
  clearTimeout(timer);
  persistLocal();
  gh.schedule(true);
  return Promise.resolve(false);
};

const online = new Map(); // key -> { res, room, g, pos, typingUntil }
const send = (res, ev, d) => { try { res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch {} };
const sendTo = (k, ev, d) => { const o = online.get(k); if (o) send(o.res, ev, d); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Senha de conta: scrypt com salt (lento de quebrar). Formato antigo (sha256
// puro, 64 hex) continua aceito no login e é trocado pelo novo na hora.
const hashPass = (pw) => {
  const salt = crypto.randomBytes(16);
  const dk = crypto.scryptSync(String(pw || ''), salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${dk.toString('base64')}`;
};
const verifyPass = (pw, stored) => {
  if (!stored || typeof stored !== 'string') return false;
  try {
    if (stored.startsWith('scrypt$')) {
      const [, N, r, p, saltB64, dkB64] = stored.split('$');
      const dk = Buffer.from(dkB64, 'base64');
      const calc = crypto.scryptSync(String(pw || ''), Buffer.from(saltB64, 'base64'), dk.length, { N: +N, r: +r, p: +p });
      return dk.length === calc.length && crypto.timingSafeEqual(dk, calc);
    }
    const legacy = crypto.createHash('sha256').update(String(pw || '')).digest();
    const old = Buffer.from(stored, 'hex');
    return old.length === legacy.length && crypto.timingSafeEqual(old, legacy);
  } catch { return false; }
};
const passNeedsUpgrade = (stored) => !!stored && !String(stored).startsWith('scrypt$');

// ---------- apagar conta / lixeira (30 dias) / recuperar conta ----------
// A conta apagada NÃO é destruída na hora: vai inteira para db.deletedUsers
// (código, senha, e-mail, itens, Cosmos, UniGemas, amigos, recordes) e só o
// Dono pode restaurar. Depois de 30 dias o purge apaga para sempre.
const findDeletedByName = (name) => {
  const e = Object.entries(db.deletedUsers || {}).find(([, r]) => norm(r?.name) === norm(name));
  return e ? { key: e[0], rec: e[1] } : null;
};
const PLANET_SALE_PRICE = 0.5; // UniGemas: planeta de conta apagada entra à venda por este preço
const PLANET_OWNER_SALE_MIN = 0.5;
const PLANET_OWNER_SALE_MAX = 100000;
const clearPlanetSale = (p) => { delete p.forSale; delete p.salePrice; delete p.saleAt; delete p.saleByOwner; delete p.saleSellerKey; };
const validOwnerSalePrice = (v) => {
  const n = typeof v === 'string' ? Number(v.trim().replace(',', '.')) : Number(v);
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  if (cents < Math.round(PLANET_OWNER_SALE_MIN * 100) || cents > Math.round(PLANET_OWNER_SALE_MAX * 100)) return null;
  return cents / 100;
};
const fmtSaleUG = (v) => (Math.round((Number(v) || 0) * 100) / 100).toFixed(2).replace('.', ',');
// Planetas oficiais/do sistema: nunca entram à venda, mesmo se um dado antigo
// tiver deixado algum campo de dono neles por engano.
const SYSTEM_PLANET_NAMES = new Set([
  'Novato 1', 'Novato 2', 'Novato 3', 'Novato 4',
  'Boliche', 'Canhão', 'Zumbis', 'Pesca', 'Caverna do Guardião', 'Futebol',
  'Prisão 1', 'Prisão 2', 'Prisão 3', 'Prisão 4', 'Prisão 5',
  'Prisão 6', 'Prisão 7', 'Prisão 8', 'Prisão 9', 'Prisão 10',
  'Salão VIP', 'Lar Feliz', 'Raio de Sol', 'Bate-papo Universo',
  'Solstício', 'VOIDX', 'Caurion',
].map((n) => norm(n)));
const isSystemPlanet = (p) => (SYSTEM_PLANET_NAMES.has(norm(p?.n)) && !p?.theme && !p?.personal) || (p?.t !== 'chat' && !p?.theme && !p?.personal);
// Planeta comprado por jogador sempre nasce com theme (inclusive temas antigos
// que já saíram da Loja). Dono/supervisores também só existem em planeta pessoal:
// supervisor só o dono nomeia. Isso identifica o planeta pessoal mesmo quando a
// versão antiga apagou o dono (owner = null) ao deletar a conta.
const isPersonalPlanet = (p) => !isSystemPlanet(p) && !!(p?.personal || p?.theme || p?.owner || p?.ownerKey || p?.ownerName || (Array.isArray(p?.supervisors) && p.supervisors.length));
function resolvePlanetOwnerKey(p) {
  // Aceita os formatos que um dado antigo pode ter: owner = chave da conta,
  // ownerKey, ou só o nome do dono guardado em owner/ownerName.
  const raw = [p?.owner, p?.ownerKey, p?.ownerName].find((x) => typeof x === 'string' && x.trim());
  if (!raw) return null;
  if (db.users?.[raw] || db.deletedUsers?.[raw]) return raw;
  const byKeyField = [...Object.values(db.users || {}), ...Object.values(db.deletedUsers || {})].find((u) => u?.key === raw);
  if (byKeyField) return byKeyField.key;
  const byName = Object.entries(db.users || {}).find(([, u]) => norm(u?.name) === norm(raw))
    || Object.entries(db.deletedUsers || {}).find(([, u]) => norm(u?.name) === norm(raw));
  return byName ? byName[0] : null;
}
function putDeletedPlanetsForSale(key, finalize = false) {
  let n = 0;
  for (const p of db.planets || []) {
    if (p.owner !== key || isSystemPlanet(p)) continue;
    // O planeta entra à venda na hora em que a conta vai para a lixeira. Enquanto
    // não for comprado, o vínculo com a conta apagada fica guardado: se ela for
    // restaurada, o planeta sai da venda e volta ao dono. Na purga definitiva,
    // um planeta ainda não vendido continua à venda, já sem esse vínculo.
    if (finalize) { p.owner = null; p.pass = null; p.supervisors = []; }
    if (!p.forSale || p.saleByOwner) p.saleAt = Date.now();
    p.forSale = true; p.salePrice = PLANET_SALE_PRICE; delete p.saleByOwner; delete p.saleSellerKey;
    n++;
  }
  return n;
}
function purgeDeletedAccount(key) {
  const rec = (db.deletedUsers || {})[key];
  if (!rec) return null;
  putDeletedPlanetsForSale(key, true);
  for (const [code, vc] of Object.entries(db.vipCodes || {})) if (vc?.key === key) delete db.vipCodes[code];
  delete db.deletedUsers[key];
  try { pushPlanets(); } catch {}
  return rec;
}
function purgeExpiredDeleted() {
  const now = Date.now(); let n = 0;
  for (const [key, rec] of Object.entries(db.deletedUsers || {})) {
    if (rec && (rec.expiresAt || 0) < now) { purgeDeletedAccount(key); n++; }
  }
  return n;
}
const deletedListView = () => Object.entries(db.deletedUsers || {}).map(([key, r]) => ({
  name: r.name, deletedAt: r.deletedAt, deletedBy: r.deletedBy, reason: r.reason || '',
  expiresAt: r.expiresAt, daysLeft: Math.max(0, Math.ceil(((r.expiresAt || 0) - Date.now()) / 86400000)),
})).sort((a, b) => b.deletedAt - a.deletedAt);
function cleanupDeletedReferences(key) {
  // Desconecta (igual ao banir) e limpa referências para nada ficar apontando para uma conta que não existe.
  releaseDriving(key);
  const to = online.get(key);
  if (to) { const oldRoom = to.room; try { to.res.end(); } catch {} online.delete(key); if (oldRoom) pushRoom(oldRoom); pushPlanets(); }
  for (const p of db.planets) {
    // O planeta pessoal entra à venda assim que a conta vai para a lixeira (em
    // moveAccountToTrash), mas o vínculo com o dono apagado fica guardado até a
    // compra ou a purga. Supervisores dele também ficam até um desses momentos,
    // para a restauração sem venda devolver o planeta como estava.
    if (p.owner !== key) p.supervisors = (p.supervisors || []).filter((x) => x !== key);
  }
  for (const [gid, g] of Object.entries(db.guilds || {})) {
    if (!(g.members || []).includes(key) && g.leaderKey !== key) continue;
    g.members = (g.members || []).filter((x) => x !== key);
    g.officers = (g.officers || []).filter((x) => x !== key);
    if (g.leaderKey === key) g.leaderKey = (g.officers[0] || g.members[0] || null);
    if (!g.leaderKey || !g.members.length) delete db.guilds[gid];
  }
  for (const other of Object.values(db.users)) {
    if (!other || other.key === key) continue;
    other.friends = (other.friends || []).filter((x) => x !== key);
    other.friendReqs = (other.friendReqs || []).filter((x) => x !== key);
    if (other.family) {
      if (other.family.spouse === key) other.family.spouse = null;
      other.family.parents = (other.family.parents || []).filter((x) => x !== key);
      other.family.children = (other.family.children || []).filter((x) => x !== key);
    }
    other.famReqs = (other.famReqs || []).filter((x) => (x?.from || x) !== key);
  }
  for (const [id, t] of Object.entries(tradesStore())) if (t?.from === key || t?.to === key) delete tradesStore()[id];
  for (const [code, gc] of Object.entries(db.giftCodes || {})) if (gc?.key === key) delete db.giftCodes[code];
  for (const [code, gc] of Object.entries(db.caveRedeemCodes || {})) if (gc?.key === key) delete db.caveRedeemCodes[code];
  for (const o of (db.orders || [])) if (o.key === key && o.status === 'pendente') o.status = 'cancelado';
}
function moveAccountToTrash(user, by, reason) {
  const key = user.key;
  const snap = JSON.parse(JSON.stringify(user));
  snap.deletedAt = Date.now(); snap.deletedBy = by; snap.reason = reason || '';
  snap.expiresAt = Date.now() + DELETED_KEEP_MS;
  (db.deletedUsers ||= {})[key] = snap;
  cleanupDeletedReferences(key);
  delete db.users[key];
  putDeletedPlanetsForSale(key);
  try { pushPlanets(); } catch {}
  return snap;
}
function restoreDeletedAccount(key) {
  const rec = (db.deletedUsers || {})[key];
  if (!rec) return null;
  let name = rec.name;
  if (Object.values(db.users).some((x) => norm(x.name) === norm(name))) {
    // O nome foi liberado de outro jeito: restaura com sufixo para não roubar a conta nova.
    let n = 2, cand = name;
    while (Object.values(db.users).some((x) => norm(x.name) === norm(cand))) cand = `${name.slice(0, 12)}_${n++}`;
    name = cand;
  }
  const user = JSON.parse(JSON.stringify(rec));
  delete user.deletedAt; delete user.deletedBy; delete user.reason; delete user.expiresAt;
  user.name = name; user.savedAt = Date.now();
  try { normalizeUser(user); } catch {}
  if (user.guildId && (!db.guilds[user.guildId] || !(db.guilds[user.guildId].members || []).includes(key))) user.guildId = null;
  db.users[key] = user;
  delete db.deletedUsers[key];
  // Se o planeta ainda não foi comprado, ele sai da venda e volta ao dono.
  // Se já foi vendido, o dono é o comprador e nada aqui mexe nele.
  for (const p of db.planets || []) {
    if (p.owner === key && p.forSale) clearPlanetSale(p);
  }
  try { pushPlanets(); } catch {}
  return user;
}

// Migração (dez/2026): TODO planeta pessoal sem dono ativo entra à venda por
// 0,50 UG — conta na lixeira, conta purgada/inexistente e, principalmente, o
// planeta órfão das versões antigas, que ao deletar a conta faziam
// p.owner = null (o vínculo sumia e a migração anterior não achava o planeta).
// Planeta do sistema e planeta de conta ativa nunca entram à venda; se um
// anúncio velho tiver ficado num deles, ele é retirado. Idempotente.
function migrateOrphanPersonalPlanetsForSale() {
  let changed = 0;
  for (const p of db.planets || []) {
    if (!p || typeof p !== 'object') continue;
    const ownerKey = resolvePlanetOwnerKey(p);
    if (ownerKey && db.users?.[ownerKey]) {
      // Dono ativo: normaliza o vínculo. Um anúncio feito pelo próprio dono é
      // válido e fica; anúncio velho/de conta deletada num planeta de dono
      // ativo é retirado.
      if (p.owner !== ownerKey) { p.owner = ownerKey; changed++; }
      if (isPersonalPlanet(p) && !p.personal) { p.personal = true; changed++; }
      const ownerPrice = validOwnerSalePrice(p.salePrice);
      const validOwnerSale = isPersonalPlanet(p) && p.forSale && p.saleByOwner && p.saleSellerKey === ownerKey && ownerPrice !== null;
      if (validOwnerSale) {
        if (p.salePrice !== ownerPrice) { p.salePrice = ownerPrice; changed++; }
        if (!p.saleAt) { p.saleAt = Date.now(); changed++; }
      } else if (p.forSale || p.salePrice !== undefined || p.saleAt !== undefined || p.saleByOwner !== undefined || p.saleSellerKey !== undefined) {
        clearPlanetSale(p); changed++;
      }
      continue;
    }
    if (!isPersonalPlanet(p)) {
      if (p.forSale || p.salePrice !== undefined || p.saleAt !== undefined || p.saleByOwner !== undefined || p.saleSellerKey !== undefined) {
        clearPlanetSale(p); changed++;
      }
      continue;
    }
    if (ownerKey && db.deletedUsers?.[ownerKey]) {
      // Conta na lixeira: mantém o vínculo (e senha/supervisores) para a
      // restauração sem venda devolver o planeta ao dono.
      if (p.owner !== ownerKey) { p.owner = ownerKey; changed++; }
    } else {
      // Dono purgado, inexistente ou vínculo perdido na versão antiga: não há
      // restauração possível para este planeta, então limpa como na purga.
      if (p.owner !== null) { p.owner = null; changed++; }
      if (p.pass !== null && p.pass !== undefined) { p.pass = null; changed++; }
      if (Array.isArray(p.supervisors) && p.supervisors.length) { p.supervisors = []; changed++; }
    }
    if (p.ownerKey !== undefined) { delete p.ownerKey; changed++; }
    if (p.ownerName !== undefined) { delete p.ownerName; changed++; }
    // Marcador persistente: depois de limpar dono/supervisores, a próxima
    // migração continua reconhecendo que este planeta é pessoal (idempotente).
    if (!p.personal) { p.personal = true; changed++; }
    if (!p.forSale) { p.forSale = true; changed++; }
    if (p.saleByOwner !== undefined) { delete p.saleByOwner; changed++; }
    if (p.saleSellerKey !== undefined) { delete p.saleSellerKey; changed++; }
    if (p.salePrice !== PLANET_SALE_PRICE) { p.salePrice = PLANET_SALE_PRICE; changed++; }
    if (!p.saleAt) { p.saleAt = Date.now(); changed++; }
  }
  return changed;
}
migrateOrphanPersonalPlanetsForSale();

const guildOf = (u) => (u?.guildId && db.guilds[u.guildId]) ? db.guilds[u.guildId] : null;
const verifiedTag = (u) => (u?.verify?.status === 'real' || u?.verify?.status === 'fake') ? u.verify.status : null;

const pub = (u) => {
  const g = guildOf(u);
  return {
    jail: !!u.prison,
    name: u.name,
    g: u.g,
    char: u.char || (u.g === 'f' ? 'estrela' : 'piloto'),
    cargo: u.cargo,
    stars: u.stars || 0,
    vip: u.vip,
    outfit: u.outfit || null,
    traje: u.traje || null,
    penteado: u.penteado || null,
    acc: u.acc || null,
    aura: u.aura || null,
    lastSeen: u.lastSeen || u.savedAt || 0,
    showAuth: u.showAuth !== false,
    pet: u.pet || null,
    bio: u.bio || '',
    colec: u.colec || {},
    colecDone: u.colecDone || [],
    colecTradeCount: u.colecTradeCount || 0,
    colecInfoOn: !!u.colecInfoOn,
    nameColor: u.nameColor || null,
    guildTag: g ? g.tag : null,
    verified: verifiedTag(u),
  };
};

// ---------- itens selecionáveis: favoritos da Info + presentes ----------
// Uma referência identifica 1 item possuído: "peca:<id>", "item:<id da
// mochila>" ou "bau:<id>". Favoritos: até 5 páginas com 6 itens (30 total).
const INFO_FAV_PAGES = 5;
const INFO_FAV_PER_PAGE = 6;
const INFO_FAV_MAX = INFO_FAV_PAGES * INFO_FAV_PER_PAGE;
const GIFT_MAX_ITEMS = 200;
const ITEM_TYPE_LABEL = { roupa: 'Roupa', traje: 'Traje', acessorio: 'Acessório', aura: 'Aura', pet: 'Pet', penteado: 'Penteado' };
function parseSelectableRef(ref) {
  const txt = String(ref || '');
  const cut = txt.indexOf(':');
  if (cut <= 0 || txt.length > 160) return null;
  const kind = txt.slice(0, cut), id = txt.slice(cut + 1);
  return ['peca', 'item', 'bau'].includes(kind) && id ? { ref: txt, kind, id } : null;
}
function selectableEquipped(u, it) {
  return it.type === 'roupa' ? u.outfit === (it.outfitId || it.color)
    : it.type === 'traje' ? u.traje === it.trajeId
    : it.type === 'acessorio' ? u.acc === it.accId
    : it.type === 'aura' ? u.aura === it.auraId
    : it.type === 'penteado' ? u.penteado === it.penteadoId
    : it.type === 'pet' ? u.pet === it.emoji
    : false;
}
// Resolve a referência somente se a conta realmente possui o item agora.
// É a validação usada tanto para salvar favoritos quanto para presentear.
function resolveSelectableItem(u, ref) {
  const parsed = parseSelectableRef(ref);
  if (!parsed) return null;
  const { kind, id } = parsed;
  if (kind === 'peca') {
    const spec = COLECOES[COL_ID].items.find((x) => x[0] === id);
    const count = Number(u.colec?.[COL_ID]?.[id]) || 0;
    if (!spec || count < 1) return null;
    return { ref: parsed.ref, kind, id, emoji: spec[2], name: spec[3], category: 'Peça de coleção', count, equipped: false, label: `${spec[2]} ${spec[3]}` };
  }
  if (kind === 'bau') {
    if (id === 'comum') {
      const count = Number(u.chests) || 0;
      return count > 0 ? { ref: parsed.ref, kind, id, emoji: '🎁', name: 'Baú comum', category: 'Baú', count, equipped: false, label: '🎁 Baú comum' } : null;
    }
    const spec = BAUS_NOVOS[id] || (id === 'bau_furacao' ? { name: 'Baú Furacão', emoji: '🌪️' } : null);
    const count = Number(u.inv?.[id]) || 0;
    if (!spec || count < 1) return null;
    return { ref: parsed.ref, kind, id, emoji: spec.emoji, name: spec.name, category: 'Baú', count, equipped: false, label: `${spec.emoji} ${spec.name}` };
  }
  const it = (Array.isArray(u.items) ? u.items : []).find((x) => x.id === id && ITEM_TYPE_LABEL[x.type]);
  if (!it) return null;
  const emoji = it.emoji || '🎁';
  return { ref: parsed.ref, kind, id, emoji, name: it.name || id, category: ITEM_TYPE_LABEL[it.type], count: 1, equipped: selectableEquipped(u, it), label: `${emoji} ${it.name || id}` };
}
function infoFavoriteItems(u) {
  const refs = Array.isArray(u.infoFavorites) ? u.infoFavorites : [];
  return [...new Set(refs)].slice(0, INFO_FAV_MAX).map((ref) => resolveSelectableItem(u, ref)).filter(Boolean);
}
function infoFavoritePages(u) {
  const items = infoFavoriteItems(u);
  const pages = [];
  for (let i = 0; i < items.length; i += INFO_FAV_PER_PAGE) pages.push(items.slice(i, i + INFO_FAV_PER_PAGE));
  return pages.slice(0, INFO_FAV_PAGES);
}
function pruneInfoFavorites(u) {
  u.infoFavorites = infoFavoriteItems(u).map((x) => x.ref);
  return u.infoFavorites;
}

// ---------- modo invisível (autoridades) ----------
// Preços em UniGemas (R$ 1,00 = 1 UG). 1 hora = R$ 0,90. Dono usa de graça.
const GHOST_PLANS = { 1: { hours: 1, price: 0.9 }, 24: { hours: 24, price: 9 } };
const GHOST_MAX_MS = 48 * 3600 * 1000;
const ghostOn = (x) => (x?.ghostUntil || 0) > Date.now() && (x?.cargo || 0) >= 1;
// Fica escondido de quem tem cargo igual ou menor; autoridade maior ainda enxerga.
// Usuário comum (cargo 0) NUNCA fica invisível, mesmo com ghostUntil velho salvo.
const hiddenFrom = (x, viewer) => ghostOn(x) && !!viewer && x.key !== viewer.key && permCargo(viewer.cargo) < R.DEV && permCargo(viewer.cargo) <= permCargo(x.cargo);
// ---------- Guilda oficial "Moderadores" (líder: o Dono) ----------
// Idempotente: cria a guilda se não existir e garante que o Dono (DEV_NAME) seja o líder.
// Roda ao o Dono ativar /dev e a cada minuto (cobre o caso de o backup do GitHub chegar depois do boot).
const OWNER_GUILD_NAME = 'Moderadores';
function ensureOwnerGuild() {
  const owner = Object.values(db.users).find((x) => norm(x.name) === norm(DEV_NAME) && (x.cargo || 0) >= R.DEV);
  if (!owner) return false;
  let g = Object.values(db.guilds).find((x) => norm(x.name) === norm(OWNER_GUILD_NAME));
  if (owner.guildId && db.guilds[owner.guildId] && (!g || owner.guildId !== g.id)) {
    console.warn(`[guilda] ${owner.name} já está na guilda "${db.guilds[owner.guildId].name}". Saia dela para o auto-criar "${OWNER_GUILD_NAME}".`);
    return false;
  }
  let changed = false;
  if (!g) {
    const taken = Object.values(db.guilds).some((x) => x.tag === 'MOD');
    const id = crypto.randomUUID();
    g = { id, name: OWNER_GUILD_NAME, tag: taken ? 'MODS' : 'MOD', desc: 'Guilda oficial da moderação do UNIVERSO CHAT.', open: false, leaderKey: owner.key, officers: [], members: [owner.key], chat: [] };
    db.guilds[id] = g;
    changed = true;
  }
  if (g.leaderKey !== owner.key) {
    g.officers = (g.officers || []).filter((x) => x !== owner.key);
    g.leaderKey = owner.key; changed = true;
  }
  if (!(g.members || []).includes(owner.key)) { g.members = [...(g.members || []), owner.key]; changed = true; }
  if (owner.guildId !== g.id) { owner.guildId = g.id; changed = true; }
  if (changed) {
    addMail(owner, `🛡️ Você é o líder da guilda ${g.name} [${g.tag}].`);
    save(); pushMe(owner.key);
    console.log(`[guilda] "${g.name}" [${g.tag}] com líder ${owner.name}.`);
  }
  return true;
}
function guildView(g, viewerKey) {
  if (!g) return null;
  const membersList = (g.members || []).map((mk) => {
    const mu = db.users[mk];
    if (!mu) return null;
    const mo = online.get(mk);
    return {
      name: mu.name,
      cargo: mu.cargo,
      vip: !!mu.vip,
      nameColor: mu.nameColor || null,
      verified: verifiedTag(mu),
      role: g.leaderKey === mk ? 'leader' : (g.officers || []).includes(mk) ? 'officer' : 'member',
      online: !!mo && !hiddenFrom(mu, db.users[viewerKey]),
      room: !hiddenFrom(mu, db.users[viewerKey]) ? mo?.room || null : null,
    };
  }).filter(Boolean);
  return {
    id: g.id,
    name: g.name,
    tag: g.tag,
    desc: g.desc || '',
    open: !!g.open,
    leaderName: db.users[g.leaderKey]?.name || null,
    officerNames: (g.officers || []).map((ok) => db.users[ok]?.name).filter(Boolean),
    members: membersList,
    chat: (g.chat || []).slice(-60),
  };
}

function staffView(u) {
  if ((u.cargo || 0) < R.MOD) return null;
  const reports = (db.reports || []).slice(-80).reverse().map((rp) => {
    const tu = db.users[rp.targetKey];
    const to = online.get(rp.targetKey);
    const { targetKey, reporterKey, ...rpPub } = rp;
    return {
      ...rpPub,
      targetLiveCargo: tu?.cargo ?? rp.targetCargo ?? 0,
      targetStars: tu?.stars ?? 0,
      targetOnline: !!to,
      targetRoom: to?.room || null,
      targetPrison: !!tu?.prison,
    };
  });
  const verifications = Object.values(db.users)
    .filter((x) => x.verify && x.verify.status && x.verify.status !== 'none')
    .sort((a, b) => (b.verify.submittedAt || 0) - (a.verify.submittedAt || 0))
    .slice(0, 60)
    .map((x) => {
      const xo = online.get(x.key);
      return {
        name: x.name,
        cargo: x.cargo,
        stars: x.stars,
        vip: !!x.vip,
        bio: x.bio || '',
        nameColor: x.nameColor || null,
        online: !!xo,
        room: xo?.room || null,
        status: x.verify.status,
        photoUrl: x.verify.file ? `/verifyphoto/${encodeURIComponent(x.name)}` : null,
        submittedAt: x.verify.submittedAt,
        reviewedBy: x.verify.reviewedBy || null,
        note: x.verify.note || '',
      };
    });
  return {
    reports,
    pendingCount: reports.filter((x) => x.status === 'pendente').length,
    verifications,
    pendingVerifyCount: verifications.filter((x) => x.status === 'pending').length,
    novatoKick: db.plugNovato,
  };
}

const me = (u) => {
  u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
  const g = guildOf(u);
  const friends = (u.friends || []).map((fk) => {
    const fu = db.users[fk];
    if (!fu) return null;
    const fo = online.get(fk);
    const fg = guildOf(fu);
    return {
      name: fu.name,
      cargo: fu.cargo,
      vip: !!fu.vip,
      bio: fu.bio || '',
      nameColor: fu.nameColor || null,
      guildTag: fg?.tag || null,
      verified: verifiedTag(fu),
      lastSeen: fu.lastSeen || fu.savedAt || 0,
      online: !!fo && !hiddenFrom(fu, u),
      room: !hiddenFrom(fu, u) ? fo?.room || null : null,
    };
  }).filter(Boolean);
  const friendReqs = (u.friendReqs || []).map((fk) => {
    const fu = db.users[fk];
    if (!fu) return null;
    const fg = guildOf(fu);
    return {
      name: fu.name,
      cargo: fu.cargo,
      vip: !!fu.vip,
      nameColor: fu.nameColor || null,
      guildTag: fg?.tag || null,
      verified: verifiedTag(fu),
    };
  }).filter(Boolean);
  const guildInvites = (u.guildInvites || []).map((gid) => {
    const ig = db.guilds[gid];
    if (!ig) return null;
    return { id: ig.id, name: ig.name, tag: ig.tag, memberCount: (ig.members || []).length };
  }).filter(Boolean);

  return {
    ...pub(u),
    key: u.key,
    coins: u.coins,
    favPlanets: u.favPlanets || [], decorInv: u.decorInv || {}, driving: u.driving || null,
    uc: u.uc || 0,
    fees: FEES,
    stars: u.stars,
    progress: u.progress || 0,
    progressNeed: AUTO_NEED[effCargo(u)] ?? null,
    nextCargo: nextAutoCargo(effCargo(u)),
    earnedCargo: u.earnedCargo || 0,
    autoCargoMax: MAX_CARGO,
    chests: u.chests,
    chestWaitMin: Math.min(60, Math.max(0, Math.ceil(((u.chestAt || 0) + CHEST_COOLDOWN_MS - Date.now()) / 60000))),
    chestAt: u.chestAt || 0, // o cliente calcula o tempo restante na hora de renderizar (o chestWaitMin ficava velho e o botão nunca aparecia)
    vipChestAt: u.vipChestAt || 0,
    vipChestWaitMin: Math.min(60, Math.max(0, Math.ceil(((u.vipChestAt || 0) + 60 * 60 * 1000 - Date.now()) / 60000))),
    inv: u.inv,
    infoFavorites: infoFavoriteItems(u).map((x) => x.ref),
    favoritePages: infoFavoritePages(u),
    colecTrades: tradesFor(u),
    items: u.items,
    tools: u.tools || [],
    balls: u.balls,
    armas: u.armas || ['pistola'],
    varas: u.varas || ['vara_bambu'],
    unlockedChars: u.unlockedChars || ['piloto', 'estrela'],
    best: u.best,
    prison: u.prison,
    hasPass: !!u.passHash,
    code: fmtCode(u.code),
    vipPermanent: !!u.vipPermanent,
    ghostUntil: ghostOn(u) ? u.ghostUntil : 0,
    ghostPlans: u.cargo >= 1 ? { h1: GHOST_PLANS[1].price, h24: GHOST_PLANS[24].price, free: permCargo(u.cargo) >= R.DEV } : null,
    photo: { avatar: !!u.photo, gallery: (u.gallery || []).length, v: u.photoV || 0 },
    emailMasked: maskEmail(u.email),
    emailVerified: !!(u.email && u.emailVerified),
    mailReady: mailConfigured(),
    savedAt: u.savedAt || Date.now(),
    verify: u.verify ? {
      status: u.verify.status || 'none',
      note: u.verify.note || '',
      reviewedBy: u.verify.reviewedBy || '',
      photoUrl: u.verify.file ? `/verifyphoto/${encodeURIComponent(u.name)}` : null,
    } : { status: 'none', note: '', photoUrl: null },
    friends,
    friendReqs,
    family: famView(u),
    famReqs: (u.famReqs || []).map((r) => { const f = db.users[r.from]; return f ? { type: r.type, name: f.name, at: r.at || 0 } : null; }).filter(Boolean),
    guild: guildView(g, u.key),
    guildInvites,
    staff: staffView(u),
    mail: (u.mail || []).map((m) => {
      const out = { ...m };
      if (out.voice) out.voice = { id: out.voice.id, dur: out.voice.dur };
      if (out.photo) out.photo = { id: out.photo.id };
      // Pedido de família antigo guardava a chave de quem pediu: troca pelo nome.
      if (out.famReq) out.famReq = { type: out.famReq.type, from: db.users[out.famReq.from]?.name || out.from || '' };
      return out;
    }),
    mailMuted: (u.mailMuted || []).map((mk) => db.users[mk]?.name).filter(Boolean),
    mailBlocked: (u.mailBlocked || []).map((mk) => db.users[mk]?.name).filter(Boolean),
    profileViews: (u.profileViews || []).slice(0, 30).map((v) => ({ name: v.name, cargo: v.cargo, ts: v.ts })),
    profileViewsTotal: u.profileViewsTotal || 0,
  };
};

const topicsForUser = (u) => (db.topics || []).map((t) => ({
  id: t.id,
  title: t.title,
  body: t.body,
  authorName: t.authorName,
  authorCargo: t.authorCargo || 0,
  authorNameColor: t.authorNameColor || null,
  authorGuildTag: t.authorGuildTag || null,
  authorVerified: t.authorVerified || null,
  pinned: !!t.pinned,
  locked: !!t.locked,
  official: !!t.official,
  ts: t.ts,
  likesCount: (t.likes || []).length,
  liked: !!u && (t.likes || []).includes(u.key),
  canDelete: !!u && ((u.cargo || 0) >= R.MOD || t.authorKey === u.key),
  replies: (t.replies || []).map((rp) => {
    const { authorKey, ...rpPub } = rp;
    return { ...rpPub, canDelete: !!u && ((u.cargo || 0) >= R.MOD || rp.authorKey === u.key) };
  }),
})).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id);

const pushTopics = () => {
  for (const [k, o] of online) send(o.res, 'topics', topicsForUser(db.users[k]));
};

// ---------- feed de fotos (estilo Instagram, só fotos) ----------
const postsForUser = (u) => (db.posts || []).map((p) => ({
  id: p.id,
  authorName: p.authorName,
  authorCargo: p.authorCargo || 0,
  authorNameColor: p.authorNameColor || null,
  authorGuildTag: p.authorGuildTag || null,
  authorVerified: p.authorVerified || null,
  caption: p.caption || '',
  ts: p.ts,
  likesCount: (p.likes || []).length,
  liked: !!u && (p.likes || []).includes(u.key),
  canDelete: !!u && ((u.cargo || 0) >= R.MOD || p.authorKey === u.key),
  comments: (p.comments || []).map((c) => {
    const { authorKey, ...cPub } = c;
    return { ...cPub, canDelete: !!u && ((u.cargo || 0) >= R.MOD || c.authorKey === u.key) };
  }),
})).sort((a, b) => b.id - a.id);
const pushFeed = () => {
  for (const [k, o] of online) send(o.res, 'feed', postsForUser(db.users[k]));
};

const feedbacksForUser = (u) => (db.feedbacks || []).map((f) => ({
  id: f.id,
  category: f.category || 'sugestao',
  rating: Math.min(5, Math.max(1, Number(f.rating) || 5)),
  title: f.title,
  text: f.text,
  authorName: f.authorName,
  authorCargo: f.authorCargo || 0,
  authorNameColor: f.authorNameColor || null,
  authorGuildTag: f.authorGuildTag || null,
  authorVerified: f.authorVerified || null,
  status: f.status || 'novo',
  staffReply: f.staffReply || '',
  repliedBy: f.repliedBy || '',
  repliedAt: f.repliedAt || null,
  ts: f.ts,
  votesCount: (f.votes || []).length,
  voted: !!u && (f.votes || []).includes(u.key),
  isMine: !!u && f.authorKey === u.key,
  canDelete: !!u && ((u.cargo || 0) >= R.MOD || f.authorKey === u.key),
  canReview: !!u && (u.cargo || 0) >= R.MOD,
})).sort((a, b) => b.id - a.id);

const pushFeedbacks = () => {
  for (const [k, o] of online) send(o.res, 'feedbacks', feedbacksForUser(db.users[k]));
};

// Ponto de nascimento no planeta: pertinho do centro, dentro do campo de visão
// da câmera do celular. Antes ninguém tinha posição ao entrar e cada aparelho
// inventava um lugar num círculo largo — o outro nascia fora da tela ou atrás
// da câmera e parecia invisível. Agora o servidor dá a posição e todos veem igual.
const SPAWN_SLOTS = [
  [0, 0.35], [0.7, 0.35], [-0.7, 0.35], [1.4, 0.1], [-1.4, 0.1],
  [0.7, -0.45], [-0.7, -0.45], [0, -0.7], [1.4, -0.8], [-1.4, -0.8],
  [0.35, 1.05], [-0.35, 1.05], [1.05, 1.0], [-1.05, 1.0], [0, -1.45],
  [0.8, -1.45], [-0.8, -1.45], [1.7, -1.5], [-1.7, -1.5], [0, 1.7],
];
function spawnPos(room, selfKey) {
  const taken = [...online].filter(([k, o]) => k !== selfKey && o.room === room && o.pos).map(([, o]) => o.pos);
  for (const [x, z] of SPAWN_SLOTS) {
    if (!taken.some((p) => Math.hypot(p.x - x, p.z - z) < 0.45)) return { x, z, ry: 0 };
  }
  const i = taken.length;
  const a = i * 2.39996; // espiral dourada, sem empilhar todo mundo no mesmo ponto
  const r = Math.min(3.2, 0.55 * Math.sqrt(i));
  return { x: Math.round(Math.cos(a) * r * 100) / 100, z: Math.round(Math.sin(a) * r * 100) / 100, ry: 0 };
}
const members = (room, viewer) => [...online].filter(([k, o]) => o.room === room && db.users[k] && !hiddenFrom(db.users[k], viewer)).map(([k, o]) => ({
  ...pub(db.users[k]),
  sup: !!(db.planets.find((p) => p.n === room)?.supervisors || []).includes(k),
  pos: o.pos || null,
  action: o.action && (o.action.persistent || o.action.until > Date.now()) ? o.action : null,
}));
const pushRoom = (room) => {
  if (!room) return;
  let shared = null;
  for (const [k, o] of online) {
    if (o.room !== room) continue;
    const anyGhost = [...online].some(([gk, go]) => go.room === room && ghostOn(db.users[gk]));
    if (anyGhost) send(o.res, 'members', members(room, db.users[k]));
    else send(o.res, 'members', shared ||= members(room, null));
  }
};
// ---------- Favoritos e decoração dos planetas ----------
const FAV_MAX = 30;
const DECOR_MAX = 40;       // itens por planeta
const DECOR_CARS_MAX = 4;   // carros por planeta
const DECOR = {
  arvore: { name: 'Árvore cósmica', emoji: '🌳', price: 30 },
  bola: { name: 'Bola gigante', emoji: '⚽', price: 15 },
  carro: { name: 'Carro hover (dirigível)', emoji: '🚗', price: 120, drive: true },
  arvore_natal: { name: 'Árvore de Natal', emoji: '🎄', price: 60 },
  presente: { name: 'Pilha de presentes', emoji: '🎁', price: 25 },
};
const decorOf = (room) => (db.planets.find((p) => p.n === room)?.decor || []);
const decorView = (list, viewerKey) => (list || []).map((it) => {
  const { by, driver, ...pub } = it;
  return { ...pub, byMine: by === viewerKey, driver: driver ? (db.users[driver]?.name || 'alguém') : null, driverMine: !!driver && driver === viewerKey };
});
const pushDecor = (room) => { if (!room) return; const list = decorOf(room); for (const [k, o] of online) if (o.room === room) send(o.res, 'decor', decorView(list, k)); };
// Libera o carro que o jogador está dirigindo (ao trocar de planeta ou desconectar).
function releaseDriving(k) {
  const u = db.users[k]; if (!u || !u.driving) return;
  for (const p of db.planets) for (const it of p.decor || []) if (it.id === u.driving && it.driver === k) it.driver = null;
  u.driving = null;
}
// Quando o motorista anda, o carro anda junto.
function moveDriven(k, o) {
  const u = db.users[k]; if (!u || !u.driving || !o.pos) return;
  const p = db.planets.find((x) => x.n === o.room);
  const it = (p?.decor || []).find((x) => x.id === u.driving && x.driver === k);
  if (!it) return;
  it.x = o.pos.x; it.z = o.pos.z; it.ry = o.pos.ry;
  pushDecor(o.room);
}
const pushMe = (k) => { const u = db.users[k]; if (u) sendTo(k, 'me', me(u)); };
const PLANET_CAP = 50;
const roomCount = (n) => [...online].filter(([k, o]) => o.room === n && !ghostOn(db.users[k])).length;
// Donos fictícios das prisões e dos planetas Novato: só aparecem na lista (não têm poderes). Para trocar o avatar, coloque o arquivo na pasta do projeto.
const PRISON_OWNERS = {
  'Prisão 1': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Prisão 2': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Prisão 3': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Novato 1': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Novato 2': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Novato 3': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
  'Novato 4': { name: 'Batata Cósmica', avatar: '/batata-cosmica.png' },
};
const planetList = () => {
  // Rede de segurança: se um backup restaurado depois da partida (ou qualquer
  // caminho antigo) trouxer planeta pessoal órfão, ele entra à venda já na
  // lista/informação/Loja, sem esperar o próximo reinício.
  if (migrateOrphanPersonalPlanetsForSale()) save();
  return db.planets.map(({ owner, ownerKey, supervisors, kicks, decor, saleSellerKey, pass, starDay, ...p }) => { const npc = !owner && !p.forSale ? PRISON_OWNERS[p.n] : null; const deletedOwner = owner && !db.users[owner] ? (db.deletedUsers || {})[owner] : null; return { ...p, forSale: !!p.forSale, saleByOwner: !!(p.forSale && p.saleByOwner && owner && db.users[owner]), salePrice: p.forSale ? (Number(p.salePrice) || PLANET_SALE_PRICE) : undefined, supervisors: (supervisors || []).map((sk) => db.users[sk]?.name).filter(Boolean), mine: false, ownerName: owner ? (db.users[owner]?.name || deletedOwner?.name || null) : (npc?.name || null), ownerDeleted: !!deletedOwner, npcOwner: !!npc, ownerAvatar: npc?.avatar || null, locked: !!pass, count: roomCount(p.n), cap: PLANET_CAP }; });
};
const pushPlanets = () => { const l = planetList(); for (const o of online.values()) send(o.res, 'planets', l); };
const roomLogs = new Map();

// ---------- Guia Estelar (bot de boas-vindas) ----------
const GUIA_LINHAS = [
  '🤖 Guia Estelar: Olá, seja bem-vindo ao Universo Chat! Eu sou o guia e vou te mostrar como funciona.',
  '🤖 Guia Estelar: Use o analógico na tela ou as setas do teclado para andar. Toque em outro jogador para ver o perfil dele.',
  '🤖 Guia Estelar: Na aba Principal você escolhe o planeta. Trajes e personagem ficam em Menu → Roupas; acessórios, auras e pets ficam em Menu → Itens. Pergunte no chat “onde fica...?” que eu respondo.',
  '🤖 Guia Estelar: Para chamar alguém use @nome no chat. Digite /ajuda para ver todos os comandos. Boa viagem!',
];
function guiaEnviar(room) {
  GUIA_LINHAS.forEach((txt, i) => setTimeout(() => say(room, null, txt, true), 1200 * i));
}
// Respostas do Guia Estelar quando alguém pergunta onde fica alguma coisa.
// A detecção ignora acento/caixa e exige intenção de pergunta/localização,
// para não responder a qualquer mensagem que só mencione o assunto.
const GUIA_ONDE = [
  { id: 'trajes', re: /\btrajes?\b/, txt: '🎭 Trajes: Menu → Roupas → Trajes.' },
  { id: 'acessorios', re: /\bacessorios?\b/, txt: '✨ Acessórios: Menu → Itens → Acessórios.' },
  { id: 'penteados', re: /\b(?:penteados?|cabelos?)\b/, txt: '💇 Penteados: Menu → Roupas → Penteados (e na Loja → 💇 Penteados).' },
  { id: 'pets', re: /\b(?:pets?|mascotes?)\b/, txt: '🐾 Pets: Menu → Itens → Pets.' },
  { id: 'personagem', re: /\b(?:personage(?:m|ns)|avatar)\b/, txt: '👤 Personagem: Menu → Roupas → Personagens. Lá você troca o seu.' },
  { id: 'planetas', re: /\bplanetas?\b/, txt: '🪐 Planetas: aba Principal, na lista de planetas.' },
  { id: 'auras', re: /\bauras?\b/, txt: '🌀 Auras: Menu → Itens → ✨ Auras.' },
  { id: 'autoridade', re: /\b(?:autoridades?|cargos?)\b/, txt: '🛡️ Autoridade: Menu → Autoridade. Lá você vê a sua e a porcentagem de todo mundo.' },
];
function guiaOndeTopicos(text) {
  const q = ` ${norm(text).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  if (!q.trim()) return [];
  const topics = GUIA_ONDE
    .map((topic) => ({ ...topic, at: q.search(topic.re) }))
    .filter((topic) => topic.at >= 0)
    .sort((a, b) => a.at - b.at);
  if (!topics.length) return [];

  const perguntaOnde = /\b(?:onde|aonde|cade)\b/.test(q);
  const comoAcessa = /\bcomo\b.*\b(?:vejo|ver|acho|achar|encontro|encontrar|troco|trocar|mudo|mudar|equipo|equipar|acesso|acessar|entro|entrar|vou|ir)\b/.test(q);
  const qualLugar = /\b(?:qual|em que|em qual)\s+(?:aba|menu|opcao|lugar|caminho)\b/.test(q)
    || /\bcaminho\s+(?:para|pra|do|da|dos|das)\b/.test(q);
  const queroAcessar = /\b(?:quero|preciso|queria)\b.*\b(?:ver|trocar|mudar|equipar|acessar|achar|encontrar)\b/.test(q);
  const naoAcho = /\bnao\s+(?:acho|encontro|sei)\b/.test(q);
  if (!(perguntaOnde || comoAcessa || qualLugar || queroAcessar || naoAcho)) return [];

  // “Eu sei onde fica...” é afirmação, não pergunta. Já “não sei onde” e
  // “alguém sabe onde” continuam valendo como pedido de ajuda.
  if (/\bsei onde\b/.test(q) && !/\bnao sei onde\b/.test(q) && !/\b(?:alguem|quem)\s+sabe onde\b/.test(q)) return [];
  // “Onde compro...” é pergunta de compra, não de onde a coisa fica no Menu.
  if (/\b(?:compro|comprar|compra|vende|vender|venda)\b/.test(q)
    && !/\b(?:fica|ficam|vejo|ver|troco|trocar|equipo|equipar)\b/.test(q)) return [];
  return topics;
}
const guiaOndeUltima = new Map(); // sala+assunto -> última resposta (respiro anti-spam)
function guiaResponderOnde(room, text) {
  const topics = guiaOndeTopicos(text);
  if (!room || !topics.length) return false;
  const now = Date.now();
  const fresh = topics.filter((topic) => now - (guiaOndeUltima.get(`${room}\0${topic.id}`) || 0) >= 20000);
  if (!fresh.length) return false;
  for (const topic of fresh) guiaOndeUltima.set(`${room}\0${topic.id}`, now);
  say(room, null, `🤖 Guia Estelar:\n${fresh.map((topic) => topic.txt).join('\n')}`, true);
  return true;
}
const say = (room, from, text, sys, extra = {}) => {
  const msg = { from, text, sys: !!sys, ts: Date.now(), ...extra };
  if (!sys && from?.name) {
    const arr = roomLogs.get(room) || [];
    arr.push({ from: from.name, text });
    if (arr.length > 15) arr.shift();
    roomLogs.set(room, arr);
  }
  for (const o of online.values()) if (o.room === room) send(o.res, 'chat', msg);
};
const typingUsers = (room, viewer) => {
  const now = Date.now(), out = [];
  for (const [k, o] of online) if (o.room === room && (o.typingUntil || 0) > now && db.users[k] && !hiddenFrom(db.users[k], viewer)) out.push(db.users[k].name);
  return out;
};
const pushTyping = (room) => {
  if (!room) return;
  for (const [k, o] of online) if (o.room === room) send(o.res, 'typing', { room, users: typingUsers(room, db.users[k]) });
};
const pushMove = (room, name, pos, mover) => {
  if (!room) return;
  for (const [k, o] of online) if (o.room === room && !(mover && hiddenFrom(mover, db.users[k]))) send(o.res, 'move', { room, name, x: pos.x, z: pos.z, ry: pos.ry });
};
// Correio: aviso comum do sistema (coleção, autoridade, prisão etc.) NÃO vira
// mensagem — era isso que repetia e fez o Gilberto pedir pra tirar a conversa
// 🔔 Notificações em 14/12. Em 16/12 ele pediu a notificação DE VOLTA só pros
// códigos: o que é marcado important (código VIP/presente/conta/caverna, pedido
// Pix para o Dono, planeta vendido, feedback, recarga recusada) entra com
// sys:true e aparece na conversa 🔔 Notificações do Correio (e continua em
// Menu → Configuração). Cada código entra UMA vez: se o mesmo código já está
// na caixa, não duplica. Aviso sem important continua fora da caixa.
const addMail = (u, txt, extra = {}) => {
  const dePessoa = extra.from || extra.to || extra.mine || extra.famReq;
  if (!dePessoa && !extra.important) return;
  const { important, ...rest } = extra;
  if (important) {
    rest.sys = true;
    const code = String(rest.code || '').trim().toUpperCase();
    if (code) {
      rest.code = code;
      if ((u.mail || []).some((m) => String(m.code || '').toUpperCase() === code)) return; // código repetido não entra de novo
    }
  }
  u.mail.push({ txt, ts: Date.now(), ...rest });
  trimMail(u);
};

function moveTo(k, room) {
  const o = online.get(k); if (!o) return;
  if (db.users[k]?.driving) { releaseDriving(k); pushDecor(o.room); }
  const old = o.room, wasTyping = (o.typingUntil || 0) > 0;
  o.typingUntil = 0; o.room = room; o.pos = spawnPos(room, k);
  send(o.res, 'moved', { room });
  pushRoom(old); pushRoom(room); pushPlanets();
  if (wasTyping && old) pushTyping(old);
}

function isNovatoBlocked(u) {
  const plug = db.plugNovato;
  if (!plug?.enabled || (u.cargo || 0) < 1) return false;
  if (permCargo(u.cargo) >= R.DEV && plug.exemptOwner) return false;
  if (permCargo(u.cargo) >= R.MOD && permCargo(u.cargo) < R.DEV && plug.exemptMods) return false;
  return true;
}

function sweepNovatos() {
  const kicked = [];
  const dest = db.planets.find((p) => p.t === 'chat' && !/^novato\b/i.test(p.n)) || db.planets.find((p) => p.t !== 'prison' && !/^novato\b/i.test(p.n)) || db.planets[0];
  if (!dest) return kicked;
  for (const [k, o] of online) {
    const u = db.users[k];
    if (!u || !o.room || !/^novato\b/i.test(o.room)) continue;
    if (!isNovatoBlocked(u)) continue;
    const from = o.room;
    db.plugNovato.kickedCount = (db.plugNovato.kickedCount || 0) + 1;
    sendTo(k, 'plugkick', { cargo: CARGOS[u.cargo], from, to: dest.n });
    moveTo(k, dest.n);
    kicked.push(u.name);
  }
  if (kicked.length) save();
  return kicked;
}

// ---------- recarga de UC via Pix ----------
const PACOTES = [0.3, 1, 2, 3, 5, 10, 20];
const PACOTE_PRECO = { 0.3: 0.5 }; // recarga pequena: 0,30 UG por R$ 0,50 (os demais: R$ 1,00 = 1 UG)
const priceOf = (uc) => PACOTE_PRECO[uc] ?? uc;
const money = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
const ugFmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
db.orders ||= [];
const asc = (t, n) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().toUpperCase().slice(0, n);
// Chave Pix nunca fica no código: use PIX_KEY no Render ou /pixchave no chat do Dono.
const DEFAULT_PIX_KEY = '';
const pixCfg = () => {
  const p = db.pix || {};
  return { key: (p.key || process.env.PIX_KEY || DEFAULT_PIX_KEY).trim(), name: asc(p.name || process.env.PIX_NAME || DEV_NAME, 25) || 'UNIVERSO', city: asc(p.city || process.env.PIX_CITY || 'BRASIL', 15) || 'BRASIL' };
};
const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
function crc16(str) {
  let c = 0xffff;
  for (const b of Buffer.from(str, 'utf8')) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
function pixPayload(px, valor, txid) {
  const body = tlv('00', '01') + tlv('01', '12') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', px.key)) + tlv('52', '0000') + tlv('53', '986')
    + tlv('54', valor.toFixed(2)) + tlv('58', 'BR') + tlv('59', px.name) + tlv('60', px.city) + tlv('62', tlv('05', txid)) + '6304';
  return body + crc16(body);
}
const mailUser = (u, subject, intro, outro) => {
  if (!u?.email || !u.emailVerified || !mailConfigured()) return;
  sendMail(u.email, subject, `${intro}\n\n${outro}`, `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:22px;background:#0e0e2e;color:#e8e8ff;border-radius:14px"><h2 style="margin:0 0 12px">🌌 UNIVERSO CHAT</h2><p>${escHtml(intro)}</p><p style="opacity:.8">${escHtml(outro)}</p></div>`).catch((e) => console.error('[email] aviso:', e.message));
};
const orderView = (o, px) => { const price = o.price ?? priceOf(o.uc); return { id: o.id, uc: o.uc, price, payload: pixPayload(px, price, 'UC' + o.id) }; };

// ---------- recompensas & loja ----------
function grant(u, kind, n = 1) {
  if (kind === 'star') {
    u.stars += n;
    creditStarProgress(u); // estrela nova vira progresso (e migra as antigas)
    grantRankingPrizeReward(u);
  } else if (kind === 'coins') u.coins += n;
  else u.inv[kind] = (u.inv[kind] || 0) + n;
}
// Soma pontos de progresso e sobe de autoridade ao chegar em 100% (o excedente
// é mantido), por todo o caminho de prestígio, pulando o Dono (6). No modo
// Dono quem sobe é a autoridade conquistada. Retorna true se subiu.
function addProgress(u, pts, opts = {}) {
  if (!u || !pts) return false;
  const donoMode = (u.cargo || 0) === R.DEV;
  let eff = donoMode ? (u.earnedCargo || 0) : (u.cargo || 0);
  if (eff === R.DEV) eff = R.ARQ; // segurança: conquistada nunca é Dono
  const before = eff;
  u.progress = (Number(u.progress) || 0) + pts;
  let next = nextAutoCargo(eff);
  while (next != null && u.progress >= AUTO_NEED[eff]) {
    u.progress -= AUTO_NEED[eff];
    eff = next;
    if (!opts.silent) addMail(u, `🎖️ Você chegou a 100% e subiu para ${CARGOS[eff]}!`);
    next = nextAutoCargo(eff);
  }
  if (next == null) u.progress = 0; // Neon Pulsante: autoridade máxima
  if (donoMode) u.earnedCargo = eff;
  else {
    u.cargo = eff;
    u.earnedCargo = Math.max(Math.trunc(Number(u.earnedCargo) || 0), eff);
  }
  return eff !== before;
}
// Estrelas viram progresso: as antigas de uma vez (migração retroativa — quem
// já tem estrela suficiente sobe na hora, ex.: 1.565 ⭐ já é Laranja Escura) e
// as novas conforme chegam. `progressStars` marca quantas estrelas já foram
// convertidas, para nenhuma estrela contar duas vezes. Retorna true se subiu.
function creditStarProgress(u) {
  if (!u) return false;
  const stars = Number(u.stars) || 0;
  if (u.progressStars == null) {
    const eff = effCargo(u);
    const credit = Math.max(0, stars * STAR_POINTS - reachCost(eff) - (Number(u.progress) || 0));
    u.progressStars = stars;
    if (credit <= 0) return false;
    const subiu = addProgress(u, credit, { silent: true });
    if (subiu) addMail(u, `🎖️ Suas ⭐ ${stars} estrelas valeram: sua autoridade subiu para ${CARGOS[effCargo(u)]}! Continue jogando e ganhando estrelas para chegar a 100% da próxima.`);
    return subiu;
  }
  if (stars > u.progressStars) {
    const credit = (stars - u.progressStars) * STAR_POINTS;
    u.progressStars = stars;
    return addProgress(u, credit);
  }
  if (stars < u.progressStars) u.progressStars = stars; // estrela removida não tira progresso
  return false;
}
// Migração retroativa de todas as contas (inicialização e restauração de
// backup): quem já tem estrela suficiente sobe já, mesmo offline, para o
// ranking e a tela de Autoridade mostrarem a autoridade certa.
function migrateAllAuthorityProgress() {
  let changed = false;
  // Autoridades especiais 11..18 (v94): quem estava travado no teto antigo
  // (Laranja Escura, progresso zerado pelo teto) recebe de volta o crédito
  // das estrelas que já tinha e sobe retroativamente. Roda uma única vez
  // (marcador no db) e só para quem está no teto antigo — rebaixamento
  // manual de quem está abaixo não é desfeito, ninguém desce.
  const especialPendente = !db.authEspecialV94;
  for (const u of Object.values(db.users || {})) {
    if (!u || typeof u !== 'object') continue;
    normalizeOwnerAuthority(u);
    if (creditStarProgress(u)) changed = true;
    if (especialPendente && effCargo(u) === 10) {
      const credit = Math.max(0, (Number(u.stars) || 0) * STAR_POINTS - reachCost(10) - (Number(u.progress) || 0));
      if (credit > 0 && addProgress(u, credit, { silent: true })) {
        changed = true;
        addMail(u, `🎖️ Novas autoridades especiais chegaram! Suas ⭐ ${u.stars} estrelas valeram: sua autoridade subiu para ${CARGOS[effCargo(u)]}!`);
      }
    }
  }
  if (especialPendente) { db.authEspecialV94 = true; changed = true; }
  if (changed) saveNow();
  return changed;
}
const LABEL = { star: '⭐ estrela de autoridade', chave: '🗝️ chave de baú', fuga_bronze: '🥉 fuga de bronze', fuga_diamante: '💎 fuga de diamante' };
function grantMiniGameUniGema(u, o, game, rewards, chance = 0.25) {
  // Recompensa controlada por servidor: no máximo 1 UniGema por jogo a cada 60s.
  o.miniGemAt ||= {};
  const now = Date.now();
  if (now - (o.miniGemAt[game] || 0) < 60_000 || Math.random() >= chance * GAME_ECON.unigema) return false;
  o.miniGemAt[game] = now;
  u.uc = (u.uc || 0) + 1;
  rewards.push('💎 +1 UniGema por recompensa do minijogo!');
  return true;
}
function rollReward(u, details) {
  const r = Math.random();
  const kind = r < 0.6 ? 'star' : r < 0.85 ? 'chave' : r < 0.97 ? 'fuga_bronze' : 'fuga_diamante';
  grant(u, kind);
  rewardDetail(details, kind, kind, LABEL[kind].replace(/^\S+\s/, ''), LABEL[kind].split(' ')[0], kind === 'fuga_diamante' ? '#67e8f9' : kind === 'fuga_bronze' ? '#d97706' : '#facc15', '');
  return LABEL[kind];
}
// Recompensa de MINIJOGO: a chance de chave é multiplicada por GAME_ECON.keys.
// A parte que deixa de ser chave vira "nada" (retorna null). Estrela e fugas ficam iguais.
function rollGameReward(u) {
  const r = Math.random();
  const t1 = 0.6, t2 = t1 + 0.25 * GAME_ECON.keys, t3 = t2 + 0.12, t4 = t3 + 0.03;
  let kind;
  if (r < t1) kind = 'star';
  else if (r < t2) kind = 'chave';
  else if (r < t3) kind = 'fuga_bronze';
  else if (r < t4) kind = 'fuga_diamante';
  else return null;
  grant(u, kind); return LABEL[kind];
}
function pushGameReward(rewards, u) { const l = rollGameReward(u); if (l) rewards.push(l); }

const CLOTHES = {
  m: [['Jaqueta Estelar Azul', '#3b82f6', 'roupa_azul'], ['Jaqueta Noturna', '#1e293b', 'roupa_preta'], ['Terno Dourado Real', '#d4af37', 'roupa_terno']],
  f: [['Vestido Rosa Lunar', '#ec4899', 'roupa_rosa'], ['Conjunto Nebulosa', '#8b5cf6', 'roupa_roxa'], ['Vestido Solar Dourado', '#eab308', 'roupa_vestido_ouro']],
};
const PETS = { raro: ['🐱', '🐶', '🐰'], épico: ['🦊', '🦉', '🐼'], lendário: ['🐉', '🦄', '🔥'] };
// ---------- Loja de UniGemas (UG): pets super épicos e planetas pessoais ----------
const UG_SHOP = {
  pet: {
    pet_alien: { name: 'Alien Cristalino', emoji: '👾', price: 0.99, tier: 'super épico' },
    pet_pavao: { name: 'Pavão Aurora', emoji: '🦚', price: 0.99, tier: 'super épico' },
    pet_lobo: { name: 'Lobo Lunar', emoji: '🐺', price: 0.99, tier: 'super épico' },
    pet_kraken: { name: 'Kraken Estelar', emoji: '🐙', price: 0.99, tier: 'super épico' },
    pet_rex: { name: 'Rex Nebuloso', emoji: '🦖', price: 0.99, tier: 'super épico' },
    pet_dragao: { name: 'Dragão Cósmico', emoji: '🐲', price: 0.99, tier: 'super épico' },
    pet_pinguim_gelido: { name: 'Pinguim Gélido', emoji: '🐧', price: 0.99, tier: 'super épico' },
    pet_dragao_glacial: { name: 'Dragão Glacial', emoji: '🐉', price: 0.99, tier: 'super épico' },
    pet_lobo_gelo: { name: 'Lobo de Gelo', emoji: '🐺❄️', price: 0.99, tier: 'super épico' },
    pet_lobo_fogo: { name: 'Lobo de Fogo', emoji: '🐺🔥', price: 0.99, tier: 'super épico' },
    pet_cavalo_fogo: { name: 'Cavalo de Fogo', emoji: '🐎🔥', price: 0.99, tier: 'super épico' },
    pet_cavalo_estelar: { name: 'Cavalo Estelar', emoji: '🐎✨', price: 0.99, tier: 'raro' },
    pet_coruja_lunar: { name: 'Coruja Lunar', emoji: '🦉🌙', price: 0.99, tier: 'raro' },
    pet_duendinho: { name: 'Duendinho Pelúcia', emoji: '🧶', price: 0.99, tier: 'raro' },
    pet_dragao_fogo: { name: 'Dragão de Fogo', emoji: '🐲🔥', price: 0.99, tier: 'super épico' },
    pet_fenix: { name: 'Fênix Estelar', emoji: '🪶✨', price: 0.99, tier: 'super épico' },
    pet_leao: { name: 'Leão Dourado', emoji: '🦁', price: 0.99, tier: 'raro' },
    pet_tigre: { name: 'Tigre Real', emoji: '🐯', price: 0.99, tier: 'raro' },
    pet_macaco: { name: 'Macaco Esperto', emoji: '🐵', price: 0.99, tier: 'raro' },
    pet_corgi_estelar: { name: 'Corgi Estelar', emoji: '🐕', price: 0.99, tier: 'super épico' },
    // Pets novos 15/12 (design fofinho aprovado pelo Gilberto)
    pet_dragao_bebe: { name: 'Dragão Bebê', emoji: '🐲💜', price: 0.99, tier: 'super épico' },
    pet_axolote_rosa: { name: 'Axolote Rosa', emoji: '🦎🌸', price: 0.99, tier: 'super épico' },
    pet_capivara_fofa: { name: 'Capivara Fofa', emoji: '🦫🍊', price: 0.99, tier: 'super épico' },
    pet_raposa_estelar: { name: 'Raposa Estelar', emoji: '🦊✨', price: 0.99, tier: 'super épico' },
    pet_coruja_cosmica: { name: 'Coruja Cósmica', emoji: '🦉🌌', price: 0.99, tier: 'super épico' },
    pet_pinguim_gelinho: { name: 'Pinguim Gelinho', emoji: '🐧🧣', price: 0.99, tier: 'super épico' },
    pet_gato_astronauta: { name: 'Gato Astronauta', emoji: '🐱🚀', price: 0.99, tier: 'super épico' },
    pet_robozinho: { name: 'Robôzinho Pet', emoji: '🤖💙', price: 0.99, tier: 'super épico' },
  },
  planeta: {
    planeta_cristal: { name: 'Planeta Cristal', emoji: '💎', price: 0.99 },
    planeta_gelo: { name: 'Planeta Gelo', emoji: '🧊', price: 0.99 },
    planeta_vulcao: { name: 'Planeta Vulcão', emoji: '🌋', price: 0.99 },
  },
  traje: { fantasma_noel: { name: 'Fantasma Noel', emoji: '🎅👻', price: 300, image: '/traje-fantasma-noel.png' } },
};
function addItem(u, it) { if (u.items.some((x) => x.id === it.id)) return false; u.items.push(it); return true; }

// ---------- coleções: Relíquias do Crepúsculo (20 peças em 4 raridades) ----------
// Peças saem de baús e podem ser trocadas entre jogadores (tradeoffer / tradeaccept).
// Ao ter as 20, o jogador troca a coleção completa por 1 💎 Rubi de Autoridade
// OU pelo item lendário exclusivo (Aura Lendária do Crepúsculo), sempre +10 ⭐,
// e o pôster aparece na info. A troca é REPETÍVEL: depois de trocar, a coleção
// reseta (consome 1 de cada peça; repetidas ficam) e dá para coletar de novo.
// Item: [id, raridade, emoji, nome]
const COL_ID = 'reliquias_crepusculo';
const COLEC_LENDARIO_ID = 'aura_lendaria_crepusculo'; // item lendário exclusivo da troca da coleção completa
const COLECOES = {
  [COL_ID]: {
    name: 'Relíquias do Crepúsculo',
    items: [
      ['rc_lanterna', 'raro', '🏮', 'Lanterna Sombria'], ['rc_bussola', 'raro', '🧭', 'Bússola Quebrada'], ['rc_moeda', 'raro', '🪙', 'Moeda Antiga'],
      ['rc_chave_ferro', 'raro', '🔑', 'Chave de Ferro'], ['rc_coruja', 'raro', '🦉', 'Coruja de Obsidiana'], ['rc_pergaminho', 'raro', '📜', 'Pergaminho Selado'],
      ['rc_musgo', 'raro', '🌿', 'Cristal Musgoso'],
      ['rc_adaga', 'diferenciado', '🗡️', 'Adaga Rúnica'], ['rc_escudo', 'diferenciado', '🛡️', 'Escudo Cintilante'], ['rc_amuleto', 'diferenciado', '📿', 'Amuleto Ancestral'],
      ['rc_corvo', 'diferenciado', '🐦‍⬛', 'Corvo Espectral'], ['rc_engrenagem', 'diferenciado', '⚙️', 'Engrenagem Estelar'], ['rc_mapa', 'diferenciado', '🗺️', 'Mapa Estilhaçado'],
      ['rc_orbe', 'mistico', '🔮', 'Orbe Vazio'], ['rc_pena_fenix', 'mistico', '🪶', 'Pena de Fênix'], ['rc_espelho', 'mistico', '🪞', 'Espelho Sussurrante'],
      ['rc_ampulheta', 'mistico', '⏳', 'Ampulheta Rúnica'],
      ['rc_coroa', 'lendario', '👑', 'Coroa Esquecida'], ['rc_ovo', 'lendario', '🥚', 'Ovo de Dragão Cósmico'], ['rc_estrela', 'lendario', '🌠', 'Estrela Caída'],
    ],
  },
};
// 3 baús novos: chance de cair ao abrir um baú comum, peças por abertura e pesos de raridade.
const BAUS_NOVOS = {
  bau_raro: { name: 'Baú Raro', emoji: '🪵', pecas: 1, pesos: { raro: 70, diferenciado: 30 }, chance: 0.05 },
  bau_mistico: { name: 'Baú Místico', emoji: '🔮', pecas: 1, pesos: { mistico: 60, diferenciado: 40 }, chance: 0.015 },
  bau_lendario: { name: 'Baú Lendário', emoji: '👑', pecas: 2, pesos: { lendario: 60, mistico: 40 }, chance: 0.004 },
  saco_arvore: { name: 'Saco de Árvore', emoji: '🎄', pecas: 2, pesos: { raro: 40, diferenciado: 35, mistico: 20, lendario: 5 }, chance: 0.03 },
};
// Itens exclusivos dos baús do evento (escolhidos pelo Gilberto na prévia): cada baú
// tem 2 roupas + 2 acessórios + 1 aura. Só caem no baú do evento correspondente —
// não estão à venda (a compra é bloqueada no 'buycosmetic'). As peças de coleção
// continuam caindo normalmente; o item do evento é um prêmio extra.
const BAUS_ITENS = {
  bau_raro: [
    ['roupa', 'roupa_xadrez_vermelha'], ['roupa', 'roupa_jaqueta_jeans'],
    ['acessorio', 'bone_estelar'], ['acessorio', 'pingente_lua'],
    ['aura', 'aura_aurora_boreal'],
    ['roupa', 'roupa_raro_casaco_trovao'],
    ['roupa', 'roupa_raro_vestido_brisa'],
    ['acessorio', 'chapeu_raro_cacador_estrelas'],
    ['acessorio', 'asas_raro_falcao'],
    ['acessorio', 'mochila_raro_bussola'],
    ['aura', 'aura_raro_faiscas_azuis'],
    ['aura', 'aura_raro_petalas_vento'],
    ['pet', 'pet_raro_lobinho_brisa'],
    ['pet', 'pet_raro_coruja_vento'],
    ['penteado', 'cabelo_raro_onda_marinha'],
  ],
  bau_mistico: [
    ['roupa', 'roupa_vestido_lilas'], ['roupa', 'roupa_terno_prata'],
    ['acessorio', 'mascara_raposa'], ['acessorio', 'asas_morcego'],
    ['aura', 'aura_eclipse'],
    ['roupa', 'roupa_mistico_manto_nevoa'],
    ['roupa', 'roupa_mistico_vestido_oraculo'],
    ['acessorio', 'mascara_mistico_lua_crescente'],
    ['acessorio', 'cajado_mistico_runa'],
    ['acessorio', 'asas_mistico_mariposa_lunar'],
    ['aura', 'aura_mistico_runas_girando'],
    ['aura', 'aura_mistico_nevoa_roxa'],
    ['pet', 'pet_mistico_gato_oraculo'],
    ['pet', 'pet_mistico_raposa_nevoa'],
    ['penteado', 'cabelo_mistico_prata_lunar'],
  ],
  bau_lendario: [
    ['roupa', 'roupa_armadura_dourada'], ['roupa', 'roupa_vestido_aurora'],
    ['acessorio', 'coroa_cristal'], ['acessorio', 'espada_costas'],
    ['aura', 'aura_luz_divina'],
    ['roupa', 'roupa_lendario_armadura_sol_nascente'],
    ['roupa', 'roupa_lendario_vestido_rainha_cometa'],
    ['acessorio', 'coroa_lendario_chamas_eternas'],
    ['acessorio', 'asas_lendario_dragao_ouro'],
    ['acessorio', 'espada_lendario_aurora_real'],
    ['aura', 'aura_lendario_chamas_reais'],
    ['aura', 'aura_lendario_meteoros_ouro'],
    ['pet', 'pet_lendario_dragao_aurora'],
    ['pet', 'pet_lendario_unicornio_sol'],
    ['penteado', 'cabelo_lendario_chama_dourada'],
  ],
  saco_arvore: [
    ['roupa', 'roupa_casaco_outono'], ['roupa', 'roupa_jaqueta_couro'],
    ['acessorio', 'chapeu_palha'], ['acessorio', 'cesta_flores'],
    ['aura', 'aura_ciclone'],
    ['roupa', 'roupa_saco_sueter_girassol'],
    ['roupa', 'roupa_saco_jardineira_floresta'],
    ['acessorio', 'chapeu_saco_folha_grande'],
    ['acessorio', 'mochila_saco_cogumelos'],
    ['acessorio', 'asas_saco_libelula'],
    ['aura', 'aura_saco_vagalumes_floresta'],
    ['aura', 'aura_saco_folhas_outono'],
    ['pet', 'pet_saco_esquilo_castanha'],
    ['pet', 'pet_saco_joaninha_sorte'],
    ['penteado', 'cabelo_saco_tranca_flores'],
  ],
  // Patch 52: Baú Furacão ganhou itens exclusivos próprios (antes só peça de coleção, repetindo).
  bau_furacao: [
    ['roupa', 'roupa_furacao_jaqueta_vento'],
    ['roupa', 'roupa_furacao_conjunto_tempestade'],
    ['acessorio', 'oculos_furacao_vento'],
    ['acessorio', 'capa_furacao_redemoinho'],
    ['acessorio', 'asas_furacao_aguia_tempestade'],
    ['acessorio', 'chapeu_furacao_nuvem_preta'],
    ['aura', 'aura_furacao_redemoinho'],
    ['aura', 'aura_furacao_raios_circulares'],
    ['aura', 'aura_furacao_folhas_voando'],
    ['pet', 'pet_furacao_passaro_tempestade'],
    ['pet', 'pet_furacao_gatinho_vento'],
    ['penteado', 'cabelo_furacao_vento_espetado'],
  ],
};
// Itens comuns NOVOS do baú comum (baú da hora): 48 itens exclusivos dele (24 + 24 do Patch 37),
// para não ficar repetindo os mesmos presentes. O sorteio só entrega item que
// o jogador ainda NÃO tem; quando já tem todos, vira Cosmos (ver openChest).
const BAU_COMUM_ITENS = [
  ['roupa', 'roupa_bau_camiseta_arcoiris'],
  ['roupa', 'roupa_bau_jaqueta_menta'],
  ['roupa', 'roupa_bau_moletom_pipoca'],
  ['roupa', 'roupa_bau_vestido_limao'],
  ['roupa', 'roupa_bau_calca_confete'],
  ['roupa', 'roupa_bau_botas_pocinha'],
  ['acessorio', 'bone_bau_sol'],
  ['acessorio', 'chapeu_bau_cogumelo'],
  ['acessorio', 'oculos_bau_coracao'],
  ['acessorio', 'mochila_bau_melancia'],
  ['acessorio', 'capa_bau_pipa'],
  ['acessorio', 'asas_bau_borboleta'],
  ['acessorio', 'mascara_bau_gatinho'],
  ['acessorio', 'pingente_bau_estrela'],
  ['aura', 'aura_bau_bolhas'],
  ['aura', 'aura_bau_confete'],
  ['aura', 'aura_bau_vagalumes'],
  ['aura', 'aura_bau_nuvem'],
  ['aura', 'aura_bau_arcoiris'],
  ['pet', 'pet_bau_gatinho_lua'],
  ['pet', 'pet_bau_cachorrinho_sol'],
  ['pet', 'pet_bau_coelhinho_neve'],
  ['pet', 'pet_bau_raposinha_folha'],
  ['pet', 'pet_bau_pandinha_bambu'],
  // +24 itens NOVOS (Patch 37): baú comum sem repetir presente.
  ['roupa', 'roupa_bau2_hoodie_nebulosa'],
  ['roupa', 'roupa_bau2_camiseta_planeta'],
  ['roupa', 'roupa_bau2_jaqueta_cometa'],
  ['roupa', 'roupa_bau2_vestido_estrela'],
  ['roupa', 'roupa_bau2_conjunto_praia'],
  ['roupa', 'roupa_bau2_pijama_lua'],
  ['acessorio', 'chapeu_bau2_sorvete'],
  ['acessorio', 'oculos_bau2_estrela'],
  ['acessorio', 'mochila_bau2_nave'],
  ['acessorio', 'asas_bau2_abelha'],
  ['acessorio', 'mascara_bau2_panda'],
  ['acessorio', 'coroa_bau2_flores'],
  ['aura', 'aura_bau2_coracoes'],
  ['aura', 'aura_bau2_folhas'],
  ['aura', 'aura_bau2_neve_dourada'],
  ['aura', 'aura_bau2_borboletas'],
  ['aura', 'aura_bau2_brilhos'],
  ['aura', 'aura_bau2_arcoiris_vivo'],
  ['pet', 'pet_bau2_tartaruga_estrela'],
  ['pet', 'pet_bau2_esquilo_nebulosa'],
  ['pet', 'pet_bau2_coala_lua'],
  ['pet', 'pet_bau2_ourico_brilhante'],
  ['pet', 'pet_bau2_guaxinim_cometa'],
  ['pet', 'pet_bau2_cervo_floresta'],
  // +12 itens NOVOS (Patch 52): baú comum sem repetir presente.
  ['roupa', 'roupa_bau3_camiseta_foguete'],
  ['roupa', 'roupa_bau3_moletom_morango'],
  ['roupa', 'roupa_bau3_conjunto_oceano'],
  ['acessorio', 'chapeu_bau3_abacaxi'],
  ['acessorio', 'mochila_bau3_dinossauro'],
  ['acessorio', 'asas_bau3_passarinho'],
  ['aura', 'aura_bau3_girassois'],
  ['aura', 'aura_bau3_pipocas'],
  ['aura', 'aura_bau3_ondinhas'],
  ['pet', 'pet_bau3_patinho_lagoa'],
  ['pet', 'pet_bau3_ovelhinha_nuvem'],
  ['pet', 'pet_bau3_sapinho_lago'],
];
const BAU_COMUM_ITEM_CHANCE = 1; // Patch 37: sempre 1 item novo que ainda não tem (sem repetir presente)
const BAU_COMUM_IDS = BAU_COMUM_ITENS.map(([, id]) => id);
const BAUS_ITENS_CHANCE = 1; // Patch 52: sempre 1 item exclusivo que ainda não tem (sem repetir); coleção completa vira Cosmos
const CHEST_EVENT_IDS = Object.values(BAUS_ITENS).flat().map(([, id]) => id);
// Baú VIP: só jogador VIP abre, grátis a cada 1 hora. O conjunto abaixo é
// NOVO e exclusivo dele (2 roupas + 2 acessórios + 1 aura, visual dourado de
// coroa) — não reaproveita item da Loja nem dos baús de evento e a compra é
// bloqueada no 'buycosmetic'. Também não cai no baú comum (ver
// openChestRewardAura, que exclui estes ids do sorteio de aura).
const BAU_VIP_COOLDOWN_MS = 60 * 60 * 1000;
const BAU_VIP_ITEM_CHANCE = 1; // Patch 52: sempre 1 item exclusivo VIP que ainda não tem (sem repetir)
const BAU_VIP_ITENS = [
  ['roupa', 'roupa_vip_terno_safira'], ['roupa', 'roupa_vip_vestido_rubi'],
  ['acessorio', 'cetro_vip_estrela_real'], ['acessorio', 'asas_vip_fenix_dourada'],
  ['aura', 'aura_vip_coroa_solar'],
  // 80 itens VIP novos pedidos pelo Gilberto (roupas/acessórios, efeitos/auras,
  // asas, lendários, veículos/montarias, luxo, exclusivos/raros e supremos).
  ['acessorio', 'coroa_imperial_dourada_vip'], // 1. Coroa Imperial Dourada
  ['acessorio', 'mascara_galactica_vip'], // 2. Máscara Galáctica
  ['acessorio', 'asas_cristal_vip'], // 3. Asas de Cristal
  ['acessorio', 'capacete_nebulosa_vip'], // 4. Capacete Nebulosa
  ['acessorio', 'oculos_cyber_vip_vip'], // 5. Óculos Cyber VIP
  ['roupa', 'roupa_vip_jaqueta_cosmica'], // 6. Jaqueta Cósmica
  ['roupa', 'roupa_vip_calca_estelar'], // 7. Calça Estelar
  ['roupa', 'roupa_vip_botas_gravitacionais'], // 8. Botas Gravitacionais
  ['acessorio', 'capa_infinito_vip'], // 9. Capa do Infinito
  ['acessorio', 'mascara_eclipse_vip'], // 10. Máscara Eclipse
  ['aura', 'aura_vip_celestial_vip'], // 11. Aura Celestial
  ['aura', 'aura_vip_fogo_azul_vip'], // 12. Aura de Fogo Azul
  ['aura', 'aura_vip_roxa_lendaria'], // 13. Aura Roxa Lendária
  ['aura', 'aura_vip_dourada_imperial'], // 14. Aura Dourada Imperial
  ['aura', 'aura_vip_chuva_estrelas_vip'], // 15. Chuva de Estrelas
  ['aura', 'aura_vip_rastro_galaxia'], // 16. Rastro de Galáxia
  ['aura', 'aura_vip_energia_cosmica'], // 17. Energia Cósmica
  ['aura', 'aura_vip_particulas_diamante'], // 18. Partículas de Diamante
  ['aura', 'aura_vip_brilho_nebulosa'], // 19. Brilho de Nebulosa
  ['aura', 'aura_vip_explosao_estrelas'], // 20. Explosão de Estrelas
  ['acessorio', 'asas_anjo_douradas_vip'], // 21. Asas de Anjo Douradas
  ['acessorio', 'asas_demoniacas_roxas_vip'], // 22. Asas Demoníacas Roxas
  ['acessorio', 'asas_energia_azul_vip'], // 23. Asas de Energia Azul
  ['acessorio', 'asas_cristal_rosa_vip'], // 24. Asas de Cristal Rosa
  ['acessorio', 'asas_universo_vip'], // 25. Asas do Universo
  ['acessorio', 'asas_solares_vip'], // 26. Asas Solares
  ['acessorio', 'asas_lunares_vip'], // 27. Asas Lunares
  ['acessorio', 'asas_dragao_cosmico_vip'], // 28. Asas de Dragão Cósmico
  ['acessorio', 'asas_holograficas_vip'], // 29. Asas Holográficas
  ['acessorio', 'asas_infinito_vip'], // 30. Asas do Infinito
  ['acessorio', 'cajado_supremo_vip'], // 31. Cajado Supremo
  ['acessorio', 'espada_estelar_vip'], // 32. Espada Estelar
  ['acessorio', 'orbe_poder_vip'], // 33. Orbe do Poder
  ['acessorio', 'cristal_infinito_vip'], // 34. Cristal do Infinito
  ['acessorio', 'relogio_dimensional_vip'], // 35. Relógio Dimensional
  ['acessorio', 'livro_universos_vip'], // 36. Livro dos Universos
  ['acessorio', 'cetro_imperial_vip'], // 37. Cetro Imperial
  ['acessorio', 'diamante_cosmico_vip'], // 38. Diamante Cósmico
  ['acessorio', 'cubo_realidade_vip'], // 39. Cubo da Realidade
  ['acessorio', 'reliquia_celestial_vip'], // 40. Relíquia Celestial
  ['acessorio', 'hoverboard_neon_vip'], // 41. Hoverboard Neon
  ['acessorio', 'prancha_galactica_vip'], // 42. Prancha Galáctica
  ['acessorio', 'nave_pessoal_vip_vip'], // 43. Nave Pessoal VIP
  ['acessorio', 'disco_voador_dourado_vip'], // 44. Disco Voador Dourado
  ['acessorio', 'moto_holografica_vip'], // 45. Moto Holográfica
  ['pet', 'pet_vip_dragao_estelar'], // 46. Dragão Estelar
  ['pet', 'pet_vip_fenix_cosmica'], // 47. Fênix Cósmica
  ['pet', 'pet_vip_unicornio_galactico'], // 48. Unicórnio Galáctico
  ['pet', 'pet_vip_tigre_energia'], // 49. Tigre de Energia
  ['pet', 'pet_vip_lobo_nebuloso'], // 50. Lobo Nebuloso
  ['acessorio', 'trono_imperial_vip'], // 51. Trono Imperial
  ['acessorio', 'sofa_flutuante_vip'], // 52. Sofá Flutuante
  ['acessorio', 'poltrona_diamante_vip'], // 53. Poltrona Diamante
  ['acessorio', 'cadeira_holografica_vip'], // 54. Cadeira Holográfica
  ['acessorio', 'tapete_voador_vip'], // 55. Tapete Voador
  ['acessorio', 'coroa_universo_vip'], // 56. Coroa do Universo
  ['acessorio', 'anel_infinito_vip'], // 57. Anel do Infinito
  ['acessorio', 'colar_estrelas_vip'], // 58. Colar de Estrelas
  ['acessorio', 'pulseira_cosmica_vip'], // 59. Pulseira Cósmica
  ['acessorio', 'mochila_galactica_vip'], // 60. Mochila Galáctica
  ['acessorio', 'portal_particular_vip'], // 61. Portal Particular
  ['acessorio', 'mini_planeta_pessoal_vip'], // 62. Mini Planeta Pessoal
  ['acessorio', 'satelite_companheiro_vip'], // 63. Satélite Companheiro
  ['pet', 'pet_vip_robo_assistente_vip'], // 64. Robô Assistente VIP
  ['pet', 'pet_vip_mascote_estelar'], // 65. Mascote Estelar
  ['aura', 'aura_vip_chuva_meteoros'], // 66. Chuva de Meteoros
  ['aura', 'aura_vip_campo_gravidade'], // 67. Campo de Gravidade
  ['aura', 'aura_vip_teletransporte_dourado'], // 68. Teletransporte Dourado
  ['acessorio', 'escudo_holografico_vip'], // 69. Escudo Holográfico
  ['pet', 'pet_vip_fantasma_cosmico_vip'], // 70. Fantasma Cósmico
  ['acessorio', 'coroa_deuses_vip'], // 71. Coroa dos Deuses
  ['aura', 'aura_vip_criador'], // 72. Aura do Criador
  ['acessorio', 'asas_supremo_vip'], // 73. Asas do Supremo
  ['acessorio', 'trono_eternidade_vip'], // 74. Trono da Eternidade
  ['acessorio', 'portal_multiversal_vip'], // 75. Portal Multiversal
  ['pet', 'pet_vip_dragao_infinito'], // 76. Dragão do Infinito
  ['roupa', 'roupa_vip_armadura_divina'], // 77. Armadura Divina
  ['acessorio', 'coracao_galaxia_vip'], // 78. Coração da Galáxia
  ['aura', 'aura_vip_constelacao_viva'], // 79. Constelação Viva
  ['aura', 'aura_vip_poder_universo'], // 80. Poder do Universo
  // 24 itens VIP novos (para não repetir os mesmos presentes do Baú VIP).
  ['roupa', 'roupa_vip_manto_aurora_imperial'], // Manto Aurora Imperial
  ['roupa', 'roupa_vip_armadura_cristal_lunar'], // Armadura Cristal Lunar
  ['roupa', 'roupa_vip_vestido_cometa'], // Vestido Cometa
  ['roupa', 'roupa_vip_jaqueta_ouro_negro'], // Jaqueta Ouro Negro
  ['acessorio', 'coroa_vip_safira_real'], // Coroa Safira Real
  ['acessorio', 'asas_vip_aurora_boreal'], // Asas Aurora Boreal
  ['acessorio', 'asas_vip_fenix_azul'], // Asas Fênix Azul
  ['acessorio', 'mascara_vip_estrela_negra'], // Máscara Estrela Negra
  ['acessorio', 'capacete_vip_cometa'], // Capacete Cometa
  ['acessorio', 'capa_vip_galaxia_real'], // Capa Galáxia Real
  ['acessorio', 'cajado_vip_lua_cheia'], // Cajado Lua Cheia
  ['acessorio', 'espada_vip_aurora'], // Espada Aurora
  ['acessorio', 'portal_vip_arco_iris'], // Portal Arco-Íris
  ['acessorio', 'mochila_vip_ouro_estelar'], // Mochila Ouro Estelar
  ['aura', 'aura_vip_borboletas_douradas'], // Aura Borboletas Douradas
  ['aura', 'aura_vip_oceano_celestial'], // Aura Oceano Celestial
  ['aura', 'aura_vip_fenix_renascida'], // Aura Fênix Renascida
  ['aura', 'aura_vip_jardim_estelar'], // Aura Jardim Estelar
  ['aura', 'aura_vip_eclipse_dourado'], // Aura Eclipse Dourado
  ['pet', 'pet_vip_unicornio_aurora'], // Unicórnio Aurora
  ['pet', 'pet_vip_lobo_aurora'], // Lobo Aurora
  ['pet', 'pet_vip_dragao_cristal'], // Dragão Cristal
  ['pet', 'pet_vip_gato_cosmico'], // Gato Cósmico
  ['pet', 'pet_vip_cervo_estelar'], // Cervo Estelar  // +12 itens NOVOS (Patch 52): Baú VIP sem repetir presente.
  ['roupa', 'roupa_vip2_armadura_estrela_suprema'],
  ['roupa', 'roupa_vip2_vestido_galaxia_real'],
  ['acessorio', 'coroa_vip2_universo_infinito'],
  ['acessorio', 'asas_vip2_constelacao_viva'],
  ['acessorio', 'cajado_vip2_criador_estrelas'],
  ['aura', 'aura_vip2_supernova'],
  ['aura', 'aura_vip2_jardim_celestial'],
  ['aura', 'aura_vip2_dragao_energia'],
  ['pet', 'pet_vip2_dragao_supernova'],
  ['pet', 'pet_vip2_unicornio_constelacao'],
  ['pet', 'pet_vip2_fenix_aurora_real'],
  ['penteado', 'cabelo_vip2_galaxia_dourada'],

];
// Peso no sorteio do item exclusivo (padrão 10): supremos (71–80) bem mais
// raros (2), lendários (31–40) peso 6, exclusivos/raros (61–70) peso 8.
const BAU_VIP_PESOS = { 'cajado_supremo_vip': 6, 'espada_estelar_vip': 6, 'orbe_poder_vip': 6, 'cristal_infinito_vip': 6, 'relogio_dimensional_vip': 6, 'livro_universos_vip': 6, 'cetro_imperial_vip': 6, 'diamante_cosmico_vip': 6, 'cubo_realidade_vip': 6, 'reliquia_celestial_vip': 6, 'portal_particular_vip': 8, 'mini_planeta_pessoal_vip': 8, 'satelite_companheiro_vip': 8, 'pet_vip_robo_assistente_vip': 8, 'pet_vip_mascote_estelar': 8, 'aura_vip_chuva_meteoros': 8, 'aura_vip_campo_gravidade': 8, 'aura_vip_teletransporte_dourado': 8, 'escudo_holografico_vip': 8, 'pet_vip_fantasma_cosmico_vip': 8, 'coroa_deuses_vip': 2, 'aura_vip_criador': 2, 'asas_supremo_vip': 2, 'trono_eternidade_vip': 2, 'portal_multiversal_vip': 2, 'pet_vip_dragao_infinito': 2, 'roupa_vip_armadura_divina': 2, 'coracao_galaxia_vip': 2, 'aura_vip_constelacao_viva': 2, 'aura_vip_poder_universo': 2, 'roupa_vip_armadura_cristal_lunar': 6, 'mascara_vip_estrela_negra': 8, 'cajado_vip_lua_cheia': 6, 'espada_vip_aurora': 6, 'portal_vip_arco_iris': 8, 'aura_vip_fenix_renascida': 8, 'aura_vip_eclipse_dourado': 6, 'pet_vip_dragao_cristal': 8 };
const BAU_VIP_RARIDADE = { 'cajado_supremo_vip': 'Exclusivo VIP Lendário', 'espada_estelar_vip': 'Exclusivo VIP Lendário', 'orbe_poder_vip': 'Exclusivo VIP Lendário', 'cristal_infinito_vip': 'Exclusivo VIP Lendário', 'relogio_dimensional_vip': 'Exclusivo VIP Lendário', 'livro_universos_vip': 'Exclusivo VIP Lendário', 'cetro_imperial_vip': 'Exclusivo VIP Lendário', 'diamante_cosmico_vip': 'Exclusivo VIP Lendário', 'cubo_realidade_vip': 'Exclusivo VIP Lendário', 'reliquia_celestial_vip': 'Exclusivo VIP Lendário', 'portal_particular_vip': 'Exclusivo VIP Raro', 'mini_planeta_pessoal_vip': 'Exclusivo VIP Raro', 'satelite_companheiro_vip': 'Exclusivo VIP Raro', 'pet_vip_robo_assistente_vip': 'Exclusivo VIP Raro', 'pet_vip_mascote_estelar': 'Exclusivo VIP Raro', 'aura_vip_chuva_meteoros': 'Exclusivo VIP Raro', 'aura_vip_campo_gravidade': 'Exclusivo VIP Raro', 'aura_vip_teletransporte_dourado': 'Exclusivo VIP Raro', 'escudo_holografico_vip': 'Exclusivo VIP Raro', 'pet_vip_fantasma_cosmico_vip': 'Exclusivo VIP Raro', 'coroa_deuses_vip': 'Exclusivo VIP Supremo', 'aura_vip_criador': 'Exclusivo VIP Supremo', 'asas_supremo_vip': 'Exclusivo VIP Supremo', 'trono_eternidade_vip': 'Exclusivo VIP Supremo', 'portal_multiversal_vip': 'Exclusivo VIP Supremo', 'pet_vip_dragao_infinito': 'Exclusivo VIP Supremo', 'roupa_vip_armadura_divina': 'Exclusivo VIP Supremo', 'coracao_galaxia_vip': 'Exclusivo VIP Supremo', 'aura_vip_constelacao_viva': 'Exclusivo VIP Supremo', 'aura_vip_poder_universo': 'Exclusivo VIP Supremo', 'roupa_vip_armadura_cristal_lunar': 'Exclusivo VIP Lendário', 'mascara_vip_estrela_negra': 'Exclusivo VIP Raro', 'cajado_vip_lua_cheia': 'Exclusivo VIP Lendário', 'espada_vip_aurora': 'Exclusivo VIP Lendário', 'portal_vip_arco_iris': 'Exclusivo VIP Raro', 'aura_vip_fenix_renascida': 'Exclusivo VIP Raro', 'aura_vip_eclipse_dourado': 'Exclusivo VIP Lendário', 'pet_vip_dragao_cristal': 'Exclusivo VIP Raro' };
const BAU_VIP_IDS = BAU_VIP_ITENS.map(([, id]) => id);
// Detalhe estruturado da recompensa para a tela de revelação animada do
// cliente (o item aparece desenhado, com o formato dele, igual ao Galaxy).
function rewardDetail(details, kind, id, name, emoji, color, rarity) {
  if (Array.isArray(details)) details.push({ kind, id, name, emoji: emoji || '', color: color || '', rarity: rarity || '' });
}
function grantCosmeticReward(u, kind, id, details, rarity) {
  const s = COSMETICS[kind]?.[id];
  if (!s) return null;
  if (kind === 'roupa') {
    if (!addItem(u, { id: 'roupa:' + id, type: 'roupa', outfitId: id, name: s.name, color: s.color })) return null;
    rewardDetail(details, kind, id, s.name, '👕', s.color, rarity);
    return `👕 ${s.name}`;
  }
  if (kind === 'acessorio') {
    if (!addItem(u, { id: 'acessorio:' + id, type: 'acessorio', accId: id, name: s.name, emoji: s.emoji })) return null;
    rewardDetail(details, kind, id, s.name, s.emoji, s.color || '#facc15', rarity);
    return `${s.emoji} ${s.name}`;
  }
  if (kind === 'aura') {
    if (!addItem(u, { id: 'aura:' + id, type: 'aura', auraId: id, name: s.name, emoji: s.emoji, color: s.color })) return null;
    rewardDetail(details, kind, id, s.name, s.emoji, s.color, rarity);
    return `${s.emoji} ${s.name}`;
  }
  if (kind === 'penteado') {
    if (!addItem(u, { id: 'penteado:' + id, type: 'penteado', penteadoId: id, name: s.name, emoji: s.emoji })) return null;
    rewardDetail(details, kind, id, s.name, s.emoji, s.color || '#f472b6', rarity);
    return `${s.emoji} ${s.name}`;
  }
  if (kind === 'pet') {
    if (!addItem(u, { id: 'pet:' + id, type: 'pet', name: s.name, emoji: s.emoji, tier: rarity || 'Baú' })) return null;
    rewardDetail(details, kind, id, s.name, s.emoji, s.color || '#facc15', rarity);
    return `${s.emoji} ${s.name}`;
  }
  return null;
}
const ownsCosmeticId = (u, id) => u.char === id || u.outfit === id || u.traje === id || u.acc === id || u.aura === id || u.penteado === id || u.items.some((x) => x.id === 'roupa:' + id || x.id === 'acessorio:' + id || x.id === 'aura:' + id || x.id === 'pet:' + id || x.id === 'traje:' + id || x.id === 'penteado:' + id || x.id === 'char:' + id || x.outfitId === id || x.accId === id || x.auraId === id || x.trajeId === id || x.penteadoId === id || x.charId === id);
// Sorteia 1 item exclusivo do baú que o jogador ainda não tem; null se já tem todos.
function openBauEventItem(u, kind, details) {
  const pool = (BAUS_ITENS[kind] || []).filter(([, id]) => !ownsCosmeticId(u, id));
  if (!pool.length) return null;
  const [k2, id] = pick(pool);
  return grantCosmeticReward(u, k2, id, details, 'Exclusivo do evento');
}
// Sorteia 1 item comum novo do baú comum que o jogador ainda não tem.
function openCommonChestItem(u, details) {
  const pool = BAU_COMUM_ITENS.filter(([, id]) => !ownsCosmeticId(u, id));
  if (!pool.length) return null;
  const [k2, id] = pick(pool);
  return grantCosmeticReward(u, k2, id, details, 'Item do baú comum');
}
// Sorteia 1 item exclusivo do Baú VIP que o jogador ainda não tem.
function openVipChestItem(u, details) {
  const pool = BAU_VIP_ITENS.filter(([, id]) => !ownsCosmeticId(u, id));
  if (!pool.length) return null;
  // Sorteio ponderado entre os que ainda não tem: supremos pesam 2, lendários
  // 6, raros 8 e os demais 10 (ver BAU_VIP_PESOS).
  const total = pool.reduce((a, [, id]) => a + (BAU_VIP_PESOS[id] || 10), 0);
  let r = Math.random() * total, chosen = pool[pool.length - 1];
  for (const entry of pool) { r -= BAU_VIP_PESOS[entry[1]] || 10; if (r < 0) { chosen = entry; break; } }
  const [k2, id] = chosen;
  return grantCosmeticReward(u, k2, id, details, BAU_VIP_RARIDADE[id] || 'Exclusivo VIP');
}
const PESOS_COMUM = { raro: 55, diferenciado: 30, mistico: 12, lendario: 3 };
const PESOS_FURACAO = { raro: 40, diferenciado: 30, mistico: 20, lendario: 10 };
const COLEC_DROP_CHANCE = 0.2;    // chance de uma peça em cada baú comum
const FURACAO_DROP_CHANCE = 0.04; // chance de 🌪️ Baú Furacão em cada baú comum
const TRADE_MAX_OPEN = 5;
const pieceTxt = (id) => { const it = COLECOES[COL_ID].items.find((x) => x[0] === id); return it ? `${it[2]} ${it[3]}` : id; };

// Sorteia uma peça pela raridade (pesos). Prefere peças que o jogador ainda não tem.
function pieceByWeights(u, pesos, details, semRepetir = false) {
  const col = COLECOES[COL_ID];
  if (!col) return null;
  // Quem já trocou a coleção continua ganhando peças normalmente: a troca é
  // repetível, então depois de trocar a pessoa coleta tudo de novo (e as
  // repetidas servem para trocar com outros jogadores). Antes, quem tinha
  // completado a coleção nunca mais ganhava peça nenhuma.
  u.colec ||= {}; const bag = (u.colec[COL_ID] ||= {});
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  let r = Math.random() * total, rar = Object.keys(pesos)[0];
  for (const [k2, w] of Object.entries(pesos)) { r -= w; if (r < 0) { rar = k2; break; } }
  const doRar = col.items.filter((it) => it[1] === rar);
  const faltaRar = doRar.filter((it) => !bag[it[0]]);
  const faltam = col.items.filter((it) => !bag[it[0]]);
  if (semRepetir && !faltam.length) return null; // coleção completa: baú comum não repete peça, vira Cosmos
  const pool = faltaRar.length ? faltaRar : faltam.length ? faltam : doRar;
  const [id, raridade, em, nm] = pick(pool);
  bag[id] = (bag[id] || 0) + 1;
  rewardDetail(details, 'peca', id, nm, em, { raro: '#38bdf8', diferenciado: '#34d399', mistico: '#a855f7', lendario: '#facc15' }[raridade] || '#a855f7', { raro: 'Raro', diferenciado: 'Diferenciado', mistico: 'Místico', lendario: 'Lendário' }[raridade] || '');
  return `${em} ${nm}`;
}
const dropColecPiece = (u, details) => pieceByWeights(u, PESOS_COMUM, details);

// ---------- Prêmios por colocação nos minijogos (1º–4º) ----------
// 1º lugar (base): 1 peça de coleção + 1 UniGema
// 2º lugar: o dobro (2 peças + 2 UniGemas)
// 3º lugar: o triplo (3 peças + 3 UniGemas)
// 4º lugar: item exclusivo (Bola Cósmica, melhor que a elétrica) + 4 peças repetidas
// A Bola Cósmica não é vendida na loja: só ganha quem chega ao 4º lugar num minijogo.
// Quem já tem a bola ganha 4 UniGemas no lugar dela.
const COSMIC_BALL = 'cosmica';
function grantRepeatedPieces(u, n, rewards) {
  const bag = (u.colec && u.colec[COL_ID]) || {};
  const owned = Object.keys(bag).filter((id) => bag[id] > 0);
  const got = [];
  for (let i = 0; i < n; i++) {
    if (owned.length) {
      const id = owned[Math.floor(Math.random() * owned.length)];
      bag[id] = (bag[id] || 0) + 1;
      got.push(pieceTxt(id));
    } else {
      const pc = dropColecPiece(u);
      if (pc) got.push(pc);
    }
  }
  if (got.length) rewards.push(`🧩 +${got.length} peça(s) repetida(s) da coleção: ${got.join(', ')}`);
  return got.length;
}
function grantTierPrize(u, tier, rewards) {
  tier = Math.max(1, Math.min(4, tier | 0 || 1));
  if (tier >= 4) {
    if (!u.balls.includes(COSMIC_BALL)) {
      u.balls.push(COSMIC_BALL);
      rewards.push('🌌 4º lugar! Você ganhou a Bola Cósmica EXCLUSIVA (melhor que a elétrica)! 🎳');
    } else {
      u.uc = (u.uc || 0) + 4;
      rewards.push('🌌 4º lugar! Você já tem a Bola Cósmica: 💎 +4 UniGemas!');
    }
    grantRepeatedPieces(u, 4, rewards);
    return;
  }
  const pcs = [];
  for (let i = 0; i < tier; i++) { const pc = dropColecPiece(u); if (pc) pcs.push(pc); }
  u.uc = (u.uc || 0) + tier;
  rewards.push(`🏅 ${tier}º lugar! 🧩 +${pcs.length} peça(s) de coleção${pcs.length ? ` (${pcs.join(', ')})` : ''} + 💎 ${tier} UniGema(s)!`);
}

// Trocas entre jogadores: { id: { id, cid, from, to, give, want, ts } } em db.trades
function tradesStore() { return (db.trades ||= {}); }
function tradesFor(u) {
  const all = Object.values(tradesStore());
  const nm = (k2) => db.users[k2]?.name || 'alguém';
  const mine = all.filter((t) => t.from === u.key || t.to === u.key);
  return {
    incoming: mine.filter((t) => t.to === u.key).map((t) => ({ id: t.id, from: nm(t.from), give: t.give, want: t.want })),
    outgoing: mine.filter((t) => t.from === u.key).map((t) => ({ id: t.id, to: nm(t.to), give: t.give, want: t.want })),
  };
}

// ---------- Sacudir a árvore (ação de Natal) ----------
const MAX_PARENTS = 2, MAX_CHILDREN = 6;
// Taxas em UniGemas (UG). O Dono não paga.
const FEES = { guild: 0.5, marry: 0.3, adopt: 0.3, leave: 0.1 };
const fmtUG = (n) => String(n).replace('.', ',');
const feeOf = (u, key) => (permCargo(u.cargo) >= R.DEV ? 0 : FEES[key]);
const feeShort = (u, fee) => (fee > 0 && Math.round((u.uc || 0) * 100) < Math.round(fee * 100));
const feeCharge = (u, fee) => { if (fee > 0) u.uc = Math.round(((u.uc || 0) - fee) * 100) / 100; };
function famOf(x) {
  x.family ||= {}; x.family.parents ||= []; x.family.children ||= []; x.family.spouse ||= null;
  return x.family;
}
function famNm(key) { const t = db.users[key]; return t ? { name: t.name, cargo: t.cargo, nameColor: t.nameColor || null } : null; }
function famView(x) {
  const f = famOf(x);
  return { spouse: f.spouse ? famNm(f.spouse) : null, parents: f.parents.map(famNm).filter(Boolean), children: f.children.map(famNm).filter(Boolean) };
}
function famAncestors(key, depth = 5) {
  const out = new Set(); let cur = [key];
  for (let i = 0; i < depth; i++) {
    const nxt = [];
    for (const kk of cur) for (const p of famOf(db.users[kk] || {}).parents) if (!out.has(p)) { out.add(p); nxt.push(p); }
    cur = nxt;
  }
  return out;
}
function famKin(a, b) {
  const aa = famAncestors(a.key), bb = famAncestors(b.key);
  if (aa.has(b.key) || bb.has(a.key)) return true;
  for (const p of famOf(a).parents) if (famOf(b).parents.includes(p)) return true;
  return false;
}
// kind: 'adopt' (a adota b), 'beadopted' (a pede para ser adotado por b), 'marry'
function famCheck(kind, a, b) {
  if (!a || !b || a.key === b.key) return 'Escolha outro jogador.';
  const fa = famOf(a), fb = famOf(b);
  if (fa.spouse === b.key || fa.parents.includes(b.key) || fa.children.includes(b.key)) return 'Vocês já fazem parte da mesma família.';
  if (kind === 'marry') {
    if (fa.spouse) return 'Você já é casado(a).';
    if (fb.spouse) return `${b.name} já é casado(a).`;
    if (famKin(a, b)) return 'Não dá para casar com um parente.';
    return null;
  }
  const parent = kind === 'adopt' ? a : b, child = kind === 'adopt' ? b : a;
  const fp = famOf(parent), fc = famOf(child);
  if (fp.children.length >= MAX_CHILDREN) return `${parent.name} já tem ${MAX_CHILDREN} filhos.`;
  if (fc.parents.length >= MAX_PARENTS) return `${child.name} já tem ${MAX_PARENTS} pais.`;
  if (fp.spouse === child.key) return 'Não dá para adotar o cônjuge.';
  if (famAncestors(parent.key).has(child.key)) return 'Isso viraria uma família impossível.';
  return null;
}
function famReqText(type, from) {
  return type === 'marry' ? `💍 ${from.name} pediu você em casamento!` : type === 'adopt' ? `🏠 ${from.name} quer te adotar como filho(a)!` : `🧒 ${from.name} quer ser adotado(a) por você!`;
}
function famForViewer(x, u) {
  const f = famOf(x), fu = famOf(u);
  const rel = x.key === u.key ? 'self' : fu.spouse === x.key ? 'spouse' : fu.parents.includes(x.key) ? 'parent' : fu.children.includes(x.key) ? 'child' : null;
  const sent = (x.famReqs || []).filter((r) => r.from === u.key).map((r) => r.type);
  const got = (u.famReqs || []).filter((r) => r.from === x.key).map((r) => r.type);
  const self = x.key === u.key;
  return {
    ...famView(x), rel, sent, got,
    can: self || rel ? {} : {
      marry: !famCheck('marry', u, x) && !sent.includes('marry'),
      adopt: !famCheck('adopt', u, x) && !sent.includes('adopt'),
      beadopted: !famCheck('beadopted', u, x) && !sent.includes('beadopted'),
    },
  };
}
const JAIL_PLAYER_MIN = 3, JAIL_PLAYER_COOLDOWN_MS = 10 * 60 * 1000;
const TREE_COOLDOWN_MS = 20 * 60 * 1000;
const CHEST_COOLDOWN_MS = 60 * 60 * 1000; // baú: 1 vez por hora
// Trajes de inverno: NÃO estão à venda — só caem no baú. 12% no total, 2% cada um.
const CHEST_WINTER_IDS = ['roupa_hoodie_festivo', 'roupa_botas_inverno', 'roupa_luvas_tricot', 'roupa_capa_acolchoada', 'roupa_sueter_la', 'roupa_cachecol_festivo'];
const CHEST_WINTER_CHANCE = 0.12;
const TREE_ACC = ['chapeu_noel', 'chifres_rena', 'fones_floco', 'mochila_estelar', 'manoplas', 'oculos_festivos'];
const TREE_ROUPA = ['roupa_hoodie_festivo', 'roupa_botas_inverno', 'roupa_luvas_tricot', 'roupa_capa_acolchoada', 'roupa_sueter_la', 'roupa_cachecol_festivo'];
// Item de Natal: cosmético que o jogador ainda não tem; se já tem tudo, vira decoração.
function treeChristmasItem(u) {
  const pool = [];
  for (const id of TREE_ACC) if (!u.items.some((x) => x.id === 'acessorio:' + id)) pool.push(['acessorio', id]);
  for (const id of TREE_ROUPA) if (!u.items.some((x) => x.id === 'roupa:' + id)) pool.push(['roupa', id]);
  if (pool.length) {
    const [kind, id] = pick(pool); const s = COSMETICS[kind][id];
    if (kind === 'acessorio') addItem(u, { id: 'acessorio:' + id, type: 'acessorio', accId: id, name: s.name, emoji: s.emoji });
    else addItem(u, { id: 'roupa:' + id, type: 'roupa', outfitId: id, name: s.name, color: s.color });
    return `${s.emoji || '👕'} ${s.name}`;
  }
  const dk = pick(['presente', 'presente', 'arvore_natal']);
  u.decorInv ||= {}; u.decorInv[dk] = (u.decorInv[dk] || 0) + 1;
  return `${DECOR[dk].emoji} ${DECOR[dk].name} (decoração)`;
}
function shakeTree(u, o) {
  const planet = db.planets.find((p) => p.n === o.room);
  const bonus = (planet?.decor || []).some((x) => x.kind === 'arvore_natal'); // árvore de Natal no planeta = mais prêmios
  const rewards = [];
  const c = 25 + rnd(56) + (bonus ? 20 : 0); grant(u, 'coins', c); rewards.push(`🪙 +${c} Cosmos`);
  const pieces = 1 + (bonus && Math.random() < 0.5 ? 1 : 0); // a árvore sempre dropa ao menos 1 peça da coleção Crepúsculo (antes era só 70% de chance)
  for (let i = 0; i < pieces; i++) { const pc = dropColecPiece(u); if (pc) rewards.push(`🧩 ${pc} (coleção)`); }
  if (Math.random() < (bonus ? 0.7 : 0.55)) rewards.push(`🎄 ${treeChristmasItem(u)}`);
  if (Math.random() < (bonus ? 0.28 : 0.2)) { grant(u, 'star'); rewards.push('⭐ +1 estrela de autoridade'); }
  if (Math.random() < 0.1) { u.uc = (u.uc || 0) + 1; rewards.push('💎 +1 UniGema'); }
  if (Math.random() < 0.08) { u.inv.saco_arvore = (u.inv.saco_arvore || 0) + 1; rewards.push('🎄 Saco de Árvore!'); }
  return rewards;
}

function openChest(u, details = []) {
  const out = [];
  const s = Math.random() < 0.4 ? 2 : 1; grant(u, 'star', s); out.push(`⭐ ${s} estrela(s) de autoridade`);
  rewardDetail(details, 'star', 'star', `${s} estrela(s) de autoridade`, '⭐', '#facc15', '');
  const c = 20 + Math.floor(Math.random() * 81); grant(u, 'coins', c); out.push(`🪙 ${c} Cosmos`);
  rewardDetail(details, 'cosmos', 'cosmos', `${c} Cosmos`, '🪙', '#f59e0b', '');
  // Roupa do baú: só cai a que o jogador ainda não tem (nada de repetir
  // presente); se já tem todas as do gênero dele, vira Cosmos.
  const roupasFaltam = [...CLOTHES[u.g === 'f' ? 'f' : 'm'], ['Moletom Galáctico', '#0891b2', 'roupa_galactica'], ['Armadura Carmesim', '#be123c', 'roupa_carmesim'], ['Jaqueta Cyber Neon', '#06b6d4', 'roupa_neon'], ['Manto Real Imperial', '#7c3aed', 'roupa_imperial']].filter(([, , oid]) => !ownsCosmeticId(u, oid));
  if (roupasFaltam.length) {
    const [cn, cc, oid] = pick(roupasFaltam);
    if (addItem(u, { id: 'roupa:' + oid, type: 'roupa', outfitId: oid, name: cn, color: cc })) { out.push(`👕 ${cn}`); rewardDetail(details, 'roupa', oid, cn, '👕', cc, ''); }
  } else { grant(u, 'coins', 30); out.push('🪙 +30 Cosmos (já tem todas as roupas do baú)'); rewardDetail(details, 'cosmos', 'cosmos', '30 Cosmos (já tem todas as roupas do baú)', '🪙', '#f59e0b', ''); }
  // Item comum novo exclusivo do baú comum: só o que ainda não tem.
  if (Math.random() < BAU_COMUM_ITEM_CHANCE) {
    const novo = openCommonChestItem(u, details);
    if (novo) out.push(`🎁 ${novo} (item novo do baú comum!)`);
    else { grant(u, 'coins', 40); out.push('🪙 +40 Cosmos (você já tem todos os itens do baú comum)'); rewardDetail(details, 'cosmos', 'cosmos', '40 Cosmos (já tem todos os itens do baú comum)', '🪙', '#f59e0b', ''); }
  }
  // Trajes de inverno (só no baú): 12% de chance de cair um dos 6 (2% cada); só cai o que o jogador ainda não tem.
  if (Math.random() < CHEST_WINTER_CHANCE) {
    const missing = CHEST_WINTER_IDS.filter((id) => !u.items.some((x) => x.id === 'roupa:' + id || x.outfitId === id));
    if (missing.length) {
      const wid = pick(missing); const ws = COSMETICS.roupa[wid];
      if (ws && addItem(u, { id: 'roupa:' + wid, type: 'roupa', outfitId: wid, name: ws.name, color: ws.color })) { out.push(`👕 ${ws.name} (traje de inverno!)`); rewardDetail(details, 'roupa', wid, ws.name, '👕', ws.color, 'Traje de inverno'); }
    }
  }
  if (Math.random() < 0.5) {
    const r = Math.random(); const tier = r < 0.7 ? 'raro' : r < 0.95 ? 'épico' : 'lendário';
    // Pet do baú: só cai emoji que o jogador ainda não tem; se já tem todos
    // daquele nível, tenta os outros níveis antes de desistir (sem repetir).
    const petsFaltam = [...PETS[tier], ...Object.values(PETS).flat()].filter((em, i, a) => a.indexOf(em) === i && !u.items.some((x) => x.id === 'pet:' + em || (x.type === 'pet' && [...String(x.emoji || '')][0] === [...em][0])));
    if (petsFaltam.length) {
      const em = pick(petsFaltam.slice(0, Math.max(1, petsFaltam.filter((e2) => PETS[tier].includes(e2)).length)));
      if (addItem(u, { id: 'pet:' + em, type: 'pet', name: `Pet ${tier}`, emoji: em, tier })) { out.push(`${em} Pet ${tier}`); rewardDetail(details, 'pet', 'pet:' + em, `Pet ${tier}`, em, '#f472b6', tier); }
    }
  }
  if (Math.random() < 0.25) out.push(rollReward(u, details));
  if (Math.random() < 0.18) { const aur = openChestRewardAura(u, details); if (aur) out.push(aur); }
  if (Math.random() < COLEC_DROP_CHANCE) { const pc = pieceByWeights(u, PESOS_COMUM, details, true); if (pc) out.push(`🧩 ${pc}`); else { grant(u, 'coins', 50); out.push('🪙 +50 Cosmos (coleção completa, sem repetir peça)'); rewardDetail(details, 'cosmos', 'cosmos', '50 Cosmos (coleção completa)', '🪙', '#f59e0b', ''); } }
  if (Math.random() < FURACAO_DROP_CHANCE) { u.inv.bau_furacao = (u.inv.bau_furacao || 0) + 1; out.push('🌪️ Baú Furacão!'); rewardDetail(details, 'bau', 'bau_furacao', 'Baú Furacão', '🌪️', '#38bdf8', 'Baú'); }
  for (const [bk, bs] of Object.entries(BAUS_NOVOS)) if (Math.random() < bs.chance) { u.inv[bk] = (u.inv[bk] || 0) + 1; out.push(`${bs.emoji} ${bs.name}!`); rewardDetail(details, 'bau', bk, bs.name, bs.emoji, '#f59e0b', 'Baú do evento'); }
  return out;
}

const COSMETICS = {
  char: {
    piloto: { name: 'Piloto Estelar', g: 'm', price: 0 },
    explorador_m: { name: 'Explorador Urbano', g: 'm', price: 0 },
    cyber: { name: 'Cyborg Órion', g: 'm', price: 90 },
    principe: { name: 'Príncipe Solar', g: 'm', price: 130 },
    eclipse_m: { name: 'Guardião Eclipse', g: 'm', price: 160 },
    samurai_m: { name: 'Ronin Estelar', g: 'm', price: 180 },
    lobo_m: { name: 'Lobo Lunar', g: 'm', price: 220 },
    explorador_neve: { name: 'Explorador de Neve', g: 'm', price: 200 },
    santa_streetwear: { name: 'Santa Streetwear Herói', g: 'm', price: 260 },
    elf_inventor: { name: 'Elf Inventor', g: 'm', price: 240 },
    estrela: { name: 'Viajante Estelar', g: 'f', price: 0 },
    luna_f: { name: 'Luna Pop', g: 'f', price: 0 },
    valquiria: { name: 'Valquíria Nebulosa', g: 'f', price: 90 },
    aurora: { name: 'Aurora Cósmica', g: 'f', price: 130 },
    ninja_m: { name: 'Ninja Estelar', g: 'm', price: 170 },
    viking_m: { name: 'Viking Cósmico', g: 'm', price: 210 },
    robo_m: { name: 'Robô Pioneiro', g: 'm', price: 250 },
    sakura_f: { name: 'Sakura Estelar', g: 'f', price: 140 },
    neon_f: { name: 'Neon Pop', g: 'f', price: 190 },
    fada_f: { name: 'Fada da Aurora', g: 'f', price: 230 },
    dama_eclipse: { name: 'Dama Eclipse', g: 'f', price: 160 },
    kitsune_f: { name: 'Kitsune Celestial', g: 'f', price: 180 },
    imperatriz_f: { name: 'Imperatriz Galáctica', g: 'f', price: 220 },
  },
  roupa: {
    roupa_azul: { name: 'Jaqueta Estelar Azul', color: '#3b82f6', price: 60 },
    roupa_preta: { name: 'Jaqueta Noturna', color: '#1e293b', price: 95 },
    roupa_terno: { name: 'Terno Dourado Real', color: '#d4af37', price: 150 },
    roupa_rosa: { name: 'Vestido Rosa Lunar', color: '#ec4899', price: 60 },
    roupa_roxa: { name: 'Conjunto Nebulosa', color: '#8b5cf6', price: 95 },
    roupa_vestido_ouro: { name: 'Vestido Solar Dourado', color: '#eab308', price: 150 },
    roupa_galactica: { name: 'Moletom Galáctico', color: '#0891b2', price: 110 },
    roupa_carmesim: { name: 'Armadura Carmesim', color: '#be123c', price: 180 },
    roupa_neon: { name: 'Jaqueta Cyber Neon', color: '#06b6d4', price: 120 },
    roupa_imperial: { name: 'Manto Real Imperial', color: '#7c3aed', price: 170 },
    roupa_hoodie_festivo: { name: 'Hoodie Festivo', color: '#0d9488', price: 110 },
    roupa_botas_inverno: { name: 'Botas de Inverno', color: '#0e7490', price: 130 },
    roupa_luvas_tricot: { name: 'Luvas de Tricô', color: '#f5f5f4', price: 70 },
    roupa_capa_acolchoada: { name: 'Capa Acolchoada', color: '#b91c1c', price: 150 },
    roupa_sueter_la: { name: 'Suéter de Lã', color: '#e7e5e4', price: 120 },
    roupa_cachecol_festivo: { name: 'Cachecol Festivo', color: '#166534', price: 80 },
    // Roupas dos baús do evento (só caem no baú — compra bloqueada no 'buycosmetic').
    roupa_xadrez_vermelha: { name: 'Camisa Xadrez Vermelha', color: '#dc2626', price: 120 },
    roupa_jaqueta_jeans: { name: 'Jaqueta Jeans Azul', color: '#2563eb', price: 130 },
    roupa_vestido_lilas: { name: 'Vestido Lilás Místico', color: '#a78bfa', price: 140 },
    roupa_terno_prata: { name: 'Terno Prata Lunar', color: '#cbd5e1', price: 150 },
    roupa_armadura_dourada: { name: 'Armadura Dourada Lendária', color: '#f59e0b', price: 200 },
    roupa_vestido_aurora: { name: 'Vestido Aurora Boreal', color: '#2dd4bf', price: 180 },
    roupa_casaco_outono: { name: 'Casaco Outono', color: '#b45309', price: 110 },
    roupa_jaqueta_couro: { name: 'Jaqueta de Couro Marrom', color: '#78350f', price: 120 },
    // Prêmio exclusivo de 1.000 pontos no ranking = 100 ⭐ (compra bloqueada no 'buycosmetic').
    roupa_mestre_ranking: { name: 'Traje Mestre do Ranking', color: '#facc15', price: 300 },
    // Roupas NOVAS e exclusivas do Baú VIP (compra bloqueada no 'buycosmetic').
    roupa_vip_terno_safira: { name: 'Terno VIP Safira Imperial', color: '#1d4ed8', price: 300 },
    roupa_vip_vestido_rubi: { name: 'Vestido VIP Rubi Celeste', color: '#be123c', price: 300 },
    // Roupas dos 80 itens VIP novos (só Baú VIP).
    roupa_vip_jaqueta_cosmica: { name: 'Jaqueta Cósmica', color: '#312e81', price: 350 },
    roupa_vip_calca_estelar: { name: 'Calça Estelar', color: '#1e3a8a', price: 350 },
    roupa_vip_botas_gravitacionais: { name: 'Botas Gravitacionais', color: '#0ea5e9', price: 350 },
    roupa_vip_armadura_divina: { name: 'Armadura Divina', color: '#f8fafc', price: 500 },
    // Roupa exclusiva do Calendário de Natal (compra bloqueada).
    roupa_manto_noite_natal: { name: 'Manto da Noite de Natal', color: '#14532d', price: 220 },
    // Roupas exclusivas do minijogo Acertar o Rato (compra bloqueada).
    roupa_rato_camisa_queijo: { name: 'Camisa de Queijo', color: '#facc15', price: 80 },
    roupa_rato_moletom_buraco: { name: 'Moletom do Buraco', color: '#78716c', price: 90 },
    roupa_rato_jaqueta_cacador: { name: 'Jaqueta Caçador de Ratos', color: '#166534', price: 180 },
    roupa_rato_armadura_rei: { name: 'Armadura do Rei Rato', color: '#b45309', price: 400 },
    // Roupas novas do baú comum e do Baú VIP (compra bloqueada).
    roupa_bau_camiseta_arcoiris: { name: 'Camiseta Arco-Íris', color: '#f472b6', price: 90 },
    roupa_bau_jaqueta_menta: { name: 'Jaqueta Menta', color: '#34d399', price: 100 },
    roupa_bau_moletom_pipoca: { name: 'Moletom Pipoca', color: '#facc15', price: 95 },
    roupa_bau_vestido_limao: { name: 'Vestido Limão', color: '#a3e635', price: 100 },
    roupa_bau_calca_confete: { name: 'Calça Confete', color: '#38bdf8', price: 90 },
    roupa_bau_botas_pocinha: { name: 'Botas de Pocinha', color: '#0ea5e9', price: 85 },
    roupa_bau2_hoodie_nebulosa: { name: 'Hoodie Nebulosa', color: '#7c3aed', price: 110 },
    roupa_bau2_camiseta_planeta: { name: 'Camiseta Planeta', color: '#06b6d4', price: 95 },
    roupa_bau2_jaqueta_cometa: { name: 'Jaqueta Cometa', color: '#f97316', price: 115 },
    roupa_bau2_vestido_estrela: { name: 'Vestido Estrela', color: '#facc15', price: 115 },
    roupa_bau2_conjunto_praia: { name: 'Conjunto Praia Cósmica', color: '#2dd4bf', price: 100 },
    roupa_bau2_pijama_lua: { name: 'Pijama da Lua', color: '#818cf8', price: 90 },
    roupa_vip_manto_aurora_imperial: { name: 'Manto Aurora Imperial', color: '#0f766e', price: 350 },
    roupa_vip_armadura_cristal_lunar: { name: 'Armadura Cristal Lunar', color: '#a5f3fc', price: 400 },
    roupa_vip_vestido_cometa: { name: 'Vestido Cometa', color: '#6366f1', price: 350 },
    roupa_vip_jaqueta_ouro_negro: { name: 'Jaqueta Ouro Negro', color: '#111827', price: 350 },
    // Itens NOVOS dos baús (Patch 52, sem repetir presente; compra bloqueada).
    roupa_bau3_camiseta_foguete: { name: 'Camiseta Foguete', color: '#ef4444', price: 95 },
    roupa_bau3_moletom_morango: { name: 'Moletom Morango', color: '#fb7185', price: 100 },
    roupa_bau3_conjunto_oceano: { name: 'Conjunto Oceano', color: '#0284c7', price: 105 },
    roupa_raro_casaco_trovao: { name: 'Casaco Trovão', color: '#334155', price: 160 },
    roupa_raro_vestido_brisa: { name: 'Vestido Brisa', color: '#5eead4', price: 160 },
    roupa_mistico_manto_nevoa: { name: 'Manto da Névoa', color: '#64748b', price: 210 },
    roupa_mistico_vestido_oraculo: { name: 'Vestido Oráculo', color: '#7c3aed', price: 220 },
    roupa_lendario_armadura_sol_nascente: { name: 'Armadura Sol Nascente', color: '#f97316', price: 300 },
    roupa_lendario_vestido_rainha_cometa: { name: 'Vestido Rainha Cometa', color: '#6366f1', price: 300 },
    roupa_saco_sueter_girassol: { name: 'Suéter Girassol', color: '#eab308', price: 140 },
    roupa_saco_jardineira_floresta: { name: 'Jardineira Floresta', color: '#166534', price: 140 },
    roupa_furacao_jaqueta_vento: { name: 'Jaqueta do Vento', color: '#0ea5e9', price: 200 },
    roupa_furacao_conjunto_tempestade: { name: 'Conjunto Tempestade', color: '#334155', price: 210 },
    roupa_vip2_armadura_estrela_suprema: { name: 'Armadura Estrela Suprema', color: '#facc15', price: 450 },
    roupa_vip2_vestido_galaxia_real: { name: 'Vestido Galáxia Real', color: '#7c3aed', price: 450 },
  },
  traje: {
    coelho_estelar: { name: 'Traje Coelho Estelar', price: 180 },
    astronauta: { name: 'Traje Astronauta Órion', price: 150 },
    cyber_ninja: { name: 'Traje Ninja Cibernético', price: 190 },
    dragao_rubi: { name: 'Traje Cavaleiro Dragão', price: 240 },
    guardiao_celestial: { name: 'Traje Guardião Celestial', price: 220 },
    fantasma_cosmico: { name: 'Traje Espectro Cósmico', price: 200 },
    // Trajes de Natal escolhidos pelo Gilberto (design opção 1) — Loja, Cosmos.
    papai_noel: { name: 'Traje Papai Noel', price: 250 },
    mamae_noel: { name: 'Traje Mamãe Noel', price: 250 },
    fantasma_noel: { name: 'Fantasma Noel', price: 300 },
    // Trajes novos escolhidos pelo Gilberto (design aprovado 15/12) — Loja, Cosmos.
    astronauta_galactico: { name: 'Traje Astronauta Galáctico', price: 250 },
    pirata_espaco: { name: 'Traje Pirata do Espaço', price: 250 },
    ninja_neon: { name: 'Traje Ninja Neon', price: 250 },
    rei_cosmico: { name: 'Traje Rei Cósmico', price: 250 },
    rainha_estrelas: { name: 'Traje Rainha das Estrelas', price: 250 },
    jogador_brasil: { name: 'Traje Jogador do Brasil', price: 250 },
  },
  acessorio: {
    oculos_cyber: { name: 'Óculos Visor Cyber', emoji: '🕶️', price: 55 },
    fones_pulsar: { name: 'Fones Pulsar Neon', emoji: '🎧', price: 65 },
    cartola_estelar: { name: 'Cartola Estelar', emoji: '🎩', price: 80 },
    orelhas_gatinho: { name: 'Tiara Orelhas Cósmicas', emoji: '🐱', price: 85 },
    aura_borboletas: { name: 'Borboletas Azuis', emoji: '🦋', price: 120 },
    mochila_foguete: { name: 'Jetpack Cometa', emoji: '🚀', price: 150 },
    asas_luz: { name: 'Asas Celestiais', emoji: '🪽', price: 180 },
    coroa_real: { name: 'Coroa Estelar Real', emoji: '👑', price: 160 },
    mascara_oni: { name: 'Máscara Oni Neon', emoji: '👹', price: 110 },
    capa_heroi: { name: 'Capa Galáctica', emoji: '🦸', price: 140 },
    chapeu_noel: { name: 'Chapéu de Papai Noel', emoji: '🎅', price: 90 },
    chifres_rena: { name: 'Chifres de Rena', emoji: '🦌', price: 110 },
    fones_floco: { name: 'Fones Floco Gelado', emoji: '🎧', price: 100 },
    mochila_estelar: { name: 'Mochila Estelar', emoji: '🎒', price: 140 },
    manoplas: { name: 'Manoplas', emoji: '🧤', price: 75 },
    oculos_festivos: { name: 'Óculos Festivos', emoji: '🥽', price: 95 },
    // Acessórios novos escolhidos pelo Gilberto (design aprovado 15/12) — Loja, Cosmos.
    asas_anjo: { name: 'Asas de Anjo', emoji: '🪽', price: 200 },
    asas_dragao: { name: 'Asas de Dragão', emoji: '🐲', price: 200 },
    oculos_neon: { name: 'Óculos Neon', emoji: '🕶️', price: 150 },
    chapeu_bruxo: { name: 'Chapéu de Bruxo', emoji: '🧙', price: 170 },
    fone_gamer_rgb: { name: 'Fone Gamer RGB', emoji: '🎧', price: 160 },
    mochila_foguete_laranja: { name: 'Mochila Foguete', emoji: '🚀', price: 190 },
    // Acessórios dos baús do evento (só caem no baú — compra bloqueada no 'buycosmetic').
    bone_estelar: { name: 'Boné Estelar', emoji: '🧢', price: 90 },
    pingente_lua: { name: 'Pingente de Lua', emoji: '🌙', price: 95 },
    mascara_raposa: { name: 'Máscara de Raposa', emoji: '🦊', price: 120 },
    asas_morcego: { name: 'Asas de Morcego', emoji: '🦇', price: 150 },
    coroa_cristal: { name: 'Coroa de Cristal', emoji: '💠', price: 170 },
    espada_costas: { name: 'Espada nas Costas', emoji: '⚔️', price: 160 },
    chapeu_palha: { name: 'Chapéu de Palha', emoji: '👒', price: 85 },
    cesta_flores: { name: 'Cesta de Flores', emoji: '💐', price: 100 },
    // Prêmio exclusivo de 1.000 pontos no ranking = 100 ⭐ (compra bloqueada no 'buycosmetic').
    coroa_mestre_ranking: { name: 'Coroa Mestre do Ranking', emoji: '👑', price: 300 },
    // Acessórios NOVOS e exclusivos do Baú VIP (compra bloqueada no 'buycosmetic').
    cetro_vip_estrela_real: { name: 'Cetro VIP Estrela Real', emoji: '🪄', color: '#facc15', price: 300 },
    asas_vip_fenix_dourada: { name: 'Asas VIP Fênix Dourada', emoji: '🪽', color: '#f59e0b', price: 300 },
    // Acessórios dos 80 itens VIP novos (só Baú VIP).
    coroa_imperial_dourada_vip: { name: 'Coroa Imperial Dourada', emoji: '👑', color: '#facc15', price: 350 },
    mascara_galactica_vip: { name: 'Máscara Galáctica', emoji: '🎭', color: '#7c3aed', price: 350 },
    asas_cristal_vip: { name: 'Asas de Cristal', emoji: '🪽', color: '#7dd3fc', price: 350 },
    capacete_nebulosa_vip: { name: 'Capacete Nebulosa', emoji: '🪖', color: '#6366f1', price: 350 },
    oculos_cyber_vip_vip: { name: 'Óculos Cyber VIP', emoji: '🕶️', color: '#22d3ee', price: 350 },
    capa_infinito_vip: { name: 'Capa do Infinito', emoji: '🦸', color: '#4c1d95', price: 350 },
    mascara_eclipse_vip: { name: 'Máscara Eclipse', emoji: '🌘', color: '#1e1b4b', price: 350 },
    asas_anjo_douradas_vip: { name: 'Asas de Anjo Douradas', emoji: '🪽', color: '#fde68a', price: 350 },
    asas_demoniacas_roxas_vip: { name: 'Asas Demoníacas Roxas', emoji: '🦇', color: '#7c3aed', price: 350 },
    asas_energia_azul_vip: { name: 'Asas de Energia Azul', emoji: '🪽', color: '#38bdf8', price: 350 },
    asas_cristal_rosa_vip: { name: 'Asas de Cristal Rosa', emoji: '🪽', color: '#f9a8d4', price: 350 },
    asas_universo_vip: { name: 'Asas do Universo', emoji: '🌌', color: '#312e81', price: 350 },
    asas_solares_vip: { name: 'Asas Solares', emoji: '☀️', color: '#f59e0b', price: 350 },
    asas_lunares_vip: { name: 'Asas Lunares', emoji: '🌙', color: '#cbd5e1', price: 350 },
    asas_dragao_cosmico_vip: { name: 'Asas de Dragão Cósmico', emoji: '🐲', color: '#6d28d9', price: 350 },
    asas_holograficas_vip: { name: 'Asas Holográficas', emoji: '🪽', color: '#67e8f9', price: 350 },
    asas_infinito_vip: { name: 'Asas do Infinito', emoji: '♾️', color: '#a855f7', price: 350 },
    cajado_supremo_vip: { name: 'Cajado Supremo', emoji: '🪄', color: '#f59e0b', price: 400 },
    espada_estelar_vip: { name: 'Espada Estelar', emoji: '⚔️', color: '#e2e8f0', price: 400 },
    orbe_poder_vip: { name: 'Orbe do Poder', emoji: '🔮', color: '#a855f7', price: 400 },
    cristal_infinito_vip: { name: 'Cristal do Infinito', emoji: '💎', color: '#22d3ee', price: 400 },
    relogio_dimensional_vip: { name: 'Relógio Dimensional', emoji: '⏰', color: '#facc15', price: 400 },
    livro_universos_vip: { name: 'Livro dos Universos', emoji: '📖', color: '#312e81', price: 400 },
    cetro_imperial_vip: { name: 'Cetro Imperial', emoji: '👑', color: '#facc15', price: 400 },
    diamante_cosmico_vip: { name: 'Diamante Cósmico', emoji: '💎', color: '#67e8f9', price: 400 },
    cubo_realidade_vip: { name: 'Cubo da Realidade', emoji: '🧊', color: '#38bdf8', price: 400 },
    reliquia_celestial_vip: { name: 'Relíquia Celestial', emoji: '✨', color: '#fde68a', price: 400 },
    hoverboard_neon_vip: { name: 'Hoverboard Neon', emoji: '🛹', color: '#22d3ee', price: 350 },
    prancha_galactica_vip: { name: 'Prancha Galáctica', emoji: '🏄', color: '#7c3aed', price: 350 },
    nave_pessoal_vip_vip: { name: 'Nave Pessoal VIP', emoji: '🚀', color: '#cbd5e1', price: 350 },
    disco_voador_dourado_vip: { name: 'Disco Voador Dourado', emoji: '🛸', color: '#facc15', price: 350 },
    moto_holografica_vip: { name: 'Moto Holográfica', emoji: '🏍️', color: '#67e8f9', price: 350 },
    trono_imperial_vip: { name: 'Trono Imperial', emoji: '🪑', color: '#f59e0b', price: 350 },
    sofa_flutuante_vip: { name: 'Sofá Flutuante', emoji: '🛋️', color: '#7c3aed', price: 350 },
    poltrona_diamante_vip: { name: 'Poltrona Diamante', emoji: '💎', color: '#a5f3fc', price: 350 },
    cadeira_holografica_vip: { name: 'Cadeira Holográfica', emoji: '🪑', color: '#67e8f9', price: 350 },
    tapete_voador_vip: { name: 'Tapete Voador', emoji: '✨', color: '#be123c', price: 350 },
    coroa_universo_vip: { name: 'Coroa do Universo', emoji: '👑', color: '#6366f1', price: 350 },
    anel_infinito_vip: { name: 'Anel do Infinito', emoji: '💍', color: '#facc15', price: 350 },
    colar_estrelas_vip: { name: 'Colar de Estrelas', emoji: '📿', color: '#fde68a', price: 350 },
    pulseira_cosmica_vip: { name: 'Pulseira Cósmica', emoji: '💫', color: '#22d3ee', price: 350 },
    mochila_galactica_vip: { name: 'Mochila Galáctica', emoji: '🎒', color: '#312e81', price: 350 },
    portal_particular_vip: { name: 'Portal Particular', emoji: '🌀', color: '#a855f7', price: 350 },
    mini_planeta_pessoal_vip: { name: 'Mini Planeta Pessoal', emoji: '🪐', color: '#38bdf8', price: 350 },
    satelite_companheiro_vip: { name: 'Satélite Companheiro', emoji: '🛰️', color: '#cbd5e1', price: 350 },
    escudo_holografico_vip: { name: 'Escudo Holográfico', emoji: '🛡️', color: '#67e8f9', price: 350 },
    coroa_deuses_vip: { name: 'Coroa dos Deuses', emoji: '👑', color: '#fef08a', price: 500 },
    asas_supremo_vip: { name: 'Asas do Supremo', emoji: '🪽', color: '#fef08a', price: 500 },
    trono_eternidade_vip: { name: 'Trono da Eternidade', emoji: '👑', color: '#312e81', price: 500 },
    portal_multiversal_vip: { name: 'Portal Multiversal', emoji: '🌀', color: '#ec4899', price: 500 },
    coracao_galaxia_vip: { name: 'Coração da Galáxia', emoji: '💖', color: '#ec4899', price: 500 },
    // Acessórios exclusivos do Calendário de Natal (compra bloqueada).
    sinos_aurora_natal: { name: 'Sinos da Aurora de Natal', emoji: '🔔', color: '#facc15', price: 150 },
    mini_treno_estelar: { name: 'Mini Trenó Estelar', emoji: '🛷', color: '#dc2626', price: 260 },
    coroa_estrela_natal: { name: 'Coroa Estrela de Natal', emoji: '👑', color: '#f59e0b', price: 500 },
    // Acessórios exclusivos do minijogo Acertar o Rato (compra bloqueada).
    bone_rato_buraco: { name: 'Boné do Buraco', emoji: '🧢', color: '#65a30d', price: 80 },
    mochila_rato_queijo: { name: 'Mochila de Queijo', emoji: '🎒', color: '#f59e0b', price: 90 },
    oculos_rato_esperto: { name: 'Óculos do Rato Esperto', emoji: '🕶️', color: '#38bdf8', price: 85 },
    mascara_rato_lunar: { name: 'Máscara Rato Lunar', emoji: '🐭', color: '#6366f1', price: 180 },
    asas_rato_voador: { name: 'Asas de Rato Voador', emoji: '🦇', color: '#7c3aed', price: 200 },
    cajado_rato_queijo_cristal: { name: 'Cajado Queijo Cristal', emoji: '🪄', color: '#facc15', price: 190 },
    escudo_rato_tampa_queijo: { name: 'Escudo Tampa de Queijo', emoji: '🛡️', color: '#eab308', price: 185 },
    coroa_rato_rei: { name: 'Coroa do Rei Rato', emoji: '👑', color: '#facc15', price: 400 },
    asas_rato_dourado: { name: 'Asas do Rato Dourado', emoji: '🪽', color: '#f59e0b', price: 420 },
    espada_rato_queijo_lendaria: { name: 'Espada Queijo Lendária', emoji: '⚔️', color: '#fde68a', price: 430 },
    portal_rato_buraco_dourado: { name: 'Portal Buraco Dourado', emoji: '🌀', color: '#f59e0b', price: 450 },
    // Acessórios novos do baú comum e do Baú VIP (compra bloqueada).
    bone_bau_sol: { name: 'Boné do Sol', emoji: '🧢', color: '#f59e0b', price: 80 },
    chapeu_bau_cogumelo: { name: 'Chapéu Cogumelo', emoji: '🍄', color: '#dc2626', price: 90 },
    oculos_bau_coracao: { name: 'Óculos Coração', emoji: '🕶️', color: '#ec4899', price: 85 },
    mochila_bau_melancia: { name: 'Mochila Melancia', emoji: '🎒', color: '#22c55e', price: 100 },
    capa_bau_pipa: { name: 'Capa de Pipa', emoji: '🪁', color: '#f97316', price: 110 },
    asas_bau_borboleta: { name: 'Asas de Borboleta', emoji: '🦋', color: '#c084fc', price: 130 },
    mascara_bau_gatinho: { name: 'Máscara Gatinho', emoji: '🐱', color: '#f9a8d4', price: 90 },
    pingente_bau_estrela: { name: 'Pingente Estrela', emoji: '📿', color: '#facc15', price: 95 },
    chapeu_bau2_sorvete: { name: 'Chapéu Sorvete', emoji: '🍦', color: '#f9a8d4', price: 95 },
    oculos_bau2_estrela: { name: 'Óculos Estrela', emoji: '⭐', color: '#facc15', price: 90 },
    mochila_bau2_nave: { name: 'Mochila Nave', emoji: '🚀', color: '#22d3ee', price: 120 },
    asas_bau2_abelha: { name: 'Asas de Abelha', emoji: '🐝', color: '#facc15', price: 140 },
    mascara_bau2_panda: { name: 'Máscara Panda', emoji: '🐼', color: '#f8fafc', price: 95 },
    coroa_bau2_flores: { name: 'Coroa de Flores', emoji: '🌸', color: '#f472b6', price: 120 },
    coroa_vip_safira_real: { name: 'Coroa Safira Real', emoji: '👑', color: '#2563eb', price: 350 },
    asas_vip_aurora_boreal: { name: 'Asas Aurora Boreal', emoji: '🪽', color: '#34d399', price: 350 },
    asas_vip_fenix_azul: { name: 'Asas Fênix Azul', emoji: '🪽', color: '#38bdf8', price: 350 },
    mascara_vip_estrela_negra: { name: 'Máscara Estrela Negra', emoji: '🎭', color: '#111827', price: 350 },
    capacete_vip_cometa: { name: 'Capacete Cometa', emoji: '🪖', color: '#7c3aed', price: 350 },
    capa_vip_galaxia_real: { name: 'Capa Galáxia Real', emoji: '🦸', color: '#312e81', price: 350 },
    cajado_vip_lua_cheia: { name: 'Cajado Lua Cheia', emoji: '🪄', color: '#e2e8f0', price: 400 },
    espada_vip_aurora: { name: 'Espada Aurora', emoji: '⚔️', color: '#2dd4bf', price: 400 },
    portal_vip_arco_iris: { name: 'Portal Arco-Íris', emoji: '🌀', color: '#f472b6', price: 350 },
    mochila_vip_ouro_estelar: { name: 'Mochila Ouro Estelar', emoji: '🎒', color: '#f59e0b', price: 350 },
    // Itens NOVOS dos baús (Patch 52, sem repetir presente; compra bloqueada).
    chapeu_bau3_abacaxi: { name: 'Chapéu Abacaxi', emoji: '🍍', color: '#facc15', price: 95 },
    mochila_bau3_dinossauro: { name: 'Mochila Dinossauro', emoji: '🦖', color: '#22c55e', price: 120 },
    asas_bau3_passarinho: { name: 'Asas de Passarinho', emoji: '🐦', color: '#38bdf8', price: 135 },
    chapeu_raro_cacador_estrelas: { name: 'Chapéu Caçador de Estrelas', emoji: '🎩', color: '#1e3a8a', price: 150 },
    asas_raro_falcao: { name: 'Asas de Falcão', emoji: '🦅', color: '#92400e', price: 180 },
    mochila_raro_bussola: { name: 'Mochila Bússola', emoji: '🧭', color: '#b45309', price: 155 },
    mascara_mistico_lua_crescente: { name: 'Máscara Lua Crescente', emoji: '🌙', color: '#312e81', price: 200 },
    cajado_mistico_runa: { name: 'Cajado Runa Viva', emoji: '🪄', color: '#a855f7', price: 230 },
    asas_mistico_mariposa_lunar: { name: 'Asas Mariposa Lunar', emoji: '🦋', color: '#c084fc', price: 235 },
    coroa_lendario_chamas_eternas: { name: 'Coroa Chamas Eternas', emoji: '👑', color: '#f59e0b', price: 320 },
    asas_lendario_dragao_ouro: { name: 'Asas Dragão de Ouro', emoji: '🐉', color: '#facc15', price: 340 },
    espada_lendario_aurora_real: { name: 'Espada Aurora Real', emoji: '⚔️', color: '#2dd4bf', price: 320 },
    chapeu_saco_folha_grande: { name: 'Chapéu Folha Grande', emoji: '🍃', color: '#22c55e', price: 130 },
    mochila_saco_cogumelos: { name: 'Mochila Cogumelos', emoji: '🍄', color: '#dc2626', price: 145 },
    asas_saco_libelula: { name: 'Asas de Libélula', emoji: '🪰', color: '#2dd4bf', price: 165 },
    oculos_furacao_vento: { name: 'Óculos do Vento', emoji: '🥽', color: '#38bdf8', price: 170 },
    capa_furacao_redemoinho: { name: 'Capa Redemoinho', emoji: '🌀', color: '#06b6d4', price: 200 },
    asas_furacao_aguia_tempestade: { name: 'Asas Águia da Tempestade', emoji: '🦅', color: '#64748b', price: 230 },
    chapeu_furacao_nuvem_preta: { name: 'Chapéu Nuvem Preta', emoji: '🌩️', color: '#1e293b', price: 180 },
    coroa_vip2_universo_infinito: { name: 'Coroa Universo Infinito', emoji: '👑', color: '#a855f7', price: 480 },
    asas_vip2_constelacao_viva: { name: 'Asas Constelação Viva', emoji: '🪽', color: '#818cf8', price: 480 },
    cajado_vip2_criador_estrelas: { name: 'Cajado Criador de Estrelas', emoji: '🪄', color: '#fbbf24', price: 470 },
  },
  colecao: {
    colecao_patch_coroa_neve: { name: 'Coroa de Neve Lendária', emoji: '❄️', price: 300 },
    colecao_patch_estrela_chat: { name: 'Estrela Chat Épica', emoji: '⭐', price: 220 },
    colecao_patch_gorro_natal: { name: 'Gorro de Natal Estelar', emoji: '🎅', price: 260 },
    colecao_patch_laco_presente: { name: 'Laço de Presente Cósmico', emoji: '🎀', price: 240 },
  },
  // Penteados novos escolhidos pelo Gilberto (design aprovado 15/12) — Loja, Cosmos.
  penteado: {
    cabelo_moicano_neon: { name: 'Cabelo Moicano Neon', emoji: '💙', price: 120 },
    cabelo_rosa_longo: { name: 'Cabelo Rosa Longo', emoji: '🎀', price: 140 },
    cabelo_cacheado_black: { name: 'Cabelo Cacheado Black', emoji: '🖤', price: 120 },
    cabelo_azul_degrade: { name: 'Cabelo Azul Degradê', emoji: '💎', price: 130 },
    cabelo_loiro_ondulado: { name: 'Cabelo Loiro Ondulado', emoji: '⭐', price: 130 },
    cabelo_roxo_chanel: { name: 'Cabelo Roxo Chanel', emoji: '💜', price: 140 },
    // Itens NOVOS dos baús (Patch 52, sem repetir presente; compra bloqueada).
    cabelo_raro_onda_marinha: { name: 'Cabelo Onda Marinha', emoji: '🌊', color: '#0ea5e9', price: 150 },
    cabelo_mistico_prata_lunar: { name: 'Cabelo Prata Lunar', emoji: '🌙', color: '#e2e8f0', price: 190 },
    cabelo_lendario_chama_dourada: { name: 'Cabelo Chama Dourada', emoji: '🔥', color: '#f59e0b', price: 260 },
    cabelo_saco_tranca_flores: { name: 'Cabelo Trança de Flores', emoji: '🌸', color: '#92400e', price: 140 },
    cabelo_furacao_vento_espetado: { name: 'Cabelo Vento Espetado', emoji: '💨', color: '#38bdf8', price: 180 },
    cabelo_vip2_galaxia_dourada: { name: 'Cabelo Galáxia Dourada', emoji: '🌌', color: '#f59e0b', price: 400 },
  },
  aura: {
    aura_fogo: { name: 'Aura Chama Solar', emoji: '🔥', color: '#f97316', price: 140 },
    aura_raio: { name: 'Aura Tempestade Raios', emoji: '⚡', color: '#38bdf8', price: 150 },
    aura_sombria: { name: 'Aura Eclipse Sombrio', emoji: '🌑', color: '#a855f7', price: 160 },
    aura_sakura: { name: 'Aura Pétalas Estelares', emoji: '🌸', color: '#f472b6', price: 155 },
    aura_arcana: { name: 'Aura Círculo Arcano', emoji: '🔮', color: '#22d3ee', price: 185 },
    aura_celestial: { name: 'Aura Chama Divina', emoji: '✨', color: '#fbbf24', price: 220 },
    aura_fogo_azul: { name: 'Aura Fogo Azul', emoji: '🔵', color: '#3b82f6', price: 200 },
    aura_magma: { name: 'Aura Magma', emoji: '🌋', color: '#ea580c', price: 210 },
    aura_estrelas: { name: 'Aura Chuva de Estrelas', emoji: '🌟', color: '#facc15', price: 190 },
    aura_petalas_sakura: { name: 'Aura Pétalas de Sakura', emoji: '🌸', color: '#ff8fb3', price: 180 },
    // Auras dos baús do evento (só caem no baú — compra bloqueada no 'buycosmetic').
    aura_aurora_boreal: { name: 'Aura Aurora Boreal', emoji: '🌌', color: '#34d399', price: 200 },
    aura_eclipse: { name: 'Aura Eclipse', emoji: '🌘', color: '#fbbf24', price: 210 },
    aura_luz_divina: { name: 'Aura Luz Divina', emoji: '🕊️', color: '#fef9c3', price: 220 },
    aura_ciclone: { name: 'Aura Ciclone', emoji: '🌪️', color: '#22d3ee', price: 190 },
    // Auras extras escolhidas pelo Gilberto — à venda na Loja → Auras.
    aura_neon_cyber: { name: 'Aura Neon Cyber', emoji: '👾', color: '#ec4899', price: 200 },
    aura_veneno: { name: 'Aura Veneno Ácido', emoji: '🧪', color: '#84cc16', price: 210 },
    // Prêmio exclusivo de 1.000 pontos no ranking = 100 ⭐ (compra bloqueada no 'buycosmetic').
    aura_mestre_ranking: { name: 'Aura Mestre do Ranking', emoji: '🏆', color: '#facc15', price: 300 },
    // Item lendário exclusivo da troca da coleção completa (compra bloqueada no 'buycosmetic').
    aura_lendaria_crepusculo: { name: 'Aura Lendária do Crepúsculo', emoji: '🌇', color: '#c026d3', price: 300 },
    // Aura NOVA e exclusiva do Baú VIP (compra bloqueada no 'buycosmetic').
    aura_vip_coroa_solar: { name: 'Aura VIP Coroa Solar', emoji: '👑', color: '#fbbf24', price: 300 },
    // Auras/efeitos dos 80 itens VIP novos (só Baú VIP).
    aura_vip_celestial_vip: { name: 'Aura Celestial', emoji: '✨', color: '#fde68a', price: 350 },
    aura_vip_fogo_azul_vip: { name: 'Aura de Fogo Azul', emoji: '🔵', color: '#2563eb', price: 350 },
    aura_vip_roxa_lendaria: { name: 'Aura Roxa Lendária', emoji: '💜', color: '#a855f7', price: 350 },
    aura_vip_dourada_imperial: { name: 'Aura Dourada Imperial', emoji: '👑', color: '#f59e0b', price: 350 },
    aura_vip_chuva_estrelas_vip: { name: 'Chuva de Estrelas', emoji: '🌠', color: '#facc15', price: 350 },
    aura_vip_rastro_galaxia: { name: 'Rastro de Galáxia', emoji: '🌌', color: '#6366f1', price: 350 },
    aura_vip_energia_cosmica: { name: 'Energia Cósmica', emoji: '⚡', color: '#22d3ee', price: 350 },
    aura_vip_particulas_diamante: { name: 'Partículas de Diamante', emoji: '💎', color: '#a5f3fc', price: 350 },
    aura_vip_brilho_nebulosa: { name: 'Brilho de Nebulosa', emoji: '🔮', color: '#c084fc', price: 350 },
    aura_vip_explosao_estrelas: { name: 'Explosão de Estrelas', emoji: '💥', color: '#fb923c', price: 350 },
    aura_vip_chuva_meteoros: { name: 'Chuva de Meteoros', emoji: '☄️', color: '#fb923c', price: 350 },
    aura_vip_campo_gravidade: { name: 'Campo de Gravidade', emoji: '🧲', color: '#6366f1', price: 350 },
    aura_vip_teletransporte_dourado: { name: 'Teletransporte Dourado', emoji: '✨', color: '#facc15', price: 350 },
    aura_vip_criador: { name: 'Aura do Criador', emoji: '🌟', color: '#ffffff', price: 500 },
    aura_vip_constelacao_viva: { name: 'Constelação Viva', emoji: '✨', color: '#818cf8', price: 500 },
    aura_vip_poder_universo: { name: 'Poder do Universo', emoji: '🌌', color: '#a855f7', price: 500 },
    // Aura exclusiva do Calendário de Natal (compra bloqueada).
    aura_neve_estelar: { name: 'Aura Neve Estelar', emoji: '❄️', color: '#bae6fd', price: 240 },
    // Auras exclusivas do minijogo Acertar o Rato (compra bloqueada).
    aura_rato_poeira_queijo: { name: 'Aura Poeira de Queijo', emoji: '🧀', color: '#facc15', price: 100 },
    aura_rato_queijo_estelar: { name: 'Aura Queijo Estelar', emoji: '🌟', color: '#f59e0b', price: 220 },
    aura_rato_rei_dourada: { name: 'Aura Rei Rato Dourada', emoji: '👑', color: '#facc15', price: 450 },
    // Auras novas do baú comum e do Baú VIP (compra bloqueada).
    aura_bau_bolhas: { name: 'Aura Bolhas de Sabão', emoji: '🫧', color: '#7dd3fc', price: 110 },
    aura_bau_confete: { name: 'Aura Confete', emoji: '🎉', color: '#f472b6', price: 115 },
    aura_bau_vagalumes: { name: 'Aura Vagalumes', emoji: '✨', color: '#a3e635', price: 110 },
    aura_bau_nuvem: { name: 'Aura Nuvem Fofa', emoji: '☁️', color: '#e0f2fe', price: 105 },
    aura_bau_arcoiris: { name: 'Aura Arco-Íris', emoji: '🌈', color: '#fb7185', price: 120 },
    aura_bau2_coracoes: { name: 'Aura Corações', emoji: '💖', color: '#ec4899', price: 120 },
    aura_bau2_folhas: { name: 'Aura Folhas do Vento', emoji: '🍃', color: '#4ade80', price: 110 },
    aura_bau2_neve_dourada: { name: 'Aura Neve Dourada', emoji: '❄️', color: '#fbbf24', price: 125 },
    aura_bau2_borboletas: { name: 'Aura Borboletas Lilás', emoji: '🦋', color: '#c084fc', price: 125 },
    aura_bau2_brilhos: { name: 'Aura Brilhos Ciano', emoji: '✨', color: '#22d3ee', price: 115 },
    aura_bau2_arcoiris_vivo: { name: 'Aura Arco-Íris Vivo', emoji: '🌈', color: '#fb7185', price: 130 },
    aura_vip_borboletas_douradas: { name: 'Aura Borboletas Douradas', emoji: '🦋', color: '#facc15', price: 350 },
    aura_vip_oceano_celestial: { name: 'Aura Oceano Celestial', emoji: '🌊', color: '#0ea5e9', price: 350 },
    aura_vip_fenix_renascida: { name: 'Aura Fênix Renascida', emoji: '🔥', color: '#f97316', price: 350 },
    aura_vip_jardim_estelar: { name: 'Aura Jardim Estelar', emoji: '🌸', color: '#4ade80', price: 350 },
    aura_vip_eclipse_dourado: { name: 'Aura Eclipse Dourado', emoji: '🌘', color: '#fbbf24', price: 400 },
    // Itens NOVOS dos baús (Patch 52, sem repetir presente; compra bloqueada).
    aura_bau3_girassois: { name: 'Aura Girassóis', emoji: '🌻', color: '#facc15', price: 120 },
    aura_bau3_pipocas: { name: 'Aura Pipocas', emoji: '🍿', color: '#fde68a', price: 115 },
    aura_bau3_ondinhas: { name: 'Aura Ondinhas', emoji: '🌊', color: '#38bdf8', price: 120 },
    aura_raro_faiscas_azuis: { name: 'Aura Faíscas Azuis', emoji: '⚡', color: '#38bdf8', price: 190 },
    aura_raro_petalas_vento: { name: 'Aura Pétalas do Vento', emoji: '🌸', color: '#f9a8d4', price: 185 },
    aura_mistico_runas_girando: { name: 'Aura Runas Girando', emoji: '🔮', color: '#a855f7', price: 240 },
    aura_mistico_nevoa_roxa: { name: 'Aura Névoa Roxa', emoji: '🌫️', color: '#8b5cf6', price: 235 },
    aura_lendario_chamas_reais: { name: 'Aura Chamas Reais', emoji: '🔥', color: '#f97316', price: 330 },
    aura_lendario_meteoros_ouro: { name: 'Aura Meteoros de Ouro', emoji: '☄️', color: '#fbbf24', price: 330 },
    aura_saco_vagalumes_floresta: { name: 'Aura Vagalumes da Floresta', emoji: '✨', color: '#a3e635', price: 170 },
    aura_saco_folhas_outono: { name: 'Aura Folhas de Outono', emoji: '🍂', color: '#f97316', price: 165 },
    aura_furacao_redemoinho: { name: 'Aura Redemoinho', emoji: '🌀', color: '#22d3ee', price: 240 },
    aura_furacao_raios_circulares: { name: 'Aura Raios Circulares', emoji: '⚡', color: '#facc15', price: 240 },
    aura_furacao_folhas_voando: { name: 'Aura Folhas Voando', emoji: '🍃', color: '#4ade80', price: 220 },
    aura_vip2_supernova: { name: 'Aura Supernova', emoji: '💥', color: '#fb923c', price: 460 },
    aura_vip2_jardim_celestial: { name: 'Aura Jardim Celestial', emoji: '🌸', color: '#f9a8d4', price: 450 },
    aura_vip2_dragao_energia: { name: 'Aura Dragão de Energia', emoji: '🐉', color: '#22d3ee', price: 470 },
  },
  // Montarias/companheiros dos 80 itens VIP novos (só Baú VIP; não estão na
  // Loja de UniGemas — compra bloqueada no 'buycosmetic').
  pet: {
    pet_vip_dragao_estelar: { name: 'Dragão Estelar', emoji: '🐲⭐', color: '#7c3aed', price: 350 },
    pet_vip_fenix_cosmica: { name: 'Fênix Cósmica', emoji: '🪶🌌', color: '#f59e0b', price: 350 },
    pet_vip_unicornio_galactico: { name: 'Unicórnio Galáctico', emoji: '🦄🌌', color: '#c084fc', price: 350 },
    pet_vip_tigre_energia: { name: 'Tigre de Energia', emoji: '🐯⚡', color: '#f97316', price: 350 },
    pet_vip_lobo_nebuloso: { name: 'Lobo Nebuloso', emoji: '🐺🌌', color: '#6366f1', price: 350 },
    pet_vip_robo_assistente_vip: { name: 'Robô Assistente VIP', emoji: '🤖👑', color: '#94a3b8', price: 350 },
    pet_vip_mascote_estelar: { name: 'Mascote Estelar', emoji: '🌟🐾', color: '#a855f7', price: 350 },
    pet_vip_fantasma_cosmico_vip: { name: 'Fantasma Cósmico', emoji: '👻🌌', color: '#e0e7ff', price: 350 },
    pet_vip_dragao_infinito: { name: 'Dragão do Infinito', emoji: '🐉♾️', color: '#6d28d9', price: 500 },
    // Pets novos do baú comum e do Baú VIP (compra bloqueada).
    pet_bau_gatinho_lua: { name: 'Gatinho da Lua', emoji: '🐱🌙', color: '#f9a8d4', price: 120 },
    pet_bau_cachorrinho_sol: { name: 'Cachorrinho do Sol', emoji: '🐶☀️', color: '#fbbf24', price: 120 },
    pet_bau_coelhinho_neve: { name: 'Coelhinho de Neve', emoji: '🐰❄️', color: '#bae6fd', price: 120 },
    pet_bau_raposinha_folha: { name: 'Raposinha da Folha', emoji: '🦊🍃', color: '#f97316', price: 130 },
    pet_bau_pandinha_bambu: { name: 'Pandinha do Bambu', emoji: '🐼🎋', color: '#86efac', price: 130 },
    pet_bau2_tartaruga_estrela: { name: 'Tartaruga Estrela', emoji: '🐢✨', color: '#22c55e', price: 130 },
    pet_bau2_esquilo_nebulosa: { name: 'Esquilo Nebulosa', emoji: '🐿️🌌', color: '#a855f7', price: 130 },
    pet_bau2_coala_lua: { name: 'Coala da Lua', emoji: '🐨🌙', color: '#94a3b8', price: 130 },
    pet_bau2_ourico_brilhante: { name: 'Ouriço Brilhante', emoji: '🦔✨', color: '#f59e0b', price: 130 },
    pet_bau2_guaxinim_cometa: { name: 'Guaxinim Cometa', emoji: '🦝☄️', color: '#64748b', price: 140 },
    pet_bau2_cervo_floresta: { name: 'Cervo da Floresta', emoji: '🦌🍃', color: '#65a30d', price: 140 },
    pet_vip_unicornio_aurora: { name: 'Unicórnio Aurora', emoji: '🦄🌈', color: '#f9a8d4', price: 350 },
    pet_vip_lobo_aurora: { name: 'Lobo Aurora', emoji: '🐺🌈', color: '#34d399', price: 350 },
    pet_vip_dragao_cristal: { name: 'Dragão Cristal', emoji: '🐉💎', color: '#67e8f9', price: 350 },
    pet_vip_gato_cosmico: { name: 'Gato Cósmico', emoji: '🐱🌌', color: '#a855f7', price: 350 },
    pet_vip_cervo_estelar: { name: 'Cervo Estelar', emoji: '🦌✨', color: '#fbbf24', price: 350 },
    // Itens NOVOS dos baús (Patch 52, sem repetir presente; compra bloqueada).
    pet_bau3_patinho_lagoa: { name: 'Patinho da Lagoa', emoji: '🦆💧', color: '#fde047', price: 130 },
    pet_bau3_ovelhinha_nuvem: { name: 'Ovelhinha Nuvem', emoji: '🐑☁️', color: '#f8fafc', price: 135 },
    pet_bau3_sapinho_lago: { name: 'Sapinho do Lago', emoji: '🐸🍃', color: '#4ade80', price: 130 },
    pet_raro_lobinho_brisa: { name: 'Lobinho da Brisa', emoji: '🐺🍃', color: '#94a3b8', price: 180 },
    pet_raro_coruja_vento: { name: 'Coruja do Vento', emoji: '🦉💨', color: '#a8a29e', price: 180 },
    pet_mistico_gato_oraculo: { name: 'Gato Oráculo', emoji: '🐱🔮', color: '#7c3aed', price: 220 },
    pet_mistico_raposa_nevoa: { name: 'Raposa da Névoa', emoji: '🦊🌫️', color: '#c4b5fd', price: 220 },
    pet_lendario_dragao_aurora: { name: 'Dragão Aurora Lendário', emoji: '🐲🌅', color: '#fb923c', price: 320 },
    pet_lendario_unicornio_sol: { name: 'Unicórnio do Sol', emoji: '🦄☀️', color: '#fde68a', price: 320 },
    pet_saco_esquilo_castanha: { name: 'Esquilo Castanha', emoji: '🐿️🌰', color: '#b45309', price: 160 },
    pet_saco_joaninha_sorte: { name: 'Joaninha da Sorte', emoji: '🐞🍀', color: '#ef4444', price: 160 },
    pet_furacao_passaro_tempestade: { name: 'Pássaro da Tempestade', emoji: '🐦⛈️', color: '#38bdf8', price: 220 },
    pet_furacao_gatinho_vento: { name: 'Gatinho do Vento', emoji: '🐱💨', color: '#bae6fd', price: 210 },
    pet_vip2_dragao_supernova: { name: 'Dragão Supernova', emoji: '🐲💥', color: '#f97316', price: 460 },
    pet_vip2_unicornio_constelacao: { name: 'Unicórnio Constelação', emoji: '🦄✨', color: '#c084fc', price: 460 },
    pet_vip2_fenix_aurora_real: { name: 'Fênix Aurora Real', emoji: '🪶🌈', color: '#34d399', price: 460 },
  },
};

// ---------- Calendário de Natal: presente diário de 14 a 25 de dezembro ----------
// Um presente por dia, resgatável UMA vez por conta. Dias perdidos podem ser
// recuperados dentro do período. A data que vale é a do SERVIDOR no horário
// de São Paulo — o relógio do celular do jogador não libera nada.
const CALENDAR_YEAR = 2026;
const CALENDAR_DAYS = {
  14: { label: '30 Cosmos', emoji: '🪙', coins: 30 },
  15: { label: 'Sinos da Aurora de Natal', emoji: '🔔', item: ['acessorio', 'sinos_aurora_natal'] },
  16: { label: '1 UniGema', emoji: '💎', unigemas: 1 },
  17: { label: '60 Cosmos', emoji: '🪙', coins: 60 },
  18: { label: 'Aura Neve Estelar', emoji: '❄️', item: ['aura', 'aura_neve_estelar'] },
  19: { label: '2 UniGemas', emoji: '💎', unigemas: 2 },
  20: { label: 'Manto da Noite de Natal', emoji: '🧥', item: ['roupa', 'roupa_manto_noite_natal'] },
  21: { label: '100 Cosmos', emoji: '🪙', coins: 100 },
  22: { label: '3 UniGemas', emoji: '💎', unigemas: 3 },
  23: { label: 'Mini Trenó Estelar', emoji: '🛷', item: ['acessorio', 'mini_treno_estelar'] },
  24: { label: '150 Cosmos + 2 UniGemas', emoji: '🎁', coins: 150, unigemas: 2 },
  25: { label: 'Coroa Estrela de Natal + 5 UniGemas', emoji: '👑', item: ['acessorio', 'coroa_estrela_natal'], unigemas: 5 },
};
const CALENDAR_ITEM_IDS = Object.values(CALENDAR_DAYS).filter((d) => d.item).map((d) => d.item[1]);
// Data de hoje em São Paulo, vinda do relógio do servidor.
function saoPauloToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}
const calendarClaimed = (u) => {
  u.calendarioNatal = (u.calendarioNatal && typeof u.calendarioNatal === 'object') ? u.calendarioNatal : {};
  const arr = Array.isArray(u.calendarioNatal[CALENDAR_YEAR]) ? u.calendarioNatal[CALENDAR_YEAR] : [];
  u.calendarioNatal[CALENDAR_YEAR] = [...new Set(arr.map(Number).filter((d) => CALENDAR_DAYS[d]))];
  return u.calendarioNatal[CALENDAR_YEAR];
};
function calendarState(u, now) {
  const t = saoPauloToday(now);
  const inPeriod = t.year === CALENDAR_YEAR && t.month === 12 && t.day >= 14 && t.day <= 25;
  const claimed = calendarClaimed(u);
  return {
    ok: true, year: CALENDAR_YEAR, today: t, inPeriod,
    days: Object.entries(CALENDAR_DAYS).map(([d, cfg]) => {
      const day = Number(d);
      const status = claimed.includes(day) ? 'resgatado'
        : (inPeriod && day <= t.day) ? 'disponivel' : 'bloqueado';
      return { day, label: cfg.label, emoji: cfg.emoji, status };
    }),
  };
}
function calendarClaim(u, day, now) {
  const cfg = CALENDAR_DAYS[day];
  if (!cfg) return { error: 'Esse dia não tem presente no calendário.' };
  const t = saoPauloToday(now);
  if (!(t.year === CALENDAR_YEAR && t.month === 12 && t.day >= 14 && t.day <= 25)) {
    return { error: '🎄 O Calendário de Natal vale de 14 a 25 de dezembro.' };
  }
  if (day > t.day) return { error: `🔒 O presente do dia ${day} só libera no dia ${day} de dezembro.` };
  const claimed = calendarClaimed(u);
  if (claimed.includes(day)) return { error: 'Você já resgatou o presente desse dia. 🎁' };
  const rewards = [];
  const rewardItems = [];
  if (cfg.coins) {
    grant(u, 'coins', cfg.coins);
    rewards.push(`🪙 +${cfg.coins} Cosmos`);
    rewardDetail(rewardItems, 'cosmos', 'cosmos', `${cfg.coins} Cosmos`, '🪙', '#f59e0b', `Calendário de Natal · dia ${day}`);
  }
  if (cfg.unigemas) {
    u.uc = Math.round(((u.uc || 0) + cfg.unigemas) * 100) / 100;
    rewards.push(`💎 +${cfg.unigemas} UniGema(s)`);
    rewardDetail(rewardItems, 'unigema', 'unigema', `${cfg.unigemas} UniGema(s)`, '💎', '#67e8f9', `Calendário de Natal · dia ${day}`);
  }
  if (cfg.item) {
    const [kind, id] = cfg.item;
    if (ownsCosmeticId(u, id)) {
      grant(u, 'coins', 80);
      rewards.push('🪙 +80 Cosmos (você já tinha o item desse dia)');
      rewardDetail(rewardItems, 'cosmos', 'cosmos', '80 Cosmos', '🪙', '#f59e0b', `Calendário de Natal · dia ${day}`);
    } else {
      const got = grantCosmeticReward(u, kind, id, rewardItems, `Calendário de Natal · dia ${day}`);
      if (got) rewards.push(got);
    }
  }
  claimed.push(day);
  return { ok: true, day, rewards, rewardItems, state: calendarState(u, now) };
}

// ---------- Minijogo Acertar o Rato: itens exclusivos por nível ----------
// Baixo = item comum (sem Cosmos/UniGemas); Médio = item raro + 1 Cosmos +
// 1 UniGema; Alto = item lendário + 10 Cosmos + 10 UniGemas. Os itens não são
// vendidos na Loja nem caem em baú: só vencendo o nível correspondente.
const RAT_ITEMS = {
  baixo: [
    ['roupa', 'roupa_rato_camisa_queijo'], ['acessorio', 'bone_rato_buraco'],
    ['acessorio', 'mochila_rato_queijo'], ['acessorio', 'oculos_rato_esperto'],
    ['aura', 'aura_rato_poeira_queijo'], ['roupa', 'roupa_rato_moletom_buraco'],
  ],
  medio: [
    ['roupa', 'roupa_rato_jaqueta_cacador'], ['acessorio', 'mascara_rato_lunar'],
    ['acessorio', 'asas_rato_voador'], ['acessorio', 'cajado_rato_queijo_cristal'],
    ['aura', 'aura_rato_queijo_estelar'], ['acessorio', 'escudo_rato_tampa_queijo'],
  ],
  alto: [
    ['roupa', 'roupa_rato_armadura_rei'], ['acessorio', 'coroa_rato_rei'],
    ['acessorio', 'asas_rato_dourado'], ['acessorio', 'espada_rato_queijo_lendaria'],
    ['aura', 'aura_rato_rei_dourada'], ['acessorio', 'portal_rato_buraco_dourado'],
  ],
};
const RAT_ITEM_IDS = Object.values(RAT_ITEMS).flat().map(([, id]) => id);
const RAT_RARITY = { baixo: 'Comum do Acertar o Rato', medio: 'Raro do Acertar o Rato', alto: 'Lendário do Acertar o Rato' };
function grantRatItem(u, level, rewards, details) {
  const pool = (RAT_ITEMS[level] || []).filter(([, id]) => !ownsCosmeticId(u, id));
  if (pool.length) {
    const [kind, id] = pick(pool);
    const got = grantCosmeticReward(u, kind, id, details, RAT_RARITY[level]);
    if (got) rewards.push(`🐭 Item ${level === 'baixo' ? 'comum' : level === 'medio' ? 'raro' : 'lendário'}: ${got}`);
    return got;
  }
  // Já tem todos da raridade: substituto sem moeda extra (principalmente no
  // Baixo, que nunca dá Cosmos/UniGemas) — peça repetida da coleção.
  const n = level === 'alto' ? 4 : 1;
  grantRepeatedPieces(u, n, rewards);
  rewardDetail(details, 'peca', '', `${n} peça(s) repetida(s) da coleção (já tem todos os itens deste nível)`, '🧩', '#a855f7', RAT_RARITY[level]);
  return 'peca';
}

// Prêmio único de 1.000 pontos no ranking: como 1 estrela = 10 pontos
// (STAR_POINTS), a meta é 100 ⭐. Conjunto dourado exclusivo, entregue uma
// única vez (a marca ranking1000Reward — nome antigo, dos 1.000 pontos —
// fica salva na conta). Não é vendido na Loja nem sorteado em baú comum.
const RANKING_PRIZE_POINTS = 1000;
const RANKING_PRIZE_STARS = RANKING_PRIZE_POINTS / STAR_POINTS; // 100 ⭐
const RANKING_PRIZE_ITEMS = [
  ['roupa', 'roupa_mestre_ranking'],
  ['acessorio', 'coroa_mestre_ranking'],
  ['aura', 'aura_mestre_ranking'],
];
const RANKING_PRIZE_IDS = RANKING_PRIZE_ITEMS.map(([, id]) => id);
function grantRankingPrizeReward(u) {
  if (!u || u.ranking1000Reward || (Number(u.stars) || 0) < RANKING_PRIZE_STARS) return false;
  u.items = Array.isArray(u.items) ? u.items : [];
  u.mail = Array.isArray(u.mail) ? u.mail : [];
  for (const [kind, id] of RANKING_PRIZE_ITEMS) {
    const s = COSMETICS[kind][id];
    if (kind === 'roupa') addItem(u, { id: 'roupa:' + id, type: 'roupa', outfitId: id, name: s.name, color: s.color });
    else if (kind === 'acessorio') addItem(u, { id: 'acessorio:' + id, type: 'acessorio', accId: id, name: s.name, emoji: s.emoji });
    else if (kind === 'aura') addItem(u, { id: 'aura:' + id, type: 'aura', auraId: id, name: s.name, emoji: s.emoji, color: s.color });
  }
  u.ranking1000Reward = true;
  addMail(u, '🏆 Parabéns! Você chegou a 1.000 pontos (100 ⭐) no ranking e ganhou o conjunto exclusivo Mestre do Ranking: 👕 Traje Mestre do Ranking, 👑 Coroa Mestre do Ranking e 🏆 Aura Mestre do Ranking. Equipe tudo no Menu → Itens. Esses itens não são vendidos na Loja!');
  return true;
}

function openChestRewardAura(u, details) {
  const keys = Object.keys(COSMETICS.aura).filter((id) => !RANKING_PRIZE_IDS.includes(id) && id !== COLEC_LENDARIO_ID && !BAU_VIP_IDS.includes(id) && !CHEST_EVENT_IDS.includes(id) && !BAU_COMUM_IDS.includes(id) && !RAT_ITEM_IDS.includes(id) && !CALENDAR_ITEM_IDS.includes(id) && !ownsCosmeticId(u, id));
  if (!keys.length) { grant(u, 'coins', 60); rewardDetail(details, 'cosmos', 'cosmos', '60 Cosmos (já tem todas as auras do baú)', '🪙', '#f59e0b', ''); return '🪙 +60 Cosmos (já tem todas as auras do baú)'; }
  const id = pick(keys);
  return grantCosmeticReward(u, 'aura', id, details, '');
}

// Catálogo SÓ de itens de baús para a Minha info (pedido do Gilberto: nada de
// item de loja na lista; item que cai em baú e também vende na loja fica,
// no grupo "também caem no baú comum").
function chestItemsCatalog() {
  const item = ([kind, id]) => {
    const s = COSMETICS[kind]?.[id] || {};
    return { id, kind, name: s.name || id, emoji: s.emoji || (kind === 'roupa' ? '👕' : kind === 'pet' ? '🐾' : kind === 'aura' ? '🌌' : '✨') };
  };
  const auraPool = Object.keys(COSMETICS.aura).filter((id) => !RANKING_PRIZE_IDS.includes(id) && id !== COLEC_LENDARIO_ID && !BAU_VIP_IDS.includes(id) && !CHEST_EVENT_IDS.includes(id) && !BAU_COMUM_IDS.includes(id) && !RAT_ITEM_IDS.includes(id) && !CALENDAR_ITEM_IDS.includes(id));
  const roupasBau = [...CLOTHES.m, ...CLOTHES.f, ['Moletom Galáctico', '#0891b2', 'roupa_galactica'], ['Armadura Carmesim', '#be123c', 'roupa_carmesim'], ['Jaqueta Cyber Neon', '#06b6d4', 'roupa_neon'], ['Manto Real Imperial', '#7c3aed', 'roupa_imperial']].map(([, , id]) => ['roupa', id]);
  const petsBau = Object.entries(PETS).flatMap(([tier, ems]) => ems.map((em) => ({ id: 'pet:' + em, kind: 'pet', name: `Pet ${tier}`, emoji: em })));
  return [
    { title: '🎁 Baú comum', items: BAU_COMUM_ITENS.map(item) },
    { title: '❄️ Trajes de inverno do baú', items: CHEST_WINTER_IDS.map((id) => item(['roupa', id])) },
    ...Object.entries(BAUS_ITENS).map(([k, items]) => ({ title: `${BAUS_NOVOS[k]?.emoji || '🎁'} ${BAUS_NOVOS[k]?.name || k}`, items: items.map(item) })),
    { title: '🌪️ Baú Furacão', items: (BAUS_ITENS.bau_furacao || []).map(item) },
    { title: '👑 Baú VIP', items: BAU_VIP_ITENS.map(item) },
    { title: '🎁 Também caem no baú comum', items: [...roupasBau.map(item), ...petsBau, ...auraPool.map((id) => item(['aura', id]))] },
  ];
}

// Baú VIP: recompensas melhores que o baú da hora — Cosmos em quantidade
// maior, estrelas, chance de UniGema, peça(s) da coleção garantida(s) e
// chance de item exclusivo do conjunto VIP novo.
function openVipChest(u, details = []) {
  const out = [];
  const s = 3 + Math.floor(Math.random() * 3); // 3–5 estrelas
  grant(u, 'star', s); out.push(`⭐ ${s} estrela(s) de autoridade`);
  rewardDetail(details, 'star', 'star', `${s} estrela(s) de autoridade`, '⭐', '#facc15', 'VIP');
  const c = 180 + Math.floor(Math.random() * 241); // 180–420 Cosmos
  grant(u, 'coins', c); out.push(`🪙 ${c} Cosmos`);
  rewardDetail(details, 'cosmos', 'cosmos', `${c} Cosmos`, '🪙', '#f59e0b', 'VIP');
  const pesosVip = { raro: 35, diferenciado: 35, mistico: 20, lendario: 10 };
  const pc = pieceByWeights(u, pesosVip, details, true);
  if (pc) out.push(`🧩 ${pc}`);
  else { grant(u, 'coins', 100); out.push('🪙 +100 Cosmos (coleção completa, sem repetir peça)'); rewardDetail(details, 'cosmos', 'cosmos', '100 Cosmos (coleção completa)', '🪙', '#f59e0b', 'VIP'); }
  if (Math.random() < 0.35) { const pc2 = pieceByWeights(u, pesosVip, details, true); if (pc2) out.push(`🧩 ${pc2}`); }
  const ugRoll = Math.random();
  const ug = ugRoll < 0.15 ? 2 : ugRoll < 0.5 ? 1 : 0; // 50% de chance de UniGema (15% de vir 2)
  if (ug) {
    u.uc = Math.round(((u.uc || 0) + ug) * 100) / 100;
    out.push(`💎 +${ug} UniGema(s)`);
    rewardDetail(details, 'unigema', 'unigema', `${ug} UniGema(s)`, '💎', '#67e8f9', 'VIP');
  }
  if (Math.random() < BAU_VIP_ITEM_CHANCE) {
    const ev = openVipChestItem(u, details);
    if (ev) out.push(`👑 ${ev} (item exclusivo VIP!)`);
    else {
      grant(u, 'coins', 150); out.push('🪙 150 Cosmos (você já tem todos os itens VIP)');
      rewardDetail(details, 'cosmos', 'cosmos', '150 Cosmos', '🪙', '#f59e0b', 'VIP');
    }
  }
  return out;
}

// ---------- jogos ----------
const BALLS = { verde: [0.35, 0], vermelha: [0.45, 0], eletrica: [0.6, 30], branca: [0.5, 50], amarela: [0.65, 120], fogo: [0.75, 200], cosmica: [0.85, 0] };
// Bola Cósmica: exclusiva do 4º lugar nos minijogos, não vendida (preço 0 = não pode comprar).
// A bola preta foi removida (quem tinha ganha reembolso de 80 Cosmos na migração abaixo);
// prata → branca, gold → amarela, fire → fogo.
const newBowl = () => ({ pins: Array(10).fill(1), throws: 0, total: 0 });
const newTarget = () => ({ target: 20 + Math.floor(Math.random() * 100), kind: Math.random() < 0.5 ? 'barril' : 'bicho' });
const ARMAS = { pistola: [1, 0], espingarda: [2, 40], metralhadora: [3, 100] };
const VARAS = { vara_bambu: ['Bambu', 0, 0], vara_titanio: ['Titânio', 16, 60], vara_estelar: ['Estelar', 32, 140] };
const FISH_POOL = [
  { name: 'Peixe Lunar', emoji: '🐟', coins: 6, w: 45, tier: 1 },
  { name: 'Carpa Nebulosa', emoji: '🐠', coins: 12, w: 28, tier: 2 },
  { name: 'Tubarão Estelar', emoji: '🦈', coins: 24, w: 15, tier: 3 },
  { name: 'Baleia Dourada', emoji: '🐳', coins: 45, star: true, w: 7, tier: 4 },
  { name: 'Baú Submerso', emoji: '🎁', coins: 15, chest: true, w: 5, tier: 4 },
];
const ensureZ = (u) => { u.armas ||= ['pistola']; u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } }; u.best.zumbi ||= 0; };
const rnd = (n) => Math.floor(Math.random() * n);
function spawnWave(z) {
  const n = Math.min(10, 2 + z.wave), used = new Set(), boss = z.wave % 5 === 0;
  for (let i = 0; i < n; i++) {
    let lane, dist, tries = 0;
    do { lane = rnd(5); dist = 4 + rnd(6); } while (used.has(lane + ',' + dist) && tries++ < 60);
    used.add(lane + ',' + dist);
    const strong = z.wave >= 3 && Math.random() < 0.3;
    const hp = boss && i === 0 ? 4 + z.wave : strong ? 2 + Math.floor(z.wave / 6) : 1;
    z.zs.push({ id: z.nid++, lane, dist, hp, max: hp, e: boss && i === 0 ? '👹' : strong ? '🧟‍♂️' : '🧟' });
  }
}
const newZ = () => { const z = { wave: 1, lives: 3, zs: [], nid: 1 }; spawnWave(z); return z; };
const zstate = (o, u) => { ensureZ(u); const z = (o.g.zumbi ||= newZ()); return { wave: z.wave, lives: z.lives, zs: z.zs, armas: u.armas, best: u.best.zumbi }; };
const newCave = () => ({ stage: 'intro', turns: 0, key: false, relic: false, gate: false, chase: 0, escapeSteps: 0, result: null });
const caveState = (u) => (u.caveGame ||= newCave());
const newSoccer = () => ({ kicks: 0, goals: 0 });
// Acertar o Rato: 30 s por partida. O servidor gera a agenda de aparições e
// conta os acertos validados um a um — o cliente nunca manda a pontuação.
const RAT_LEVELS = {
  baixo: { label: 'Baixo', durationMs: 30000, goal: 12, spawnEveryMs: 1100, upMs: 1500, coins: 0, unigemas: 0 },
  medio: { label: 'Médio', durationMs: 30000, goal: 18, spawnEveryMs: 850, upMs: 1150, coins: 1, unigemas: 1 },
  alto: { label: 'Alto', durationMs: 30000, goal: 24, spawnEveryMs: 650, upMs: 900, coins: 10, unigemas: 10 },
};
const RAT_REWARD_COOLDOWN_MS = 5 * 60 * 1000; // prêmio por nível a cada 5 min (igual à Caverna)
const ratBest = (u) => {
  u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
  if (!u.best.rato || typeof u.best.rato !== 'object') u.best.rato = { baixo: 0, medio: 0, alto: 0 };
  for (const lv of Object.keys(RAT_LEVELS)) u.best.rato[lv] = Math.max(0, Math.trunc(Number(u.best.rato[lv]) || 0));
  return u.best.rato;
};
const ratCooldowns = (u, now = Date.now()) => Object.fromEntries(Object.keys(RAT_LEVELS).map((lv) => [
  lv, Math.max(0, Math.ceil(((u.ratRewardAt?.[lv] || 0) + RAT_REWARD_COOLDOWN_MS - now) / 1000)),
]));
const ratPublicState = (u) => ({
  levels: Object.fromEntries(Object.entries(RAT_LEVELS).map(([lv, c]) => [lv, {
    label: c.label, durationMs: c.durationMs, goal: c.goal, spawnEveryMs: c.spawnEveryMs, upMs: c.upMs,
    coins: c.coins, unigemas: c.unigemas,
  }])),
  best: { ...ratBest(u) },
  cooldowns: ratCooldowns(u),
  rewardCooldownMs: RAT_REWARD_COOLDOWN_MS,
});
function newRatSession(level, now = Date.now()) {
  const cfg = RAT_LEVELS[level];
  const events = [];
  const holeFreeAt = Array(9).fill(0);
  let lastHole = -1;
  for (let at = 700, id = 1; at + 250 <= cfg.durationMs; at += cfg.spawnEveryMs, id++) {
    const free = holeFreeAt.map((freeAt, hole) => ({ freeAt, hole })).filter((x) => x.freeAt <= at && x.hole !== lastHole);
    const choices = free.length ? free : holeFreeAt.map((freeAt, hole) => ({ freeAt, hole })).filter((x) => x.hole !== lastHole);
    const hole = choices[Math.floor(Math.random() * choices.length)].hole;
    const until = Math.min(cfg.durationMs, at + cfg.upMs);
    events.push({ id, hole, at, until });
    holeFreeAt[hole] = until;
    lastHole = hole;
  }
  return {
    id: crypto.randomUUID(), level, goal: cfg.goal, durationMs: cfg.durationMs,
    startsAt: now, endsAt: now + cfg.durationMs, events, hits: new Set(), lastHitAt: 0, finished: false,
  };
}
const gameState = (o, u, t) => {
  u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
  if (t === 'zombie') return zstate(o, u);
  if (t === 'bowling') return { ...(o.g.bowl ||= newBowl()), balls: u.balls, best: u.best.bowling };
  if (t === 'cannon') return { ...(o.g.cannon ||= newTarget()), hits: u.best.cannon, explosiva: u.inv.bala_explosiva || 0 };
  if (t === 'fishing') return { caught: u.best.fishing || 0, last: o.g.lastFish || null };
  if (t === 'cave') return { ...caveState(u) };
  if (t === 'soccer') return { ...(o.g.soccer ||= newSoccer()), best: u.best.soccer || 0 };
  if (t === 'rato') return ratPublicState(u);
  return null;
};

// ---------- Tempo de prisão e expulsão (minutos, horas, dias) ----------
const MAX_PUNISH_MIN = 60 * 24 * 30; // no máximo 30 dias
// Aceita "10m", "2h", "3d" (a unidade é obrigatória). Devolve minutos, ou null se não entender.
function parseMinutes(v) {
  if (v == null || v === '') return null;
  const m = String(v).trim().toLowerCase().match(/^(\d+)\s*(m|min|h|hr|d|dia|dias)$/);
  if (!m) return null;
  const n = Number(m[1]), u = m[2];
  const f = u.startsWith('d') ? 1440 : u.startsWith('h') ? 60 : 1;
  return Math.min(MAX_PUNISH_MIN, n * f);
}
const fmtDur = (min) => min >= 1440 ? `${+(min / 1440).toFixed(1)} dia(s)` : min >= 60 ? `${+(min / 60).toFixed(1)} hora(s)` : `${min} min`;
// Solta sozinho quem já cumpriu o tempo (mesmo se estiver offline).
function releaseExpiredPrisoners() {
  const now = Date.now(); let changed = false;
  for (const u of Object.values(db.users)) {
    if (!u.prison || !u.prison.until || u.prison.until > now) continue;
    const dest = (u.prisonReturnRoom && db.planets.some((p) => p.n === u.prisonReturnRoom)) ? u.prisonReturnRoom : ((db.planets.find((p) => p.t === 'chat') || db.planets[0]).n);
    u.prison = null; u.prisonReturnRoom = null;
    addMail(u, '🔓 Seu tempo de prisão acabou. Você foi solto(a).');
    changed = true;
    if (online.get(u.key)) { moveTo(u.key, dest); pushMe(u.key); }
  }
  if (changed) { save(); pushPlanets(); }
}

// ---------- comandos (Moderadores e Dono separados) ----------
const HELP_USER = [
  '/ajuda — Mostra comandos por categoria',
  '/discord — Link oficial do Discord',
  '/dono <senha> — Ativa acesso de Dono (IIBERTOX)',
  '/sairdono — (só o Dono) Vira jogador normal (a autoridade fica guardada); para voltar use /dono',
  '/sacudir — Sacode a árvore de Natal e ganha prêmios (a cada 20 min)',
  '/online — Mostra quem está online agora e em qual planeta',
  '/pedirajuda <mensagem> — Pede ajuda à equipe (ex.: perdi o código da minha conta)',
  '/amigo <nome> — Envia ou aceita pedido de amizade',
  '/denunciar <nome> <motivo> — Denuncia um jogador',
  '/g <mensagem> — Fala no chat privado da guilda',
  '/sentar /dancar /acenar /aplaudir /dormir /meditar /rir /girar /maosdadas /beijar /parar — Ações 3D',
  '/vip ajuda — Comandos VIP do Salão VIP (voar, trono, fogos, chuvaouro, dança, foto, tapete)',
];
const HELP_MOD = [
  '/mod — Lista só os comandos de Moderadores',
  '/prender <nome> [tempo] [motivo] — Prende na Prisão. Tempo: 10m, 2h, 3d (padrão 30m)',
  '/status — Painel: online, presos, banidos, silenciados e pedidos de ajuda',
  '/ajudas — Lista os pedidos de ajuda abertos · /resolver <nº> — Marca como resolvido',
  '/libertar <nome> — Libera o preso se sua autoridade for maior que a de quem prendeu',
  '/soltar <nome> — Solta o jogador da Prisão',
  '/expulsar <nome> [tempo] — Expulsa do planeta atual (padrão 5m)',
  '/mutar <nome> [segundos] — Silencia o jogador no chat (padrão 60s)',
  '/desmutar <nome> — Remove o silêncio do jogador',
  '/avisar <nome> <mensagem> — Envia aviso oficial na tela e correio',
  '/limparchat — Limpa as mensagens da sala atual',
  '/rebaixar <nome> — Rebaixa 1 cargo (Arconte+)',
  '(Toque no avatar ✋ no palco 3D para ações rápidas)',
];
const HELP_STAFF = [
  '/divulgar — Anuncia o Discord em todas as salas',
  '/vip <nome> [off] — Ativa ou remove VIP',
  '/autoridade <nome> <cargo> — Define autoridade abaixo da sua',
  '/bau <nome> [qtd] — Envia baús para um jogador',
];
const HELP_OWNER = [
  '/comandosdono — Lista só os comandos exclusivos do Dono',
  '/codigo <nome> [#pedido|outro-nome] — Mostra o código da conta (só você vê). Com #nº ou outro nome, envia o código ao correio de quem pediu',
  '/lixeira — Lista contas apagadas (dá para restaurar por 30 dias)',
  '/restaurar <nome> — Restaura uma conta apagada (volta tudo, com o mesmo código)',
  '/apagarconta <nome> [motivo] — Apaga a conta de um jogador (vai para a lixeira)',
  '/apagardefinitivo <nome> — Apaga para sempre uma conta da lixeira (sem volta)',
  '/gerarcodigo <nome> [cosmos] [ug] [baus] — Gera código de resgate e manda no correio do jogador',
  '/gerarvip <nome> — Gera código VIP INFINITO e manda no correio do jogador (resgata em Menu → Configuração)',
  '/anuncio <mensagem> — Envia anúncio global em todas as salas',
  '/festa — Lança uma festa surpresa na sala (só o Dono, mensagem aleatória)',
  '/promover <nome> <cargo> — Promove jogador (0..18, exceto 6 que é só o Dono; 7 Branca, 8 Preta, 9 Azul Escuro, 10 Laranja Escura, 11 Galáxia Cósmica, 12 Fogo Vivo, 13 Gelo Cristal, 14 Pôr do Sol, 15 Oceano Profundo, 16 Lava Vulcânica, 17 Holográfico, 18 Neon Pulsante)',
  '/banir <nome> [motivo] — Bane a conta e desconecta imediatamente',
  '/desbanir <nome> — Remove banimento da conta',
  '/estrelas <nome> <qtd> — Soma ou remove ⭐ estrelas de autoridade',
  '/darmoedas <nome> <Cosmos> — Envia ou remove Cosmos',
  '/dar <nome> <UC> — Envia ou remove UniGemas (e fecha pedido Pix)',
  '/resetjogos <nome> — Zera recordes de minigames do jogador',
  '/planetasenha <planeta> <senha|off> — Coloca ou tira senha de um planeta',
  '/criarplaneta <nome> [chat|prison|vip|bowling|cannon|zombie|fishing|cave|soccer|rato]',
  '/apagarplaneta <nome> · /prisoes · /novatos',
  '/pedidos · /recusar <nº> · /pixchave <chave> · /pixnome <nome>',
  '/emailchave <chave Brevo> · /emailde <remetente> · /emailteste [e-mail]',
  '/discordlink <link> · /discordauto on|off',
  '/desbugar <nome|todos> · /atualizarapk <versão> [nota]',
];

const fails = new Map();
// A autoridade do Dono fica SEMPRE guardada na conta (savedCargo/savedVip + marca
// isOwner): /sairdono, /promover, /rebaixar e reinício nunca apagam a guarda,
// e /dono sem senha devolve exatamente a autoridade guardada (6..10).
const isOwnerAccount = (x) => !!x && (!!x.isOwner || norm(x.name) === norm(DEV_NAME));
const guardOwnerAuthority = (x) => {
  if (!isOwnerAccount(x)) return;
  normalizeOwnerAuthority(x); // dobra prestígio antigo 7..10 para a conquistada
  x.savedCargo = R.DEV; // a guarda é sempre o Dono (6), poder máximo
  if ((x.cargo || 0) === R.DEV) x.savedVip = !!x.savedVip || !!x.vip;
};
function command(k, u, text) {
  const [cmd, ...a] = text.slice(1).trim().split(/\s+/);
  const c = norm(cmd), r = permCargo(u.cargo);
  const reply = (t) => sendTo(k, 'chat', { from: null, text: t, sys: true, ts: Date.now() });
  const find = (n) => Object.values(db.users).find((x) => norm(x.name) === norm(n));
  const need = (min) => { if (r < min) { reply('Sem permissão.'); return false; } return true; };
  const target = () => { const t = find(a[0]); if (!t) reply('Jogador não encontrado.'); return t; };

  if (c === 'guia') {
    const sala = online.get(k)?.room; if (!sala) return reply('Entre em um planeta primeiro.');
    guiaEnviar(sala); return reply('O Guia Estelar vai explicar de novo.');
  }
  if (c === 'ajuda') {
    const blocks = [`👤 Comandos Gerais:\n${HELP_USER.join('\n')}`];
    if (r >= R.MOD) blocks.push(`🛡️ Comandos de Moderadores (/mod):\n${HELP_MOD.join('\n')}`);
    if (r >= R.SOB) blocks.push(`✨ Comandos de Alta Staff:\n${HELP_STAFF.join('\n')}`);
    if (r >= R.DEV) blocks.push(`👑 Comandos Exclusivos do Dono (/comandosdono):\n${HELP_OWNER.join('\n')}`);
    return reply(blocks.join('\n\n'));
  }
  if (c === 'mod' || c === 'comandosmod' || c === 'moderador') {
    if (!need(R.MOD)) return;
    return reply(`🛡️ COMANDOS DE MODERADORES:\n${HELP_MOD.join('\n')}`);
  }
  if (c === 'comandosdono' || c === 'donocmd' || c === 'owner') {
    if (!need(R.DEV)) return;
    return reply(`👑 COMANDOS EXCLUSIVOS DO DONO:\n${HELP_OWNER.join('\n')}`);
  }
  if (c === 'discord') return reply(discordMsg());
  if (c === 'sacudir' || c === 'sacudirarvore') {
    const res = handle({ type: 'shaketree', key: k });
    return reply(res.error || `🎄 Você sacudiu a árvore e ganhou:\n${res.rewards.join('\n')}`);
  }
  if (c === 'amigo') {
    const res = handle({ type: 'friendadd', key: k, name: a[0] || '' });
    return reply(res.error || res.msg || 'Pedido enviado.');
  }
  if (c === 'denunciar') {
    const res = handle({ type: 'report', key: k, targetName: a[0] || '', reason: a.slice(1).join(' ') });
    return reply(res.error || `🚨 Denúncia #${res.report.id} enviada.`);
  }
  const EMOTE_CMDS = {
    acenar: 'wave', aplaudir: 'clap', dancar: 'dance', comemorar: 'cheer', pular: 'cheer',
    reverencia: 'bow', rir: 'laugh', girar: 'spin', sentar: 'sit', dormir: 'sleep',
    deitar: 'sleep', meditar: 'float', flutuar: 'float', parar: 'idle', levantar: 'idle',
    maosdadas: 'holdhands', segurar: 'holdhands', beijar: 'kiss', beijo: 'kiss',
  };
  if (EMOTE_CMDS[c]) {
    const res = handle({ type: 'emote', key: k, emote: EMOTE_CMDS[c] });
    if (res?.error) return reply(res.error);
    return;
  }
  if (c === 'g') {
    const res = handle({ type: 'guildchat', key: k, text: a.join(' ') });
    if (res.error) return reply(res.error);
    return;
  }
  if (c === 'sairdono' || c === 'normal' || c === 'sairdev') {
    // Vale para qualquer autoridade do Dono (6 Dono e 7..10 conquistadas) e
    // mesmo se a conta estiver com outro nome — a marca isOwner é a prova.
    if (!isOwnerAccount(u)) return reply('Esse comando é só do Dono.');
    guardOwnerAuthority(u);
    creditStarProgress(u); // estrelas atuais contam na autoridade conquistada
    if ((u.cargo || 0) !== R.DEV) {
      // Já está normal (inclusive prestígio Branca..Laranja Escura conquistado):
      // garante que ele está exatamente na autoridade conquistada.
      if ((u.cargo || 0) !== (u.earnedCargo || 0)) { u.cargo = u.earnedCargo || 0; pushMe(k); pushRoom(online.get(k)?.room); }
      saveNow();
      return reply(`🙂 Você já está como jogador normal (${CARGOS[u.cargo]}). Sua autoridade de Dono está guardada — para voltar, digite /dono (sem senha).`);
    }
    u.savedCargo = R.DEV; u.savedVip = !!u.vip;
    u.cargo = u.earnedCargo || 0; // cai para a autoridade conquistada, nunca zera
    u.vip = !!u.vipPermanent;
    saveNow(); pushMe(k); pushRoom(online.get(k)?.room);
    return reply(`🙂 Agora você é um jogador normal (${CARGOS[u.cargo]}). Sua autoridade de Dono ficou guardada — para voltar, digite /dono (sem senha).`);
  }
  if (c === 'dono' || c === 'dev') {
    // Volta sem senha: vale para a conta do Dono (marca isOwner ou nome IIBERTOX)
    // mesmo se a guarda (savedCargo) se perdeu num reinício — o login na conta
    // já é a prova. Volta sempre como Dono (6), poder máximo; o prestígio
    // conquistado (Branca..Laranja Escura) fica guardado para o /sairdono.
    if (!a[0] && isOwnerAccount(u)) {
      guardOwnerAuthority(u);
      creditStarProgress(u);
      u.cargo = R.DEV;
      u.vip = true; u.banned = null; u.savedCargo = R.DEV; u.savedVip = true;
      ensureOwnerGuild();
      saveNow(); pushMe(k); pushRoom(online.get(k)?.room);
      return reply(`👑 Você voltou a ser Dono! Sua autoridade estava guardada (conquistada: ${CARGOS[u.earnedCargo || 0]}).`);
    }
    const f = fails.get(k);
    if (f && f.n >= 5 && f.until > Date.now()) return reply('Bloqueado por muitas tentativas. Tente de novo em alguns minutos.');
    if (!isValidOwnerPass(a[0])) { const n = (f && f.until > Date.now() ? f.n : 0) + 1; fails.set(k, { n, until: Date.now() + 15 * 60000 }); return reply('Senha incorreta.'); }
    fails.delete(k);
    const taken = Object.values(db.users).find((x) => norm(x.name) === norm(DEV_NAME) && x !== u);
    if (!taken) u.name = DEV_NAME;
    normalizeOwnerAuthority(u);
    u.isOwner = true;
    u.cargo = R.DEV; u.vip = true; u.banned = null;
    u.savedCargo = R.DEV;
    u.savedVip = true;
    ensureOwnerGuild();
    saveNow(); pushMe(k); pushRoom(online.get(k)?.room);
    return reply(`👑 Você agora é Dono (${u.name})! Use /comandosdono para ver os comandos do Dono ou /mod para moderação.`);
  }

  // --- Online / ajuda (todos) ---
  if (c === 'online') {
    const byRoom = new Map(); let total = 0;
    for (const [key, o] of online) {
      const x = db.users[key]; if (!x || hiddenFrom(x, u)) continue;
      total++;
      const room = o.room || 'sem planeta';
      if (!byRoom.has(room)) byRoom.set(room, []);
      byRoom.get(room).push(x.name);
    }
    if (!total) return reply('🟢 Ninguém online agora.');
    const lines = [...byRoom].sort((p, q) => q[1].length - p[1].length).map(([room, names]) => `🪐 ${room} (${names.length}): ${names.slice(0, 25).join(', ')}${names.length > 25 ? '…' : ''}`);
    return reply(`🟢 Online agora: ${total}\n${lines.join('\n')}`);
  }
  if (c === 'pedirajuda' || c === 'socorro' || c === 'suporte') {
    const msg = a.join(' ').replace(/[\r\n]+/g, ' ').trim().slice(0, 300);
    if (!msg) return reply('Uso: /pedirajuda <o que você precisa>\nEx.: /pedirajuda perdi o código da minha conta, ela se chama Fulano');
    const mine = db.helpReqs.filter((x) => x.fromKey === u.key && x.status === 'aberto');
    if (mine.length >= 3) return reply('Você já tem 3 pedidos de ajuda abertos. Aguarde a equipe responder.');
    const last = mine[mine.length - 1];
    if (last && Date.now() - last.ts < 60000) return reply('Aguarde 1 minuto para pedir ajuda de novo.');
    const id = (db.nextHelp = (db.nextHelp || 0) + 1);
    const req = { id, fromKey: u.key, fromName: u.name, msg, status: 'aberto', ts: Date.now() };
    db.helpReqs.push(req);
    if (db.helpReqs.length > 300) db.helpReqs = db.helpReqs.filter((x) => x.status === 'aberto').concat(db.helpReqs.filter((x) => x.status !== 'aberto').slice(-150));
    save();
    for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) sendTo(dv.key, 'staffalert', { msg: `🆘 Pedido de ajuda #${id} de ${u.name}: ${msg.slice(0, 80)}` });
    return reply(`🆘 Pedido #${id} enviado à equipe. A resposta chega no seu correio.`);
  }

  // --- Comandos de Moderadores (R.MOD+) ---
  if (c === 'status') {
    if (!need(R.MOD)) return;
    const now = Date.now();
    const users = Object.values(db.users);
    const jailed = users.filter((x) => x.prison);
    const banned = users.filter((x) => x.banned);
    const muted = users.filter((x) => (x.mutedUntil || 0) > now);
    const open = db.helpReqs.filter((x) => x.status === 'aberto');
    const pendRep = (db.reports || []).filter((x) => x.status === 'pendente').length;
    const left = (ts) => { const m = Math.ceil((ts - now) / 60000); return m > 0 ? fmtDur(m) : 'quase livre'; };
    const L = [`📊 STATUS DO UNIVERSO`, `🟢 Online: ${online.size} · 👥 Contas: ${users.length}`];
    L.push(`🔒 Presos (${jailed.length}):` + (jailed.length ? '\n' + jailed.slice(0, 20).map((x) => `  • ${x.name} — ${x.prison.until ? 'resta ' + left(x.prison.until) : 'até ser solto'} · por ${x.prison.by || '?'} · ${x.prison.reason || 'sem motivo'}`).join('\n') : ' ninguém'));
    L.push(`⛔ Banidos (${banned.length}):` + (banned.length ? '\n' + banned.slice(0, 20).map((x) => `  • ${x.name} — por ${x.banned.by || '?'} · ${x.banned.reason || 'sem motivo'}`).join('\n') : ' ninguém'));
    L.push(`🔇 Silenciados (${muted.length}):` + (muted.length ? ' ' + muted.slice(0, 20).map((x) => `${x.name} (${left(x.mutedUntil)})`).join(', ') : ' ninguém'));
    L.push(`🚨 Denúncias pendentes: ${pendRep} · 🆘 Pedidos de ajuda abertos: ${open.length}${open.length ? ' (use /ajudas)' : ''}`);
    L.push(`🗑️ Contas apagadas (recuperáveis por 30 dias): ${Object.keys(db.deletedUsers || {}).length}${Object.keys(db.deletedUsers || {}).length ? ' (use /lixeira)' : ''}`);
    return reply(L.join('\n'));
  }
  if (c === 'ajudas') {
    if (!need(R.MOD)) return;
    const open = db.helpReqs.filter((x) => x.status === 'aberto');
    if (!open.length) return reply('🆘 Nenhum pedido de ajuda aberto.');
    return reply('🆘 PEDIDOS DE AJUDA ABERTOS:\n' + open.slice(0, 20).map((x) => `#${x.id} · ${x.fromName} · ${x.msg}`).join('\n') + '\n\nDono: /codigo <nome da conta perdida> #<nº> envia o código ao pedinte.\nOutros pedidos: /resolver <nº>');
  }
  if (c === 'resolver') {
    if (!need(R.MOD)) return;
    const rq = db.helpReqs.find((x) => x.id === parseInt(String(a[0] || '').replace('#', '')));
    if (!rq) return reply('Uso: /resolver <nº do pedido>');
    if (rq.status !== 'aberto') return reply('Esse pedido já foi resolvido.');
    rq.status = 'resolvido'; rq.by = u.name; rq.doneAt = Date.now();
    const asker = db.users[rq.fromKey];
    if (asker) { addMail(asker, `✅ Seu pedido de ajuda #${rq.id} foi marcado como resolvido por ${u.name}.`); pushMe(asker.key); }
    save();
    return reply(`Pedido #${rq.id} resolvido.`);
  }
  if (c === 'prender') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    if (t.cargo >= R.IMP || t.cargo >= r) return reply('Esse jogador não pode ser preso.');
    const prisons = db.planets.filter((p) => p.t === 'prison'); if (!prisons.length) return reply('Não existe planeta Prisão.');
    let mins = 30, rest = a.slice(1);
    const pm = parseMinutes(rest[0]); if (pm !== null) { mins = pm; rest = rest.slice(1); }
    const from = online.get(t.key)?.room;
    t.prisonReturnRoom = from || null;
    t.prison = { reason: rest.join(' ') || 'sem motivo', by: u.name, byCargo: r, at: Date.now(), until: mins > 0 ? Date.now() + mins * 60000 : null };
    const how = mins > 0 ? `por ${fmtDur(mins)}` : 'até ser solto';
    addMail(t, `🔒 Você foi preso ${how} por ${u.name}: ${t.prison.reason}`); save();
    if (from) say(from, null, `🔒 ${t.name} foi preso ${how} por ${u.name} e levado para a prisão.`, true);
    moveTo(t.key, pick(prisons).n); pushMe(t.key);
    return reply(`${t.name} foi preso ${how}.`);
  }
  if (c === 'expulsar') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    if (t.cargo >= r) return reply('Você não pode expulsar esse jogador.');
    if (t.prison) return reply('Esse jogador está preso. Use /soltar.');
    const o = online.get(t.key); if (!o || !o.room) return reply(`${t.name} não está em nenhum planeta.`);
    const dest = db.planets.find((p) => p.t === 'chat' && p.n !== o.room) || db.planets.find((p) => p.n !== o.room);
    if (!dest) return reply('Não há outro planeta para enviar.');
    const km = parseMinutes(a[1]) || 5;
    const room = db.planets.find((p) => p.n === o.room);
    if (room) { room.kicks ||= {}; room.kicks[t.key] = Date.now() + km * 60000; }
    say(o.room, null, `🚪 ${t.name} foi expulso do planeta ${o.room} por ${u.name} (${fmtDur(km)}).`, true);
    addMail(t, `🚪 Você foi expulso do planeta ${o.room} por ${u.name} (${fmtDur(km)}).`); save(); pushMe(t.key); moveTo(t.key, dest.n);
    return reply(`${t.name} foi expulso por ${fmtDur(km)}.`);
  }
  if (c === 'soltar') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    t.prison = null; addMail(t, '🔓 Você foi solto.'); save(); pushMe(t.key); moveTo(t.key, 'Novato 1'); return reply(`${t.name} foi solto.`);
  }
  // Libertar: qualquer um com autoridade MAIOR que a de quem prendeu pode soltar o preso (Dono sempre pode).
  if (c === 'libertar') {
    const t = target(); if (!t) return;
    if (!t.prison) return reply(`${t.name} não está preso.`);
    if (t === u) return reply('Você não pode se libertar.');
    const jailerCargo = Number(t.prison.byCargo ?? R.MOD);
    if (!(r >= R.DEV || r > jailerCargo)) return reply(`Só quem tem autoridade maior que a de quem prendeu (${CARGOS[jailerCargo] || 'Staff'}) pode libertar.`);
    const from = online.get(t.key)?.room;
    if (from) say(from, null, `🔓 ${t.name} foi libertado(a) da prisão por ${u.name} (${CARGOS[r]}).`, true);
    t.prison = null; addMail(t, `🔓 Você foi libertado(a) da prisão por ${u.name} (${CARGOS[r]}).`); save(); pushMe(t.key); moveTo(t.key, 'Novato 1');
    return reply(`${t.name} foi libertado(a).`);
  }
  if (c === 'mutar') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    if (t.cargo >= r) return reply('Você não pode mutar esse jogador.');
    const sec = Math.min(3600, Math.max(10, parseInt(a[1]) || 60));
    t.mutedUntil = Date.now() + sec * 1000;
    addMail(t, `🔇 Você foi silenciado por ${u.name} por ${sec}s.`);
    save(); pushMe(t.key);
    const to = online.get(t.key);
    if (to?.room) say(to.room, null, `🔇 ${t.name} foi silenciado no chat por ${sec}s por ${u.name}.`, true);
    return reply(`🔇 ${t.name} foi silenciado por ${sec} segundos.`);
  }
  if (c === 'desmutar') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    t.mutedUntil = 0;
    addMail(t, `🔊 Seu silêncio no chat foi removido por ${u.name}.`);
    save(); pushMe(t.key);
    return reply(`🔊 ${t.name} foi desmutado.`);
  }
  if (c === 'avisar') {
    if (!need(R.MOD)) return; const t = target(); if (!t) return;
    const msg = a.slice(1).join(' ').trim().slice(0, 160);
    if (!msg) return reply('Uso: /avisar <nome> <mensagem>');
    addMail(t, `⚠️ Aviso da moderação (${u.name}): ${msg}`);
    save(); pushMe(t.key);
    sendTo(t.key, 'staffalert', { msg: `⚠️ Aviso de ${u.name}: ${msg}` });
    return reply(`⚠️ Aviso enviado para ${t.name}.`);
  }
  if (c === 'limparchat') {
    if (!need(R.MOD)) return;
    const room = online.get(k)?.room;
    if (!room) return reply('Entre em um planeta primeiro.');
    roomLogs.delete(room);
    for (const o of online.values()) if (o.room === room) send(o.res, 'clearchat', { room, by: u.name });
    say(room, null, `🧹 Chat limpo por ${u.name}.`, true);
    return;
  }
  if (c === 'rebaixar') {
    if (!need(R.IMP)) return; const t = target(); if (!t) return;
    if (t.cargo === 0 || (t.cargo >= r && r < R.DEV)) return reply('Não é possível rebaixar esse jogador.');
    guardOwnerAuthority(t); // rebaixar o Dono não apaga a autoridade guardada
    if (t.cargo === R.DEV && isOwnerAccount(t)) {
      t.cargo = t.earnedCargo || 0; // sair do modo Dono cai na conquistada
    } else {
      t.cargo--; if (t.cargo === R.DEV) t.cargo = R.ARQ; // pula o Dono (6)
      t.earnedCargo = t.cargo;
    }
    // Mudança manual zera o progresso: para subir de novo tem que conquistar
    // jogando/ganhando estrela nova (estrela antiga não promove de volta).
    t.progress = 0;
    addMail(t, `⬇️ Sua autoridade agora é ${CARGOS[t.cargo]}.`); save(); pushMe(t.key); pushRoom(online.get(t.key)?.room);
    return reply(`${t.name} agora é ${CARGOS[t.cargo]}.`);
  }

  // --- Alta Staff (R.SOB+) ---
  if (c === 'divulgar') {
    if (!need(R.SOB)) return;
    announceDiscord(); return reply('📣 Discord divulgado em todas as salas.');
  }
  if (c === 'autoridade') {
    if (!need(R.SOB)) return; const t = target(); if (!t) return;
    const n = CARGOS.findIndex((x) => norm(x) === norm(a.slice(1).join(' ')));
    if (n < 0 || n >= r || t.cargo >= r) return reply('Cargo inválido ou acima da sua autoridade.');
    guardOwnerAuthority(t);
    t.cargo = n; t.earnedCargo = n; t.progress = 0; // manual: progresso recomeça
    addMail(t, `🎖️ Sua autoridade agora é ${CARGOS[n]}.`); save(); pushMe(t.key); pushRoom(online.get(t.key)?.room);
    return reply(`${t.name} agora é ${CARGOS[n]}.`);
  }

  // --- Comandos VIP do Salão VIP (/vip voar, /vip trono, ...) ---
  // Não confundir com o /vip <nome> da staff (ativar/remover VIP), que continua abaixo.
  const VIP_SUB = ['voar','trono','fogos','chuvaouro','danca','foto','tapete','ajuda','comandos'];
  if (c === 'vip' && (!a[0] || VIP_SUB.includes(norm(a[0])))) {
    const sub = norm(a[0]) || 'ajuda';
    const sala = online.get(k)?.room;
    if (sub === 'ajuda' || sub === 'comandos') {
      return reply(['👑 COMANDOS VIP (no Salão VIP e nos planetas):',
        '/vip voar — Voa pelo planeta (digita de novo para descer)',
        '/vip trono — Senta no trono dourado do Salão VIP',
        '/vip fogos — Solta fogos no céu para todo mundo ver',
        '/vip chuvaouro — Chuva de moedas douradas (só visual, não dá moeda)',
        '/vip dança — Dança VIP com brilho',
        '/vip foto — Pose VIP para foto',
        '/vip tapete — Tapete vermelho segue você (digita de novo para tirar)',
        '/vip ajuda — Mostra esta lista'].join('\n'));
    }
    if (!u.vip && r < R.MOD) return reply('👑 Esse comando é só para VIP. Você ainda não é VIP — fala com o Dono para virar VIP e usar os comandos do Salão VIP.');
    if (!sala) return reply('Entre em um planeta primeiro para usar os comandos VIP.');
    const o = online.get(k);
    o.vipCd ||= {};
    const cd = (nome, ms) => {
      const falta = (o.vipCd[nome] || 0) + ms - Date.now();
      if (falta > 0) { reply(`⏳ Espera ${Math.ceil(falta / 1000)}s para usar /vip ${nome} de novo.`); return false; }
      o.vipCd[nome] = Date.now(); return true;
    };
    const fx = (action, on) => { for (const ok of online.values()) if (ok.room === sala) send(ok.res, 'vipfx', { name: u.name, action, on: !!on }); };
    const emote = (kind, persistent) => {
      o.action = { emote: kind, persistent, until: persistent ? 0 : Date.now() + 2800 };
      for (const ok of online.values()) if (ok.room === sala) send(ok.res, 'emote', { name: u.name, emote: kind, persistent });
    };
    if (sub === 'voar') {
      o.vipFly = !o.vipFly;
      fx('voar', o.vipFly);
      return reply(o.vipFly ? '🪽 Você está voando! Digita /vip voar de novo para descer com segurança.' : '🛬 Você desceu do voo.');
    }
    if (sub === 'tapete') {
      o.vipTapete = !o.vipTapete;
      fx('tapete', o.vipTapete);
      return reply(o.vipTapete ? '🔴 Tapete vermelho ativado: ele te segue pelo planeta.' : 'Tapete vermelho retirado.');
    }
    if (sub === 'trono') {
      o.vipFly = false; fx('voar', false);
      o.pos = { x: 0, z: -3.05, ry: 0 };
      pushMove(sala, u.name, o.pos, u);
      fx('trono', true);
      emote('sit', true);
      say(sala, null, `👑 ${u.name} sentou no trono dourado do Salão VIP!`, true);
      return;
    }
    if (sub === 'fogos') { if (!cd('fogos', 15000)) return; fx('fogos', true); say(sala, null, `🎆 ${u.name} soltou fogos no céu!`, true); return; }
    if (sub === 'chuvaouro') { if (!cd('chuvaouro', 15000)) return; fx('chuvaouro', true); return reply('🪙 Chuva de ouro! (só visual — não cai moeda de verdade)'); }
    if (sub === 'danca') { fx('danca', true); emote('dance', true); return reply('💃 Dança VIP! Digita /parar para parar.'); }
    if (sub === 'foto') { if (!cd('foto', 5000)) return; fx('foto', true); emote('cheer', false); return reply('📸 Pose VIP! Agora tira o print.'); }
    return;
  }

  if (c === 'vip') {
    if (!need(R.SOB)) return; const t = target(); if (!t) return;
    const off = norm(a[1]) === 'off';
    if (off && t.vipPermanent && r < R.DEV) return reply('Esse VIP é infinito (permanente); só o Dono pode remover.');
    t.vip = !off;
    if (off) t.vipPermanent = false;
    addMail(t, t.vip ? '👑 Você agora é VIP!' : 'Seu VIP foi removido.'); save(); pushMe(t.key); pushRoom(online.get(t.key)?.room);
    return reply(`${t.name}: VIP ${t.vip ? 'ativado' : 'removido'}.`);
  }
  if (c === 'bau') {
    if (!need(R.SOB)) return; const t = target(); if (!t) return;
    const n = Math.min(10, Math.max(1, parseInt(a[1]) || 1)); t.chests += n; addMail(t, `🎁 Você recebeu ${n} baú(s) de ${u.name}!`); save(); pushMe(t.key);
    return reply(`${n} baú(s) enviado(s) para ${t.name}.`);
  }

  // --- Comandos Exclusivos do Dono (R.DEV) ---
  if (c === 'anuncio') {
    if (!need(R.DEV)) return;
    const msg = a.join(' ').trim().slice(0, 200);
    if (!msg) return reply('Uso: /anuncio <mensagem>');
    const rooms = new Set([...online.values()].map((o) => o.room).filter(Boolean));
    for (const rm of rooms) say(rm, null, `👑 [ANÚNCIO DO DONO ${u.name}]: ${msg}`, true);
    for (const key of online.keys()) sendTo(key, 'staffalert', { msg: `👑 ${u.name}: ${msg}` });
    return reply(`📢 Anúncio global enviado para ${online.size} jogador(es).`);
  }
  if (c === 'festa') {
    if (!need(R.DEV)) return;
    const sala = online.get(k)?.room; if (!sala) return reply('Entre em um planeta primeiro.');
    const msgs = [
      '🎉 FESTA DO DONO! O Dono chegou e a festa começou! 🥳🎊',
      '🎉 O Dono está na área! FESTA! 🎊✨',
      '🥳 FESTA DO DONO! Todo mundo dançando! 💃🕺',
      '🎊 O Dono liberou a festa! Confete pra todo lado! 🎉',
    ];
    say(sala, null, `👑 ${msgs[Math.floor(Math.random() * msgs.length)]}`, true);
    return reply('🎉 Festa lançada na sala!');
  }
  if (c === 'promover') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    const raw = a.slice(1).join(' ') || '';
    const n = /^\d+$/.test(raw) ? parseInt(raw) : CARGOS.findIndex((x) => norm(x) === norm(raw));
    if (n < 0 || n > MAX_CARGO || n === R.DEV) return reply('Cargo inválido. Use 0..18 (exceto 6, que é só o Dono) ou o nome: Viajante, Sentinela, Comandante, Arconte, Celestial, Arquiteto, Branca, Preta, Azul Escuro, Laranja Escura, Galáxia Cósmica, Fogo Vivo, Gelo Cristal, Pôr do Sol, Oceano Profundo, Lava Vulcânica, Holográfico, Neon Pulsante.');
    guardOwnerAuthority(t); // promover/rebaixar o Dono não apaga a autoridade guardada
    // Prestígio 7..18 vira autoridade conquistada; a guarda do Dono continua 6.
    t.cargo = n; t.earnedCargo = n; t.progress = 0; // manual: progresso recomeça
    addMail(t, `👑 O Dono ${u.name} definiu seu cargo para ${CARGOS[n]}!`);
    save(); pushMe(t.key); pushRoom(online.get(t.key)?.room);
    return reply(`🎖️ ${t.name} agora é ${CARGOS[n]}.`);
  }
  if (c === 'estrelas') {
    if (!need(R.DEV)) return; const t = target(); const n = parseInt(a[1]);
    if (!t || !n) return reply('Uso: /estrelas <nome> <quantidade>');
    if (Math.abs(n) > 100000) return reply('Valor grande demais.');
    t.stars = Math.max(0, (t.stars || 0) + n);
    const subiu = creditStarProgress(t); // estrela do Dono também vira progresso
    grantRankingPrizeReward(t);
    addMail(t, n > 0 ? `⭐ Você recebeu ${n} estrela(s) do Dono ${u.name}!` : `⭐ ${-n} estrela(s) foram removidas da sua conta.`);
    save(); pushMe(t.key); if (subiu) pushRoom(online.get(t.key)?.room);
    return reply(`⭐ ${t.name} agora tem ${t.stars} estrela(s) e é ${CARGOS[effCargo(t)]}.`);
  }
  if (c === 'banir') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    if (t === u || isOwnerAccount(t)) return reply('Não é possível banir o Dono.');
    const reason = a.slice(1).join(' ').trim().slice(0, 140) || 'Violação das regras';
    t.banned = { reason, by: u.name, at: Date.now() };
    releaseDriving(t.key);
    const to = online.get(t.key);
    if (to?.room) say(to.room, null, `⛔ ${t.name} foi banido por ${u.name}: ${reason}`, true);
    sendTo(t.key, 'staffalert', { msg: `⛔ Sua conta foi banida: ${reason}` });
    if (to) {
      const oldRoom = to.room;
      try { to.res.end(); } catch {}
      online.delete(t.key);
      if (oldRoom) pushRoom(oldRoom);
      pushPlanets();
    }
    saveNow();
    return reply(`⛔ ${t.name} foi banido (${reason}).`);
  }
  if (c === 'desbanir') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    t.banned = null; saveNow();
    return reply(`✅ Banimento de ${t.name} removido.`);
  }
  if (c === 'resetjogos') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    t.best = { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
    save(); pushMe(t.key);
    return reply(`🎮 Recordes de minigames de ${t.name} zerados.`);
  }
  if (c === 'planetasenha') {
    if (!need(R.DEV)) return;
    if (a.length < 2) return reply('Uso: /planetasenha <planeta> <senha|off>');
    const pw = a[a.length - 1];
    const pname = a.slice(0, -1).join(' ');
    const p = db.planets.find((x) => norm(x.n) === norm(pname));
    if (!p) return reply('Planeta não encontrado.');
    p.pass = norm(pw) === 'off' ? null : pw.slice(0, 24);
    save(); pushPlanets();
    return reply(p.pass ? `🔐 Planeta ${p.n} agora exige senha.` : `🔓 Senha removida de ${p.n}.`);
  }
  if (c === 'discordlink') {
    if (!need(R.DEV)) return;
    if (!DISCORD_RE.test(a[0] || '')) return reply('Link inválido. Use algo como https://discord.gg/seucodigo');
    db.discord.url = a[0]; save();
    for (const o of online.values()) send(o.res, 'discord', { url: db.discord.url });
    return reply('Link do Discord atualizado.');
  }
  if (c === 'discordauto') {
    if (!need(R.DEV)) return;
    db.discord.auto = norm(a[0]) !== 'off'; save();
    return reply(`Divulgação automática ${db.discord.auto ? 'ligada (a cada 10 min)' : 'desligada'}.`);
  }
  if (c === 'desbugar') {
    if (!need(R.DEV)) return;
    const who = norm(a[0] || '');
    if (!who) return reply('Uso: /desbugar nome ou /desbugar todos');
    const targets = who === 'todos' ? [...online.keys()] : [...online.keys()].filter((key) => norm(db.users[key]?.name) === who);
    if (!targets.length) return reply('Jogador não encontrado ou ninguém está online.');
    for (const key of targets) {
      const targetOnline = online.get(key);
      if (!targetOnline) continue;
      targetOnline.pos = targetOnline.room ? spawnPos(targetOnline.room, key) : null; targetOnline.typingUntil = 0;
      sendTo(key, 'unbug', { room: targetOnline.room || null });
      if (targetOnline.room) { pushRoom(targetOnline.room); pushTyping(targetOnline.room); }
    }
    return reply(`🛠️ Desbug concluído para ${targets.length} jogador(es).`);
  }
  if (c === 'atualizarapk') {
    if (!need(R.DEV)) return;
    const ver = String(a[0] || '').trim().slice(0, 24);
    const note = a.slice(1).join(' ').slice(0, 100);
    if (!/^[0-9A-Za-z._-]{1,24}$/.test(ver)) return reply('Uso: /atualizarapk 3.1.0 [descrição curta]');
    for (const key of online.keys()) sendTo(key, 'appupdate', { ver, note, ts: Date.now(), global: true });
    return reply(`📲 Aviso da versão ${ver} enviado para ${online.size} jogador(es).`);
  }
  if (c === 'dar') {
    if (!need(R.DEV)) return; const t = find(a[0]); const n = Math.round(parseFloat(String(a[1] || '').replace(',', '.')) * 100) / 100;
    if (!t || !n) return reply(t ? 'Uso: /dar nome UC' : 'Jogador não encontrado. Uso: /dar nome UC');
    if (Math.abs(n) > 100000) return reply('Valor grande demais.');
    t.uc = Math.max(0, Math.round(((t.uc || 0) + n) * 100) / 100);
    let ped = '';
    if (n > 0) { const o = db.orders.find((x) => x.key === t.key && x.status === 'pendente' && x.uc === n); if (o) { o.status = 'pago'; o.paidAt = Date.now(); ped = ` (pedido #${o.id} concluído)`; } }
    if (n > 0) mailUser(t, 'Recarga confirmada — UNIVERSO CHAT', `Olá, ${t.name}! Sua recarga foi confirmada: ${n} UniGema(s) creditadas. Saldo: ${t.uc}.`, 'Obrigado pela recarga!');
    addMail(t, n > 0 ? `💎 Você recebeu ${n} UniGema(s)! Obrigado pela recarga.` : `💎 ${-n} UniGema(s) foram removidas da sua conta.`);
    save(); pushMe(t.key); return reply(`${n} UniGema(s) para ${t.name}. Saldo: ${t.uc}.${ped}`);
  }
  // /codigo <nome> -> só o Dono vê o código de login da conta.
  // /codigo <nome> #<pedido> ou /codigo <nome> <outro jogador> -> também envia ao correio de quem pediu.
  if (c === 'codigo') {
    if (!need(R.DEV)) return;
    if (!a[0]) return reply('Uso: /codigo <nome da conta> [#pedido | nome de quem vai receber]');
    const t = target(); if (!t) return;
    if (!t.code) { t.code = genLoginCode(); saveNow(); }
    const shown = fmtCode(t.code);
    let dest = null, rq = null;
    if (a[1]) {
      if (a[1].startsWith('#')) {
        rq = db.helpReqs.find((x) => x.id === parseInt(a[1].slice(1)));
        if (!rq) return reply(`Pedido ${a[1]} não encontrado. Veja /ajudas.`);
        dest = db.users[rq.fromKey];
      } else dest = find(a[1]);
      if (!dest) return reply('Quem vai receber o código não foi encontrado.');
    }
    if (dest) {
      addMail(dest, `🔑 O código da conta "${t.name}" é: ${shown}\nGuarde bem e entre com ele na tela de login. Não passe para ninguém.`, { important: true });
      if (rq) { rq.status = 'resolvido'; rq.by = u.name; rq.doneAt = Date.now(); }
      save(); pushMe(dest.key);
      return reply(`🔑 Código de ${t.name}: ${shown}\n✅ Guardado em Menu → Configuração de ${dest.name}${rq ? ` (pedido #${rq.id} resolvido)` : ''}.`);
    }
    return reply(`🔑 Código de ${t.name}: ${shown}\n(só você está vendo)`);
  }
  if (c === 'lixeira' || c === 'contasapagadas') {
    if (!need(R.DEV)) return;
    purgeExpiredDeleted();
    const list = deletedListView();
    if (!list.length) return reply('🗑️ Lixeira vazia. Nenhuma conta apagada nos últimos 30 dias.');
    return reply('🗑️ CONTAS APAGADAS (restauráveis por 30 dias):\n' + list.slice(0, 20).map((x) => `  • ${x.name} — apagada ${new Date(x.deletedAt).toLocaleDateString('pt-BR')} · ${x.deletedBy === 'self' ? 'pelo jogador' : 'pelo Dono'} · restam ${x.daysLeft} dia(s)`).join('\n') + '\n\nRestaurar: /restaurar <nome> · Apagar para sempre: /apagardefinitivo <nome>');
  }
  if (c === 'restaurar' || c === 'recuperarconta') {
    if (!need(R.DEV)) return;
    purgeExpiredDeleted();
    const found = findDeletedByName(a[0] || '');
    if (!found) return reply('Conta não encontrada na lixeira. Veja /lixeira.');
    const restored = restoreDeletedAccount(found.key);
    saveNow();
    return reply(`♻️ Conta ${restored.name} restaurada! Tudo voltou (itens, Cosmos, UniGemas, amigos) e o código antigo continua valendo: ${fmtCode(restored.code)}`);
  }
  if (c === 'apagarconta') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    if (t === u || isOwnerAccount(t)) return reply('Não é possível apagar a conta do Dono.');
    moveAccountToTrash(t, 'owner', a.slice(1).join(' ').trim().slice(0, 140) || 'apagada pelo Dono');
    saveNow();
    return reply(`🗑️ Conta ${t.name} apagada (lixeira, 30 dias). Para restaurar: /restaurar ${t.name}`);
  }
  if (c === 'apagardefinitivo') {
    if (!need(R.DEV)) return;
    const found = findDeletedByName(a[0] || '');
    if (!found) return reply('Conta não encontrada na lixeira. Veja /lixeira. Se a conta ainda está ativa, use /apagarconta primeiro.');
    purgeDeletedAccount(found.key);
    saveNow();
    return reply(`🗑️ Conta ${found.rec.name} apagada PARA SEMPRE. Não dá mais para restaurar. Se ela tinha planeta pessoal ainda não comprado, ele continua à venda por 0,50 UniGemas.`);
  }
  if (c === 'gerarcodigo') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    const coins = Math.min(100000, Math.max(0, parseInt(a[1]) || 0)), uc = Math.min(1000, Math.max(0, parseInt(a[2]) || 0)), chests = Math.min(100, Math.max(0, parseInt(a[3]) || 0));
    if (!coins && !uc && !chests) return reply('Uso: /gerarcodigo nome [cosmos] [ug] [baus]');
    let code; do { code = 'GIFT-' + crypto.randomBytes(3).toString('hex').toUpperCase(); } while (db.giftCodes[code] || db.caveRedeemCodes?.[code]);
    db.giftCodes[code] = { key: t.key, coins, uc, chests, used: false, createdAt: Date.now() };
    const parts = [coins && `${coins} Cosmos`, uc && `${uc} UniGema(s)`, chests && `${chests} baú(s)`].filter(Boolean).join(', ');
    addMail(t, `🎁 Você ganhou um presente: ${parts}.\nCódigo: ${code}\nResgate em Menu → Configuração → 🎟️ Resgatar código.`, { important: true, code });
    save(); pushMe(t.key);
    return reply(`Código ${code} enviado para Correio → 🔔 Notificações de ${t.name} (também em Configuração): ${parts}.`);
  }
  if (c === 'gerarvip') {
    if (!need(R.DEV)) return; const t = target(); if (!t) return;
    db.vipCodes ||= {};
    let code; do { code = 'VIP-' + crypto.randomBytes(4).toString('hex').toUpperCase(); } while (db.vipCodes[code] || db.giftCodes?.[code] || db.caveRedeemCodes?.[code]);
    db.vipCodes[code] = { key: t.key, used: false, createdAt: Date.now(), by: u.name };
    addMail(t, `👑 Você ganhou um código VIP INFINITO!\nCódigo: ${code}\nResgate em Menu → Configuração → 🎟️ Resgatar código.\nEsse VIP é permanente: não expira e não é de 3 dias. O código é só seu e só pode ser usado uma vez.`, { important: true, code });
    save(); pushMe(t.key);
    return reply(`👑 Código VIP infinito enviado para Correio → 🔔 Notificações de ${t.name} (também em Configuração).`);
  }
  if (c === 'darmoedas') {
    if (!need(R.DEV)) return; const t = target(); const n = Math.max(-100000, Math.min(100000, parseInt(a[1]) || 0)); if (!t || !n) return reply('Uso: /darmoedas nome valor');
    t.coins = Math.max(0, (t.coins || 0) + n); save(); pushMe(t.key); return reply(`${n} Cosmos para ${t.name} (saldo: ${t.coins}).`);
  }
  if (c === 'pixchave') {
    if (!need(R.DEV)) return; const k2 = (a[0] || '').trim();
    if (!k2 || k2.length > 77) return reply('Uso: /pixchave sua-chave-pix');
    db.pix = { ...(db.pix || {}), key: k2 }; save(); return reply('Chave Pix salva.');
  }
  if (c === 'emailchave') {
    if (!need(R.DEV)) return; const kk = (a[0] || '').trim();
    if (!kk || kk.length < 20 || kk.length > 300) return reply('Uso: /emailchave SUA_CHAVE_API_BREVO (crie em brevo.com → SMTP & API → API Keys)');
    db.mail = { ...(db.mail || {}), brevo: kk }; save(); return reply('Chave da Brevo salva. Agora use /emailde seu@email.com (o remetente verificado na Brevo) e depois /emailteste.');
  }
  if (c === 'emailde') {
    if (!need(R.DEV)) return; const em = (a[0] || '').trim().toLowerCase();
    if (!EMAIL_RE.test(em)) return reply('Uso: /emailde remetente@email.com [Nome]');
    db.mail = { ...(db.mail || {}), from: em, ...(a[1] ? { name: a.slice(1).join(' ').slice(0, 40) } : {}) }; save(); return reply(`Remetente: ${em}. Use /emailteste para testar.`);
  }
  if (c === 'emailteste') {
    if (!need(R.DEV)) return; const to = (a[0] || u.email || '').trim().toLowerCase();
    if (!mailConfigured()) return reply('Faltam chave e remetente. Use /emailchave e /emailde.');
    if (!EMAIL_RE.test(to)) return reply('Uso: /emailteste seu@email.com');
    reply('Enviando teste...');
    sendMail(to, 'Teste — UNIVERSO CHAT', 'Teste de e-mail', '<p>Funcionou! O envio de e-mail do UNIVERSO CHAT está ativo.</p>').then(() => reply(`✅ E-mail de teste enviado para ${to}.`), (e) => reply('❌ Falhou: ' + e.message));
    return;
  }
  if (c === 'pixnome') {
    if (!need(R.DEV)) return; const nm = asc(a.join(' '), 25); if (!nm) return reply('Uso: /pixnome Seu Nome');
    db.pix = { ...(db.pix || {}), name: nm }; save(); return reply(`Nome do recebedor: ${nm}.`);
  }
  if (c === 'pedidos') {
    if (!need(R.DEV)) return;
    const l = db.orders.filter((x) => x.status === 'pendente');
    return reply(l.length ? 'Recargas pendentes:\n' + l.map((x) => `#${x.id} ${x.user} — ${money(x.price ?? priceOf(x.uc))} → ${ugFmt(x.uc)} UC  /dar ${x.user} ${String(x.uc)}`).join('\n') : 'Nenhuma recarga pendente.');
  }
  if (c === 'recusar') {
    if (!need(R.DEV)) return; const o = db.orders.find((x) => x.id === parseInt(a[0]) && x.status === 'pendente');
    if (!o) return reply('Pedido não encontrado.');
    o.status = 'recusado'; save(); const t = db.users[o.key]; if (t) { addMail(t, `💎 Seu pedido de recarga #${o.id} foi recusado.`, { important: true }); pushMe(t.key); }
    return reply(`Pedido #${o.id} recusado.`);
  }
  if (c === 'criarplaneta' || c === 'prisoes' || c === 'novatos') {
    if (!need(R.DEV)) return;
    const add = (n, t) => { if (!db.planets.some((p) => norm(p.n) === norm(n))) db.planets.push({ n, t }); };
    if (c === 'prisoes') for (let i = 1; i <= 10; i++) add(`Prisão ${i}`, 'prison');
    else if (c === 'novatos') for (let i = 1; i <= 4; i++) add(`Novato ${i}`, 'chat');
    else {
      const t = TYPES.includes(norm(a[a.length - 1])) && a.length > 1 ? norm(a.pop()) : 'chat';
      const n = a.join(' ').slice(0, 24); if (!n) return reply('Uso: /criarplaneta nome [tipo]'); add(n, t);
    }
    save(); pushPlanets(); return reply('Planetas atualizados.');
  }
  if (c === 'apagarplaneta') {
    if (!need(R.DEV)) return; const n = a.join(' ');
    const i = db.planets.findIndex((p) => norm(p.n) === norm(n)); if (i < 0 || db.planets.length <= 2) return reply('Planeta não encontrado.');
    const gone = db.planets.splice(i, 1)[0].n; const fb = db.planets[0].n;
    for (const [key, o] of online) if (o.room === gone) moveTo(key, fb);
    save(); pushPlanets(); return reply(`Planeta ${gone} apagado.`);
  }
  reply('Comando desconhecido. Use /ajuda, /mod ou /comandosdono.');
}

// ---------- criação e login ----------
function create(d) {
  const name = String(d.name || '').trim();
  if (!/^[A-Za-z0-9_À-ÿ]{3,16}$/.test(name)) return { error: 'Nome: 3 a 16 letras, números ou _ (sem espaços).' };
  const pass = String(d.pass || '');
  const isOwnerCreate = norm(name) === norm(DEV_NAME) && isValidOwnerPass(pass);
  if (/admin/i.test(name) || (norm(name) === norm(DEV_NAME) && !isOwnerCreate)) return { error: 'Esse nome não está disponível.' };
  if (Object.values(db.users).some((x) => norm(x.name) === norm(name))) return { error: 'Esse nome já está em uso.' };
  purgeExpiredDeleted();
  if (findDeletedByName(name)) return { error: 'Esse nome está apagado e em recuperação (30 dias). Peça ao Dono para restaurar a conta.' };
  const requestedChar = COSMETICS.char[d.char];
  const char = requestedChar && requestedChar.price === 0 ? String(d.char) : (d.g === 'f' ? 'estrela' : 'piloto');
  const g = COSMETICS.char[char]?.g || (d.g === 'f' ? 'f' : 'm');
  const key = crypto.randomUUID();
  db.users[key] = {
    key,
    name: isOwnerCreate ? DEV_NAME : name,
    g,
    char,
    passHash: isOwnerCreate && pass ? hashPass(pass) : null,
    code: genLoginCode(),
    photo: null,
    gallery: [],
    photoV: 0,
    cargo: isOwnerCreate ? R.DEV : 0,
    isOwner: isOwnerCreate,
    savedCargo: isOwnerCreate ? R.DEV : 0,
    earnedCargo: 0,
    savedVip: isOwnerCreate,
    vip: isOwnerCreate,
    coins: 50,
    uc: 0,
    stars: 0,
    progress: 0,
    progressStars: 0,
    ranking1000Reward: false,
    colec: {}, colecDone: [], colecTradeCount: 0, colecInfoOn: false, infoFavorites: [],
    chests: 1,
    inv: {},
    tools: [],
    items: [],
    balls: ['verde', 'vermelha'],
    armas: ['pistola'],
    varas: ['vara_bambu'],
    unlockedChars: ['piloto', 'estrela'],
    outfit: null,
    traje: null,
    penteado: null,
    acc: null,
    pet: null,
    bio: '',
    nameColor: null,
    best: { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } },
    friends: [],
    friendReqs: [],
    mailMuted: [],
    mailBlocked: [],
    guildId: null,
    guildInvites: [],
    redeemed: [],
    prison: null,
    banned: null,
    mutedUntil: 0,
    createdAt: Date.now(),
    savedAt: Date.now(),
    mail: [],
  };
  saveNow();
  return { ok: true, key, code: fmtCode(db.users[key].code) };
}

// Proteção contra chute de código/senha: errou muitas vezes do mesmo lugar,
// espera. O bloqueio é por IP (e nome+IP na senha) — nunca trava a conta em si,
// então o dono continua entrando do aparelho dele mesmo se atacarem a conta.
const loginFails = new Map(); // id -> { n, until }
const loginBlocked = (id) => { const f = loginFails.get(id); return !!(f && f.until > Date.now()); };
const loginFail = (id, max) => {
  const now = Date.now(), f = loginFails.get(id);
  const n = (f && f.until > now - 10 * 60000 ? f.n : 0) + 1;
  loginFails.set(id, { n, until: n >= max ? now + 15 * 60000 : now });
  if (loginFails.size > 5000) for (const [k2, v] of loginFails) if (v.until < now) loginFails.delete(k2);
};
function login(d, ip = '') {
  const ipId = 'ip:' + (ip || '?');
  if (loginBlocked(ipId)) return { error: 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.' };
  const code = String(d.code || '').trim();
  if (code) {
    const u = userByCode(code);
    if (!u) { loginFail(ipId, 10); return { error: 'Código da conta não encontrado. Confira as letras e números.' }; }
    if (u.banned) return { error: `⛔ Conta banida: ${u.banned.reason || 'violação das regras'}.` };
    loginFails.delete(ipId);
    return { ok: true, key: u.key };
  }
  // Contas antigas que ainda têm senha continuam entrando por nome + senha.
  const name = String(d.name || '').trim();
  const pass = String(d.pass || '');
  if (!name || !pass) return { error: 'Digite o código da sua conta.' };
  const nameId = 'nome:' + norm(name) + '|' + (ip || '?');
  if (loginBlocked(nameId)) return { error: 'Muitas tentativas erradas para essa conta. Espere 15 minutos e tente de novo.' };
  const u = Object.values(db.users).find((x) => norm(x.name) === norm(name));
  if (!u || !u.passHash || !verifyPass(pass, u.passHash)) { loginFail(ipId, 10); loginFail(nameId, 8); return { error: 'Nome ou senha incorretos.' }; }
  if (u.banned) return { error: `⛔ Conta banida: ${u.banned.reason || 'violação das regras'}.` };
  loginFails.delete(ipId); loginFails.delete(nameId);
  if (passNeedsUpgrade(u.passHash)) { u.passHash = hashPass(pass); save(); } // migra o hash antigo
  return { ok: true, key: u.key };
}

// ---------- fotos do perfil (ficam dentro da própria conta, então vão junto com o backup) ----------
const MAX_GALLERY = 4;
const MAX_POSTS = 60; // o feed guarda as 60 postagens mais recentes (foto até ~105 KB cada)
const PHOTO_MAX_B64 = 140000;
function checkPhoto(d) {
  const data = String(d.data || '');
  if (!/^image\/jpeg$/i.test(String(d.mime || '')) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > PHOTO_MAX_B64 || data.length < 200) return null;
  const head = Buffer.from(data.slice(0, 8), 'base64');
  if (!(head[0] === 0xff && head[1] === 0xd8)) return null; // precisa ser JPEG de verdade
  return data;
}

// ---------- correio com voz & fotos de verificação ----------
const VDIR = path.join(path.dirname(FILE), 'voices');
const PDIR = path.join(path.dirname(FILE), 'verifyphotos');
const VOICE_EXT = { webm: 'webm', mp4: 'm4a', ogg: 'ogg', mpeg: 'mp3', aac: 'aac', 'x-m4a': 'm4a' };
const VOICE_MIME = /^audio\/(webm|mp4|ogg|mpeg|aac|x-m4a)(;.*)?$/i;
const MDIR = path.join(path.dirname(FILE), 'mailphotos');   // fotos do correio (privado: só remetente e destinatário veem)
const PHOTO_MIME = /^image\/(jpeg|png|webp)$/i;
const PHOTO_EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const MAX_VOICE_MAIL = 5;
const lastMail = new Map();
const rmVoice = (v) => { if (v?.file) fs.unlink(path.join(VDIR, v.file), () => {}); };
function trimMail(u) {
  if (u.mail.length > 150) {
    const protegida = (m) => !m.from && !m.mine && /código|VIP-|presente|vendeu|equipe|Dono/i.test(m.txt || '');
    let excesso = u.mail.length - 150;
    u.mail = u.mail.filter((m) => {
      if (excesso > 0 && !protegida(m)) { excesso--; rmVoice(m.voice); return false; }
      return true;
    });
    if (u.mail.length > 200) { const cut = u.mail.slice(0, u.mail.length - 200); for (const m of cut) rmVoice(m.voice); u.mail = u.mail.slice(-200); }
  }
  const vs = u.mail.filter((m) => m.voice);
  for (const m of vs.slice(0, Math.max(0, vs.length - MAX_VOICE_MAIL))) { rmVoice(m.voice); m.voice = null; m.txt = (m.txt ? m.txt + ' ' : '') + '(áudio expirado)'; }
}

const lastChat = new Map();
const lastGuildChat = new Map();
const lastFeedback = new Map();
// Ações de jogo que dão progresso de autoridade (ao jogar, não só com estrelas).
const PLAY_ACTIONS = new Set(['bowl', 'zshoot', 'fire', 'fishcatch', 'escape', 'soccerKick', 'caveAction', 'ratoHit']);
const lastPlayPoint = new Map();
function handle(d, ip = '') {
  const res = handleAction(d, ip);
  // Quem já tinha 100+ ⭐ (1.000 pontos) recebe na próxima ação/login.
  const rewardKey = d.key || res?.key;
  const rewardUser = rewardKey ? db.users[rewardKey] : null;
  if (res && !res.error && rewardUser) {
    // Estrela suficiente sobe de autoridade na hora (retroativo no login/ação).
    const subiu = creditStarProgress(rewardUser);
    const premio = grantRankingPrizeReward(rewardUser);
    if (subiu || premio) {
      save();
      if (online.has(rewardKey)) { pushMe(rewardKey); if (subiu) pushRoom(online.get(rewardKey)?.room); }
    }
  }
  const u = db.users[d.key];
  if (PLAY_ACTIONS.has(d.type) && u && res && !res.error) {
    const now = Date.now();
    if (now - (lastPlayPoint.get(d.key) || 0) >= PLAY_POINT_GAP_MS) {
      lastPlayPoint.set(d.key, now);
      const subiu = addProgress(u, PLAY_POINTS);
      save(); pushMe(d.key);
      if (subiu) pushRoom(online.get(d.key)?.room);
    }
  }
  return res;
}
function handleAction(d, ip = '') {
  if (d.type === 'create') return create(d);
  if (d.type === 'login') return login(d, ip);
  const k = d.key, u = db.users[k];
  if (!u) return { error: '🔐 Por segurança, entre de novo com seu código da conta ou nome+senha. Nada da sua conta foi apagado.', reset: true };
  if (u.banned) return { error: 'Conta banida.', reset: true };
  if (d.type === 'ping') return { ok: true };
  const o = online.get(k); if (!o) return { error: 'Sem conexão. Reconectando…' };
  const gameRoomOk = (t) => { const p = db.planets.find((x) => x.n === o.room); return !u.prison && p?.t === t; };
  const muted = () => (u.mutedUntil || 0) > Date.now();
  u.lastSeen = Date.now();

  switch (d.type) {
    case 'unbug': {
      o.pos = o.room ? spawnPos(o.room, k) : null; o.typingUntil = 0;
      sendTo(k, 'unbug', { room: o.room || null });
      if (o.room) { pushRoom(o.room); pushTyping(o.room); }
      return { ok: true };
    }
    case 'restartserver': {
      if (permCargo(u.cargo) < R.DEV) return { error: 'Apenas o Dono pode reiniciar o servidor.' };
      for (const key of online.keys()) sendTo(key, 'staffalert', { msg: `🔄 O Dono ${u.name} solicitou reinício do servidor. Desconecte e aguarde a volta.` });
      (async () => {
        try { await flushAll(); }
        catch (e) { console.error('Falha ao concluir salvamento antes do reinício:', e.message); }
        try { server.close(() => process.exit(0)); server.closeAllConnections?.(); }
        catch { process.exit(0); }
      })();
      return { ok: true };
    }
    case 'updateapk': {
      sendTo(k, 'appupdate', { ver: 'atual', note: 'Recarregando o aplicativo', ts: Date.now(), global: false });
      return { ok: true };
    }
    case 'setpass': {
      const p = String(d.pass || '');
      if (p.length < 4) return { error: 'A senha precisa ter pelo menos 4 caracteres.' };
      u.passHash = hashPass(p);
      u.savedAt = Date.now();
      saveNow();
      pushMe(k);
      return { ok: true };
    }
    case 'saveaccount': {
      u.savedAt = Date.now();
      saveNow();
      pushMe(k);
      return { ok: true };
    }
    case 'deleteaccount': {
      // Apagar a própria conta: exige confirmação + código da conta (ou senha antiga).
      // A conta do Dono não pode ser apagada por aqui.
      if (isOwnerAccount(u)) return { error: 'A conta do Dono não pode ser apagada por aqui.' };
      if (d.confirm !== true && d.confirm !== 'true') return { error: 'Confirme a exclusão.' };
      if (!rateOk('delacc:' + k, 3, 3600000)) return { error: 'Muitas tentativas. Tente de novo mais tarde.' };
      const codeOk = d.code && u.code && normCode(d.code) === u.code;
      const passOk = d.pass && u.passHash && verifyPass(d.pass, u.passHash);
      if (!codeOk && !passOk) return { error: 'Código da conta ou senha incorretos. A exclusão foi cancelada.' };
      const name = u.name;
      moveAccountToTrash(u, 'self', 'apagada pelo próprio jogador');
      saveNow();
      console.log(`[conta] ${name} apagou a própria conta (lixeira, 30 dias)`);
      return { ok: true, name };
    }
    case 'deletedlist': {
      if (permCargo(u.cargo) < R.DEV) return { error: 'Somente o Dono pode ver a lixeira.' };
      purgeExpiredDeleted();
      return { ok: true, list: deletedListView() };
    }
    case 'restoreaccount': {
      if (permCargo(u.cargo) < R.DEV) return { error: 'Somente o Dono pode restaurar contas.' };
      purgeExpiredDeleted();
      const found = findDeletedByName(d.name || '');
      if (!found) return { error: 'Conta não encontrada na lixeira (já restaurada ou apagada para sempre).' };
      const restored = restoreDeletedAccount(found.key);
      saveNow();
      console.log(`[conta] Dono restaurou a conta ${restored.name}`);
      return { ok: true, name: restored.name, code: fmtCode(restored.code) };
    }
    case 'purgeaccount': {
      // Apagar PARA SEMPRE uma conta da lixeira (sem volta).
      if (permCargo(u.cargo) < R.DEV) return { error: 'Somente o Dono pode apagar contas para sempre.' };
      const found = findDeletedByName(d.name || '');
      if (!found) return { error: 'Conta não encontrada na lixeira.' };
      purgeDeletedAccount(found.key);
      saveNow();
      console.log(`[conta] Dono apagou para sempre a conta ${found.rec.name}`);
      return { ok: true, name: found.rec.name };
    }
    case 'ownerdelete': {
      // Dono apaga a conta de um jogador: vai para a lixeira (restaurável por 30 dias).
      if (permCargo(u.cargo) < R.DEV) return { error: 'Somente o Dono pode apagar contas.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name || ''));
      if (!t) return { error: 'Conta não encontrada (veja a lixeira se ela já foi apagada).' };
      if (t === u || isOwnerAccount(t)) return { error: 'Não é possível apagar a conta do Dono.' };
      moveAccountToTrash(t, 'owner', 'apagada pelo Dono');
      saveNow();
      console.log(`[conta] Dono apagou a conta ${t.name} (lixeira, 30 dias)`);
      return { ok: true, name: t.name };
    }
    case 'recovercode': {
      // Dono recupera conta perdida: mostra o código de login (só o Dono vê).
      if (permCargo(u.cargo) < R.DEV) return { error: 'Somente o Dono pode recuperar contas.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name || ''));
      if (!t) {
        const found = findDeletedByName(d.name || '');
        if (found) return { error: `Essa conta está apagada. Restaure primeiro na lixeira (Central do Dono ou /restaurar ${found.rec.name}).` };
        return { error: 'Conta não encontrada.' };
      }
      if (!t.code) { t.code = genLoginCode(); saveNow(); }
      return { ok: true, name: t.name, code: fmtCode(t.code) };
    }
    case 'ghoston': {
      if ((u.cargo || 0) < 1) return { error: 'O modo invisível é só para autoridades.' };
      const plan = GHOST_PLANS[Number(d.hours)];
      if (!plan) return { error: 'Plano inválido.' };
      const free = permCargo(u.cargo) >= R.DEV;
      const teto = Date.now() + GHOST_MAX_MS;
      if (Math.max(Date.now(), u.ghostUntil || 0) >= teto) return { error: 'Você já está no tempo máximo de invisível (48h).' };
      if (!free) {
        if (Math.round((u.uc || 0) * 100) < Math.round(plan.price * 100)) return { error: `UniGemas insuficientes (R$ ${plan.price.toFixed(2).replace('.', ',')}). Recarregue em Menu → Configuração → Sistema de recarga.` };
        u.uc = Math.round(((u.uc || 0) - plan.price) * 100) / 100;
      }
      const base = Math.max(Date.now(), u.ghostUntil || 0);
      u.ghostUntil = Math.min(base + plan.hours * 3600 * 1000, Date.now() + GHOST_MAX_MS);
      saveNow(); pushMe(k); pushRoom(o.room); pushPlanets();
      return { ok: true, until: u.ghostUntil };
    }
    case 'ghostoff': {
      if (!ghostOn(u)) return { error: 'Você não está invisível.' };
      u.ghostUntil = 0; save(); pushMe(k); pushRoom(o.room);
      return { ok: true };
    }
    case 'photoset': {
      const data = checkPhoto(d);
      if (!data) return { error: 'Foto inválida. Escolha outra imagem.' };
      if (!rateOk('photo:' + k, 8, 60000)) return { error: 'Muitas fotos seguidas. Espere um pouco.' };
      if (d.slot === 'avatar') u.photo = data;
      else {
        u.gallery ||= [];
        if (u.gallery.length >= MAX_GALLERY) return { error: `Você pode ter até ${MAX_GALLERY} fotos na galeria. Apague uma antes.` };
        u.gallery.push(data);
      }
      u.photoV = Date.now(); save(); pushMe(k);
      return { ok: true };
    }
    case 'photodel': {
      let t = u;
      if (d.name && norm(d.name) !== norm(u.name)) {
        if (permCargo(u.cargo) < R.MOD) return { error: 'Sem permissão.' };
        t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
        if (!t || t.cargo >= u.cargo) return { error: 'Sem permissão.' };
      }
      if (d.slot === 'all') { t.photo = null; t.gallery = []; }
      else if (d.slot === 'avatar') t.photo = null;
      else { t.gallery ||= []; const i = Number(d.idx); if (Number.isInteger(i) && i >= 0 && i < t.gallery.length) t.gallery.splice(i, 1); }
      t.photoV = Date.now(); save(); pushMe(t.key);
      return { ok: true };
    }
    case 'updateprofile': {
      u.bio = String(d.bio || '').trim().slice(0, 160);
      u.nameColor = /^#[0-9a-fA-F]{6}$/.test(String(d.nameColor || '')) ? String(d.nameColor) : null;
      save();
      pushMe(k);
      pushRoom(o.room);
      return { ok: true };
    }
    case 'colecioninfo': {
      // Interruptor "Ativar na Info" da tela da coleção: ligado, o cartão da
      // coleção aparece na informação/perfil do jogador para todo mundo ver.
      u.colecInfoOn = !u.colecInfoOn;
      save();
      pushMe(k);
      return { ok: true, colecInfoOn: !!u.colecInfoOn };
    }
    case 'infofavorites': {
      // Seleção de itens favoritos da Info: valida a lista inteira antes de
      // salvar. Se um item não for da pessoa, nada muda.
      if (!Array.isArray(d.items)) return { error: 'Seleção inválida.' };
      if (d.items.length > INFO_FAV_MAX) return { error: `Você pode selecionar até ${INFO_FAV_MAX} itens (${INFO_FAV_PAGES} páginas de ${INFO_FAV_PER_PAGE}).` };
      const refs = [...new Set(d.items.map((x) => String(x || '')))];
      const resolved = refs.map((ref) => resolveSelectableItem(u, ref));
      if (resolved.some((x) => !x)) return { error: 'Um dos itens selecionados não está na sua mochila. Nada foi salvo.' };
      u.infoFavorites = refs;
      // Selecionar favoritos é pedir para mostrar na Info: liga o interruptor.
      if (refs.length) u.colecInfoOn = true;
      save();
      pushMe(k);
      return { ok: true, infoFavorites: refs, favoritePages: infoFavoritePages(u), colecInfoOn: !!u.colecInfoOn };
    }
    case 'toggleauth': {
      u.showAuth = u.showAuth === false ? true : false;
      save();
      pushMe(k);
      pushRoom(o.room);
      return { ok: true, showAuth: u.showAuth !== false };
    }
    case 'planetowneract': {
      const planet = db.planets.find((p) => p.n === o.room);
      if (!planet) return { error: 'Você não está em um planeta.' };
      const isOwner = planet.owner === k;
      const isSup = (planet.supervisors || []).includes(k);
      if (!isOwner && !isSup) return { error: 'Apenas o dono ou um supervisor deste planeta pode usar esses controles.' };
      const action = String(d.action || '');
      if (!['star', 'unstar', 'sup', 'unsup', 'jail', 'kick', 'release', 'jailed'].includes(action)) return { error: 'Ação inválida.' };
      if (['star', 'unstar', 'sup', 'unsup'].includes(action) && !isOwner) return { error: 'Só o dono do planeta pode fazer isso.' };
      if (action === 'jailed') {
        const list = Object.values(db.users).filter((x) => x.prison && x.prison.planet === planet.n).map((x) => x.name);
        return { ok: true, list };
      }
      const target = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
      if (!target) return { error: 'Jogador não encontrado.' };
      const targetKey = target.key, targetOnline = online.get(targetKey);
      if (targetKey === k) return { error: 'Você não pode aplicar essa ação em si mesmo.' };
      if (action === 'release') {
        if (!target.prison || target.prison.planet !== planet.n) return { error: 'Esse jogador não foi preso por este planeta.' };
        target.prison = null;
        const destination = db.planets.some((p) => p.n === target.prisonReturnRoom) ? target.prisonReturnRoom : (db.planets.find((p) => p.t === 'chat') || db.planets[0]).n;
        target.prisonReturnRoom = null;
        if (targetOnline) { const oldRoom = targetOnline.room; targetOnline.room = destination; targetOnline.pos = spawnPos(destination, targetKey); pushRoom(oldRoom); pushRoom(destination); send(targetOnline.res, 'moved', { room: destination }); }
        save(); pushPlanets(); pushMe(targetKey);
        return { ok: true, msg: `${target.name} foi solto e voltou para ${destination}.` };
      }
      if (!targetOnline || targetOnline.room !== planet.n) return { error: 'O jogador precisa estar online neste planeta.' };
      if (planet.owner === targetKey) return { error: 'Não dá para aplicar isso no dono do planeta.' };
      const tIsSup = (planet.supervisors || []).includes(targetKey);
      if (action === 'star') {
        const hoje = new Date().toISOString().slice(0, 10);
        planet.starDay ||= {};
        if (planet.starDay[targetKey] === hoje) return { error: 'Você já deu uma estrela para esse jogador hoje neste planeta. Amanhã pode de novo.' };
        planet.starDay[targetKey] = hoje;
        target.stars = Math.min(999999, (Number(target.stars) || 0) + 1);
        creditStarProgress(target);
        grantRankingPrizeReward(target);
        save(); pushMe(targetKey); pushRoom(planet.n);
        return { ok: true, msg: `⭐ Uma estrela foi adicionada para ${target.name}.` };
      }
      if (action === 'unstar') {
        const hoje = new Date().toISOString().slice(0, 10);
        if (planet.starDay?.[targetKey] !== hoje) return { error: 'Só dá para retirar a estrela que você deu hoje neste planeta.' };
        delete planet.starDay[targetKey];
        target.stars = Math.max(0, (Number(target.stars) || 0) - 1);
        save(); pushMe(targetKey); pushRoom(planet.n);
        return { ok: true, msg: `⭐ Uma estrela foi retirada de ${target.name}.` };
      }
      if (action === 'sup') {
        planet.supervisors ||= [];
        if (tIsSup) return { error: 'Esse jogador já é supervisor.' };
        if (planet.supervisors.length >= 5) return { error: 'Máximo de 5 supervisores por planeta.' };
        planet.supervisors.push(targetKey);
        addMail(target, `🌟 ${u.name} nomeou você supervisor do planeta ${planet.n}. Você pode expulsar e prender jogadores lá.`);
        say(planet.n, null, `🌟 ${target.name} agora é supervisor do planeta.`, true);
        save(); pushMe(targetKey); pushRoom(planet.n); pushPlanets();
        return { ok: true, msg: `🌟 ${target.name} agora é supervisor e ganhou uma estrela sobre a cabeça.` };
      }
      if (action === 'unsup') {
        if (!tIsSup) return { error: 'Esse jogador não é supervisor.' };
        planet.supervisors = planet.supervisors.filter((x) => x !== targetKey);
        save(); pushRoom(planet.n); pushPlanets();
        return { ok: true, msg: `${target.name} deixou de ser supervisor.` };
      }
      // expulsar / prender: supervisores não atingem outros supervisores nem a equipe do jogo
      if ((target.cargo || 0) >= R.MOD) return { error: 'Não é possível fazer isso com a equipe do jogo.' };
      if (tIsSup && !isOwner) return { error: 'Supervisores não podem agir sobre outros supervisores.' };
      if (target.prison) return { error: 'Esse jogador já está preso.' };
      if (action === 'kick') {
        const dest = db.planets.find((p) => p.t === 'chat' && p.n !== planet.n && /^novato\b/i.test(p.n)) || db.planets.find((p) => p.t === 'chat' && p.n !== planet.n);
        if (!dest) return { error: 'Não há outro planeta para enviar.' };
        planet.kicks ||= {}; const km = d.minutes === undefined ? 5 : Math.round(Number(d.minutes)); planet.kicks[targetKey] = Date.now() + Math.max(1, Math.min(MAX_PUNISH_MIN, Number.isFinite(km) ? km : 5)) * 60000;
        say(planet.n, null, `🚪 ${target.name} foi expulso do planeta por ${u.name}.`, true);
        addMail(target, `🚪 Você foi expulso do planeta ${planet.n} por ${u.name}. Não dá para voltar por ${Math.max(1, Math.min(MAX_PUNISH_MIN, Number.isFinite(km) ? km : 5))} minuto(s).`);
        save(); pushMe(targetKey); moveTo(targetKey, dest.n);
        return { ok: true, msg: `${target.name} foi expulso do planeta.` };
      }
      if (action === 'jail') {
        const pm = d.minutes === undefined ? 30 : Math.round(Number(d.minutes));
        const mins = Number.isFinite(pm) ? Math.max(0, Math.min(MAX_PUNISH_MIN, pm)) : 30;
        target.prisonReturnRoom = targetOnline.room;
        target.prison = { by: u.name, byCargo: permCargo(u.cargo), reason: `${isOwner ? 'Dono' : 'Supervisor'} do planeta ${planet.n}`, ts: Date.now(), planet: planet.n, until: mins > 0 ? Date.now() + mins * 60000 : null };
        const oldRoom = targetOnline.room;
        const prisao = db.planets.find((p) => p.t === 'prison');
        targetOnline.room = prisao ? prisao.n : oldRoom; targetOnline.pos = spawnPos(targetOnline.room, targetKey);
        if (prisao) send(targetOnline.res, 'moved', { room: prisao.n });
        const how = mins > 0 ? `por ${fmtDur(mins)}` : 'até ser solto';
        say(oldRoom, null, `🔒 ${target.name} foi preso ${how} por ${u.name}.`, true);
        save(); pushRoom(oldRoom); pushRoom(targetOnline.room); pushPlanets(); pushMe(targetKey);
        return { ok: true, msg: `${target.name} foi enviado à prisão ${how}.` };
      }
      return { error: 'Ação inválida.' };
    }
    case 'join': {
      const p = db.planets.find((x) => x.n === d.room); if (!p) return { error: 'Planeta não existe.' };
      if (u.prison && p.t !== 'prison') return { error: 'Você está preso. Só pode ficar na Prisão.' };
      if (p.t === 'prison' && !u.prison && u.cargo < R.MOD) return { error: 'Só prisioneiros e moderadores entram na Prisão.' };
      if (p.t === 'vip' && !u.vip && permCargo(u.cargo) < R.DEV) return { error: 'Planeta exclusivo para VIP.' };
      if (/^novato\b/i.test(p.n) && isNovatoBlocked(u)) {
        return { error: `Plugin Novatos: ${CARGOS[u.cargo]} não pode entrar nos planetas Novato.` };
      }
      if (p.kicks && (p.kicks[k] || 0) > Date.now() && u.cargo < R.MOD) return { error: `Você foi expulso deste planeta. Tente de novo em ${Math.ceil((p.kicks[k] - Date.now()) / 60000)} min.` };
      if (p.pass && d.pass !== p.pass && permCargo(u.cargo) < R.DEV) {
        return { error: d.pass ? 'Senha incorreta.' : 'Digite a senha do planeta.', needPass: true };
      }
      if (o.room !== p.n && u.cargo < R.MOD && roomCount(p.n) >= PLANET_CAP) return { error: `Planeta lotado (${PLANET_CAP}/${PLANET_CAP}). Tente outro planeta.` };
      if (o.room !== p.n && db.users[k]?.driving) { releaseDriving(k); pushDecor(o.room); }
      const old = o.room, wasTyping = (o.typingUntil || 0) > 0;
      if (!u.guiaVisto) { u.guiaVisto = true; save(); guiaEnviar(p.n); }
      if (old !== p.n) { o.typingUntil = 0; o.action = null; o.pos = spawnPos(p.n, k); }
      else if (!o.pos) o.pos = spawnPos(p.n, k);
      o.room = p.n; pushRoom(old); pushRoom(p.n); pushPlanets();
      if (wasTyping && old && old !== p.n) pushTyping(old);
      return { ok: true, planet: { n: p.n, t: p.t, decor: decorView(p.decor || [], k) }, game: gameState(o, u, p.t), members: members(p.n, u), typing: typingUsers(p.n, u) };
    }
    case 'typing': {
      if (!o.room) return { ok: true };
      const on = d.on !== false, was = (o.typingUntil || 0) > Date.now();
      o.typingUntil = on ? Date.now() + 3500 : 0;
      if (on || was) pushTyping(o.room);
      return { ok: true };
    }
    case 'planetfav': {
      const name = String(d.room || '');
      if (!db.planets.some((x) => x.n === name)) return { error: 'Planeta não existe.' };
      u.favPlanets ||= [];
      const i = u.favPlanets.indexOf(name);
      if (i >= 0) u.favPlanets.splice(i, 1);
      else {
        if (u.favPlanets.length >= FAV_MAX) return { error: `Você pode ter até ${FAV_MAX} favoritos.` };
        u.favPlanets.push(name);
      }
      save(); pushMe(k);
      return { ok: true, fav: i < 0 };
    }
    case 'decorbuy': {
      const kind = String(d.kind || ''), spec = DECOR[kind];
      if (!spec) return { error: 'Item indisponível.' };
      if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
      u.coins -= spec.price;
      u.decorInv ||= {}; u.decorInv[kind] = (u.decorInv[kind] || 0) + 1;
      save(); pushMe(k);
      return { ok: true, name: spec.name };
    }
    case 'decorplace': {
      const kind = String(d.kind || ''), spec = DECOR[kind];
      if (!spec) return { error: 'Item inválido.' };
      if (!o.room) return { error: 'Entre em um planeta primeiro.' };
      const p = db.planets.find((x) => x.n === o.room);
      if (!p || p.t === 'prison') return { error: 'Não dá para decorar este planeta.' };
      if (!u.decorInv || !(u.decorInv[kind] > 0)) return { error: 'Você não tem esse item. Compre na Loja.' };
      p.decor ||= [];
      if (p.decor.length >= DECOR_MAX) return { error: `Limite de ${DECOR_MAX} itens neste planeta.` };
      if (spec.drive && p.decor.filter((x) => x.kind === 'carro').length >= DECOR_CARS_MAX) return { error: `Limite de ${DECOR_CARS_MAX} carros neste planeta.` };
      let x = Number(d.x) || 0, z = Number(d.z) || 0;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return { error: 'Posição inválida.' };
      const r = Math.hypot(x, z), maxR = 3.2;
      if (r > maxR) { x = (x / r) * maxR; z = (z / r) * maxR; }
      p.decor.push({ id: crypto.randomUUID().slice(0, 8), kind, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, ry: 0, by: k, byName: u.name, driver: null });
      u.decorInv[kind]--;
      save(); pushMe(k); pushDecor(o.room);
      return { ok: true, name: spec.name };
    }
    case 'decorremove': {
      const p = db.planets.find((x) => x.n === o.room);
      const it = (p?.decor || []).find((x) => x.id === String(d.id || ''));
      if (!it) return { error: 'Item não encontrado.' };
      if (!(it.by === k || p.owner === k || permCargo(u.cargo) >= R.MOD)) return { error: 'Só quem colocou, o dono do planeta ou a moderação pode remover.' };
      if (it.driver) { const dr = db.users[it.driver]; if (dr && dr.driving === it.id) dr.driving = null; }
      p.decor = p.decor.filter((x) => x !== it);
      const ow = db.users[it.by] || u;
      ow.decorInv ||= {}; ow.decorInv[it.kind] = (ow.decorInv[it.kind] || 0) + 1; pushMe(ow.key);
      save(); pushDecor(o.room);
      return { ok: true };
    }
    case 'decordrive': {
      const p = db.planets.find((x) => x.n === o.room);
      const it = (p?.decor || []).find((x) => x.id === String(d.id || ''));
      if (!it || it.kind !== 'carro') return { error: 'Carro não encontrado.' };
      if (it.driver && it.driver !== k) return { error: 'Este carro já está sendo dirigido.' };
      const wasMine = it.driver === k;
      releaseDriving(k);
      if (!wasMine) { it.driver = k; u.driving = it.id; }
      save(); pushMe(k); pushDecor(o.room);
      return { ok: true, driving: !!u.driving };
    }
    case 'move': {
      if (!o.room) return { ok: true };
      if (Date.now() - (o.mt || 0) < 45) return { ok: true };
      o.mt = Date.now();
      let x = Number(d.x) || 0, z = Number(d.z) || 0, ry = Number(d.ry) || 0;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return { ok: true };
      const r = Math.hypot(x, z), maxR = 3.45;
      if (r > maxR) { x = (x / r) * maxR; z = (z / r) * maxR; }
      if (!Number.isFinite(ry)) ry = 0;
      o.pos = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, ry: Math.round(ry * 100) / 100 };
      if (o.action) o.action = null;
      if (u.driving) moveDriven(k, o);
      pushMove(o.room, u.name, o.pos, u);
      return { ok: true };
    }
    case 'emote': {
      if (!o.room) return { ok: true };
      const PERSISTENT_EMOTES = new Set(['sit', 'sleep', 'dance', 'float', 'holdhands']);
      const ALL_EMOTES = new Set(['idle', 'wave', 'clap', 'dance', 'cheer', 'jump', 'bow', 'laugh', 'spin', 'sit', 'sleep', 'float', 'holdhands', 'kiss']);
      const kind = ALL_EMOTES.has(d.emote) ? d.emote : null;
      if (!kind) return { error: 'Animação inválida.' };
      if (Date.now() - (o.et || 0) < 350) return { ok: true };
      o.et = Date.now();
      const persistent = PERSISTENT_EMOTES.has(kind);
      o.action = kind === 'idle' ? null : { emote: kind, persistent, until: persistent ? 0 : (Date.now() + 2800) };
      for (const ok of online.values()) if (ok.room === o.room) send(ok.res, 'emote', { name: u.name, emote: kind, persistent });
      return { ok: true, emote: kind, persistent };
    }
    case 'chat': {
      const text = String(d.text || '').trim().slice(0, 200); if (!text || !o.room) return { ok: true };
      if (Date.now() - (lastChat.get(k) || 0) < 600) return { error: 'Devagar!' }; lastChat.set(k, Date.now());
      if ((o.typingUntil || 0) > 0) { o.typingUntil = 0; pushTyping(o.room); }
      if (text[0] === '/') { command(k, u, text); return { ok: true }; }
      if ((u.mutedUntil || 0) > Date.now()) {
        const sec = Math.ceil((u.mutedUntil - Date.now()) / 1000);
        return { error: `🔇 Você está silenciado no chat por mais ${sec}s.` };
      }
      say(o.room, pub(u), text);
      guiaResponderOnde(o.room, text);
      return { ok: true };
    }
    case 'sharemusic': {
      if (!o.room) return { error: 'Entre em um planeta para compartilhar a música.' };
      if ((u.mutedUntil || 0) > Date.now()) return { error: '🔇 Você está silenciado no chat.' };
      const s = sanitizeSongPayload(d.song, u.name);
      if (!s) return { error: 'Música inválida.' };
      say(o.room, pub(u), `🎵 Tocando agora: ${s.title} (${s.style})`, false, { music: s });
      return { ok: true };
    }
    case 'sendmail': {
      if (muted()) return { error: '🔇 Você está silenciado pela equipe e não pode enviar mensagens agora.' };
      if (Date.now() - (lastMail.get(k) || 0) < 3000) return { error: 'Devagar! Espere uns segundos.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.to));
      if (!t) return { error: 'Jogador não encontrado. Confira o nome.' };
      if (t === u) return { error: 'Você não pode enviar para você mesmo.' };
      if ((t.mailBlocked || []).includes(k)) return { error: '🚫 Você não pode enviar mensagem para essa pessoa.' };
      const text = String(d.text || '').trim().slice(0, 200);
      let voice = null;
      if (d.data) {
        const mime = String(d.mime || ''), data = String(d.data);
        if (!VOICE_MIME.test(mime) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length < 100 || data.length > 200000) return { error: 'Áudio inválido ou grande demais (máx. 30s).' };
        const ext = VOICE_EXT[mime.split(';')[0].split('/')[1].toLowerCase().trim()];
        if (!ext) return { error: 'Formato de áudio não suportado.' };
        const id = crypto.randomUUID(), file = `${id}.${ext}`;
        try { fs.mkdirSync(VDIR, { recursive: true }); fs.writeFileSync(path.join(VDIR, file), Buffer.from(data, 'base64')); }
        catch (e) { console.error('erro ao salvar áudio:', e.message); return { error: 'Não consegui salvar o áudio.' }; }
        voice = { id, file, dur: Math.max(1, Math.min(30, Math.round(+d.dur || 1))) };
      }
      let photo = null;
      if (d.photo) {
        const pm = String(d.photo.mime || ''), pdata = String(d.photo.data || '');
        if (!PHOTO_MIME.test(pm) || !/^[A-Za-z0-9+/=]+$/.test(pdata) || pdata.length < 100 || pdata.length > 300000) return { error: 'Foto inválida ou grande demais (máx. 200 KB).' };
        const id = crypto.randomUUID(), file = `${id}.${PHOTO_EXT[pm.split('/')[1].toLowerCase()]}`;
        try { fs.mkdirSync(MDIR, { recursive: true }); fs.writeFileSync(path.join(MDIR, file), Buffer.from(pdata, 'base64')); }
        catch (e) { console.error('erro ao salvar foto:', e.message); return { error: 'Não consegui salvar a foto.' }; }
        photo = { id, file };
      }
      if (!text && !voice && !photo) return { error: 'Escreva algo, grave um áudio ou envie uma foto.' };
      lastMail.set(k, Date.now());
      addMail(t, text, { from: u.name, voice, ...(photo ? { photo } : {}) });
      // Cópia para quem enviou, para a conversa mostrar os dois lados (o áudio fica só com quem recebe).
      addMail(u, text, { to: t.name, mine: true, ...(voice ? { audioDur: voice.dur } : {}), ...(photo ? { photo } : {}) });
      save(); pushMe(t.key); pushMe(u.key);
      return { ok: true, to: t.name };
    }
    case 'maildelete': {
      // ⋮ do Correio → Deletar: apaga a conversa só da caixa de quem pediu
      // (não apaga a conta nem a conversa do outro lado).
      const nome = String(d.name || '').trim();
      if (!nome) return { error: 'Conversa inválida.' };
      if (norm(nome) === norm(u.name)) return { error: 'Conversa inválida.' };
      const alvo = Object.values(db.users).find((x) => norm(x.name) === norm(nome));
      const antes = (u.mail || []).length;
      u.mail = (u.mail || []).filter((m) => {
        const outro = m.from || m.to || '';
        if (outro && norm(outro) === norm(nome)) { rmVoice(m.voice); return false; }
        return true;
      });
      if (alvo) u.famReqs = (u.famReqs || []).filter((r) => r.from !== alvo.key);
      save(); pushMe(k);
      return { ok: true, removed: antes - u.mail.length };
    }
    case 'mailmute':
    case 'mailblock': {
      // ⋮ do Correio → Silenciar/Bloquear: guardado na conta (chave do outro),
      // continua valendo ao sair e entrar. Bloqueado não manda PV (sendmail).
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name || ''));
      if (!t) return { error: 'Jogador não encontrado. Confira o nome.' };
      if (t === u) return { error: 'Você não pode fazer isso com você mesmo.' };
      const campo = d.type === 'mailmute' ? 'mailMuted' : 'mailBlocked';
      u[campo] = Array.isArray(u[campo]) ? u[campo] : [];
      const on = !!d.on;
      u[campo] = on ? [...new Set([...u[campo], t.key])].slice(0, 200) : u[campo].filter((x) => x !== t.key);
      save(); pushMe(k);
      return { ok: true, name: t.name, on };
    }
    case 'modact': {
      const name = String(d.name || '').replace(/\s+/g, '').slice(0, 16), act = String(d.action);
      if (!name || !['prender', 'soltar', 'expulsar'].includes(act)) return { error: 'Ação inválida.' };
      const mins = Math.max(1, Math.min(MAX_PUNISH_MIN, Math.round(Number(d.minutes) || 30)));
      const reason = act === 'prender' ? ' ' + String(d.reason || '').replace(/[\r\n]+/g, ' ').slice(0, 60) : '';
      command(k, u, act === 'soltar' ? `/soltar ${name}` : `/${act} ${name} ${mins}m${reason}`); return { ok: true };
    }
    case 'jailplayer': {
      // Prender aberto a todos: prende por pouco tempo um jogador comum que esteja na mesma sala.
      if (!o.room) return { error: 'Entre em um planeta primeiro.' };
      if (u.prison) return { error: 'Você está preso.' };
      const wait = (u.jailAt || 0) + JAIL_PLAYER_COOLDOWN_MS - Date.now();
      if (wait > 0) return { error: `🔒 Você pode prender de novo em ${Math.ceil(wait / 60000)} min.` };
      const nm = norm(String(d.name || '').replace(/\s+/g, ''));
      const t = Object.values(db.users).find((x) => norm(String(x.name).replace(/\s+/g, '')) === nm);
      const to = t && online.get(t.key);
      if (!t || !to || to.room !== o.room) return { error: 'Esse jogador não está na sala.' };
      if (t === u) return { error: 'Você não pode se prender.' };
      if (t.prison) return { error: `${t.name} já está preso.` };
      if ((t.cargo || 0) >= R.GUARD || (t.cargo || 0) >= (u.cargo || 0) + 1) return { error: 'Esse jogador não pode ser preso.' };
      const prisons = db.planets.filter((p) => p.t === 'prison');
      if (!prisons.length) return { error: 'Não existe planeta Prisão.' };
      u.jailAt = Date.now();
      t.prisonReturnRoom = o.room;
      t.prison = { reason: 'preso por um jogador', by: u.name, byCargo: u.cargo || 0, at: Date.now(), until: Date.now() + JAIL_PLAYER_MIN * 60000 };
      addMail(t, `🔒 Você foi preso por ${JAIL_PLAYER_MIN} min por ${u.name}.`);
      say(o.room, null, `🔒 ${u.name} prendeu ${t.name} por ${JAIL_PLAYER_MIN} min e levou para a prisão.`, true);
      save(); moveTo(t.key, pick(prisons).n); pushMe(t.key); pushMe(k);
      return { ok: true, name: t.name };
    }
    case 'shaketree': {
      if (!o.room) return { error: 'Entre em um planeta para sacudir a árvore.' };
      if (u.prison) return { error: 'Você está preso.' };
      const wait = (u.treeShakeAt || 0) + TREE_COOLDOWN_MS - Date.now();
      if (wait > 0) return { error: `🎄 A árvore ainda está se recuperando. Volte em ${Math.ceil(wait / 60000)} min.` };
      u.treeShakeAt = Date.now();
      const rewards = shakeTree(u, o);
      say(o.room, null, `🎄 ${u.name} sacudiu a árvore e caíram presentes!`, true);
      save(); pushMe(k); pushRoom(o.room);
      return { ok: true, rewards };
    }
    case 'openchest': {
      // Baú comum = baú da hora: vencido o cooldown de 1h, abre de graça
      // (não gasta baú nem chave). Durante a espera, quem tem baú ou chave
      // pode gastar 1 para abrir de novo antes da hora.
      // (Antes exigia baú/chave sempre: quem estava com 0 nunca abria,
      // mesmo depois de 1 hora — era a reclamação do Gilberto.)
      let wait = (u.chestAt || 0) + CHEST_COOLDOWN_MS - Date.now();
      if (wait > CHEST_COOLDOWN_MS) wait = 0; // chestAt no futuro (relógio/dado torto): não trava para sempre
      if (wait > 0) {
        if (u.chests > 0) u.chests--;
        else if ((u.inv.chave || 0) > 0) u.inv.chave--;
        else return { error: `🎁 O baú da hora só abre de novo em ${Math.ceil(wait / 60000)} min. (Com um baú ou chave dá para abrir antes.)` };
        // Abertura paga não reinicia a hora do grátis.
      } else {
        u.chestAt = Date.now();
      }
      const rewardItems = [];
      const out = openChest(u, rewardItems); save(); pushMe(k); return { ok: true, rewards: out, rewardItems };
    }
    case 'openfuracao': {
      if ((u.inv.bau_furacao || 0) < 1) return { error: 'Você não tem Baú Furacão.' };
      u.inv.bau_furacao--;
      const out = [], rewardItems = [];
      const n = Math.random() < 0.5 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const pc = pieceByWeights(u, PESOS_FURACAO, rewardItems, true);
        if (pc) out.push(`🧩 ${pc}`);
        else { grant(u, 'coins', 40); out.push('🪙 40 Cosmos (coleção já completa)'); rewardDetail(rewardItems, 'cosmos', 'cosmos', '40 Cosmos', '🪙', '#f59e0b', ''); }
      }
      // Patch 52: item exclusivo do Furacão, só o que ainda não tem.
      const evF = openBauEventItem(u, 'bau_furacao', rewardItems);
      if (evF) out.push(`🌪️ ${evF} (item novo do Baú Furacão!)`);
      else { grant(u, 'coins', 80); out.push('🪙 +80 Cosmos (você já tem todos os itens do Baú Furacão)'); rewardDetail(rewardItems, 'cosmos', 'cosmos', '80 Cosmos (já tem todos os itens do Furacão)', '🪙', '#f59e0b', ''); }
      save(); pushMe(k); return { ok: true, rewards: out, rewardItems };
    }
    case 'colectrocar': {
      // Troca da coleção completa (REPETÍVEL): consome 1 de cada peça e a
      // coleção reseta para coletar de novo. Escolha: 'rubi' (💎 Rubi de
      // Autoridade) ou 'lendario' (🌇 Aura Lendária do Crepúsculo, exclusiva
      // desta troca). Quem já tem o item lendário e escolhe ele de novo
      // recebe o Rubi no lugar. As duas opções dão +10 ⭐.
      const cid = String(d.id || COL_ID), col = COLECOES[cid];
      if (!col) return { error: 'Coleção inválida.' };
      const choice = String(d.choice || 'rubi');
      if (choice !== 'rubi' && choice !== 'lendario') return { error: 'Escolha a troca: Rubi ou item lendário.' };
      const bag = (u.colec ||= {})[cid] ||= {};
      if (!col.items.every(([id]) => bag[id] > 0)) return { error: 'Você ainda não tem todas as peças.' };
      col.items.forEach(([id]) => { bag[id]--; if (bag[id] <= 0) delete bag[id]; });
      u.colecDone ||= [];
      if (!u.colecDone.includes(cid)) u.colecDone.push(cid); // pôster na info (histórico)
      u.colecTradeCount = (Number(u.colecTradeCount) || 0) + 1;
      u.items = Array.isArray(u.items) ? u.items : [];
      const jaTemLendario = u.items.some((x) => x.id === 'aura:' + COLEC_LENDARIO_ID || x.auraId === COLEC_LENDARIO_ID);
      let reward, msg;
      if (choice === 'lendario' && !jaTemLendario) {
        const s = COSMETICS.aura[COLEC_LENDARIO_ID];
        addItem(u, { id: 'aura:' + COLEC_LENDARIO_ID, type: 'aura', auraId: COLEC_LENDARIO_ID, name: s.name, emoji: s.emoji, color: s.color });
        reward = 'lendario';
        msg = `🌇 Coleção trocada! Você ganhou o item lendário ${s.name} (+10 ⭐). Equipe em Menu → Itens. A coleção resetou: colete as peças de novo para trocar outra vez!`;
      } else {
        u.inv.rubi = (u.inv.rubi || 0) + 1;
        reward = 'rubi';
        msg = choice === 'lendario'
          ? '💎 Você já tem a Aura Lendária do Crepúsculo, então a coleção virou 1 Rubi de Autoridade (+10 ⭐). A coleção resetou: colete de novo para trocar outra vez!'
          : '💎 Coleção trocada! Rubi de Autoridade +10 ⭐. A coleção resetou: colete as peças de novo para trocar outra vez!';
      }
      grant(u, 'star', 10);
      addMail(u, `🖼️ Coleção "${col.name}" completa (troca nº ${u.colecTradeCount})! ${msg}`);
      save(); pushMe(k); pushRoom(o.room);
      return { ok: true, name: col.name, reward, msg, trades: u.colecTradeCount };
    }
    case 'openbau': {
      const kind = String(d.kind || ''), spec = BAUS_NOVOS[kind];
      if (!spec) return { error: 'Baú inválido.' };
      if ((u.inv[kind] || 0) < 1) return { error: `Você não tem ${spec.name}.` };
      u.inv[kind]--;
      const out = [], rewardItems = [];
      for (let i = 0; i < spec.pecas; i++) {
        const pc = pieceByWeights(u, spec.pesos, rewardItems, true);
        if (pc) out.push(`🧩 ${pc}`);
        else { grant(u, 'coins', 40); out.push('🪙 40 Cosmos (coleção já completa)'); rewardDetail(rewardItems, 'cosmos', 'cosmos', '40 Cosmos', '🪙', '#f59e0b', ''); }
      }
      // Item exclusivo do baú (sempre; só os que o jogador ainda não tem).
      if (Math.random() < BAUS_ITENS_CHANCE) {
        const ev = openBauEventItem(u, kind, rewardItems);
        if (ev) out.push(`✨ ${ev} (item novo do baú!)`);
        else { const alt = { bau_raro: 60, bau_mistico: 90, bau_lendario: 150, saco_arvore: 70 }[kind] || 60; grant(u, 'coins', alt); out.push(`🪙 +${alt} Cosmos (você já tem todos os itens deste baú)`); rewardDetail(rewardItems, 'cosmos', 'cosmos', `${alt} Cosmos (já tem todos os itens deste baú)`, '🪙', '#f59e0b', ''); }
      }
      save(); pushMe(k); pushRoom(o.room); return { ok: true, rewards: out, rewardItems };
    }
    case 'openvipchest': {
      // Baú VIP: só VIP abre (VIP infinito do /gerarvip conta igual), grátis
      // a cada 1 hora. O servidor valida VIP e cooldown — cliente adulterado
      // não abre sem ser VIP nem antes da hora.
      if (!u.vip && !u.vipPermanent) return { error: '👑 Só para VIP! O Baú VIP é exclusivo de jogadores VIP. Peça um código VIP ao Dono e resgate em Menu → Configuração.' };
      let wait = (u.vipChestAt || 0) + BAU_VIP_COOLDOWN_MS - Date.now();
      if (wait > BAU_VIP_COOLDOWN_MS) wait = 0; // vipChestAt no futuro (relógio/dado torto): não trava para sempre
      if (wait > 0) {
        const totalMin = Math.ceil(wait / 60000), h = Math.floor(totalMin / 60), m = totalMin % 60;
        return { error: `👑 O Baú VIP só abre de novo em ${h && m ? `${h}h ${m} min` : h ? `${h}h` : `${m} min`}.` };
      }
      u.vipChestAt = Date.now();
      const rewardItems = [];
      const out = openVipChest(u, rewardItems);
      save(); pushMe(k); return { ok: true, rewards: out, rewardItems };
    }
    case 'tradeoffer': {
      const name = String(d.name || '').trim().slice(0, 24), give = String(d.give || ''), want = String(d.want || '');
      const col = COLECOES[COL_ID];
      const itGive = col.items.find((x) => x[0] === give), itWant = col.items.find((x) => x[0] === want);
      if (!itGive || !itWant) return { error: 'Escolha as peças da troca.' };
      if (give === want) return { error: 'Escolha peças diferentes.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(name));
      if (!t) return { error: 'Jogador não encontrado.' };
      if (t.key === k) return { error: 'Você não pode trocar com você mesmo.' };
      if (!((u.colec?.[COL_ID] || {})[give] >= 1)) return { error: 'Você não tem a peça que quer oferecer.' };
      if (!((t.colec?.[COL_ID] || {})[want] >= 1)) return { error: `${t.name} não tem ${itWant[3]}.` };
      for (const [tid, tx] of Object.entries(tradesStore())) if (tx.expiresAt && tx.expiresAt < Date.now()) delete tradesStore()[tid];
      const abertas = Object.values(tradesStore()).filter((x) => x.from === k);
      if (abertas.length >= TRADE_MAX_OPEN) return { error: `Você já tem ${TRADE_MAX_OPEN} ofertas abertas.` };
      if (abertas.some((x) => x.to === t.key && x.give === give && x.want === want)) return { error: 'Você já fez essa oferta.' };
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      tradesStore()[id] = { id, cid: COL_ID, from: k, to: t.key, give, want, ts: Date.now(), expiresAt: Date.now() + 7 * 24 * 3600 * 1000 };
      addMail(t, `🔁 ${u.name} quer trocar ${itGive[2]} ${itGive[3]} pela sua ${itWant[2]} ${itWant[3]}. Veja em Menu → Trocas de peças.`);
      save(); pushMe(k); pushMe(t.key); return { ok: true, to: t.name };
    }
    case 'tradeaccept': {
      const t = tradesStore()[String(d.id || '')];
      if (!t || t.to !== k) return { error: 'Troca não encontrada.' };
      const from = db.users[t.from];
      if (!from) { delete tradesStore()[t.id]; save(); pushMe(k); return { error: 'Quem propôs a troca não existe mais.' }; }
      u.colec ||= {}; from.colec ||= {};
      const ub = (u.colec[t.cid] ||= {}), fb = (from.colec[t.cid] ||= {});
      if (!(fb[t.give] >= 1)) { delete tradesStore()[t.id]; save(); pushMe(k); pushMe(from.key); return { error: `${from.name} não tem mais a peça oferecida.` }; }
      if (!(ub[t.want] >= 1)) { delete tradesStore()[t.id]; save(); pushMe(k); pushMe(from.key); return { error: 'Você não tem mais a peça pedida. A oferta foi encerrada.' }; }
      fb[t.give]--; if (fb[t.give] <= 0) delete fb[t.give];
      fb[t.want] = (fb[t.want] || 0) + 1;
      ub[t.want]--; if (ub[t.want] <= 0) delete ub[t.want];
      ub[t.give] = (ub[t.give] || 0) + 1;
      delete tradesStore()[t.id];
      addMail(from, `🔁 ${u.name} aceitou sua troca: você entregou ${pieceTxt(t.give)} e recebeu ${pieceTxt(t.want)}.`);
      addMail(u, `🔁 Troca concluída com ${from.name}: você recebeu ${pieceTxt(t.give)} e entregou ${pieceTxt(t.want)}.`);
      save(); pushMe(k); pushMe(from.key); pushRoom(o.room); return { ok: true };
    }
    case 'tradedecline': {
      const t = tradesStore()[String(d.id || '')];
      if (!t || t.to !== k) return { error: 'Troca não encontrada.' };
      delete tradesStore()[t.id];
      const from = db.users[t.from];
      if (from) { addMail(from, `🔁 ${u.name} recusou sua oferta de troca.`); pushMe(from.key); }
      save(); pushMe(k); return { ok: true };
    }
    case 'tradecancel': {
      const t = tradesStore()[String(d.id || '')];
      if (!t || t.from !== k) return { error: 'Oferta não encontrada.' };
      delete tradesStore()[t.id];
      save(); pushMe(k); if (db.users[t.to]) pushMe(t.to); return { ok: true };
    }
    case 'gift': {
      if (!rateOk('gift:' + k, 60, 3600000)) return { error: 'Muitos presentes seguidos. Aguarde um pouco.' };
      // Presente de um item (formato antigo kind/id) ou de vários de uma vez
      // (items: ["peca:...", "item:...", "bau:..."]). A lista inteira é
      // validada ANTES de mexer em qualquer mochila: se um item faltar,
      // nenhum é enviado, nada se perde e nada duplica.
      const name = String(d.name || '').trim().slice(0, 24);
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(name));
      if (!t) return { error: 'Jogador não encontrado.' };
      if (t.key === k) return { error: 'Você não pode presentear a si mesmo.' };
      let refs;
      if (Array.isArray(d.items)) refs = d.items.map((x) => String(x || ''));
      else if (d.kind && d.id) refs = [`${String(d.kind)}:${String(d.id)}`];
      else refs = [];
      refs = [...new Set(refs)];
      if (!refs.length) return { error: 'Selecione pelo menos um item para presentear.' };
      if (refs.length > GIFT_MAX_ITEMS) return { error: `Você pode enviar até ${GIFT_MAX_ITEMS} itens de uma vez.` };
      const resolved = refs.map((ref) => resolveSelectableItem(u, ref));
      if (resolved.some((x) => !x)) return { error: 'Um dos itens selecionados não está mais na sua mochila. Nenhum presente foi enviado.' };
      const jaTem = resolved.find((sel) => sel.kind === 'item' && (t.items || []).some((x) => x.id === sel.id));
      if (jaTem) return { error: `${t.name} já tem ${jaTem.label}. Tire esse item da seleção. Nenhum presente foi enviado.` };

      const labels = [];
      const desequipada = [];
      u.colec ||= {}; t.colec ||= {};
      const bag = (u.colec[COL_ID] ||= {}), tb = (t.colec[COL_ID] ||= {});
      u.inv ||= {}; t.inv ||= {};
      u.items = Array.isArray(u.items) ? u.items : [];
      t.items = Array.isArray(t.items) ? t.items : [];
      for (const sel of resolved) {
        if (sel.kind === 'peca') {
          bag[sel.id]--; if (bag[sel.id] <= 0) delete bag[sel.id];
          tb[sel.id] = (tb[sel.id] || 0) + 1;
        } else if (sel.kind === 'bau') {
          if (sel.id === 'comum') { u.chests--; t.chests = (t.chests || 0) + 1; }
          else { u.inv[sel.id]--; t.inv[sel.id] = (t.inv[sel.id] || 0) + 1; }
        } else {
          const idx = u.items.findIndex((x) => x.id === sel.id && ITEM_TYPE_LABEL[x.type]);
          const it = u.items[idx];
          if (selectableEquipped(u, it)) {
            if (it.type === 'roupa') u.outfit = null;
            else if (it.type === 'traje') u.traje = null;
            else if (it.type === 'acessorio') u.acc = null;
            else if (it.type === 'aura') u.aura = null;
            else if (it.type === 'penteado') u.penteado = null;
            else if (it.type === 'pet') u.pet = null;
            desequipada.push(sel.label);
          }
          u.items.splice(idx, 1);
          t.items.push(it);
        }
        labels.push(sel.label);
      }
      // Item presenteado não continua como favorito de quem enviou.
      pruneInfoFavorites(u);
      if (d.pv) {
        // Enviado de dentro do PV: aparece na conversa privada dos dois lados.
        addMail(t, `🎁 ${u.name} te enviou: ${labels.join(', ')}`, { from: u.name });
        addMail(u, `🎁 Você enviou: ${labels.join(', ')}`, { to: t.name, mine: true });
      } else {
        addMail(t, `🎁 ${u.name} te enviou: ${labels.join(', ')}`, { from: u.name });
      }
      save(); pushMe(k); pushMe(t.key); pushRoom(o.room);
      const lista = labels.join(', ');
      return {
        ok: true, to: t.name, label: labels[0], labels, count: labels.length,
        msg: labels.length === 1
          ? `🎁 Presente enviado para ${t.name}: ${lista}!${desequipada.length ? ' (estava equipado e saiu do seu corpo)' : ''}`
          : `🎁 ${labels.length} presentes enviados para ${t.name}: ${lista}!${desequipada.length ? ` (equipado saiu do corpo: ${desequipada.join(', ')})` : ''}`,
      };
    }
    case 'sellplanet': {
      migrateOrphanPersonalPlanetsForSale();
      const p = db.planets.find((x) => x.n === String(d.room || d.name || ''));
      if (!p) return { error: 'Planeta não existe.' };
      if (!isPersonalPlanet(p) || isSystemPlanet(p)) return { error: 'Este planeta não pode ser colocado à venda.' };
      if (p.owner !== k) return { error: 'Só o dono pode colocar este planeta à venda.' };
      const price = validOwnerSalePrice(d.price);
      if (price === null) return { error: `Escolha um preço entre ${fmtSaleUG(PLANET_OWNER_SALE_MIN)} e ${fmtSaleUG(PLANET_OWNER_SALE_MAX)} UniGemas.` };
      const wasForSale = !!(p.forSale && p.saleByOwner && p.saleSellerKey === k);
      p.personal = true; p.forSale = true; p.saleByOwner = true; p.saleSellerKey = k; p.salePrice = price;
      if (!wasForSale || !p.saleAt) p.saleAt = Date.now();
      save(); pushPlanets(); pushRoom(p.n);
      return { ok: true, name: p.n, price, planets: planetList(), msg: wasForSale ? `🏷️ Preço atualizado: ${p.n} está à venda por ${fmtSaleUG(price)} UniGemas.` : `🏷️ ${p.n} foi colocado à venda por ${fmtSaleUG(price)} UniGemas.` };
    }
    case 'cancelplanetsale': {
      migrateOrphanPersonalPlanetsForSale();
      const p = db.planets.find((x) => x.n === String(d.room || d.name || ''));
      if (!p) return { error: 'Planeta não existe.' };
      if (p.owner !== k) return { error: 'Só o dono pode cancelar a venda deste planeta.' };
      if (!p.forSale || !p.saleByOwner || p.saleSellerKey !== k) return { error: 'Este planeta não está à venda por você.' };
      clearPlanetSale(p);
      save(); pushPlanets(); pushRoom(p.n);
      return { ok: true, name: p.n, planets: planetList(), msg: `🏷️ Venda de ${p.n} cancelada.` };
    }
    case 'buyplanetforsale': {
      migrateOrphanPersonalPlanetsForSale();
      const p = db.planets.find((x) => x.n === String(d.room || d.name || ''));
      if (!p || !p.forSale) return { error: 'Este planeta não está à venda.' };
      if (p.owner === k) return { error: 'Você não pode comprar o seu próprio planeta.' };
      const meus = db.planets.filter((x) => x.owner === k);
      if (meus.length >= 3) return { error: 'Você já tem 3 planetas pessoais.' };
      if (p.theme && meus.some((x) => x.theme === p.theme)) return { error: 'Você já tem um planeta desse tipo.' };
      const price = p.saleByOwner ? validOwnerSalePrice(p.salePrice) : PLANET_SALE_PRICE;
      if (price === null) return { error: 'Este planeta não está à venda.' };
      if (Math.round((u.uc || 0) * 100) < Math.round(price * 100)) return { error: `UniGemas insuficientes (${fmtSaleUG(price)} UG). Recarregue em Menu → Configuração → Sistema de recarga.` };
      const sellerKey = p.saleByOwner ? p.saleSellerKey : null;
      const seller = sellerKey && sellerKey !== k ? db.users[sellerKey] : null;
      u.uc = Math.round(((u.uc || 0) - price) * 100) / 100;
      if (seller) {
        seller.uc = Math.round(((seller.uc || 0) + price) * 100) / 100;
        addMail(seller, `🏷️ Seu planeta ${p.n} foi vendido por ${fmtSaleUG(price)} UniGemas para ${u.name}. As UniGemas já entraram na sua conta.`, { important: true });
      }
      p.owner = k; p.pass = null; p.supervisors = []; p.personal = true;
      clearPlanetSale(p);
      addMail(u, `🪐 Você comprou o planeta ${p.n} por ${fmtSaleUG(price)} UniGemas! Agora você é o dono dele.`);
      save(); pushMe(k); if (seller) pushMe(seller.key); pushPlanets(); pushRoom(p.n);
      return { ok: true, name: p.n, price, planets: planetList(), msg: `🪐 Você comprou o planeta ${p.n} e virou o dono dele!` };
    }
    case 'buyug': {
      const kind = String(d.kind || ''), id = String(d.id || '');
      const spec = UG_SHOP[kind]?.[id];
      if (!spec) return { error: 'Item indisponível.' };
      if (Math.round((u.uc || 0) * 100) < Math.round(spec.price * 100)) return { error: `UniGemas insuficientes (${spec.price} UG). Recarregue em Menu → Configuração → Sistema de recarga.` };
      if (kind === 'pet') {
        if (u.items.some((x) => x.id === 'pet:' + id)) return { error: 'Você já tem esse pet.' };
        u.uc = Math.round((u.uc - spec.price) * 100) / 100;
        u.items.push({ id: 'pet:' + id, type: 'pet', name: spec.name, emoji: spec.emoji, tier: spec.tier });
        u.pet = spec.emoji;
      } else if (kind === 'traje') {
        if (u.items.some((x) => x.id === 'traje:' + id || x.trajeId === id)) return { error: 'Você já tem esse traje.' };
        u.uc = Math.round((u.uc - spec.price) * 100) / 100;
        u.items.push({ id: 'traje:' + id, type: 'traje', trajeId: id, name: spec.name });
        u.traje = id;
      } else {
        const meus = db.planets.filter((p) => p.owner === k);
        if (meus.length >= 3) return { error: 'Você já tem 3 planetas pessoais.' };
        if (meus.some((p) => p.theme === id)) return { error: 'Você já tem esse planeta.' };
        const nomeIn = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 24);
        if (nomeIn.length < 3) return { error: 'Escolha um nome com pelo menos 3 letras para o planeta.' };
        if (/^(prisão|novato)\b/i.test(nomeIn)) return { error: 'Esse nome é reservado. Escolha outro.' };
        const pname = nomeIn;
        if (db.planets.some((p) => norm(p.n) === norm(pname))) return { error: 'Já existe um planeta com esse nome.' };
        u.uc = Math.round((u.uc - spec.price) * 100) / 100;
        db.planets.push({ n: pname, t: 'chat', owner: k, theme: id, icon: spec.emoji, personal: true });
        addMail(u, `🪐 Você comprou o ${spec.name}! Ele está na lista de Planetas: ${pname}.`);
        pushPlanets();
      }
      save(); pushMe(k); pushRoom(o.room);
      return { ok: true, name: spec.name, kind };
    }
    case 'buycosmetic': {
      const kind = String(d.kind || ''), id = String(d.id || '');
      const spec = COSMETICS[kind]?.[id];
      if (!spec) return { error: 'Item indisponível.' };
      if (kind === 'roupa' && CHEST_WINTER_IDS.includes(id)) return { error: 'Esse traje de inverno só cai no baú. Abra um baú para tentar a sorte!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura' || kind === 'pet' || kind === 'penteado') && CHEST_EVENT_IDS.includes(id)) return { error: 'Esse item só cai no baú do evento. Abra um baú do evento para tentar a sorte!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura' || kind === 'pet') && BAU_COMUM_IDS.includes(id)) return { error: '🎁 Esse item é exclusivo do baú comum. Abra o baú da hora no Menu para tentar a sorte!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura' || kind === 'pet' || kind === 'penteado') && BAU_VIP_IDS.includes(id)) return { error: '👑 Esse item é exclusivo do Baú VIP. Sendo VIP, abra o Baú VIP no Menu para tentar a sorte!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura') && RAT_ITEM_IDS.includes(id)) return { error: '🐭 Esse item é exclusivo do minijogo Acertar o Rato. Vença no planeta Acertar o Rato para ganhar!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura') && RANKING_PRIZE_IDS.includes(id)) return { error: 'Esse item é exclusivo do prêmio de 1.000 pontos no ranking. Chegue a 100 estrelas (1.000 pontos) para ganhar o conjunto Mestre do Ranking!' };
      if ((kind === 'roupa' || kind === 'acessorio' || kind === 'aura') && CALENDAR_ITEM_IDS.includes(id)) return { error: '🎄 Esse item é exclusivo do Calendário de Natal (14 a 25 de dezembro, em Eventos).' };
      if (UG_SHOP[kind]?.[id]) return { error: 'Esse item é exclusivo da Loja de UniGemas.' };
      if (kind === 'aura' && id === COLEC_LENDARIO_ID) return { error: 'Esse item lendário é exclusivo da troca da coleção completa. Complete as Relíquias do Crepúsculo e troque em Menu → Coleções!' };
      if (kind === 'char') {
        u.unlockedChars ||= ['piloto', 'estrela'];
        if (u.unlockedChars.includes(id) || spec.price === 0) return { error: 'Você já tem esse personagem.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.unlockedChars.push(id);
        u.char = id;
        u.g = spec.g || u.g;
      } else if (kind === 'roupa') {
        if (u.items.some((x) => x.id === 'roupa:' + id || x.outfitId === id)) return { error: 'Você já tem essa roupa.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'roupa:' + id, type: 'roupa', outfitId: id, name: spec.name, color: spec.color });
        u.outfit = id;
      } else if (kind === 'traje') {
        if (u.items.some((x) => x.id === 'traje:' + id || x.trajeId === id)) return { error: 'Você já tem esse traje.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'traje:' + id, type: 'traje', trajeId: id, name: spec.name });
        u.traje = id;
      } else if (kind === 'acessorio') {
        if (u.items.some((x) => x.id === 'acessorio:' + id || x.accId === id)) return { error: 'Você já tem esse acessório.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'acessorio:' + id, type: 'acessorio', accId: id, name: spec.name, emoji: spec.emoji });
        u.acc = id;
      } else if (kind === 'colecao') {
        if (u.items.some((x) => x.id === 'acessorio:' + id || x.accId === id)) return { error: 'Você já tem esse patch.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'acessorio:' + id, type: 'acessorio', accId: id, name: spec.name, emoji: spec.emoji });
        u.acc = id;
      } else if (kind === 'penteado') {
        if (u.items.some((x) => x.id === 'penteado:' + id || x.penteadoId === id)) return { error: 'Você já tem esse penteado.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'penteado:' + id, type: 'penteado', penteadoId: id, name: spec.name, emoji: spec.emoji });
        u.penteado = id;
      } else if (kind === 'aura') {
        if (u.items.some((x) => x.id === 'aura:' + id || x.auraId === id)) return { error: 'Você já tem essa skin de aura.' };
        if (u.coins < spec.price) return { error: 'Cosmos insuficientes.' };
        u.coins -= spec.price;
        u.items.push({ id: 'aura:' + id, type: 'aura', auraId: id, name: spec.name, emoji: spec.emoji, color: spec.color });
        u.aura = id;
      }
      save(); pushMe(k); pushRoom(o.room);
      return { ok: true, name: spec.name };
    }
    case 'equip': {
      const id = String(d.id || '');
      if (id.startsWith('char:')) {
        const cid = id.slice(5);
        const owned = (u.unlockedChars || ['piloto', 'estrela']).includes(cid) || COSMETICS.char[cid]?.price === 0;
        if (!owned || !COSMETICS.char[cid]) return { error: 'Personagem bloqueado.' };
        u.char = cid;
        u.g = COSMETICS.char[cid].g || u.g;
        save(); pushMe(k); pushRoom(o.room); return { ok: true };
      }
      const it = u.items.find((x) => x.id === id); if (!it) return { error: 'Item não encontrado.' };
      if (it.type === 'roupa') {
        const val = it.outfitId || it.color;
        u.outfit = u.outfit === val ? null : val;
      } else if (it.type === 'traje') {
        u.traje = u.traje === it.trajeId ? null : it.trajeId;
      } else if (it.type === 'acessorio') {
        u.acc = u.acc === it.accId ? null : it.accId;
      } else if (it.type === 'penteado') {
        u.penteado = u.penteado === it.penteadoId ? null : it.penteadoId;
      } else if (it.type === 'aura') {
        u.aura = u.aura === it.auraId ? null : it.auraId;
      } else if (it.type === 'pet') {
        u.pet = u.pet === it.emoji ? null : it.emoji;
      } else return { error: 'Item incompatível.' };
      save(); pushMe(k); pushRoom(o.room); return { ok: true };
    }
    case 'buy': {
      const item = String(d.item);
      const toolPrices = { colher_fuga: 20, pa_fuga: 100 };
      if (toolPrices[item] !== undefined) {
        const price = toolPrices[item];
        if (u.coins < price) return { error: 'Cosmos insuficientes.' };
        u.coins -= price;
        u.tools ||= [];
        u.tools.push({ id: crypto.randomUUID(), type: item, durability: item === 'colher_fuga' ? 5 : 1, maxDurability: item === 'colher_fuga' ? 5 : 1 });
        save(); pushMe(k); return { ok: true, name: item === 'pa_fuga' ? 'Pá Lendária' : 'Colher de Fuga' };
      }
      const price = item === 'bala_explosiva' ? 5 : BALLS[item]?.[1];
      if (price === undefined || price === 0) return { error: 'Item inválido.' };
      if (BALLS[item] && u.balls.includes(item)) return { error: 'Você já tem essa bola.' };
      if (u.coins < price) return { error: 'Cosmos insuficientes.' };
      u.coins -= price; if (BALLS[item]) u.balls.push(item); else grant(u, item); save(); pushMe(k); return { ok: true };
    }
    case 'ratoStart': {
      if (!gameRoomOk('rato')) return { error: 'Você precisa estar no planeta Acertar o Rato para jogar.' };
      const level = String(d.level || '');
      if (!RAT_LEVELS[level]) return { error: 'Escolha um nível: Baixo, Médio ou Alto.' };
      const now = Date.now();
      const current = o.g.rato;
      if (current && !current.finished && now <= current.endsAt + 120000) {
        // Retoma a mesma partida (ex.: fechou e reabriu o jogo): mesma agenda,
        // mesmos acertos já validados, sem trocar de nível no meio.
        return {
          ok: true, resumed: true, score: current.hits.size,
          session: {
            id: current.id, level: current.level, goal: current.goal, durationMs: current.durationMs,
            startsAt: current.startsAt, endsAt: current.endsAt, serverNow: now,
            events: current.events.map((ev) => ({ ...ev })),
          },
          state: ratPublicState(u),
        };
      }
      const session = newRatSession(level, now);
      o.g.rato = session;
      return {
        ok: true,
        session: {
          id: session.id, level, goal: session.goal, durationMs: session.durationMs,
          startsAt: session.startsAt, endsAt: session.endsAt, serverNow: now,
          events: session.events.map((ev) => ({ ...ev })),
        },
        state: ratPublicState(u),
      };
    }
    case 'ratoHit': {
      if (!gameRoomOk('rato')) return { error: 'Você precisa estar no planeta Acertar o Rato para jogar.' };
      const session = o.g.rato;
      if (!session || session.finished || String(d.sessionId || '') !== session.id) return { error: 'Partida do rato inválida ou já encerrada.' };
      const now = Date.now();
      const elapsed = now - session.startsAt;
      const ev = session.events.find((x) => x.id === Number(d.eventId));
      if (!ev) return { error: 'Esse rato não existe nesta partida.' };
      if (session.hits.has(ev.id)) return { ok: true, score: session.hits.size, goal: session.goal, duplicate: true };
      // Janela validada no relógio do servidor (100 ms de reação mínima e
      // 150 ms de tolerância de rede no fim). Pontuação enviada pelo cliente
      // é ignorada: só conta o acerto confirmado aqui.
      if (elapsed < ev.at + 100 || elapsed > ev.until + 150) return { error: 'Esse rato já escapou!' };
      if (now - (session.lastHitAt || 0) < 260) return { error: 'Devagar! Um acerto de cada vez.' };
      session.lastHitAt = now;
      session.hits.add(ev.id);
      return { ok: true, score: session.hits.size, goal: session.goal, remainingMs: Math.max(0, session.endsAt - now) };
    }
    case 'ratoFinish': {
      if (!gameRoomOk('rato')) return { error: 'Você precisa estar no planeta Acertar o Rato para jogar.' };
      const session = o.g.rato;
      if (!session || String(d.sessionId || '') !== session.id) return { error: 'Partida do rato inválida ou já encerrada.' };
      if (session.finished) return { error: 'Essa partida já foi encerrada e o prêmio já foi entregue.' };
      const now = Date.now();
      if (now < session.endsAt - 250) return { error: `A partida ainda não acabou. Faltam ${Math.ceil((session.endsAt - now) / 1000)}s.` };
      if (now > session.endsAt + 120000) {
        session.finished = true;
        return { error: 'Essa partida expirou. Comece outra para valer o prêmio.' };
      }
      session.finished = true;
      const cfg = RAT_LEVELS[session.level];
      const score = session.hits.size; // d.score é ignorado de propósito
      const won = score >= session.goal;
      const best = ratBest(u);
      if (score > best[session.level]) best[session.level] = score;
      const rewards = [];
      const rewardItems = [];
      let cooldown = 0;
      if (!won) {
        rewards.push(`🐭 Você acertou ${score}/${session.goal} ratos no nível ${cfg.label}. Faltaram ${session.goal - score} para ganhar o prêmio. Tente de novo!`);
      } else {
        cooldown = ratCooldowns(u, now)[session.level] || 0;
        if (cooldown > 0) {
          rewards.push(`🏆 Você venceu o nível ${cfg.label} com ${score} acertos! O prêmio deste nível volta em ${Math.ceil(cooldown / 60)} min (prêmio a cada 5 minutos por nível).`);
        } else {
          u.ratRewardAt = { ...(u.ratRewardAt || {}), [session.level]: now };
          if (cfg.coins > 0) {
            grant(u, 'coins', cfg.coins);
            rewards.push(`🪙 +${cfg.coins} Cosmos`);
            rewardDetail(rewardItems, 'cosmos', 'cosmos', `${cfg.coins} Cosmos`, '🪙', '#f59e0b', `Nível ${cfg.label}`);
          }
          if (cfg.unigemas > 0) {
            u.uc = Math.round(((u.uc || 0) + cfg.unigemas) * 100) / 100;
            rewards.push(`💎 +${cfg.unigemas} UniGema(s)`);
            rewardDetail(rewardItems, 'unigema', 'unigema', `${cfg.unigemas} UniGema(s)`, '💎', '#67e8f9', `Nível ${cfg.label}`);
          }
          grantRatItem(u, session.level, rewards, rewardItems);
          rewards.unshift(`🏆 Você venceu o nível ${cfg.label} com ${score} acertos!`);
        }
      }
      save(); pushMe(k);
      return {
        ok: true, won, score, goal: session.goal, level: session.level,
        rewards, rewardItems, cooldown, best: { ...best }, state: ratPublicState(u),
      };
    }
    case 'soccerKick': {
      if (!gameRoomOk('soccer')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
      const g = (o.g.soccer ||= newSoccer());
      if (Date.now() - (o.soccerAt || 0) < 500) return { error: 'Devagar!' };
      o.soccerAt = Date.now();
      const cl = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : 0));
      const x = cl(d.x, -1.3, 1.3), y = cl(d.y, 0, 1.3), pw = cl(d.power, 0, 1);
      const ax = Math.abs(x);
      const inside = ax < 0.92 && y < 0.92;
      const wood = !inside && ax < 1.04 && y < 1.04;
      const col = x < -0.33 ? -1 : x > 0.33 ? 1 : 0;
      const keeper = rnd(3) - 1;
      let outcome;
      if (inside) {
        // chute fraco ou no canto do goleiro pode ser defendido; força e altura dificultam a defesa
        const saveP = pw < 0.2 ? 0.95 : 0.85 - pw * 0.35 - y * 0.25;
        outcome = keeper === col && Math.random() < saveP ? 'saved' : 'goal';
      } else outcome = wood ? 'post' : 'out';
      g.kicks++;
      const rewards = [];
      if (outcome === 'goal') {
        g.goals++;
        const golaco = ax > 0.7 && y > 0.55;
        const coins = gameCoins(golaco ? 5 : 3);
        grant(u, 'coins', coins); rewards.push(`⚽ Gol!${coins ? ` 🪙 +${coins} Cosmos` : ''}${golaco ? ' (golaço no ângulo!)' : ''}`);
        grantMiniGameUniGema(u, o, 'soccer', rewards, 0.1);
      }
      const over = g.kicks >= 5, goals = g.goals, kicks = g.kicks;
      if (over) {
        if (goals > u.best.soccer) u.best.soccer = goals;
        if (goals === 5) { const bc = gameCoins(20); grant(u, 'star'); grant(u, 'coins', bc); rewards.push(`🏆 5/5! +1 estrela${bc ? ` e 🪙 +${bc} Cosmos` : ''}`); }
        else if (goals >= 3) { const bc = gameCoins(5); grant(u, 'coins', bc); if (bc) rewards.push(`🥅 Bom jogo! 🪙 +${bc} Cosmos`); }
        // Prêmio por colocação: 5 gols = 4º lugar, 3-4 gols = 3º, 2 gols = 2º, 0-1 gol = 1º
        grantTierPrize(u, goals === 5 ? 4 : goals >= 3 ? 3 : goals === 2 ? 2 : 1, rewards);
        o.g.soccer = newSoccer();
      }
      save(); pushMe(k);
      return { ok: true, outcome, keeper, goals, kicks, over, rewards, best: u.best.soccer };
    }
    case 'caveStart': {
      if (!gameRoomOk('cave')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      u.caveGame = { stage: 'search', turns: 0, key: false, relic: false, gate: false, chase: 0, escapeSteps: 0, result: null };
      save(); pushMe(k); return { ok: true, state: { ...u.caveGame } };
    }
    case 'caveAction': {
      if (!gameRoomOk('cave')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      const c = caveState(u), act = String(d.action || '');
      if (Date.now() - (o.caveAt || 0) < 300) return { error: 'Aguarde um instante.' };
      o.caveAt = Date.now();
      if (c.stage === 'intro') return { error: 'Toque em começar para entrar na caverna.' };
      if (['won', 'lost'].includes(c.stage)) return { error: 'Sua tentativa terminou. Comece outra.' };
      const rewards = [];
      if (act === 'search' && c.stage === 'search') {
        c.turns++;
        if (!c.key && c.turns >= 2) { c.key = true; rewards.push('🗝️ Você encontrou uma chave de ferro!'); }
        else if (!c.relic && Math.random() < 0.22) { c.relic = true; rewards.push('✨ Você encontrou um Relicário Luminoso!'); }
        else rewards.push('🔎 Você explorou um canto da caverna.');
        c.chase = Math.min(5, c.chase + (Math.random() < 0.7 ? 1 : 0));
        if (c.chase >= 5) { c.stage = 'lost'; c.result = 'O Guardião alcançou você. A caverna fechou a passagem.'; }
      } else if (act === 'unlock' && c.stage === 'search') {
        if (!c.key && !c.relic) return { error: 'Encontre a chave ou o Relicário Luminoso primeiro.' };
        c.gate = true; c.stage = 'escape'; c.chase = Math.max(2, c.chase); c.turns++;
        rewards.push(c.relic ? '✨ O relicário abriu o portão!' : '🗝️ A chave abriu o portão!');
      } else if (act === 'hide' && (c.stage === 'search' || c.stage === 'escape')) {
        c.turns++; c.chase = c.stage === 'search' ? Math.min(5, c.chase + 1) : Math.max(0, c.chase - 1);
        rewards.push(c.stage === 'search' ? '🪨 Você se esconde, mas o Guardião continua procurando.' : '🪨 Você se esconde atrás das rochas e ganha tempo.');
        if (c.chase >= 5) { c.stage = 'lost'; c.result = 'O Guardião alcançou você. A caverna fechou a passagem.'; }
      } else if (act === 'run' && c.stage === 'escape') {
        c.turns++; c.escapeSteps++; c.chase = Math.min(5, c.chase + 1);
        if (c.escapeSteps >= 2 && c.chase < 5) {
          c.stage = 'won'; c.result = 'Você escapou da Caverna do Guardião!';
          const rewardReady = !u.caveRewardAt || Date.now() - u.caveRewardAt >= 5 * 60 * 1000;
          if (rewardReady) {
            u.caveRewardAt = Date.now();
            const coins = gameCoins(35 + rnd(36)); grant(u, 'coins', coins); if (coins) rewards.push(`🪙 +${coins} Cosmos`);
            grant(u, 'star'); rewards.push('⭐ +1 estrela de autoridade');
            if (Math.random() < 0.25 * GAME_ECON.unigema) { u.uc = (u.uc || 0) + 1; rewards.push('💎 +1 UniGema'); }
            if (Math.random() < 0.35 * GAME_ECON.keys) { grant(u, 'chave'); rewards.push('🗝️ +1 chave de baú'); }
            if (Math.random() < 0.3) { u.chests = (u.chests || 0) + 1; rewards.push('🎁 +1 baú'); }
            if (Math.random() < 0.55) { grant(u, 'bala_explosiva'); rewards.push('💣 +1 item para o Canhão'); }
            // Prêmio por colocação: fugiu com o relicário e rápido = 4º lugar; com relicário = 3º;
            // fugiu rápido (≤6 turnos) = 2º; fugiu = 1º
            grantTierPrize(u, (c.relic && c.turns <= 6) ? 4 : c.relic ? 3 : c.turns <= 6 ? 2 : 1, rewards);
            let code; do { code = 'CAVERNA-' + crypto.randomBytes(3).toString('hex').toUpperCase(); } while (db.caveRedeemCodes[code]);
            db.caveRedeemCodes[code] = { key: k, createdAt: Date.now(), used: false };
            addMail(u, `🎟️ Código da Caverna do Guardião: ${code}\nResgate em Menu → Configuração → 🎟️ Resgatar código. Este código é só seu.`, { important: true, code });
            rewards.push('📬 Código enviado para Correio → 🔔 Notificações (também fica em Menu → Configuração).');
          } else rewards.push('⏳ Você escapou! Recompensas da caverna ficam disponíveis a cada 5 minutos.');
        } else if (c.chase >= 5) { c.stage = 'lost'; c.result = 'O Guardião bloqueou a saída. Tente novamente!'; }
        else rewards.push(`🏃 Continue correndo! ${c.escapeSteps}/2 passos para escapar.`);
      } else return { error: 'Ação inválida nesta etapa.' };
      save(); pushMe(k);
      return { ok: true, state: { ...c }, rewards };
    }
    case 'bowl': {
      if (Date.now() - (o.bowlAt || 0) < 400) return { error: 'Devagar!' }; o.bowlAt = Date.now();
      if (!gameRoomOk('bowling')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      if (!u.balls.includes(d.ball)) return { error: 'Bola não disponível.' };
      const g = (o.g.bowl ||= newBowl()), full = g.pins.every(Boolean);
      const ballDef = BALLS[d.ball] || BALLS.verde;
      const p = Math.min(0.92, ballDef[0] + Math.random() * 0.15);
      const down = []; g.pins.forEach((s, i) => { if (s && Math.random() < p) { g.pins[i] = 0; down.push(i); } });
      const k2 = down.length; g.total += k2; g.throws++;
      const rewards = [];
      if (k2) { const kc = gameCoins(k2); if (kc) { grant(u, 'coins', kc); rewards.push(`🪙 ${kc} Cosmos`); } grantMiniGameUniGema(u, o, 'bowling', rewards, 0.12); }
      for (let i = 0; i < k2; i++) if (Math.random() < 0.08) pushGameReward(rewards, u);
      const strike = full && k2 === 10; if (strike) { grant(u, 'star'); rewards.push('⭐ Strike! +1 estrela'); }
      const cleared = !g.pins.some(Boolean), over = g.throws >= 10, total = g.total;
      if (cleared) g.pins = Array(10).fill(1);
      if (over) {
        if (total > u.best.bowling) u.best.bowling = total;
        // Prêmio por colocação no fim da partida (10 arremessos): 60+ pinos = 4º lugar,
        // 35+ = 3º, 15+ = 2º, menos = 1º
        grantTierPrize(u, total >= 60 ? 4 : total >= 35 ? 3 : total >= 15 ? 2 : 1, rewards);
        o.g.bowl = newBowl();
      }
      save(); pushMe(k);
      return { ok: true, down, pins: over ? Array(10).fill(1) : g.pins, total, throws: over ? 10 : g.throws, over, strike, rewards, best: u.best.bowling };
    }
    case 'zshoot': {
      if (!gameRoomOk('zombie')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      ensureZ(u); const z = (o.g.zumbi ||= newZ());
      if (Date.now() - (o.zt || 0) < 150) return { error: 'Devagar!' }; o.zt = Date.now();
      const t = z.zs.find((x) => x.id === +d.id); if (!t) return { ok: true, state: zstate(o, u), stale: true };
      const arma = u.armas.includes(d.arma) && ARMAS[d.arma] ? d.arma : 'pistola';
      let coins = 0; const rewards = [];
      t.hp -= ARMAS[arma][0];
      if (t.hp <= 0) {
        z.zs = z.zs.filter((x) => x !== t); coins += gameCoins(t.max > 1 ? 5 : 2);
        if (Math.random() < 0.03) pushGameReward(rewards, u);
      }
      for (const x of z.zs) x.dist--;
      const lost = z.zs.filter((x) => x.dist <= 0).length; z.zs = z.zs.filter((x) => x.dist > 0); z.lives -= lost;
      let over = false, clear = 0, bonus = 0, reached = 0;
      if (z.lives <= 0) {
        over = true; reached = z.wave - 1;
        // Prêmio por colocação no fim da partida: 10+ ondas = 4º lugar, 5+ = 3º, 3-4 = 2º, 1-2 = 1º
        grantTierPrize(u, reached >= 10 ? 4 : reached >= 5 ? 3 : reached >= 3 ? 2 : 1, rewards);
        o.g.zumbi = newZ();
      } else if (!z.zs.length) {
        clear = z.wave; grantMiniGameUniGema(u, o, 'zombie', rewards, 0.25); bonus = gameCoins(5 * z.wave); coins += bonus;
        if (z.wave % 5 === 0) { grant(u, 'star'); rewards.push('⭐ Chefe derrotado! +1 estrela'); }
        if (Math.random() < 0.25) pushGameReward(rewards, u);
        if (z.wave > u.best.zumbi) u.best.zumbi = z.wave;
        z.wave++; spawnWave(z);
      }
      if (coins) grant(u, 'coins', coins);
      save(); pushMe(k);
      return { ok: true, state: zstate(o, u), lost, over, reached, clear, bonus, coins, rewards };
    }
    case 'buyarma': {
      ensureZ(u); const a = ARMAS[d.arma];
      if (!a || !a[1]) return { error: 'Arma inválida.' };
      if (u.armas.includes(d.arma)) return { error: 'Você já tem essa arma.' };
      if (u.coins < a[1]) return { error: 'Cosmos insuficientes.' };
      u.coins -= a[1]; u.armas.push(d.arma); save(); pushMe(k); return { ok: true };
    }
    case 'buyvara': {
      u.varas ||= ['vara_bambu'];
      const v = VARAS[d.vara];
      if (!v || !v[2]) return { error: 'Vara inválida.' };
      if (u.varas.includes(d.vara)) return { error: 'Você já tem essa vara.' };
      if (u.coins < v[2]) return { error: 'Cosmos insuficientes.' };
      u.coins -= v[2]; u.varas.push(d.vara); save(); pushMe(k); return { ok: true, name: `Vara ${v[0]}` };
    }
    case 'fishcast': {
      if (!gameRoomOk('fishing')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      u.varas ||= ['vara_bambu'];
      const vara = u.varas.includes(d.vara) ? d.vara : 'vara_bambu';
      const delayMs = 1200 + Math.floor(Math.random() * 1600);
      o.g.fish = { vara, biteAt: Date.now() + delayMs, expireAt: Date.now() + delayMs + 4200 };
      return { ok: true, delayMs };
    }
    case 'fishcatch': {
      if (!gameRoomOk('fishing')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      const f = o.g.fish;
      if (!f) return { ok: true, missed: true, msg: 'Lance a linha primeiro!' };
      const now = Date.now();
      if (now < f.biteAt - 300) { o.g.fish = null; return { ok: true, early: true, msg: '⏳ Puxou cedo demais! Espere a boia afundar.' }; }
      if (now > f.expireAt) { o.g.fish = null; return { ok: true, missed: true, msg: '💨 O peixe escapou!' }; }
      const luck = (VARAS[f.vara]?.[1] || 0) / 100;
      o.g.fish = null;
      const totalW = FISH_POOL.reduce((s, p) => s + p.w, 0);
      let roll = Math.random() * totalW;
      if (luck > 0 && Math.random() < luck) roll = totalW * (0.65 + Math.random() * 0.35);
      let caughtFish = FISH_POOL[0];
      for (const fp of FISH_POOL) { roll -= fp.w; if (roll <= 0) { caughtFish = fp; break; } }
      const rewards = [];
      grantMiniGameUniGema(u, o, 'fishing', rewards, 0.18);
      const fishCoins = gameCoins(caughtFish.coins);
      grant(u, 'coins', fishCoins);
      if (fishCoins) rewards.push(`🪙 +${fishCoins} Cosmos`);
      if (caughtFish.star) { grant(u, 'star'); rewards.push('⭐ +1 estrela de autoridade'); }
      if (caughtFish.chest) { u.chests++; rewards.push('🎁 +1 baú!'); }
      // Prêmio por colocação conforme o peixe: Lunar = 1º, Carpa = 2º, Tubarão = 3º, Baleia/Baú = 4º
      grantTierPrize(u, caughtFish.tier || 1, rewards);
      u.best ||= { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } };
      u.best.fishing = (u.best.fishing || 0) + 1;
      o.g.lastFish = { name: caughtFish.name, emoji: caughtFish.emoji };
      save(); pushMe(k);
      return { ok: true, fish: caughtFish, caught: u.best.fishing, rewards };
    }
    case 'fire': {
      if (Date.now() - (o.fireAt || 0) < 400) return { error: 'Devagar!' }; o.fireAt = Date.now();
      if (!gameRoomOk('cannon')) return { error: 'Você precisa estar no planeta desse minijogo para jogar.' };
      const t = (o.g.cannon ||= newTarget());
      const ang = Math.min(85, Math.max(5, +d.angle || 45)), pow = Math.min(40, Math.max(10, +d.power || 25));
      const exp = d.ammo === 'explosiva';
      if (exp) { if (!(u.inv.bala_explosiva > 0)) return { error: 'Sem bala explosiva. Compre na loja.' }; u.inv.bala_explosiva--; }
      const range = (pow * pow * Math.sin((2 * ang * Math.PI) / 180)) / 9.8;
      const hit = Math.abs(range - t.target) <= (exp ? 7 : 3);
      const rewards = [], was = { ...t };
      if (hit) {
        grantMiniGameUniGema(u, o, 'cannon', rewards, 0.20);
        const cc = gameCoins(10); grant(u, 'coins', cc); if (cc) rewards.push(`🪙 ${cc} Cosmos`); u.best.cannon++;
        if (Math.random() < (t.kind === 'bicho' ? 0.8 : 0.5)) pushGameReward(rewards, u);
        // Prêmio por colocação pela sequência de acertos sem errar:
        // 2 seguidos = 1º lugar, 4 = 2º, 6 = 3º, 8 = 4º (Bola Cósmica). Errou, zera.
        o.g.cannonStreak = (o.g.cannonStreak || 0) + 1;
        const streak = o.g.cannonStreak;
        if (streak === 2) grantTierPrize(u, 1, rewards);
        else if (streak === 4) grantTierPrize(u, 2, rewards);
        else if (streak === 6) grantTierPrize(u, 3, rewards);
        else if (streak >= 8) { grantTierPrize(u, 4, rewards); o.g.cannonStreak = 0; }
        o.g.cannon = newTarget();
      } else o.g.cannonStreak = 0;
      save(); pushMe(k);
      return { ok: true, hit, range, was, next: o.g.cannon, rewards, hits: u.best.cannon };
    }
    case 'escape': {
      if (!u.prison) return { error: 'Você não está preso.' };
      u.tools ||= [];
      const tool = u.tools.find((x) => x.id === d.toolId && x.durability > 0);
      if (!tool) return { error: 'Você não tem uma ferramenta de fuga disponível. Compre na Loja.' };
      const legendary = tool.type === 'pa_fuga';
      const ok = legendary || Math.random() < 0.20;
      tool.durability = Math.max(0, (Number(tool.durability) || 1) - 1);
      const broke = tool.durability === 0;
      if (broke) u.tools = u.tools.filter((x) => x.id !== tool.id);
      if (ok) { u.prison = null; addMail(u, `🏃 Você fugiu do calabouço usando ${legendary ? 'a Pá Lendária' : 'a colher'}!`); }
      else addMail(u, `🥄 A tentativa de fuga falhou. Durabilidade restante: ${tool.durability}.`);
      save(); pushMe(k); if (ok) moveTo(k, 'Novato 1');
      return { ok: true, escaped: ok, broke, durability: tool.durability, legendary };
    }
    case 'redeem': {
      const code = String(d.code || '').trim().toUpperCase();
      u.redeemed ||= [];
      if (u.redeemed.includes(code)) return { error: 'Você já resgatou esse código.' };
      const PROMO = { UNIVERSO2026: { coins: 50, chests: 1 }, BEMVINDO: { coins: 30, star: 1 } };
      const vipCode = db.vipCodes?.[code];
      if (vipCode) {
        if (vipCode.key !== k) return { error: 'Este código VIP foi gerado para outra conta.' };
        if (vipCode.used) return { error: 'Este código VIP já foi resgatado.' };
        vipCode.used = true; vipCode.usedAt = Date.now(); u.redeemed.push(code);
        u.vip = true; u.vipPermanent = true; u.savedVip = true;
        save(); pushMe(k); pushRoom(o.room);
        return { ok: true, code, rewards: ['👑 VIP infinito ativado (permanente, sem prazo)'] };
      }
      const caveCode = db.caveRedeemCodes?.[code];
      if (caveCode) {
        if (caveCode.key !== k) return { error: 'Este código da Caverna foi gerado para outra conta.' };
        if (caveCode.used) return { error: 'Este código já foi resgatado.' };
        caveCode.used = true; u.redeemed.push(code);
        grant(u, 'coins', 20); u.uc = (u.uc || 0) + 1; grant(u, 'chave');
        save(); pushMe(k); return { ok: true, code, rewards: ['🪙 +20 Cosmos', '💎 +1 UniGema', '🗝️ +1 chave de baú'] };
      }
      const gift = db.giftCodes?.[code];
      if (gift) {
        if (gift.key !== k) return { error: 'Este código foi gerado para outra conta.' };
        if (gift.used) return { error: 'Este código já foi resgatado.' };
        gift.used = true; u.redeemed.push(code);
        const rewards = [];
        if (gift.coins) { grant(u, 'coins', gift.coins); rewards.push(`🪙 +${gift.coins} Cosmos`); }
        if (gift.uc) { u.uc = (u.uc || 0) + gift.uc; rewards.push(`💎 +${gift.uc} UniGema`); }
        if (gift.chests) { u.chests = (u.chests || 0) + gift.chests; rewards.push(`🎁 +${gift.chests} baú(s)`); }
        save(); pushMe(k); return { ok: true, code, rewards };
      }
      const p = PROMO[code];
      if (!p) return { error: 'Código inválido ou expirado.' };
      u.redeemed.push(code);
      const rewards = [];
      if (p.coins) { grant(u, 'coins', p.coins); rewards.push(`🪙 +${p.coins} Cosmos`); }
      if (p.chests) { u.chests += p.chests; rewards.push(`🎁 +${p.chests} baú(s)`); }
      if (p.star) { grant(u, 'star', p.star); rewards.push(`⭐ +${p.star} estrela`); }
      save(); pushMe(k);
      return { ok: true, code, rewards };
    }
    case 'usersearch': {
      if (!rateOk('usearch:' + k, 60, 60000)) return { error: 'Calma! Muitas buscas seguidas.' };
      const q = norm(d.q || '');
      if (!q) return { ok: true, users: [] };
      const users = Object.values(db.users)
        .filter((x) => norm(x.name).includes(q))
        .slice(0, 20)
        .map((x) => {
          const xo = online.get(x.key);
          const xg = guildOf(x);
          return {
            name: x.name,
            cargo: x.cargo,
            stars: x.stars,
            vip: !!x.vip,
            bio: x.bio || '',
            nameColor: x.nameColor || null,
            guildTag: xg?.tag || null,
            verified: verifiedTag(x),
            online: !!xo && !hiddenFrom(x, u),
            room: !hiddenFrom(x, u) ? xo?.room || null : null,
            prison: !!x.prison,
            isFriend: (u.friends || []).includes(x.key),
            reqSent: (x.friendReqs || []).includes(k),
            reqReceived: (u.friendReqs || []).includes(x.key),
            sameGuild: !!u.guildId && x.guildId === u.guildId,
          };
        });
      return { ok: true, users };
    }
    case 'userinfo': {
      const x = Object.values(db.users).find((t) => norm(t.name) === norm(d.name));
      if (!x) return { error: 'Jogador não encontrado.' };
      const xo = online.get(x.key);
      const xg = guildOf(x);
      const mg = guildOf(u);
      const isGuildOff = !!mg && (mg.leaderKey === k || (mg.officers || []).includes(k));
      if (x.key !== k) {
        const now = Date.now();
        const prev = (x.profileViews || []).find((v) => v.key === k);
        if (!prev || now - (prev.ts || 0) > 10 * 60 * 1000) {
          x.profileViews = [{ key: k, name: u.name, cargo: u.cargo, ts: now }, ...(x.profileViews || []).filter((v) => v.key !== k)].slice(0, 30);
          x.profileViewsTotal = (x.profileViewsTotal || 0) + 1;
          save(); pushMe(x.key);
        }
      }
      return {
        ok: true,
        profile: {
          ...pub(x),
          cargoName: CARGOS[x.cargo] || 'Viajante',
          stars: x.stars,
          coins: x.coins,
          friendsCount: (x.friends || []).length,
          profileViewsTotal: x.profileViewsTotal || 0,
          createdAt: x.createdAt || Date.now(),
          lastSeen: x.lastSeen || x.savedAt || Date.now(),
          online: !!xo && !hiddenFrom(x, u),
          room: !hiddenFrom(x, u) ? xo?.room || null : null,
          prison: x.prison || null,
          best: x.best || { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0, rato: { baixo: 0, medio: 0, alto: 0 } },
          verifyStatus: x.verify?.status || 'none',
          photo: { avatar: !!x.photo, gallery: (x.gallery || []).length, v: x.photoV || 0 },
          guild: xg ? {
            name: xg.name,
            tag: xg.tag,
            role: xg.leaderKey === x.key ? 'leader' : (xg.officers || []).includes(x.key) ? 'officer' : 'member',
            membersCount: (xg.members || []).length,
          } : null,
          ownedIds: [...new Set([...(x.items || []).flatMap((it) => [it.id, it.outfitId, it.accId, it.auraId, it.trajeId, it.penteadoId, it.charId].filter(Boolean).map((v) => String(v).includes(':') ? String(v).split(':').slice(1).join(':') : v)), x.char, x.outfit, x.traje, x.acc, x.aura, x.penteado].filter(Boolean))],
          ownedPetEmojis: [...new Set((x.items || []).filter((it) => it.type === 'pet').map((it) => it.emoji).filter(Boolean))],
          chestItems: chestItemsCatalog(),
          petsCount: (x.items || []).filter((it) => it.type === 'pet').length,
          itemsCount: (x.items || []).length,
          emailProtected: x.key === k ? !!(x.email && x.emailVerified) : null,
          isSelf: x.key === k,
          isFriend: (u.friends || []).includes(x.key),
          reqSent: (x.friendReqs || []).includes(k),
          reqReceived: (u.friendReqs || []).includes(x.key),
          canInviteGuild: isGuildOff && x.key !== k && x.guildId !== u.guildId,
          favoritePages: infoFavoritePages(x),
          fam: famForViewer(x, u),
        },
      };
    }
    case 'famrequest': {
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
      if (!t) return { error: 'Jogador não encontrado.' };
      const kind = ['marry', 'adopt', 'beadopted'].includes(d.kind) ? d.kind : null;
      if (!kind) return { error: 'Pedido inválido.' };
      const err = famCheck(kind, u, t); if (err) return { error: err };
      const rfee = feeOf(u, kind === 'marry' ? 'marry' : 'adopt');
      if (feeShort(u, rfee)) return { error: `${kind === 'marry' ? 'Casamento' : 'Adoção'} custa ${fmtUG(rfee)} UG (cobrado quando aceitarem). Você tem ${fmtUG(u.uc || 0)} UG.` };
      t.famReqs ||= [];
      if (t.famReqs.some((r) => r.from === k && r.type === kind)) return { error: 'Você já enviou esse pedido.' };
      t.famReqs.push({ type: kind, from: k, at: Date.now() });
      // Cai na conversa (PV) de quem pediu, com botões ✔ aceitar / ✖ recusar
      addMail(t, famReqText(kind, u), { from: u.name, famReq: { type: kind, from: u.name } });
      addMail(u, kind === 'marry' ? `💍 Pedido de casamento enviado.` : kind === 'adopt' ? `🏠 Pedido de adoção enviado.` : `🧒 Pedido para ser adotado(a) enviado.`, { to: t.name, mine: true });
      save(); pushMe(t.key); pushMe(k);
      return { ok: true, msg: kind === 'marry' ? `💍 Pedido de casamento enviado para ${t.name}!` : `📨 Pedido de família enviado para ${t.name}!` };
    }
    case 'famrespond': {
      const from = userByNameOrKey(d.from); const kind = String(d.kindReq || '');
      u.famReqs ||= [];
      const idx = from ? u.famReqs.findIndex((r) => r.from === from.key && r.type === kind) : -1;
      if (idx < 0) return { error: 'Esse pedido não existe mais.' };
      u.famReqs.splice(idx, 1);
      if (!from) { save(); pushMe(k); return { error: 'Jogador não encontrado.' }; }
      if (!d.accept) {
        addMail(from, `❌ ${u.name} recusou seu pedido de ${kind === 'marry' ? 'casamento' : 'família'}.`, { from: u.name });
        save(); pushMe(k); pushMe(from.key); return { ok: true, msg: 'Pedido recusado.' };
      }
      // quem enviou 'adopt' é o pai; quem enviou 'beadopted' é o filho; quem aceita é o outro lado
      const err = famCheck(kind, from, u); if (err) { save(); pushMe(k); return { error: err }; }
      // a taxa é paga por quem fez o pedido, no momento em que o outro aceita
      const afee = feeOf(from, kind === 'marry' ? 'marry' : 'adopt');
      if (feeShort(from, afee)) {
        addMail(from, `⚠️ ${u.name} aceitou, mas você não tem ${fmtUG(afee)} UG para ${kind === 'marry' ? 'o casamento' : 'a adoção'}. Recarregue e peça de novo.`);
        save(); pushMe(k); pushMe(from.key);
        return { error: `${from.name} não tem UniGemas suficientes. Peça para ele(a) recarregar e pedir de novo.` };
      }
      feeCharge(from, afee);
      const fu = famOf(u), ff = famOf(from);
      let msg;
      if (kind === 'marry') { fu.spouse = from.key; ff.spouse = k; msg = `💍 Vocês casaram! Parabéns, ${u.name} e ${from.name}!`; }
      else {
        const parent = kind === 'adopt' ? from : u, child = kind === 'adopt' ? u : from;
        famOf(parent).children.push(child.key); famOf(child).parents.push(parent.key);
        msg = `🏠 ${parent.name} adotou ${child.name}! Bem-vindo(a) à família!`;
      }
      // pedidos pendentes que ficaram impossíveis são limpos
      for (const x of [u, from]) x.famReqs = (x.famReqs || []).filter((r) => !famCheck(r.type, db.users[r.from], x));
      addMail(from, '🎉 ' + msg, { from: u.name }); addMail(u, '🎉 ' + msg, { from: from.name });
      const room = online.get(k)?.room; if (room) say(room, null, msg, true);
      save(); pushMe(k); pushMe(from.key);
      return { ok: true, msg };
    }
    case 'famunadopt': {
      const c = userByNameOrKey(d.targetKey); const f = famOf(u);
      if (!c || !f.children.includes(c.key)) return { error: 'Essa pessoa não é seu filho(a).' };
      f.children = f.children.filter((x) => x !== c.key);
      const fc = famOf(c); fc.parents = fc.parents.filter((x) => x !== k);
      addMail(c, `💔 ${u.name} desfez a adoção. Você saiu dessa família.`);
      save(); pushMe(k); pushMe(c.key);
      return { ok: true, msg: `Você desadotou ${c.name}.` };
    }
    case 'famleave': {
      const f = famOf(u);
      const alvoFam = d.targetKey ? userByNameOrKey(d.targetKey) : null;
      const list = d.targetKey ? f.parents.filter((x) => alvoFam && x === alvoFam.key) : [...f.parents];
      if (!list.length) return { error: 'Você não tem família para sair.' };
      const lfee = feeOf(u, 'leave');
      if (feeShort(u, lfee)) return { error: `Sair da família custa ${fmtUG(lfee)} UG. Você tem ${fmtUG(u.uc || 0)} UG.` };
      feeCharge(u, lfee);
      for (const pk of list) {
        const p = db.users[pk];
        f.parents = f.parents.filter((x) => x !== pk);
        if (p) { const fp = famOf(p); fp.children = fp.children.filter((x) => x !== k); addMail(p, `👋 ${u.name} saiu da sua família.`); pushMe(pk); }
      }
      save(); pushMe(k);
      return { ok: true, msg: 'Você saiu da família.' };
    }
    case 'famdivorce': {
      const f = famOf(u); const sp = db.users[f.spouse];
      if (!f.spouse) return { error: 'Você não está casado(a).' };
      f.spouse = null;
      if (sp) { famOf(sp).spouse = null; addMail(sp, `💔 ${u.name} encerrou o casamento.`); pushMe(sp.key); }
      save(); pushMe(k);
      return { ok: true, msg: 'Casamento encerrado.' };
    }
    case 'friendadd': {
      if (!rateOk('friendadd:' + k, 30, 3600000)) return { error: 'Muitos pedidos de amizade. Aguarde um pouco.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
      if (!t) return { error: 'Jogador não encontrado.' };
      if (t.key === k) return { error: 'Você não pode adicionar a si mesmo.' };
      u.friends ||= []; t.friends ||= []; u.friendReqs ||= []; t.friendReqs ||= [];
      if (u.friends.includes(t.key)) return { error: 'Vocês já são amigos.' };
      if (u.friendReqs.includes(t.key)) {
        u.friendReqs = u.friendReqs.filter((x) => x !== t.key);
        u.friends.push(t.key); t.friends.push(k);
        save(); pushMe(k); pushMe(t.key);
        return { ok: true, msg: `🤝 Agora você e ${t.name} são amigos!` };
      }
      if (!t.friendReqs.includes(k)) t.friendReqs.push(k);
      save(); pushMe(t.key);
      return { ok: true, msg: `📨 Pedido de amizade enviado para ${t.name}!` };
    }
    case 'friendaccept': {
      const t = userByNameOrKey(d.targetKey); if (!t) return { error: 'Jogador não encontrado.' };
      if (!(u.friendReqs || []).includes(t.key) && !(u.friends || []).includes(t.key)) return { error: 'Pedido de amizade não encontrado.' };
      u.friendReqs = (u.friendReqs || []).filter((x) => x !== t.key);
      u.friends ||= []; t.friends ||= [];
      if (!u.friends.includes(t.key)) u.friends.push(t.key);
      if (!t.friends.includes(k)) t.friends.push(k);
      save(); pushMe(k); pushMe(t.key);
      return { ok: true, name: t.name };
    }
    case 'friendreject': {
      const t = userByNameOrKey(d.targetKey);
      u.friendReqs = (u.friendReqs || []).filter((x) => !t || x !== t.key);
      save(); pushMe(k); return { ok: true };
    }
    case 'friendremove': {
      const t = userByNameOrKey(d.targetKey);
      u.friends = (u.friends || []).filter((x) => !t || x !== t.key);
      if (t) { t.friends = (t.friends || []).filter((x) => x !== k); pushMe(t.key); }
      save(); pushMe(k); return { ok: true };
    }
    case 'guildlist': {
      const q = norm(d.q || '');
      const guilds = Object.values(db.guilds)
        .filter((g) => !q || norm(g.name).includes(q) || norm(g.tag).includes(q))
        .map((g) => ({
          id: g.id,
          name: g.name,
          tag: g.tag,
          desc: g.desc || '',
          open: !!g.open,
          membersCount: (g.members || []).length,
          onlineCount: (g.members || []).filter((mk) => online.has(mk)).length,
        }));
      return { ok: true, guilds };
    }
    case 'guildcreate': {
      if (u.guildId && db.guilds[u.guildId]) return { error: 'Você já está em uma guilda.' };
      const name = String(d.name || '').trim().slice(0, 20);
      const tag = String(d.tag || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      if (name.length < 3) return { error: 'Nome da guilda precisa ter 3 a 20 caracteres.' };
      if (tag.length < 2) return { error: 'Tag precisa ter 2 a 5 letras/números.' };
      if (Object.values(db.guilds).some((g) => norm(g.name) === norm(name) || g.tag === tag)) return { error: 'Nome ou tag de guilda já em uso.' };
      const gfee = feeOf(u, 'guild');
      if (feeShort(u, gfee)) return { error: `Criar guilda custa ${fmtUG(gfee)} UG. Você tem ${fmtUG(u.uc || 0)} UG. Recarregue em Menu → Configuração → Sistema de recarga.` };
      feeCharge(u, gfee);
      const id = crypto.randomUUID();
      const g = { id, name, tag, desc: String(d.desc || '').trim().slice(0, 120), open: d.open !== false, leaderKey: k, officers: [], members: [k], chat: [] };
      db.guilds[id] = g;
      u.guildId = id;
      save(); pushMe(k); pushRoom(o.room);
      return { ok: true, guild: g };
    }
    case 'guildjoin': {
      if (u.guildId && db.guilds[u.guildId]) return { error: 'Você já pertence a uma guilda.' };
      const g = db.guilds[d.guildId]; if (!g) return { error: 'Guilda não encontrada.' };
      if (!g.open) return { error: 'Essa guilda aceita apenas convites.' };
      g.members.push(k); u.guildId = g.id;
      save(); for (const mk of g.members) pushMe(mk); pushRoom(o.room);
      return { ok: true, guild: g };
    }
    case 'guildinvite': {
      const g = guildOf(u);
      if (!g || (g.leaderKey !== k && !(g.officers || []).includes(k))) return { error: 'Sem permissão na guilda.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
      if (!t) return { error: 'Jogador não encontrado.' };
      if (t.guildId && db.guilds[t.guildId]) return { error: 'Esse jogador já está em uma guilda.' };
      t.guildInvites ||= [];
      if (!t.guildInvites.includes(g.id)) t.guildInvites.push(g.id);
      save(); pushMe(t.key);
      return { ok: true, name: t.name };
    }
    case 'guildaccept': {
      const g = db.guilds[d.guildId];
      if (!g) { u.guildInvites = (u.guildInvites || []).filter((x) => x !== d.guildId); save(); pushMe(k); return { error: 'Guilda não existe mais.' }; }
      if (!(u.guildInvites || []).includes(d.guildId)) return { error: 'Convite não encontrado.' };
      if (u.guildId && db.guilds[u.guildId]) return { error: 'Você já está em uma guilda. Saia dela antes de aceitar outro convite.' };
      u.guildInvites = (u.guildInvites || []).filter((x) => x !== d.guildId);
      g.members.push(k); u.guildId = g.id;
      save(); for (const mk of g.members) pushMe(mk); pushRoom(o.room);
      return { ok: true, guild: g };
    }
    case 'guildreject': {
      u.guildInvites = (u.guildInvites || []).filter((x) => x !== d.guildId);
      save(); pushMe(k); return { ok: true };
    }
    case 'guildchat': {
      if (muted()) return { error: '🔇 Você está silenciado pela equipe e não pode enviar mensagens agora.' };
      if (Date.now() - (lastGuildChat.get(k) || 0) < 600) return { error: 'Devagar!' }; lastGuildChat.set(k, Date.now());
      const g = guildOf(u); if (!g) return { error: 'Você não está em nenhuma guilda.' };
      const text = String(d.text || '').trim().slice(0, 220); if (!text) return { ok: true };
      const msg = { from: u.name, cargo: u.cargo, nameColor: u.nameColor || null, verified: verifiedTag(u), role: g.leaderKey === k ? 'leader' : (g.officers || []).includes(k) ? 'officer' : 'member', text, ts: Date.now() };
      g.chat ||= []; g.chat.push(msg); if (g.chat.length > 60) g.chat = g.chat.slice(-60);
      save();
      for (const mk of g.members) sendTo(mk, 'guildchat', { guildId: g.id, msg });
      return { ok: true };
    }
    case 'guildmanage': {
      const g = guildOf(u); if (!g) return { error: 'Sem guilda.' };
      const act = String(d.act || '');
      const isLeader = g.leaderKey === k, isOff = isLeader || (g.officers || []).includes(k);
      if (act === 'leave') {
        if (isLeader && g.members.length > 1) return { error: 'Transfira a liderança ou dissolva a guilda antes de sair.' };
        g.members = g.members.filter((x) => x !== k);
        g.officers = (g.officers || []).filter((x) => x !== k);
        u.guildId = null;
        if (!g.members.length) delete db.guilds[g.id];
        else for (const mk of g.members) pushMe(mk);
        save(); pushMe(k); pushRoom(o.room); return { ok: true };
      }
      if (act === 'disband') {
        if (!isLeader) return { error: 'Apenas o líder pode dissolver.' };
        const ms = [...g.members];
        delete db.guilds[g.id];
        for (const mk of ms) { if (db.users[mk]) db.users[mk].guildId = null; pushMe(mk); }
        save(); pushRoom(o.room); return { ok: true };
      }
      if (act === 'edit') {
        if (!isOff) return { error: 'Sem permissão.' };
        g.desc = String(d.desc || '').trim().slice(0, 120);
        g.open = d.open !== false;
        save(); for (const mk of g.members) pushMe(mk); return { ok: true };
      }
      const alvoG = userByNameOrKey(d.targetKey);
      const tk = alvoG?.key;
      if (!tk || !g.members.includes(tk)) return { error: 'Membro não encontrado.' };
      if (act === 'promote' && isLeader) { g.officers ||= []; if (!g.officers.includes(tk)) g.officers.push(tk); }
      else if (act === 'demote' && isLeader) { g.officers = (g.officers || []).filter((x) => x !== tk); }
      else if (act === 'transfer' && isLeader) { g.leaderKey = tk; g.officers = (g.officers || []).filter((x) => x !== tk); }
      else if (act === 'kick' && isOff && tk !== g.leaderKey) {
        g.members = g.members.filter((x) => x !== tk);
        g.officers = (g.officers || []).filter((x) => x !== tk);
        if (db.users[tk]) db.users[tk].guildId = null;
        pushMe(tk);
      } else return { error: 'Ação inválida.' };
      save(); for (const mk of g.members) pushMe(mk); return { ok: true };
    }
    case 'topiccreate': {
      if (muted()) return { error: '🔇 Você está silenciado pela equipe e não pode enviar mensagens agora.' };
      if (!rateOk('topic:' + k, 3, 300000)) return { error: 'Calma! Espere um pouco para criar outro tópico.' };
      const title = String(d.title || '').trim().slice(0, 60);
      const body = String(d.body || '').trim().slice(0, 320);
      if (title.length < 3 || body.length < 3) return { error: 'Escreva título e mensagem (mín. 3 letras).' };
      const id = (db.nextTopic = (db.nextTopic || 1) + 1);
      const ug = guildOf(u);
      const tp = {
        id, title, body, authorKey: k, authorName: u.name, authorCargo: u.cargo, authorNameColor: u.nameColor || null,
        authorGuildTag: ug?.tag || null, authorVerified: verifiedTag(u), pinned: !!(d.pinned && permCargo(u.cargo) >= R.MOD),
        locked: false, ts: Date.now(), likes: [], replies: [],
      };
      db.topics.push(tp);
      if (db.topics.length > 50) { const fix = db.topics.filter((x) => x.pinned); const resto = db.topics.filter((x) => !x.pinned); db.topics = [...fix, ...resto.slice(-Math.max(0, 50 - fix.length))]; }
      save(); pushTopics();
      return { ok: true, topic: tp };
    }
    case 'topiclike': {
      const tp = db.topics.find((x) => x.id === +d.id);
      if (!tp) return { error: 'Tópico não encontrado.' };
      tp.likes ||= [];
      if (tp.likes.includes(k)) tp.likes = tp.likes.filter((x) => x !== k);
      else tp.likes.push(k);
      save(); pushTopics(); return { ok: true };
    }
    case 'topicreply': {
      if (!rateOk('topicr:' + k, 10, 60000)) return { error: 'Calma! Espere um pouco para responder de novo.' };
      const tp = db.topics.find((x) => x.id === +d.id);
      if (!tp) return { error: 'Tópico não encontrado.' };
      if (tp.locked && u.cargo < R.MOD) return { error: 'Tópico trancado.' };
      const text = String(d.text || '').trim().slice(0, 200);
      if (!text) return { error: 'Escreva um comentário.' };
      const ug = guildOf(u);
      tp.replies ||= [];
      tp.replies.push({
        id: crypto.randomUUID(), authorKey: k, authorName: u.name, authorCargo: u.cargo, authorNameColor: u.nameColor || null,
        guildTag: ug?.tag || null, verified: verifiedTag(u), text, ts: Date.now(),
      });
      if (tp.replies.length > 80) tp.replies = tp.replies.slice(-80);
      save(); pushTopics(); return { ok: true };
    }
    case 'topicmanage': {
      const tp = db.topics.find((x) => x.id === +d.id);
      if (!tp) return { error: 'Tópico não encontrado.' };
      if (d.act === 'pin' && u.cargo >= R.MOD) tp.pinned = !tp.pinned;
      else if (d.act === 'lock' && u.cargo >= R.MOD) tp.locked = !tp.locked;
      else if (d.act === 'delete' && (u.cargo >= R.MOD || tp.authorKey === k)) db.topics = db.topics.filter((x) => x !== tp);
      else if (d.act === 'deletereply') {
        const rp = (tp.replies || []).find((x) => x.id === d.replyId);
        if (!rp || (u.cargo < R.MOD && rp.authorKey !== k)) return { error: 'Sem permissão.' };
        tp.replies = tp.replies.filter((x) => x.id !== d.replyId);
      } else return { error: 'Sem permissão.' };
      save(); pushTopics(); return { ok: true };
    }
    case 'postcreate': {
      if (muted()) return { error: '🔇 Você está silenciado pela equipe e não pode enviar mensagens agora.' };
      const data = checkPhoto(d.photo || {});
      if (!data) return { error: 'Foto inválida. Escolha outra imagem.' };
      if (!rateOk('post:' + k, 3, 300000)) return { error: 'Calma! Espere um pouco para postar de novo.' };
      const caption = String(d.caption || '').trim().slice(0, 200);
      const id = (db.nextPost = (db.nextPost || 1) + 1);
      const ug = guildOf(u);
      db.posts ||= [];
      db.posts.push({
        id, authorKey: k, authorName: u.name, authorCargo: u.cargo, authorNameColor: u.nameColor || null,
        authorGuildTag: ug?.tag || null, authorVerified: verifiedTag(u), photo: data, caption,
        ts: Date.now(), likes: [], comments: [],
      });
      if (db.posts.length > MAX_POSTS) db.posts = db.posts.slice(-MAX_POSTS);
      save(); pushFeed();
      return { ok: true, id };
    }
    case 'postlike': {
      const p = (db.posts || []).find((x) => x.id === +d.id);
      if (!p) return { error: 'Postagem não encontrada.' };
      p.likes ||= [];
      if (p.likes.includes(k)) p.likes = p.likes.filter((x) => x !== k);
      else p.likes.push(k);
      save(); pushFeed(); return { ok: true };
    }
    case 'postcomment': {
      const p = (db.posts || []).find((x) => x.id === +d.id);
      if (!p) return { error: 'Postagem não encontrada.' };
      if (!rateOk('postc:' + k, 10, 60000)) return { error: 'Calma! Espere um pouco para comentar de novo.' };
      const text = String(d.text || '').trim().slice(0, 200);
      if (!text) return { error: 'Escreva um comentário.' };
      const ug = guildOf(u);
      p.comments ||= [];
      p.comments.push({
        id: crypto.randomUUID(), authorKey: k, authorName: u.name, authorCargo: u.cargo, authorNameColor: u.nameColor || null,
        guildTag: ug?.tag || null, verified: verifiedTag(u), text, ts: Date.now(),
      });
      if (p.comments.length > 80) p.comments = p.comments.slice(-80);
      save(); pushFeed(); return { ok: true };
    }
    case 'postmanage': {
      const p = (db.posts || []).find((x) => x.id === +d.id);
      if (!p) return { error: 'Postagem não encontrada.' };
      if (d.act === 'delete') {
        if (!(u.cargo >= R.MOD || p.authorKey === k)) return { error: 'Sem permissão.' };
        db.posts = db.posts.filter((x) => x !== p);
      } else if (d.act === 'deletecomment') {
        const c = (p.comments || []).find((x) => x.id === d.cid);
        if (!c || (u.cargo < R.MOD && c.authorKey !== k)) return { error: 'Sem permissão.' };
        p.comments = p.comments.filter((x) => x.id !== d.cid);
      } else return { error: 'Sem permissão.' };
      save(); pushFeed(); return { ok: true };
    }
    case 'reportpvmsg': {
      // Denúncia de uma mensagem do PV (opção no horário da mensagem).
      // A mensagem é conferida na caixa de quem denuncia: texto forjado ou
      // mensagem de outra pessoa não passa. Sem mute automático: a denúncia
      // cai na mesma lista da staff/Dono das outras denúncias.
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.targetName));
      if (!t) return { error: 'Jogador não encontrado.' };
      if (t.key === k) return { error: 'Você não pode denunciar a própria mensagem.' };
      const ts = Number(d.ts) || 0;
      const text = String(d.text || '').slice(0, 200);
      const msg = (u.mail || []).find((m) => !m.mine && norm(m.from || '') === norm(t.name)
        && Number(m.ts) === ts && String(m.txt || '') === text
        && !!m.photo === !!d.hasPhoto && !!m.voice === !!d.hasVoice);
      if (!msg) return { error: 'Mensagem não encontrada na sua conversa.' };
      const ja = (db.reports || []).find((rp) => rp.source === 'pv' && rp.status === 'pendente'
        && rp.reporterKey === k && rp.targetKey === t.key && rp.messageTs === ts);
      if (ja) return { ok: true, already: true, report: ja };
      const messageText = msg.txt || (msg.photo ? '[foto enviada no PV]' : '[áudio enviado no PV]');
      const id = (db.nextReport = (db.nextReport || 0) + 1);
      const rp = {
        id, source: 'pv', targetKey: t.key, targetName: t.name, targetCargo: t.cargo,
        reporterKey: k, reporterName: u.name, room: 'PV',
        reason: `Mensagem denunciada no PV: “${messageText}”`.slice(0, 180),
        messageText, messageTs: ts, status: 'pendente', ts: Date.now(),
        evidence: [{ from: t.name, text: messageText }],
      };
      db.reports.push(rp);
      if (db.reports.length > 300) { const pend = db.reports.filter((x) => x.status === 'pendente'); const resto = db.reports.filter((x) => x.status !== 'pendente'); db.reports = [...pend, ...resto.slice(-Math.max(0, 300 - pend.length))]; }
      save();
      for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) { pushMe(dv.key); sendTo(dv.key, 'staffalert', { msg: `🚨 Nova denúncia #${rp.id} (mensagem do PV) contra ${t.name}` }); }
      return { ok: true, report: rp };
    }
    case 'report': {
      if (!rateOk('report:' + k, 5, 3600000)) return { error: 'Você já fez várias denúncias. Aguarde um pouco.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.targetName));
      if (!t) return { error: 'Jogador não encontrado.' };
      const reason = String(d.reason || '').trim().slice(0, 180);
      if (!reason) return { error: 'Escreva o motivo da denúncia.' };
      const id = (db.nextReport = (db.nextReport || 0) + 1);
      const rp = {
        id, targetKey: t.key, targetName: t.name, targetCargo: t.cargo, reporterKey: k, reporterName: u.name,
        room: online.get(t.key)?.room || o.room || 'Desconhecida', reason, status: 'pendente', ts: Date.now(),
        evidence: (roomLogs.get(online.get(t.key)?.room || o.room) || []).slice(-6),
      };
      db.reports.push(rp);
      save();
      for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) { pushMe(dv.key); sendTo(dv.key, 'staffalert', { msg: `🚨 Nova denúncia #${rp.id} contra ${t.name}` }); }
      return { ok: true, report: rp };
    }
    case 'reportreview': {
      if (permCargo(u.cargo) < R.MOD) return { error: 'Sem permissão.' };
      const rp = db.reports.find((x) => x.id === +d.id);
      if (!rp) return { error: 'Denúncia não encontrada.' };
      const action = String(d.action || 'advertir');
      if (!['prender', 'expulsar', 'advertir', 'ignorar'].includes(action)) return { error: 'Ação inválida.' };
      const note = String(d.note || '').slice(0, 140);
      const t = db.users[rp.targetKey];
      if (action === 'prender' || action === 'expulsar') {
        if (!t) return { error: 'Jogador denunciado não existe mais.' };
        const antes = t.prison, salaAntes = online.get(t.key)?.room || null;
        command(k, u, action === 'prender' ? `/prender ${t.name} ${note || rp.reason}` : `/expulsar ${t.name}`);
        const efeito = action === 'prender' ? !!t.prison && t.prison !== antes : !!salaAntes && online.get(t.key)?.room !== salaAntes;
        if (!efeito) return { error: 'Não deu para aplicar a punição (jogador offline ou autoridade maior). A denúncia continua pendente.' };
      } else if (action === 'advertir' && t) {
        addMail(t, `⚠️ Advertência de ${u.name}: ${note || rp.reason}`); pushMe(t.key);
      }
      rp.status = 'analisada';
      rp.action = action;
      rp.reviewedBy = u.name;
      rp.reviewedCargo = u.cargo;
      rp.reviewNote = note;
      save();
      for (const dv of Object.values(db.users)) if (permCargo(dv.cargo) >= R.MOD) pushMe(dv.key);
      return { ok: true, report: rp };
    }
    case 'feedbackcreate': {
      if (muted()) return { error: '🔇 Você está silenciado pela equipe e não pode enviar mensagens agora.' };
      if (Date.now() - (lastFeedback.get(k) || 0) < 10000) return { error: 'Aguarde alguns segundos antes de enviar outro feedback.' };
      const category = ['sugestao', 'bug', 'elogio', 'musica'].includes(d.category) ? d.category : 'sugestao';
      const rating = Math.min(5, Math.max(1, Math.round(+d.rating || 5)));
      const title = String(d.title || '').trim().slice(0, 60);
      const text = String(d.text || '').trim().slice(0, 360);
      if (title.length < 3 || text.length < 5) return { error: 'Escreva um título (mín. 3 letras) e detalhes (mín. 5 letras).' };
      lastFeedback.set(k, Date.now());
      const id = (db.nextFeedback = (db.nextFeedback || 0) + 1);
      const ug = guildOf(u);
      const fb = {
        id,
        category,
        rating,
        title,
        text,
        authorKey: k,
        authorName: u.name,
        authorCargo: u.cargo,
        authorNameColor: u.nameColor || null,
        authorGuildTag: ug?.tag || null,
        authorVerified: verifiedTag(u),
        status: 'novo',
        staffReply: '',
        repliedBy: '',
        repliedAt: null,
        votes: [k],
        ts: Date.now(),
      };
      db.feedbacks.push(fb);
      if (db.feedbacks.length > 100) db.feedbacks = db.feedbacks.slice(-100);
      save();
      pushFeedbacks();
      for (const dv of Object.values(db.users)) {
        if (dv.cargo >= R.MOD && dv.key !== k) sendTo(dv.key, 'staffalert', { msg: `📝 Novo feedback #${fb.id} de ${u.name}: ${fb.title}` });
      }
      return { ok: true, feedback: fb };
    }
    case 'feedbackvote': {
      const fb = (db.feedbacks || []).find((x) => x.id === +d.id);
      if (!fb) return { error: 'Feedback não encontrado.' };
      fb.votes ||= [];
      if (fb.votes.includes(k)) fb.votes = fb.votes.filter((x) => x !== k);
      else fb.votes.push(k);
      save();
      pushFeedbacks();
      return { ok: true };
    }
    case 'feedbackmanage': {
      const fb = (db.feedbacks || []).find((x) => x.id === +d.id);
      if (!fb) return { error: 'Feedback não encontrado.' };
      if (d.act === 'delete') {
        if (u.cargo < R.MOD && fb.authorKey !== k) return { error: 'Sem permissão.' };
        db.feedbacks = db.feedbacks.filter((x) => x !== fb);
        save();
        pushFeedbacks();
        return { ok: true };
      }
      if (d.act === 'review') {
        if (u.cargo < R.MOD) return { error: 'Sem permissão.' };
        const status = ['novo', 'analise', 'planejado', 'resolvido'].includes(d.status) ? d.status : fb.status;
        const replyTxt = String(d.reply || '').trim().slice(0, 240);
        const changed = status !== fb.status || (replyTxt && replyTxt !== fb.staffReply);
        fb.status = status;
        if (replyTxt) {
          fb.staffReply = replyTxt;
          fb.repliedBy = u.name;
          fb.repliedAt = Date.now();
        }
        const author = db.users[fb.authorKey];
        if (author && changed && fb.authorKey !== k) {
          addMail(author, `📝 Feedback #${fb.id} (${fb.status}) atualizado por ${u.name}${fb.staffReply ? `: "${fb.staffReply}"` : ''}`, { important: true });
          pushMe(author.key);
        }
        save();
        pushFeedbacks();
        return { ok: true };
      }
      return { error: 'Ação inválida.' };
    }
    case 'verifysubmit': {
      if (u.verify?.status === 'real') return { error: 'Você já tem o selo de conta real. Não precisa enviar outra foto.' };
      if (!rateOk('verify:' + k, 3, 86400000)) return { error: 'Você já enviou fotos hoje. Aguarde a análise da equipe.' };
      const data = String(d.data || ''), mime = String(d.mime || '');
      if (!/^image\/(jpeg|png|webp)$/i.test(mime) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 320000) return { error: 'Imagem inválida.' };
      const file = `${k}.jpg`;
      try { fs.mkdirSync(PDIR, { recursive: true }); fs.writeFileSync(path.join(PDIR, file), Buffer.from(data, 'base64')); }
      catch { return { error: 'Erro ao salvar foto.' }; }
      u.verify = { status: 'pending', file, submittedAt: Date.now(), note: '', reviewedBy: '' };
      save(); pushMe(k);
      for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) pushMe(dv.key);
      return { ok: true };
    }
    case 'verifyreview': {
      if (u.cargo < R.MOD) return { error: 'Sem permissão.' };
      const t = userByNameOrKey(d.targetKey);
      if (!t || !t.verify) return { error: 'Verificação não encontrada.' };
      const dec = ['real', 'fake', 'rejected'].includes(d.decision) ? d.decision : 'rejected';
      t.verify.status = dec;
      t.verify.note = String(d.note || '').slice(0, 140);
      t.verify.reviewedBy = u.name;
      addMail(t, dec === 'real' ? '✅ Sua conta foi verificada como Pessoa Real!' : dec === 'fake' ? '🚫 Sua conta foi marcada como Fake.' : '🔄 Envie uma nova foto com UNIVERSO legível.');
      save(); pushMe(t.key); pushRoom(online.get(t.key)?.room);
      for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) pushMe(dv.key);
      return { ok: true, name: t.name };
    }
    case 'plugnovato': {
      if (u.cargo < R.MOD) return { error: 'Sem permissão.' };
      const act = String(d.act || '');
      if (act === 'toggle') db.plugNovato.enabled = !db.plugNovato.enabled;
      else if (act === 'exemptMods') db.plugNovato.exemptMods = !db.plugNovato.exemptMods;
      else if (act === 'exemptOwner' && permCargo(u.cargo) >= R.DEV) db.plugNovato.exemptOwner = !db.plugNovato.exemptOwner;
      else if (act !== 'sweep') return { error: 'Ação inválida.' };
      const kicked = sweepNovatos();
      save();
      for (const dv of Object.values(db.users)) if (dv.cargo >= R.MOD) pushMe(dv.key);
      return { ok: true, ...db.plugNovato, kicked };
    }
    case 'novatokickone': {
      if (u.cargo < R.MOD) return { error: 'Sem permissão.' };
      const t = Object.values(db.users).find((x) => norm(x.name) === norm(d.name));
      if (!t) return { error: 'Jogador não encontrado.' };
      const to = online.get(t.key);
      if (!to || !/^novato\b/i.test(to.room || '')) return { error: 'Jogador não está em um planeta Novato.' };
      const dest = db.planets.find((p) => p.t === 'chat' && !/^novato\b/i.test(p.n)) || db.planets[0];
      moveTo(t.key, dest.n);
      return { ok: true, name: t.name, to: dest.n };
    }
    case 'pixinfo': {
      const px = pixCfg();
      return { ok: true, pacotes: PACOTES, ready: !!px.key, receiver: px.name, key: px.key, orders: px.key ? db.orders.filter((x) => x.key === k && x.status === 'pendente').map((x) => orderView(x, px)) : [] };
    }
    case 'pixorder': {
      const px = pixCfg(), v = +d.uc;
      if (!px.key) return { error: 'Recarga indisponível: a chave Pix ainda não foi configurada.' };
      if (!PACOTES.includes(v)) return { error: 'Valor de recarga inválido.' };
      const mine = db.orders.filter((x) => x.key === k && x.status === 'pendente');
      let ord = mine.find((x) => x.uc === v);
      if (!ord) {
        if (mine.length >= 3) return { error: 'Você já tem 3 pedidos pendentes. Cancele um para criar outro.' };
        ord = { id: (db.nextOrder = (db.nextOrder || 0) + 1), key: k, user: u.name, uc: v, price: priceOf(v), ts: Date.now(), status: 'pendente' };
        db.orders.push(ord); { const pend = db.orders.filter((x) => x.status === 'pendente'); const resto = db.orders.filter((x) => x.status !== 'pendente' && Date.now() - x.ts < 30 * 86400000); db.orders = [...pend, ...resto.slice(-Math.max(0, 500 - pend.length))]; }
        for (const dv of Object.values(db.users)) if (permCargo(dv.cargo) >= R.DEV) { addMail(dv, `💎 Pedido #${ord.id}: ${u.name} vai pagar ${money(priceOf(v))} (${ugFmt(v)} UniGemas). Quando o Pix cair, use /dar ${u.name} ${v}`, { important: true }); pushMe(dv.key); }
        mailUser(u, 'Pedido de recarga recebido — UNIVERSO CHAT', `Olá, ${u.name}! Recebemos seu pedido #${ord.id}: ${money(priceOf(v))} = ${ugFmt(v)} UniGema(s).`, 'Assim que o Pix for conferido, as UniGemas entram na sua conta e você recebe outro aviso.');
        save();
      }
      return { ok: true, order: orderView(ord, px), receiver: px.name, key: px.key };
    }
    case 'pixcancel': {
      const ord = db.orders.find((x) => x.id === +d.id && x.key === k && x.status === 'pendente');
      if (!ord) return { error: 'Pedido não encontrado.' };
      ord.status = 'cancelado'; save(); return { ok: true };
    }
    case 'calendario': {
      return calendarState(u);
    }
    case 'calendarioResgatar': {
      const r = calendarClaim(u, Math.trunc(Number(d.day)));
      if (r.error) return r;
      save(); pushMe(k);
      return r;
    }
    case 'top': {
      return { ok: true, top: Object.values(db.users).filter((x) => !x.banned).sort((a, b) => b.stars - a.stars).slice(0, 10).map((x) => ({ name: x.name, stars: x.stars, cargo: x.cargo, nameColor: x.nameColor || null, verified: verifiedTag(x) })) };
    }
    case 'autoridades': {
      // Lista pública (Menu → Autoridade): autoridade e % de progresso de cada
      // usuário, para todos verem. Só nome/autoridade/%/estrelas, nada privado.
      const peso = (c) => (c === R.DEV ? MAX_CARGO + 1 : c); // Dono no topo
      const list = Object.values(db.users).filter((x) => x && !x.banned).map((x) => {
        const eff = effCargo(x);
        const need = AUTO_NEED[eff] || 0;
        const pct = need ? Math.min(99, Math.floor(((Number(x.progress) || 0) / need) * 100)) : 100;
        return { name: x.name, cargo: x.cargo, eff, next: nextAutoCargo(eff), pct, stars: x.stars || 0, nameColor: x.nameColor || null, verified: verifiedTag(x), online: online.has(x.key), me: x.key === k };
      }).sort((a, b) => (peso(b.cargo) - peso(a.cargo)) || (b.pct - a.pct) || (b.stars - a.stars) || a.name.localeCompare(b.name));
      const pos = list.findIndex((x) => x.me);
      return {
        ok: true,
        total: list.length,
        list: list.slice(0, 50).map((x, i) => ({ ...x, pos: i + 1 })),
        me: pos >= 50 ? { ...list[pos], pos: pos + 1 } : null,
      };
    }
  }
  return { error: 'Ação desconhecida.' };
}

function announceDiscord() {
  const rooms = new Set([...online.values()].map((o) => o.room).filter(Boolean));
  for (const r of rooms) say(r, null, discordMsg(), true);
}
setInterval(() => { if (db.discord.auto) announceDiscord(); }, 10 * 60 * 1000).unref();
setInterval(ensureOwnerGuild, 60 * 1000).unref();
setInterval(releaseExpiredPrisoners, 15 * 1000).unref();
setInterval(() => {
  const now = Date.now(), rooms = new Set();
  for (const o of online.values()) {
    if (o.typingUntil && o.typingUntil <= now) { o.typingUntil = 0; if (o.room) rooms.add(o.room); }
  }
  for (const r of rooms) pushTyping(r);
}, 1000).unref();
// Quando o tempo do modo invisível acaba, a pessoa volta a aparecer.
setInterval(() => {
  const now = Date.now();
  for (const [k, o] of online) {
    const u = db.users[k];
    if (u && u.ghostUntil && u.ghostUntil <= now) { u.ghostUntil = 0; save(); pushMe(k); pushRoom(o.room); }
  }
}, 15000).unref();

// ---------- gerador de .zip (sem dependências) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function collectZipFiles() {
  const out = [];
  const candidates = [
    'package.json', 'server.js', 'README.md', 'render.yaml', '.env.example', '.gitignore',
    'index.html', 'app.js', 'avatar3d.js', 'petmodel3d.js', 'audio3d.js', 'novatoscene.js', 'aurorascene.js', 'offline.js', 'music.js', 'zombie3d.js', 'bowling3d.js', 'cannon3d.js', 'fishing3d.js', 'cave3d.js', 'soccer3d.js', 'rato3d.js', 
    'style.css', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'traje-coelho-estelar.png',
  ];
  for (const f of candidates) {
    const full = path.join(DIR, f);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) out.push({ rel: f, full });
  }
  const pubDir = path.join(DIR, 'public');
  if (fs.existsSync(pubDir)) {
    const walk = (dir, prefix) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
        if (ent.name.startsWith('.')) continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full, rel);
        else if (ent.isFile()) out.push({ rel, full });
      }
    };
    walk(pubDir, 'public');
  }
  return out;
}
function buildProjectZip() {
  const files = collectZipFiles();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { rel, full } of files) {
    const raw = readCodeOverride(rel) || fs.readFileSync(full);
    const st = fs.statSync(full);
    const d = st.mtime;
    const year = Math.max(1980, d.getFullYear()) - 1980;
    const dosDate = ((year & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
    const dosTime = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((d.getSeconds() >> 1) & 0x1f);
    const crc = crc32(raw);
    const def = zlib.deflateRawSync(raw);
    const useDef = def.length < raw.length;
    const comp = useDef ? def : raw;
    const method = useDef ? 8 : 0;
    const nameBuf = Buffer.from(rel, 'utf8');

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(dosTime, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

// ---------- IA Musical (Gemini server-side) ----------
function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || !GoogleGenAI) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function sanitizeSongPayload(raw, authorName = '') {
  if (!raw || typeof raw !== 'object') return null;
  const clamp = (n, min, max, fb) => {
    const v = Number(n);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fb;
  };
  const waves = ['sine', 'triangle', 'sawtooth', 'square'];
  const chords = Array.isArray(raw.chords) && raw.chords.length >= 4
    ? raw.chords.slice(0, 4).map((ch) => (Array.isArray(ch) && ch.length ? ch.slice(0, 4).map((m) => clamp(m, 36, 84, 54)) : [48, 52, 55]))
    : [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
  const cleanNotes = (arr, minM, maxM) =>
    Array.isArray(arr)
      ? arr.slice(0, 64).map((n) => ({
          step: clamp(n?.step, 0, 63, 0),
          midi: clamp(n?.midi, minM, maxM, 60),
          dur: clamp(n?.dur, 1, 8, 2),
        }))
      : [];
  const cleanSteps = (arr, fb) =>
    Array.isArray(arr) && arr.length ? [...new Set(arr.slice(0, 64).map((v) => clamp(v, 0, 63, 0)))] : fb;

  return {
    id: String(raw.id || 'ai:' + crypto.randomUUID().slice(0, 8)).slice(0, 40),
    title: String(raw.title || 'Música IA').trim().slice(0, 60) || 'Música IA',
    style: String(raw.style || 'Espacial IA').trim().slice(0, 48) || 'Espacial IA',
    author: String(raw.author || authorName || '').slice(0, 24),
    bpm: clamp(raw.bpm, 64, 168, 118),
    leadWave: waves.includes(raw.leadWave) ? raw.leadWave : 'triangle',
    bassWave: waves.includes(raw.bassWave) ? raw.bassWave : 'sawtooth',
    lyrics: String(raw.lyrics || '').trim().slice(0, 1200),
    chords,
    melody: cleanNotes(raw.melody, 52, 92),
    bass: cleanNotes(raw.bass, 26, 56),
    drums: {
      kick: cleanSteps(raw.drums?.kick, [0, 8, 16, 24, 32, 40, 48, 56]),
      snare: cleanSteps(raw.drums?.snare, [4, 12, 20, 28, 36, 44, 52, 60]),
      hat: cleanSteps(raw.drums?.hat, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62]),
    },
    ai: !!raw.ai,
  };
}

const lastAiMusic = new Map();
async function generateAiSong(prompt, style, authorName) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY não configurada no servidor. Configure a chave para compor novas músicas com IA (as faixas originais do jogo já funcionam sem chave!).');
    err.status = 400;
    throw err;
  }

  const schema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Título criativo em português para a música' },
      style: { type: Type.STRING, description: 'Estilo musical (ex: Synthwave Espacial, Lo-Fi Cósmico)' },
      bpm: { type: Type.INTEGER, description: 'Andamento em BPM entre 72 e 150' },
      leadWave: { type: Type.STRING, description: 'Forma de onda principal: triangle, sine, sawtooth ou square' },
      bassWave: { type: Type.STRING, description: 'Forma de onda do baixo: sawtooth ou triangle' },
      lyrics: { type: Type.STRING, description: 'Letra original curta e cativante em português com Verso e Refrão' },
      chords: {
        type: Type.ARRAY,
        description: 'Exatamente 4 acordes (1 por compasso de 16 steps), cada acorde com 3 ou 4 notas MIDI (entre 40 e 72)',
        items: { type: Type.ARRAY, items: { type: Type.INTEGER } },
      },
      melody: {
        type: Type.ARRAY,
        description: 'De 16 a 32 notas melódicas harmônicas ao longo dos 64 steps (0..63)',
        items: {
          type: Type.OBJECT,
          properties: {
            step: { type: Type.INTEGER },
            midi: { type: Type.INTEGER },
            dur: { type: Type.INTEGER },
          },
          required: ['step', 'midi', 'dur'],
        },
      },
      bass: {
        type: Type.ARRAY,
        description: 'De 8 a 20 notas de baixo ao longo dos 64 steps (0..63), midi entre 28 e 52',
        items: {
          type: Type.OBJECT,
          properties: {
            step: { type: Type.INTEGER },
            midi: { type: Type.INTEGER },
            dur: { type: Type.INTEGER },
          },
          required: ['step', 'midi', 'dur'],
        },
      },
      drums: {
        type: Type.OBJECT,
        properties: {
          kick: { type: Type.ARRAY, items: { type: Type.INTEGER } },
          snare: { type: Type.ARRAY, items: { type: Type.INTEGER } },
          hat: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        },
        required: ['kick', 'snare', 'hat'],
      },
    },
    required: ['title', 'style', 'bpm', 'leadWave', 'bassWave', 'lyrics', 'chords', 'melody', 'bass', 'drums'],
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Estilo desejado: ${style || 'Synthwave Espacial'}\nPedido do jogador: ${prompt || 'Música animada para explorar planetas no Universo Chat'}`,
    config: {
      systemInstruction:
        'Você é um produtor musical profissional compondo faixas para o jogo espacial multiplayer UNIVERSO CHAT. ' +
        'Gere uma composição musical harmônica, cativante e bem ritmada em grade de 64 semicolcheias (4 compassos: steps 0..15, 16..31, 32..47, 48..63). ' +
        'As notas da melodia (MIDI 60..84) devem pertencer à mesma escala dos 4 acordes e ter durações entre 2 e 6 steps.',
      responseMimeType: 'application/json',
      responseSchema: schema,
    },
  });

  const parsed = JSON.parse((response.text || '{}').trim());
  const clean = sanitizeSongPayload({ ...parsed, id: 'ai:' + crypto.randomUUID().slice(0, 8), ai: true }, authorName);
  db.aiSongs.push(clean);
  if (db.aiSongs.length > 25) db.aiSongs = db.aiSongs.slice(-25);
  save();
  return clean;
}

// ---------- util de rotas JSON, limites e IP ----------
const sendJson = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
async function readJson(req, res, limit) {
  let body = '';
  for await (const c of req) { body += c; if (body.length > limit) { sendJson(res, 413, { error: 'Requisição grande demais.' }); return null; } }
  try { return JSON.parse(body); } catch { sendJson(res, 400, { error: 'JSON inválido.' }); return null; }
}
const clientIp = (req) => {
  const x = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return x.length ? x[x.length - 1] : (req.socket?.remoteAddress || 'ip');
};
const rateLog = new Map();
function rateOk(id, max, windowMs) {
  const now = Date.now();
  const arr = (rateLog.get(id) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { rateLog.set(id, arr); return false; }
  arr.push(now); rateLog.set(id, arr); return true;
}

// ---------- Editor de código dentro do jogo (somente Dono) ----------
// Os arquivos editados ficam em "codeedits/" ao lado do DATA_FILE e têm prioridade sobre os originais.
// Cada salvamento faz backup automático. Só funciona se a variável DEV_PASS estiver definida no servidor.
const CODE_DIR = path.join(path.dirname(FILE), 'codeedits');
const CODE_EDITABLE = ['index.html', 'app.js', 'avatar3d.js', 'petmodel3d.js', 'audio3d.js', 'novatoscene.js', 'aurorascene.js', 'offline.js', 'music.js', 'zombie3d.js', 'bowling3d.js', 'cannon3d.js', 'fishing3d.js', 'cave3d.js', 'soccer3d.js', 'rato3d.js', 'style.css', 'sw.js', 'manifest.webmanifest'];
const CODE_READONLY = ['server.js', 'package.json', 'README.md'];
const CODE_MAX_BYTES = 600000;
const CODE_UNLOCK_MS = 30 * 60 * 1000;
const codeUnlocked = new Map();
const codeFails = new Map();
const codeEnvPass = () => (process.env.DEV_PASS || '').trim();
const codeEnabled = () => codeEnvPass().length >= 6;
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest();
const codeCheckPass = (p) => codeEnabled() && crypto.timingSafeEqual(sha256(p), sha256(codeEnvPass()));
function codeOriginalFile(name) {
  for (const base of [PUB, DIR]) { const f = path.join(base, name); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; }
  return null;
}
function readCodeOverride(name) {
  if (!CODE_EDITABLE.includes(name)) return null;
  try { return fs.readFileSync(path.join(CODE_DIR, name)); } catch { return null; }
}
const codeBackupDir = (name) => path.join(CODE_DIR, 'backups', name.replace(/\./g, '_'));
function codeEffective(name) {
  const ov = readCodeOverride(name);
  if (ov) return ov;
  const orig = codeOriginalFile(name);
  return orig ? fs.readFileSync(orig) : null;
}
function codeMakeBackup(name) {
  const cur = codeEffective(name);
  if (!cur) return;
  const dir = codeBackupDir(name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, String(Date.now())), cur);
  const all = fs.readdirSync(dir).filter((x) => /^\d+$/.test(x)).sort((a, b) => Number(a) - Number(b));
  for (const old of all.slice(0, Math.max(0, all.length - 15))) fs.rmSync(path.join(dir, old), { force: true });
}
function codeWrite(name, content) {
  fs.mkdirSync(CODE_DIR, { recursive: true });
  const dest = path.join(CODE_DIR, name);
  fs.writeFileSync(dest + '.tmp', content);
  fs.renameSync(dest + '.tmp', dest);
}
function codeSyntaxCheck(name, content) {
  return new Promise((resolve) => {
    if (/\.(json|webmanifest)$/.test(name)) { try { JSON.parse(content); resolve(null); } catch (e) { resolve({ error: 'JSON inválido: ' + e.message }); } return; }
    if (!/\.js$/.test(name)) return resolve(null);
    const tmp = path.join(os.tmpdir(), `uc-check-${crypto.randomBytes(6).toString('hex')}.${name === 'sw.js' ? 'cjs' : 'mjs'}`);
    try { fs.writeFileSync(tmp, content); } catch (e) { return resolve({ error: 'Não foi possível validar: ' + e.message }); }
    execFile(process.execPath, ['--check', tmp], { timeout: 10000 }, (err, _out, stderr) => {
      fs.rm(tmp, { force: true }, () => {});
      if (!err) return resolve(null);
      const text = String(stderr || err.message).split(tmp).join('arquivo');
      const m = text.match(/arquivo:(\d+)/);
      const msg = (text.match(/(\w*Error: [^\n]+)/) || [])[1] || 'Erro de sintaxe';
      resolve({ error: `${msg}${m ? ` (linha ${m[1]})` : ''}`, line: m ? Number(m[1]) : null });
    });
  });
}
async function handleCode(u, d) {
  const k = u.key || d.key;
  const act = String(d.act || '');
  if (act === 'status') return { ok: true, enabled: codeEnabled(), unlocked: (codeUnlocked.get(k) || 0) > Date.now() };
  if (!codeEnabled()) return { error: 'Editor desativado: defina a variável DEV_PASS (mínimo 6 caracteres) no painel do servidor.' };
  if (act === 'unlock') {
    const f = codeFails.get(k) || { n: 0, until: 0 };
    if (Date.now() < f.until) return { error: 'Muitas tentativas. Aguarde alguns minutos.' };
    if (!codeCheckPass(String(d.pass || ''))) {
      f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60 * 1000; f.n = 0; }
      codeFails.set(k, f);
      return { error: 'Senha incorreta.' };
    }
    codeFails.delete(k); codeUnlocked.set(k, Date.now() + CODE_UNLOCK_MS);
    return { ok: true, unlocked: true };
  }
  if ((codeUnlocked.get(k) || 0) < Date.now()) return { error: 'Editor bloqueado. Digite a senha do Dono.', locked: true };
  const name = String(d.name || '');
  const known = CODE_EDITABLE.includes(name) || CODE_READONLY.includes(name);
  if (act === 'list') {
    return { ok: true, files: [...CODE_EDITABLE, ...CODE_READONLY].map((n) => ({ name: n, readonly: CODE_READONLY.includes(n), modified: !!readCodeOverride(n), size: (codeEffective(n) || '').length })) };
  }
  if (!known) return { error: 'Arquivo não permitido.' };
  if (act === 'read') {
    const buf = codeEffective(name);
    if (!buf) return { error: 'Arquivo não encontrado no servidor.' };
    return { ok: true, name, content: buf.toString('utf8'), readonly: CODE_READONLY.includes(name), modified: !!readCodeOverride(name) };
  }
  if (CODE_READONLY.includes(name)) return { error: 'Este arquivo é somente leitura dentro do jogo (edite pelo GitHub).' };
  if (act === 'save') {
    const content = typeof d.content === 'string' ? d.content : null;
    if (content === null || !content.trim()) return { error: 'Conteúdo vazio.' };
    if (Buffer.byteLength(content) > CODE_MAX_BYTES) return { error: 'Arquivo grande demais (máx. 600 KB).' };
    if (!rateOk('codesave:' + k, 1, 1500)) return { error: 'Calma! Aguarde um segundo para salvar de novo.' };
    const bad = await codeSyntaxCheck(name, content);
    if (bad) return { error: 'Não salvei: ' + bad.error, line: bad.line || null };
    codeMakeBackup(name);
    codeWrite(name, content);
    console.log(`[editor] ${u.name} salvou ${name} (${Buffer.byteLength(content)} bytes)`);
    return { ok: true, bytes: Buffer.byteLength(content), modified: true };
  }
  if (act === 'backups') {
    let list = [];
    try { list = fs.readdirSync(codeBackupDir(name)).filter((x) => /^\d+$/.test(x)).map((id) => ({ id, ts: Number(id), size: fs.statSync(path.join(codeBackupDir(name), id)).size })).sort((a, b) => b.ts - a.ts); } catch {}
    return { ok: true, backups: list };
  }
  if (act === 'restore') {
    const id = String(d.id || '');
    if (!/^\d+$/.test(id)) return { error: 'Versão inválida.' };
    let buf; try { buf = fs.readFileSync(path.join(codeBackupDir(name), id)); } catch { return { error: 'Versão não encontrada.' }; }
    codeMakeBackup(name);
    codeWrite(name, buf);
    console.log(`[editor] ${u.name} restaurou ${name} (${id})`);
    return { ok: true, content: buf.toString('utf8'), modified: true };
  }
  if (act === 'reset') {
    codeMakeBackup(name);
    fs.rmSync(path.join(CODE_DIR, name), { force: true });
    console.log(`[editor] ${u.name} voltou ${name} ao original`);
    const orig = codeOriginalFile(name);
    return { ok: true, content: orig ? fs.readFileSync(orig, 'utf8') : '', modified: false };
  }
  return { error: 'Ação desconhecida.' };
}

// ---------- E-mail: confirmar e-mail da conta e redefinir senha ----------
// Envia por API HTTPS (o plano grátis do Render bloqueia SMTP). Configure no Render:
// BREVO_API_KEY (chave da Brevo) + EMAIL_FROM (remetente verificado, ex. "Universo Chat <no-reply@seudominio.com>").
// MAIL_FROM/MAIL_FROM_NAME antigos continuam valendo; /emailchave e /emailde do Dono também.
const parseFrom = (s) => { const m = String(s || '').match(/^\s*(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/); return m ? { name: m[1].trim(), email: m[2].trim() } : { name: '', email: String(s || '').trim() }; };
const mailCfg = () => {
  const envFrom = parseFrom(process.env.EMAIL_FROM || process.env.MAIL_FROM || '');
  return {
  from: ((db.mail && db.mail.from) || envFrom.email).trim(),
  name: ((db.mail && db.mail.name) || process.env.EMAIL_FROM_NAME || envFrom.name || process.env.MAIL_FROM_NAME || 'UNIVERSO CHAT').trim(),
  brevo: ((db.mail && db.mail.brevo) || process.env.BREVO_API_KEY || '').trim(),
  resend: (process.env.RESEND_API_KEY || '').trim(),
  };
};
const mailConfigured = () => { const m = mailCfg(); return !!m.from && !!(m.brevo || m.resend); };
const maskEmail = (e) => { if (!e) return ''; const [l, dom] = String(e).split('@'); return (l[0] || '') + '***@' + (dom || ''); };
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
async function sendMail(to, subject, text, html) {
  let r; const M = mailCfg();
  if (M.brevo) {
    r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': M.brevo, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: M.name, email: M.from }, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
      signal: AbortSignal.timeout(12000),
    });
  } else if (M.resend) {
    r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + M.resend, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `${M.name} <${M.from}>`, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(12000),
    });
  } else throw new Error('nenhum provedor de e-mail configurado');
  if (!r.ok) throw new Error(`provedor de e-mail respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
function sendCodeMail(to, subject, intro, code, outro) {
  const text = `${intro}\n\nCódigo: ${code}\n\n${outro}`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:22px;background:#0e0e2e;color:#e8e8ff;border-radius:14px"><h2 style="margin:0 0 12px">🌌 UNIVERSO CHAT</h2><p>${escHtml(intro)}</p><p style="font-size:34px;letter-spacing:8px;font-weight:800;margin:16px 0;color:#22d3ee">${escHtml(code)}</p><p style="opacity:.8">${escHtml(outro)}</p></div>`;
  return sendMail(to, subject, text, html);
}
const mailCodes = new Map();
const resetTokens = new Map();
const mailCodeHash = (salt, code) => crypto.createHash('sha256').update(salt + ':' + code).digest('hex');
function mailCodeNew(id, extra = {}) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const salt = crypto.randomBytes(8).toString('hex');
  mailCodes.set(id, { salt, hash: mailCodeHash(salt, code), exp: Date.now() + 15 * 60 * 1000, tries: 0, ...extra });
  return code;
}
function mailCodeCheck(id, code) {
  const r = mailCodes.get(id);
  if (!r || r.exp < Date.now()) { mailCodes.delete(id); return null; }
  if (++r.tries > 5) { mailCodes.delete(id); return null; }
  const given = mailCodeHash(r.salt, String(code || '').trim());
  if (!crypto.timingSafeEqual(Buffer.from(given), Buffer.from(r.hash))) return null;
  mailCodes.delete(id);
  return r;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLog) if (!v.some((t) => now - t < 3600000)) rateLog.delete(k);
  for (const [k, v] of mailCodes) if (v.exp < now) mailCodes.delete(k);
  for (const [k, v] of resetTokens) if (v.exp < now) resetTokens.delete(k);
  if (purgeExpiredDeleted()) save();
}, 10 * 60 * 1000).unref();

// confirmar o e-mail da própria conta (precisa estar logado)
async function handleEmail(req, res) {
  const d = await readJson(req, res, 4000); if (!d) return;
  const u = db.users[d.key];
  if (!u || u.banned) return sendJson(res, 401, { error: 'Sessão inválida.' });
  const act = String(d.act || '');
  if (act === 'send') {
    if (!mailConfigured()) return sendJson(res, 200, { error: 'O envio de e-mail ainda não foi ativado neste servidor.' });
    const email = String(d.email || '').trim().toLowerCase();
    if (email.length > 120 || !EMAIL_RE.test(email)) return sendJson(res, 200, { error: 'Digite um e-mail válido.' });
    if (!rateOk('mailcd:' + u.key, 1, 60000)) return sendJson(res, 200, { error: 'Aguarde 1 minuto para pedir outro código.' });
    if (!rateOk('mailhr:' + u.key, 5, 3600000) || !rateOk('mailip:' + clientIp(req), 10, 900000)) return sendJson(res, 200, { error: 'Muitos pedidos. Tente de novo mais tarde.' });
    const code = mailCodeNew('verify:' + u.key, { email });
    try { await sendCodeMail(email, 'Confirme seu e-mail — UNIVERSO CHAT', `Olá, ${u.name}! Use este código no jogo para confirmar seu e-mail (vale 15 minutos).`, code, 'Se você não pediu isso, ignore esta mensagem.'); }
    catch (e) { console.error('[email] falha ao enviar confirmação:', e.message); mailCodes.delete('verify:' + u.key); return sendJson(res, 200, { error: 'Não foi possível enviar o e-mail agora. Tente novamente em instantes.' }); }
    return sendJson(res, 200, { ok: true });
  }
  if (act === 'confirm') {
    const r = mailCodeCheck('verify:' + u.key, d.code);
    if (!r) return sendJson(res, 200, { error: 'Código inválido ou expirado.' });
    u.email = r.email; u.emailVerified = true; u.savedAt = Date.now();
    saveNow(); pushMe(u.key);
    return sendJson(res, 200, { ok: true });
  }
  if (act === 'remove') {
    u.email = null; u.emailVerified = false; u.savedAt = Date.now();
    saveNow(); pushMe(u.key);
    return sendJson(res, 200, { ok: true });
  }
  // trocar o código da conta estando logado, confirmando pelo e-mail
  if (act === 'code-send') {
    if (!mailConfigured()) return sendJson(res, 200, { error: 'O envio de e-mail ainda não foi ativado neste servidor.' });
    if (!u.email || !u.emailVerified) return sendJson(res, 200, { error: 'Cadastre e confirme um e-mail primeiro.' });
    if (!rateOk('acccd:' + u.key, 1, 60000)) return sendJson(res, 200, { error: 'Aguarde 1 minuto para pedir outro código.' });
    if (!rateOk('acchr:' + u.key, 5, 3600000) || !rateOk('mailip:' + clientIp(req), 10, 900000)) return sendJson(res, 200, { error: 'Muitos pedidos. Tente de novo mais tarde.' });
    const code = mailCodeNew('acccode:' + u.key);
    try { await sendCodeMail(u.email, 'Trocar o código da sua conta — UNIVERSO CHAT', `Olá, ${u.name}! Use este código no jogo para trocar o código da sua conta (vale 15 minutos). O código antigo para de funcionar na hora.`, code, 'Se não foi você, ignore esta mensagem: o código da sua conta continua o mesmo.'); }
    catch (e) { console.error('[email] falha ao enviar código de troca:', e.message); mailCodes.delete('acccode:' + u.key); return sendJson(res, 200, { error: 'Não foi possível enviar o e-mail agora. Tente novamente em instantes.' }); }
    return sendJson(res, 200, { ok: true });
  }
  if (act === 'code-confirm') {
    const r = mailCodeCheck('acccode:' + u.key, d.code);
    if (!r) return sendJson(res, 200, { error: 'Código inválido ou expirado.' });
    return sendJson(res, 200, { ok: true, newCode: rotateAccountCode(u) });
  }
  return sendJson(res, 200, { error: 'Ação desconhecida.' });
}

// Gera um código da conta novo (o antigo para de funcionar na hora, pois o login
// confere u.code) e avisa na caixa importante, sem mostrar o código novo no aviso.
function rotateAccountCode(u) {
  u.code = genLoginCode(); // genLoginCode evita todos os códigos em uso, inclusive o antigo desta conta
  u.savedAt = Date.now();
  addMail(u, '🔑 O código da sua conta foi trocado por e-mail. O código antigo não funciona mais. Se não foi você, troque de novo em Menu → Configuração → E-mail de recuperação.', { important: true });
  saveNow(); pushMe(u.key);
  console.log(`[codigo] ${u.name} trocou o código da conta por e-mail`);
  return fmtCode(u.code);
}

// esqueci a senha (sem login): pedir código -> conferir código -> nova senha
async function handleReset(req, res) {
  const d = await readJson(req, res, 4000); if (!d) return;
  const act = String(d.act || '');
  const kind = d.kind === 'account' ? 'account' : 'pass'; // account = trocar o código da conta; pass = redefinir a senha
  const name = String(d.name || '').trim().slice(0, 120); // nome da conta OU e-mail cadastrado
  const findUser = () => {
    if (name.includes('@')) {
      const hits = Object.values(db.users).filter((x) => x.emailVerified && String(x.email || '').toLowerCase() === name.toLowerCase());
      return hits.length === 1 ? hits[0] : null; // e-mail em várias contas: peça pelo nome (resposta continua genérica)
    }
    return Object.values(db.users).find((x) => norm(x.name) === norm(name));
  };
  if (!rateOk('resetip:' + clientIp(req), 20, 900000)) return sendJson(res, 429, { error: 'Muitas tentativas. Tente de novo em alguns minutos.' });
  if (act === 'request') {
    if (!mailConfigured()) return sendJson(res, 200, { error: 'A recuperação por e-mail ainda não está ativada neste servidor.' });
    if (!name) return sendJson(res, 200, { error: 'Digite o nome da sua conta ou o e-mail cadastrado.' });
    const generic = { ok: true, msg: 'Se essa conta tiver um e-mail confirmado, enviamos um código de 6 dígitos (vale 15 minutos). Veja também o spam.' };
    const bucket = kind === 'account' ? 'accreq' : 'reset';
    if (!rateOk(bucket + 'cd:' + norm(name), 1, 60000)) return sendJson(res, 200, { error: 'Aguarde 1 minuto para pedir outro código.' });
    if (!rateOk(bucket + 'hr:' + norm(name), 5, 3600000)) return sendJson(res, 200, { error: 'Muitos pedidos para essa conta. Tente de novo mais tarde.' });
    const u = findUser();
    if (!u || u.banned || !u.email || !u.emailVerified) return sendJson(res, 200, generic);
    const mailId = (kind === 'account' ? 'acccode:' : 'reset:') + u.key;
    const code = mailCodeNew(mailId);
    try {
      if (kind === 'account') await sendCodeMail(u.email, 'Trocar o código da sua conta — UNIVERSO CHAT', `Olá, ${u.name}! Use este código no jogo para gerar um código da conta novo (vale 15 minutos). O código antigo para de funcionar na hora.`, code, 'Se não foi você, ignore esta mensagem: o código da sua conta continua o mesmo.');
      else await sendCodeMail(u.email, 'Código para redefinir sua senha — UNIVERSO CHAT', `Olá, ${u.name}! Use este código no jogo para redefinir sua senha (vale 15 minutos).`, code, 'Se não foi você, ignore esta mensagem: sua senha continua a mesma.');
    } catch (e) { console.error('[email] falha ao enviar código de recuperação:', e.message); mailCodes.delete(mailId); return sendJson(res, 200, { error: 'Não foi possível enviar o e-mail agora. Tente novamente em instantes.' }); }
    return sendJson(res, 200, generic);
  }
  if (act === 'verify') {
    const u = name ? findUser() : null;
    if (kind === 'account') {
      const r = u && !u.banned ? mailCodeCheck('acccode:' + u.key, d.code) : null;
      if (!r) return sendJson(res, 200, { error: 'Código inválido ou expirado.' });
      return sendJson(res, 200, { ok: true, name: u.name, newCode: rotateAccountCode(u) });
    }
    const r = u ? mailCodeCheck('reset:' + u.key, d.code) : null;
    if (!r) return sendJson(res, 200, { error: 'Código inválido ou expirado.' });
    const token = crypto.randomBytes(24).toString('hex');
    resetTokens.set(token, { key: u.key, exp: Date.now() + 10 * 60 * 1000 });
    return sendJson(res, 200, { ok: true, token });
  }
  if (act === 'set') {
    const t = resetTokens.get(String(d.token || ''));
    const pass = String(d.pass || '');
    if (!t || t.exp < Date.now()) return sendJson(res, 200, { error: 'Sessão de redefinição expirada. Peça um novo código.', expired: true });
    if (pass.length < 4 || pass.length > 64) return sendJson(res, 200, { error: 'A senha precisa ter de 4 a 64 caracteres.' });
    const u = db.users[t.key];
    if (!u) return sendJson(res, 200, { error: 'Conta não encontrada.' });
    resetTokens.delete(String(d.token));
    u.passHash = hashPass(pass); u.savedAt = Date.now();
    (u.mail ||= []).push({ txt: '🔐 Sua senha foi redefinida por e-mail. Se não foi você, troque a senha no Menu.', ts: Date.now() });
    saveNow(); pushMe(u.key);
    console.log(`[senha] ${u.name} redefiniu a senha por e-mail`);
    return sendJson(res, 200, { ok: true, name: u.name });
  }
  return sendJson(res, 200, { error: 'Ação desconhecida.' });
}

// ---------- página de emergência do editor: /recuperar (não depende do app.js) ----------
const RECOVERY_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recuperar — UNIVERSO CHAT</title>
<style>body{margin:0;background:#070718;color:#e8e8ff;font-family:system-ui,sans-serif;padding:16px;max-width:560px;margin:auto}h2{margin:8px 0}input,select,button{font:inherit;padding:11px 13px;border-radius:12px;border:1px solid #ffffff22;background:#ffffff12;color:#fff;margin:4px 0;box-sizing:border-box}input{width:100%}button{background:#7c3aed;border:0;font-weight:600;cursor:pointer}button.sec{background:#ffffff14}.card{background:#ffffff0f;border:1px solid #ffffff1c;border-radius:14px;padding:12px;margin:10px 0}.muted{opacity:.7;font-size:13px}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}</style></head><body>
<h2>🛟 Modo de recuperação</h2><div class="muted">Use se o jogo quebrou depois de editar um código. Só o Dono (com a senha DEV_PASS) consegue.</div>
<div id="app"></div>
<script>
var KEY=null;try{KEY=localStorage.getItem('uc_key')}catch(e){}
var app=document.getElementById('app');
function api(b){b.key=KEY;return fetch('/api/code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()}).catch(function(){return{error:'Sem internet.'}})}
function el(t,txt,cls){var e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
function msg(t){var m=document.getElementById('msg');if(m)m.textContent=t}
function login(){app.innerHTML='';var c=el('div',null,'card');
 if(!KEY){c.appendChild(el('div','Você não está logado neste navegador. Abra o jogo, entre na conta de Dono e volte aqui.'));app.appendChild(c);return}
 c.appendChild(el('div','Senha DEV_PASS do servidor:'));var i=el('input');i.type='password';c.appendChild(i);
 var b=el('button','🔓 Entrar');b.onclick=function(){api({act:'unlock',pass:i.value}).then(function(r){if(r.error)return msg(r.error);list()})};c.appendChild(b);c.appendChild(el('div','','muted')).id='msg';app.appendChild(c)}
function list(){api({act:'list'}).then(function(r){if(r.error)return msg(r.error)||login();app.innerHTML='';app.appendChild(el('div','','muted')).id='msg';
 r.files.filter(function(f){return !f.readonly}).forEach(function(f){var c=el('div',null,'card'),row=el('div',null,'row');row.appendChild(el('b',f.name+(f.modified?' ● editado':' (original)')));
  var v=el('button','🕘 Versões','sec');v.onclick=function(){versions(f.name,c)};row.appendChild(v);
  if(f.modified){var o=el('button','♻️ Voltar ao original');o.onclick=function(){if(confirm('Voltar '+f.name+' ao original?'))api({act:'reset',name:f.name}).then(function(x){msg(x.error||'✅ '+f.name+' voltou ao original.');list()})};row.appendChild(o)}
  c.appendChild(row);app.appendChild(c)});
 var h=el('a','← Abrir o jogo');h.href='/';h.style.color='#22d3ee';app.appendChild(h)})}
function versions(name,c){api({act:'backups',name:name}).then(function(r){if(r.error)return msg(r.error);var old=c.querySelector('.vers');if(old)old.remove();var d=el('div',null,'vers');
 if(!r.backups.length)d.appendChild(el('div','Nenhuma versão anterior.','muted'));
 r.backups.forEach(function(b){var row=el('div',null,'row');row.appendChild(el('span',new Date(b.ts).toLocaleString('pt-BR')+' · '+Math.round(b.size/1024)+' KB','muted'));
  var x=el('button','Restaurar','sec');x.onclick=function(){if(confirm('Restaurar esta versão de '+name+'?'))api({act:'restore',name:name,id:b.id}).then(function(z){msg(z.error||'✅ Versão restaurada. Recarregue o jogo.');list()})};row.appendChild(x);d.appendChild(row)});c.appendChild(d)})}
api({act:'status'}).then(function(r){if(r.error&&!r.enabled)return login();if(!r.enabled){app.textContent='Editor desativado: falta a variável DEV_PASS no servidor.';return}r.unlocked?list():login()});
</script></body></html>`;

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const ALLOWED_ROOT_FILES = new Set([
  '/index.html', '/app.js', '/avatar3d.js', '/petmodel3d.js', '/audio3d.js', '/novatoscene.js', '/aurorascene.js', '/offline.js', '/music.js', '/zombie3d.js', '/bowling3d.js', '/cannon3d.js', '/fishing3d.js', '/cave3d.js', '/soccer3d.js', '/rato3d.js', '/chest3d.js', '/namedplanetscene.js',   '/style.css', '/sw.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/batata-cosmica.png', '/bau-raro.png', '/bau-lendario.png', '/bau-mistico.png', '/traje-coelho-estelar.png', '/pet-lobo-fogo.jpg', '/pet-lobo-gelo.jpg', '/pet-dragao-fogo.jpg', '/pet-dragao-gelo.jpg', '/pet-cavalo-fogo.jpg', '/pet-fenix.jpg',
]);

// Versão do site: muda sempre que algum arquivo da pasta muda (publicou = nova versão).
const BUILD = (() => {
  const h = crypto.createHash('sha1');
  try {
    for (const f of fs.readdirSync(PUB).filter((x) => /\.(js|css|html|webmanifest)$/.test(x)).sort()) h.update(f + fs.readFileSync(path.join(PUB, f)));
  } catch {}
  return h.digest('hex').slice(0, 12);
})();

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/versao.json') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ build: BUILD, apk: process.env.APK_URL || '' }));
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const raw = codeEffective('index.html');
    if (raw) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(String(raw).replace('__BUILD__', BUILD));
    }
  }
  if (url.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (url.pathname === '/backup-status') { // diagnóstico: não mostra token nem contas
    const g = gh.enabled ? gh.status() : { enabled: false };
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ github: g, contas: Object.keys(db.users || {}).length }));
  }

  if (url.pathname === '/events') {
    const k = url.searchParams.get('key'), u = db.users[k];
    if (!u || u.banned) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const old = online.get(k);
    const o = { res, room: old?.room || null, g: old?.g || {}, pos: old?.pos || null };
    online.set(k, o);
    u.lastSeen = Date.now();
    if (creditStarProgress(u) || grantRankingPrizeReward(u)) save();
    if (old) { try { old.res.end(); } catch {} }
    send(res, 'hello', { me: me(u), planets: planetList(), cargos: CARGOS, decorShop: DECOR, discord: db.discord.url, topics: topicsForUser(u), feed: postsForUser(u), feedbacks: feedbacksForUser(u), aiSongs: (db.aiSongs || []).slice(-10) });
    const hb = setInterval(() => { try { res.write(':\n\n'); } catch {} }, 20000);
    req.on('close', () => {
      clearInterval(hb);
      if (online.get(k) === o) {
        const wasTyping = (o.typingUntil || 0) > 0;
        releaseDriving(k); pushDecor(o.room);
        online.delete(k); pushRoom(o.room); pushPlanets();
        const du = db.users[k]; if (du) { du.lastSeen = Date.now(); save(); }
        if (wasTyping && o.room) pushTyping(o.room);
      }
    });
    return;
  }

  if (url.pathname.startsWith('/photo/')) { // foto privada: só quem tem a mensagem (remetente ou destinatário) consegue ver
    const id = url.pathname.slice(7), u = db.users[url.searchParams.get('key')];
    const p = u?.mail.find((m) => m.photo && m.photo.id === id)?.photo;
    let buf; try { buf = p && fs.readFileSync(path.join(MDIR, p.file)); } catch {}
    if (!buf) { res.writeHead(404); return res.end(); }
    const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[path.extname(p.file).slice(1)];
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'private, max-age=600' });
    return res.end(buf);
  }
  if (url.pathname.startsWith('/voice/')) {
    const id = url.pathname.slice(7), u = db.users[url.searchParams.get('key')];
    const v = u?.mail.find((m) => m.voice && m.voice.id === id)?.voice;
    let buf; try { buf = v && fs.readFileSync(path.join(VDIR, v.file)); } catch {}
    if (!buf) { res.writeHead(404); return res.end(); }
    const ext = path.extname(v.file).slice(1), type = { webm: 'audio/webm', m4a: 'audio/mp4', ogg: 'audio/ogg', mp3: 'audio/mpeg', aac: 'audio/aac' }[ext];
    const n = buf.length, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=600' };
    if (m) {
      const a = m[1] ? +m[1] : 0, b = m[2] ? Math.min(+m[2], n - 1) : n - 1;
      if (a > b || a >= n) { res.writeHead(416, { 'Content-Range': `bytes */${n}` }); return res.end(); }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${n}`, 'Content-Length': b - a + 1 });
      return res.end(buf.subarray(a, b + 1));
    }
    res.writeHead(200, { ...h, 'Content-Length': n }); return res.end(buf);
  }

  if (url.pathname === '/userphoto') {
    const viewer = db.users[url.searchParams.get('key')];
    const target = Object.values(db.users).find((x) => norm(x.name) === norm(url.searchParams.get('n')));
    const which = url.searchParams.get('i');
    const b64 = !viewer || !target ? null : which === 'avatar' ? target.photo : (target.gallery || [])[Number(which)];
    if (!b64) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' });
    return res.end(Buffer.from(b64, 'base64'));
  }

  if (url.pathname === '/postphoto') {
    const viewer = db.users[url.searchParams.get('key')];
    const p = (db.posts || []).find((x) => x.id === +url.searchParams.get('id'));
    const b64 = !viewer || !p ? null : p.photo;
    if (!b64) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' });
    return res.end(Buffer.from(b64, 'base64'));
  }

  if (url.pathname.startsWith('/verifyphoto/')) {
    const targetName = decodeURIComponent(url.pathname.slice('/verifyphoto/'.length));
    const viewer = db.users[url.searchParams.get('key')];
    const target = userByNameOrKey(targetName);
    if (!viewer || !target?.verify?.file || (viewer.key !== target.key && viewer.cargo < R.MOD)) {
      res.writeHead(403); return res.end();
    }
    let buf; try { buf = fs.readFileSync(path.join(PDIR, target.verify.file)); } catch {}
    if (!buf) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
    return res.end(buf);
  }

  if (url.pathname === '/api/code' && req.method === 'POST') {
    const d = await readJson(req, res, 1000000); if (!d) return;
    const u = db.users[d?.key];
    if (!u || u.banned) return sendJson(res, 401, { error: 'Sessão inválida.' });
    if (permCargo(u.cargo) < R.DEV) return sendJson(res, 403, { error: 'Somente o Dono pode usar o editor de código.' });
    try { return sendJson(res, 200, await handleCode(u, d)); }
    catch (e) { console.error('Erro /api/code:', e); return sendJson(res, 500, { error: 'Erro interno no editor.' }); }
  }
  if (url.pathname === '/api/email' && req.method === 'POST') {
    try { return await handleEmail(req, res); } catch (e) { console.error('Erro /api/email:', e); return sendJson(res, 500, { error: 'Erro interno.' }); }
  }
  if (url.pathname === '/api/reset' && req.method === 'POST') {
    try { return await handleReset(req, res); } catch (e) { console.error('Erro /api/reset:', e); return sendJson(res, 500, { error: 'Erro interno.' }); }
  }

  if (url.pathname === '/api/ai/music' && req.method === 'POST') {
    let body = '';
    for await (const c of req) { body += c; if (body.length > 60000) { res.writeHead(413); return res.end(JSON.stringify({ error: 'Requisição grande demais.' })); } }
    let d; try { d = JSON.parse(body); } catch { res.writeHead(400); return res.end(JSON.stringify({ error: 'JSON inválido.' })); }
    const u = db.users[d?.key];
    if (!u || u.banned) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Sessão inválida.' }));
    }
    if (Date.now() - (lastAiMusic.get(u.key) || 0) < 5000) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Aguarde 5 segundos antes de gerar outra música.' }));
    }
    lastAiMusic.set(u.key, Date.now());
    try {
      const song = await generateAiSong(String(d.prompt || '').slice(0, 240), String(d.style || '').slice(0, 48), u.name);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, model: 'gemini-4-hydrogen', song }));
    } catch (e) {
      console.error('Erro /api/ai/music:', e?.message || e);
      const status = Number(e?.status) >= 400 && Number(e?.status) < 600 ? Number(e.status) : 500;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e?.message || 'Erro ao compor música com IA.' }));
    }
  }

  if (url.pathname === '/api' && req.method === 'POST') {
    let body = '';
    for await (const c of req) { body += c; if (body.length > 400000) { res.writeHead(413); return res.end(); } }
    let d; try { d = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
    if ((d.type === 'login' || d.type === 'create') && !rateOk(d.type + ':' + clientIp(req), 20, 60000)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Muitas tentativas. Espere 1 minuto.' }));
    }
    if (d.type === 'create' && !rateOk('createhr:' + clientIp(req), 30, 3600000)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Muitas contas criadas daqui. Tente de novo mais tarde.' }));
    }
    // Teto geral anti-flood (o jogo normal fica bem abaixo disso).
    if (!rateOk('apiip:' + clientIp(req), 3000, 60000) || (d.key && !rateOk('apikey:' + d.key, 900, 60000))) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Calma! Muitas ações seguidas.' }));
    }
    let out; try { out = handle(d, clientIp(req)); } catch (e) { console.error(e); out = { error: 'Erro interno.' }; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(out));
  }

  if (url.pathname === '/recuperar') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(RECOVERY_HTML); }
  const THREE_DIR = path.join(DIR, 'node_modules', 'three');
  const THREE_VERSION = '0.187.0';
  let reqPath;
  try { reqPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); }
  catch { res.writeHead(400); return res.end('400'); }
  if (reqPath === '/assets/traje-coelho-estelar.png') reqPath = '/traje-coelho-estelar.png';

  if (reqPath === '/universo-chat.zip') {
    const zipUser = db.users[url.searchParams.get('key') || ''];
    if (!zipUser || zipUser.banned || permCargo(zipUser.cargo) < R.DEV) { res.writeHead(403, { 'Cache-Control': 'no-store' }); return res.end('Somente o Dono pode baixar o ZIP.'); }
    try {
      const buf = buildProjectZip();
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="universo-chat.zip"',
        'Content-Length': buf.length,
        'Cache-Control': 'no-store',
      });
      return res.end(buf);
    } catch (e) {
      console.error('erro ao gerar zip:', e);
      res.writeHead(500);
      return res.end('Erro ao gerar zip');
    }
  }
  if (reqPath.startsWith('/vendor/three/')) {
    const vf = path.resolve(THREE_DIR, '.' + path.normalize(reqPath.slice('/vendor/three'.length)));
    if (!vf.startsWith(THREE_DIR + path.sep)) { res.writeHead(404); return res.end('404'); }
    if (!fs.existsSync(vf) || fs.statSync(vf).isDirectory()) {
      if (!fs.existsSync(THREE_DIR)) {
        res.writeHead(302, { Location: 'https://cdn.jsdelivr.net/npm/three@' + THREE_VERSION + vf.slice(THREE_DIR.length).split(path.sep).join('/'), 'Cache-Control': 'no-store' });
        return res.end();
      }
      res.writeHead(404); return res.end('404');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(vf)] || 'application/javascript', 'Cache-Control': 'public, max-age=86400' });
    return fs.createReadStream(vf).pipe(res);
  }

  const normalized = path.posix.normalize(reqPath);
  {
    const nm = normalized.slice(1);
    if (CODE_EDITABLE.includes(nm)) {
      const ov = readCodeOverride(nm);
      if (ov) { res.writeHead(200, { 'Content-Type': MIME[path.extname(nm)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); return res.end(ov); }
    }
  }
  if (PUB === DIR && !ALLOWED_ROOT_FILES.has(normalized)) {
    res.writeHead(404); return res.end('404');
  }
  const f = path.resolve(PUB, '.' + path.normalize(normalized));
  if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
// Autoridades destravadas: quem já tem estrela suficiente sobe já na subida
// do servidor (retroativo, mesmo offline), sem precisar jogar para destravar.
try { migrateAllAuthorityProgress(); } catch (e) { console.error('[autoridades] migração:', e.message); }
server.listen(PORT, '0.0.0.0', () => console.log(`UNIVERSO CHAT na porta ${PORT} | Dono: ${DEV_NAME}`));

// O Render envia SIGTERM ao reiniciar/deployar. Aguarde o backup
// terminar antes de encerrar o processo, para não perder a última gravação.
let shuttingDown = false;
const gracefulShutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[shutdown] ${signal}: salvando dados locais e aguardando backup remoto...`);
  try {
    await flushAll();
    console.log('[shutdown] Salvamento concluído.');
  } catch (e) {
    console.error('[shutdown] Erro ao salvar:', e.message);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => { void gracefulShutdown('SIGTERM'); });
process.on('SIGINT', () => { void gracefulShutdown('SIGINT'); });

