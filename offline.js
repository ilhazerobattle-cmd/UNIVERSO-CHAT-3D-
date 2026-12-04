// Modo offline (teste): simula o servidor dentro do navegador, sem internet.
// Só entra em ação quando a pessoa toca em "Testar offline". Nada é salvo nem enviado.
// Troca window.fetch (/api) e window.EventSource por versões locais.

const ROOMS = [
  ...[1, 2, 3, 4].map((i) => ({ n: `Novato ${i}`, t: 'chat' })),
  { n: 'Boliche', t: 'bowling' }, { n: 'Canhão', t: 'cannon' }, { n: 'Zumbis', t: 'zombie' },
  { n: 'Pesca', t: 'fishing' }, { n: 'Caverna do Guardião', t: 'cave' }, { n: 'Futebol', t: 'soccer' },
];

let ES = null;            // conexão falsa atual
let room = null;
let me = null;
let pos = null;
let action = null;
const bots = [
  { name: 'AstroBot', g: 'm', char: 'piloto', cargo: 0, stars: 2, pos: { x: -1.6, z: 0.8, ry: 1 }, say: ['Oi! Bem-vindo à ilha 🚀', 'Que cenário lindo, né?', 'Ando por aqui sozinho kkk'] },
  { name: 'LunaBot', g: 'f', char: 'estrela', cargo: 1, stars: 5, vip: true, pos: { x: 1.7, z: -1.0, ry: 4 }, say: ['Oi oi! ✨', 'Já viu o portal roxo?', 'Modo offline funcionando 😎'] },
];

const pubOf = (u) => ({
  jail: false, name: u.name, g: u.g, char: u.char, cargo: u.cargo || 0, stars: u.stars || 0, vip: !!u.vip,
  outfit: null, traje: null, acc: null, aura: null, showAuth: true, pet: null, bio: '', nameColor: null, guildTag: null, verified: null,
});
const memberList = () => {
  if (!room) return [];
  return [{ ...pubOf(me), pos, action }, ...bots.map((b) => ({ ...pubOf(b), pos: b.pos, action: null }))];
};
const planetList = () => ROOMS.map((p) => ({ ...p, mine: false, ownerName: null, locked: false, count: room === p.n ? 1 + bots.length : 0, cap: 50 }));

function emit(ev, data) {
  const es = ES;
  if (!es || es.readyState === 2) return;
  const fns = es.handlers[ev] || [];
  const e = { data: JSON.stringify(data) };
  for (const f of fns) { try { f(e); } catch (err) { console.error('offline emit', ev, err); } }
}

class FakeES {
  constructor() {
    this.handlers = {}; this.readyState = 1; this.onerror = null; ES = this;
    setTimeout(() => emit('hello', { me, planets: planetList(), topics: [], feedbacks: [], aiSongs: [] }), 30);
  }
  addEventListener(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  removeEventListener() {}
  close() { this.readyState = 2; if (ES === this) ES = null; }
}

let timers = [];
function startBots() {
  stopBots();
  timers.push(setInterval(() => {
    if (!room) return;
    for (const b of bots) {
      if (Math.random() < 0.6) {
        const a = Math.random() * 6.28, r = 0.9 + Math.random() * 2.4;
        b.pos = { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: Math.atan2(Math.cos(a), Math.sin(a)) };
        emit('move', { room, name: b.name, ...b.pos });
      }
    }
  }, 3200));
  timers.push(setInterval(() => {
    if (!room) return;
    const b = bots[Math.floor(Math.random() * bots.length)];
    emit('chat', { from: pubOf(b), text: b.say[Math.floor(Math.random() * b.say.length)], ts: Date.now() });
  }, 14000));
}
function stopBots() { timers.forEach(clearInterval); timers = []; }

function handle(body) {
  switch (body.type) {
    case 'join': {
      const p = ROOMS.find((x) => x.n === body.room);
      if (!p) return { error: 'Planeta não existe.' };
      if (p.t !== 'chat') return { error: '🧪 Esse planeta precisa do servidor online. No modo offline só os Novato funcionam.' };
      if (room !== p.n) { pos = { x: 0, z: 2.4, ry: Math.PI }; action = null; }
      room = p.n;
      setTimeout(() => { emit('planets', planetList()); startBots(); }, 10);
      return { ok: true, planet: { n: p.n, t: p.t }, game: null, members: memberList(), typing: [] };
    }
    case 'chat': {
      const text = String(body.text || '').trim().slice(0, 200);
      if (!text || !room) return { ok: true };
      if (text[0] === '/') { setTimeout(() => emit('chat', { from: null, text: '🧪 Comandos só funcionam online.', sys: true, ts: Date.now() }), 50); return { ok: true }; }
      setTimeout(() => emit('chat', { from: pubOf(me), text, ts: Date.now() }), 30);
      return { ok: true };
    }
    case 'move': {
      if (!room) return { ok: true };
      let x = Number(body.x) || 0, z = Number(body.z) || 0;
      const r = Math.hypot(x, z); if (r > 3.45) { x = (x / r) * 3.45; z = (z / r) * 3.45; }
      pos = { x, z, ry: Number(body.ry) || 0 }; action = null;
      return { ok: true };
    }
    case 'emote': {
      if (!room) return { ok: true };
      const kind = String(body.emote || 'idle');
      const persistent = ['sit', 'sleep', 'dance', 'float'].includes(kind);
      action = kind === 'idle' ? null : { emote: kind, persistent, until: persistent ? 0 : Date.now() + 2800 };
      setTimeout(() => emit('emote', { name: me.name, emote: kind, persistent }), 10);
      return { ok: true, emote: kind, persistent };
    }
    default:
      return { ok: true };
  }
}

export function enableOfflineDemo({ name, g, char } = {}) {
  const clean = String(name || '').replace(/[^\p{L}\p{N}_ ]/gu, '').trim().slice(0, 16);
  const gg = g === 'f' ? 'f' : 'm';
  me = {
    ...pubOf({ name: clean.length >= 3 ? clean : 'Visitante', g: gg, char: char || (gg === 'f' ? 'estrela' : 'piloto'), cargo: 0, stars: 3 }),
    key: 'offline-demo', coins: 500, uc: 500, chests: 0, inv: {}, items: [], tools: [], balls: ['verde', 'vermelha'], armas: ['pistola'], varas: ['vara_bambu'],
    unlockedChars: ['piloto', 'estrela'], best: { bowling: 0, cannon: 0, zumbi: 0, fishing: 0, soccer: 0 }, prison: null, hasPass: false,
    emailMasked: null, emailVerified: false, mailReady: false, savedAt: Date.now(),
    verify: { status: 'none', note: '', photoUrl: null }, friends: [], friendReqs: [], guild: null, guildInvites: [],
    staff: { reports: [], pendingCount: 0, verifications: [], pendingVerifyCount: 0, novatoKick: { enabled: true, exemptOwner: true, exemptMods: false, kickedCount: 0 } },
    mail: [],
  };
  room = null; pos = null; action = null;

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if (/\/api(\?|$)/.test(url) || url === '/api') {
      let body = {};
      try { body = JSON.parse((init && init.body) || '{}'); } catch {}
      return Promise.resolve(new Response(JSON.stringify(handle(body)), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return realFetch(input, init);
  };
  window.EventSource = FakeES;

  const badge = document.createElement('button');
  badge.textContent = '🧪 OFFLINE (teste) · toque para sair';
  badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:99999;padding:5px 12px;border:0;border-radius:999px;background:#f59e0b;color:#1c1917;font:600 12px system-ui;opacity:.92';
  badge.onclick = () => { stopBots(); location.reload(); };
  document.body.appendChild(badge);
  return 'offline-demo';
}
